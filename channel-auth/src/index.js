// Cloudflare Worker: the auth endpoint for Hibira private and presence
// channels, and for user sign-in (pusher-js signin()).
//
// Your site keeps its own login (Clerk, Auth0, Supabase, Firebase or any
// provider that issues JWTs). The browser sends that token with the auth
// request; the Worker checks it, matches the channel against your rules and
// signs the subscription with your app secret, which never leaves Cloudflare.
//
// Settings are Worker variables (see wrangler.jsonc). HIBIRA_SECRET, and
// JWT_SECRET when you use one, are secrets.

import { CHANNEL_CHARS, channelSafe, claim, cors, escape, hmac, identify, isOn, json, list, originAllowed, pickInfo, readForm, text } from './auth.js';

export { hmac, verifyJwt, channelSafe, clearJwksCache } from './auth.js';

export default {
  async fetch(request, env) {
    const config = readConfig(env);
    const headers = cors(request, config);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });

    const url = new URL(request.url);
    const kind = route(url.pathname);
    if (!kind) return text(404, 'Hibira auth endpoint: POST /pusher/auth or /pusher/user-auth\n', headers);
    if (request.method !== 'POST') return json(405, { error: 'POST only' }, headers);
    if (!config.ok) return json(500, { error: `set ${config.missing.join(' and ')} on this Worker` }, headers);
    if (!originAllowed(request, config)) return json(403, { error: 'origin not allowed' }, headers);

    const form = await readForm(request);
    const socketId = form.get('socket_id') || '';
    if (!/^\d+\.\d+$/.test(socketId)) return json(400, { error: 'bad socket_id' }, headers);

    const identity = await identify(request, form, config);
    if (!identity.ok) return json(identity.status, { error: identity.error }, headers);

    if (kind === 'user') {
      const userData = JSON.stringify(userRecord(identity, config));
      const signature = await hmac(config.secret, `${socketId}::user::${userData}`);
      return json(200, { auth: `${config.key}:${signature}`, user_data: userData }, headers);
    }

    const channel = form.get('channel_name') || '';
    if (!CHANNEL_CHARS.test(channel)) return json(400, { error: 'bad channel_name' }, headers);
    if (!/^(private|presence)-/.test(channel) || channel.startsWith('private-encrypted-')) {
      return json(403, { error: 'only private- and presence- channels are signed here' }, headers);
    }
    if (!channelAllowed(channel, identity.claims, config)) return json(403, { error: 'channel not allowed' }, headers);

    if (channel.startsWith('presence-')) {
      const channelData = JSON.stringify(presenceMember(identity, config));
      const signature = await hmac(config.secret, `${socketId}:${channel}:${channelData}`);
      return json(200, { auth: `${config.key}:${signature}`, channel_data: channelData }, headers);
    }
    const signature = await hmac(config.secret, `${socketId}:${channel}`);
    return json(200, { auth: `${config.key}:${signature}` }, headers);
  },
};

export function readConfig(env) {
  const missing = ['HIBIRA_KEY', 'HIBIRA_SECRET'].filter((k) => !env[k]);
  const guests = isOn(env.ALLOW_GUESTS);
  if (!env.JWKS_URL && !env.JWT_SECRET && !guests) missing.push('JWKS_URL or JWT_SECRET (or ALLOW_GUESTS)');
  return {
    ok: missing.length === 0,
    missing,
    key: env.HIBIRA_KEY,
    secret: env.HIBIRA_SECRET,
    jwksUrl: env.JWKS_URL || '',
    jwtSecret: env.JWT_SECRET || '',
    issuer: env.JWT_ISSUER || '',
    audience: env.JWT_AUDIENCE || '',
    idClaim: env.USER_ID_CLAIM || 'sub',
    infoClaims: list(env.USER_INFO ?? 'name,picture'),
    rules: list(env.CHANNELS ?? 'private-user-{id},presence-*'),
    guests,
    origins: list(env.ALLOWED_ORIGINS ?? '*'),
  };
}

export function channelAllowed(channel, claims, config) {
  return config.rules.some((rule) => {
    const re = ruleToRegExp(rule, claims, config);
    return re ? re.test(channel) : false;
  });
}

function route(pathname) {
  const p = pathname.replace(/\/+$/, '');
  if (p.endsWith('/user-auth')) return 'user';
  if (p.endsWith('/auth')) return 'channel';
  return null;
}

function presenceMember(identity, config) {
  const info = pickInfo(identity, config);
  return info ? { user_id: identity.id, user_info: info } : { user_id: identity.id };
}

function userRecord(identity, config) {
  const info = pickInfo(identity, config);
  return info ? { id: identity.id, user_info: info } : { id: identity.id };
}

// Characters a channel name can't hold become _, so Auth0's auth0|abc is
// private-user-auth0_abc.
function ruleToRegExp(rule, claims) {
  let missing = false;
  const source = rule.split(/(\{[A-Za-z0-9_.:-]+\}|\*)/).map((part) => {
    if (part === '*') return '[A-Za-z0-9_\\-=@,.;]*';
    const m = part.match(/^\{(.+)\}$/);
    if (!m) return escape(part);
    const value = claim(claims, m[1]);
    if (value === undefined || value === null || value === '' || typeof value === 'object') {
      missing = true;
      return '';
    }
    return escape(channelSafe(value));
  }).join('');
  return missing ? null : new RegExp(`^${source}$`);
}
