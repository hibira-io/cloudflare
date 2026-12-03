// POST /publish: lets a signed-in visitor send an event through Hibira without
// a backend of your own. The Worker checks the visitor's token, matches the
// channel and event against PUBLISH and PUBLISH_EVENTS, stamps the sender
// from the token (so it can't be faked) and publishes with your app secret.

import { createHash, createHmac } from 'node:crypto';
import { CHANNEL_CHARS, identify, json, pickInfo } from './auth.js';

const EVENT_NAME = /^[A-Za-z0-9_\-=@,.;:]{1,200}$/;
const MAX_DATA_BYTES = 10 * 1024;

export async function handlePublish(request, env, config, headers, { allowed, eventAllowed }) {
  if (!config.publishRules.length) {
    return json(404, { error: 'publishing is off: set PUBLISH on this Worker to turn it on' }, headers);
  }
  if (!config.appId) return json(500, { error: 'set HIBIRA_APP_ID on this Worker to publish' }, headers);

  let body;
  try {
    body = await request.json();
  } catch {
    return json(400, { error: 'send a JSON body: {"channel", "event", "data"}' }, headers);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json(400, { error: 'send a JSON object' }, headers);

  const fields = new Map();
  for (const k of ['token', 'user_id', 'name']) if (typeof body[k] === 'string') fields.set(k, body[k]);
  const identity = await identify(request, fields, config);
  if (!identity.ok) return json(identity.status, { error: identity.error }, headers);

  const channel = typeof body.channel === 'string' ? body.channel : '';
  const event = typeof body.event === 'string' ? body.event : '';
  if (!CHANNEL_CHARS.test(channel)) return json(400, { error: 'bad channel' }, headers);
  if (!EVENT_NAME.test(event) || event.startsWith('pusher') || event.startsWith('client-')) {
    return json(400, { error: 'bad event name' }, headers);
  }
  if (channel.startsWith('private-encrypted-')) return json(403, { error: 'encrypted channels are not published here' }, headers);
  if (!allowed(channel, identity.claims)) return json(403, { error: 'channel not allowed' }, headers);
  if (!eventAllowed(event)) return json(403, { error: 'event not allowed' }, headers);

  const data = body.data === undefined ? {} : body.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return json(400, { error: 'data must be a JSON object' }, headers);
  const info = pickInfo(identity, config);
  const stamped = JSON.stringify({ ...data, sender: info ? { id: identity.id, ...info } : { id: identity.id } });
  if (new TextEncoder().encode(stamped).length > MAX_DATA_BYTES) return json(413, { error: 'data is over 10 KB' }, headers);

  const socketId = typeof body.socket_id === 'string' ? body.socket_id : '';
  if (socketId && !/^\d+\.\d+$/.test(socketId)) return json(400, { error: 'bad socket_id' }, headers);

  if (env.PUBLISHES) {
    const { success } = await env.PUBLISHES.limit({ key: identity.id });
    if (!success) return json(429, { error: 'too many messages, slow down' }, headers);
  }

  const res = await trigger(config, { name: event, channels: [channel], data: stamped, ...(socketId ? { socket_id: socketId } : {}) });
  if (!res.ok) return json(502, { error: `Hibira answered ${res.status}` }, headers);
  return json(200, { ok: true }, headers);
}

// Signed like the Pusher HTTP API (POST /apps/<id>/events). body_md5 is the
// body checksum that API requires; the HMAC-SHA256 signature is what proves
// the request came from you.
export async function trigger(config, payload) {
  const path = `/apps/${config.appId}/events`;
  const body = JSON.stringify(payload);
  const params = {
    auth_key: config.key,
    auth_timestamp: String(Math.floor(Date.now() / 1000)),
    auth_version: '1.0',
    body_md5: createHash('md5').update(body).digest('hex'),
  };
  const query = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  const signature = createHmac('sha256', config.secret).update(`POST\n${path}\n${query}`).digest('hex');
  const base = config.host.includes('://') ? config.host : `https://${config.host}`;
  return fetch(`${base}${path}?${query}&auth_signature=${signature}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
  });
}
