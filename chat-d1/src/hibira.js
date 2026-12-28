// Shared by the Hibira chat templates: calls to Hibira's HTTP API, signed
// with your app secret like any Pusher server library does. body_md5 is the
// body checksum that API requires; the HMAC-SHA256 signature is what proves
// the request came from you.

import { createHash, createHmac } from 'node:crypto';

export async function hibira(config, method, path, { query = {}, body } = {}) {
  const fullPath = `/apps/${config.appId}${path}`;
  const payload = body === undefined ? '' : JSON.stringify(body);
  const params = {
    ...query,
    auth_key: config.key,
    auth_timestamp: String(Math.floor(Date.now() / 1000)),
    auth_version: '1.0',
  };
  if (payload) params.body_md5 = createHash('md5').update(payload).digest('hex');
  const names = Object.keys(params).sort();
  const signature = createHmac('sha256', config.secret)
    .update(`${method}\n${fullPath}\n${names.map((k) => `${k}=${params[k]}`).join('&')}`)
    .digest('hex');
  const search = new URLSearchParams(names.map((k) => [k, params[k]]));
  search.set('auth_signature', signature);
  const base = /^https?:\/\//.test(config.host) ? config.host : `https://${config.host}`;
  let res;
  try {
    res = await fetch(`${base}${fullPath}?${search}`, {
      method,
      body: payload || undefined,
      headers: payload ? { 'content-type': 'application/json' } : {},
    });
  } catch {
    return { ok: false, status: 502, data: { error: 'Hibira could not be reached' } };
  }
  let data = {};
  try {
    data = await res.json();
  } catch { /* an empty or non-JSON answer */ }
  return { ok: res.ok, status: res.status, data };
}

// events: [{ channel, name, data }], up to 10 per call.
export function publish(config, events) {
  return hibira(config, 'POST', '/batch_events', {
    body: { batch: events.map((e) => ({ channel: e.channel, name: e.name, data: JSON.stringify(e.data) })) },
  });
}

// Whether pages on this origin may connect: an app has a list of allowed
// origins. Asks the way a browser would and reads the first answer.
export async function originAllowed(config, origin) {
  const base = /^https?:\/\//.test(config.host) ? config.host : `https://${config.host}`;
  const res = await fetch(`${base}/app/${config.key}?protocol=7&client=js&version=8.6.0`, { headers: { upgrade: 'websocket', origin } });
  const socket = res.webSocket;
  if (!socket) return true;
  const first = new Promise((resolve) => {
    socket.addEventListener('message', (e) => resolve(e.data));
    socket.addEventListener('close', () => resolve('{}'));
    setTimeout(() => resolve('{}'), 4000);
  });
  socket.accept();
  const { event, data } = JSON.parse(await first);
  socket.close();
  const error = event === 'pusher:error' && (typeof data === 'string' ? JSON.parse(data) : data);
  return !(error && /origin/i.test(error.message));
}
