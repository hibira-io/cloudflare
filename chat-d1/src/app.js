// Shared by the Hibira chat templates: everything but where messages are
// kept, which is the store each template passes in (src/index.js).
//
//   GET  /             the chat page (also what embed.js shows in your site)
//   GET  /setup        which settings are in place, and the embed code
//   POST /pusher/auth  lets a visitor join the live channels they may join
//   /api/chat/...      sessions, history, sending, edits, deletes, reactions
//
// The routes follow Hibira's chat specification
// (https://github.com/hibira-io/chat-ui/tree/main/spec), so other clients can
// use them too.

import { cors, hmac, isOn, json, readForm, settings as cleanSettings } from './auth.js';
import { hibira, originAllowed as mayConnect, publish } from './hibira.js';
import { chatPage } from './html.js';
import { statusPage } from './page.js';
import { findRoom, pageRoom, roomsFor } from './rooms.js';
import { guestName, newGuestPass, profile, readConfig, visitor } from './visitor.js';

export const MAX_TEXT = 4000;
const BASE = '/api/chat';

export class ChatError extends Error {
  // reason is what the page explains in the visitor's language.
  constructor(status, code, message, reason) {
    super(message);
    Object.assign(this, { status, code, reason });
  }
}

export const notFound = () => new ChatError(404, 'not_found', 'Conversation not found.', 'room');
export const forbidden = (message = 'Not allowed.') => new ChatError(403, 'forbidden', message);
export const invalid = (message, reason) => new ChatError(400, 'invalid', message, reason);

export function createApp({ template, createStore, settings }) {
  return {
    async fetch(request, vars, ctx) {
      const env = cleanSettings(vars);
      const config = readConfig(env);
      const store = createStore(config, env, ctx);
      const url = new URL(request.url);
      const path = url.pathname.replace(/\/+$/, '') || '/';
      if (request.method === 'GET' && (path === '/setup' || (path === '/' && !config.ok))) {
        return setupPage(request, env, config, store, { template, settings });
      }
      if (request.method === 'GET' && path === '/') return chatPage(config);

      const headers = corsHeaders(request, config);
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
      try {
        if (path !== '/pusher/auth' && !path.startsWith(`${BASE}/`)) throw new ChatError(404, 'not_found', 'No such page.');
        if (!config.ok) throw new ChatError(500, 'error', `Set ${config.missing.join(' and ')} on this Worker.`, 'setup');
        if (!originAllowed(request, url, config)) throw new ChatError(403, 'forbidden', 'This site is not in ALLOWED_ORIGINS.');
        await limit(env.VISITORS, request.headers.get('CF-Connecting-IP') || 'local');
        const context = { request, env, config, store, url };
        const res = path === '/pusher/auth' ? await channelAuth(context) : await api(context, path.slice(BASE.length));
        if (res === undefined) return new Response(null, { status: 204, headers });
        const [status, body] = Array.isArray(res) ? res : [200, res];
        return json(status, body, headers);
      } catch (err) {
        if (!(err instanceof ChatError)) {
          console.error(err);
          err = new ChatError(500, 'error', 'Something went wrong.', 'unavailable');
        }
        const { status, code, message, reason } = err;
        return json(status, { error: { code, message, ...(reason ? { reason } : {}) } }, { ...headers, ...(status === 429 ? { 'retry-after': '10' } : {}) });
      }
    },
  };
}

async function api(context, path) {
  const { request, env, config, store, url } = context;
  const { method } = request;
  if (path === '/session' && method === 'POST') return session(context);

  const user = await visitor(request, config);
  if (!user.ok) throw new ChatError(user.status, 'unauthenticated', user.error, 'signin');
  if (path === '/me' && method === 'GET') {
    return { user: { id: user.id, name: user.name, avatar_url: user.picture || null }, user_channel: `private-chat-user.${user.id}` };
  }
  const canWrite = async () => {
    if (!user.canWrite) throw new ChatError(403, 'forbidden', 'Sign in to write here.', 'signin');
    await limit(env.MESSAGES, user.id);
  };

  const block = path.match(/^\/users\/([^/]+)\/block$/);
  if (block && (method === 'POST' || method === 'DELETE')) {
    if (!user.moderator) throw forbidden('Moderators only.');
    const id = decode(block[1]);
    if (!id || id === user.id) throw invalid('Pick another user.');
    await store.block(id, method === 'POST', user);
    return { user_id: id, blocked: method === 'POST' };
  }

  const m = path.match(/^\/conversations\/([^/]+)(\/.*)?$/);
  const chat = m && await openChat(context, user, decode(m[1]));
  if (!chat) {
    const res = !m && store.route ? await store.route({ ...context, user, path, method, body: () => readBody(request) }) : null;
    if (res !== null) return res;
    throw notFound();
  }
  const rest = m[2] || '';

  if (rest === '/messages' && method === 'GET') {
    const num = (k, max) => {
      const v = url.searchParams.get(k);
      if (v === null || v === '') return undefined;
      if (!/^\d{1,16}$/.test(v)) throw invalid(`${k} must be a non-negative integer.`);
      return Math.min(Number(v), max);
    };
    const big = Number.MAX_SAFE_INTEGER;
    return store.messages(chat, { after: num('after', big), sinceRev: num('since_rev', big), before: num('before', big), limit: Math.max(num('limit', 100) ?? 50, 1) });
  }
  if (rest === '/messages' && method === 'POST') {
    await canWrite();
    return send(context, user, chat, await readBody(request));
  }
  if (rest === '/typing' && method === 'POST') {
    await canWrite();
    await publish(config, [{ channel: `private-chat.${chat.id}`, name: 'typing', data: { from: user.id } }]);
    return undefined;
  }
  if (rest === '/files' && method === 'POST' && store.upload) {
    await canWrite();
    return [201, await store.upload(chat, user, await readBody(request))];
  }
  const one = rest.match(/^\/messages\/(\d{1,15})(\/reactions)?$/);
  if (one) {
    const seq = Number(one[1]);
    await canWrite();
    if (one[2] && (method === 'POST' || method === 'DELETE')) {
      const emoji = method === 'POST' ? (await readBody(request)).emoji : url.searchParams.get('emoji');
      if (typeof emoji !== 'string' || !emoji || /\s/.test(emoji) || emoji.length > 32) throw invalid('emoji must be 1 to 32 characters without spaces.');
      return { message: await store.react(chat, user, seq, emoji, method === 'POST') };
    }
    if (!one[2] && method === 'PATCH') {
      return { message: await store.edit(chat, user, seq, readText((await readBody(request)).text)) };
    }
    if (!one[2] && method === 'DELETE') return { message: await store.remove(chat, user, seq) };
  }
  const res = store.route ? await store.route({ ...context, user, chat, path: rest, method, body: () => readBody(request) }) : null;
  if (res === null) throw notFound();
  return res;
}

// A room from ROOMS or PAGE_ROOMS, or a conversation the store says the user
// is in. Anything else doesn't exist, as far as the visitor can tell.
async function openChat({ config, store }, user, id) {
  const room = findRoom(config, user.claims, id);
  if (room) return { id: room.key, title: room.title, room: true, role: user.moderator ? 'admin' : 'member' };
  return store.access ? store.access(user, id) : null;
}

async function send({ store }, user, chat, body) {
  const files = store.upload && Array.isArray(body.files) ? body.files.slice(0, 10) : [];
  const text = readText(body.text, files.length > 0);
  const who = user.guest ? { ...user, name: guestName(body.name) } : user;
  if (!who.name) throw invalid('Enter a name first.', 'name');
  const clientId = body.client_id === undefined || body.client_id === null ? null : String(body.client_id);
  if (clientId !== null && !/^[\x21-\x7e]{1,64}$/.test(clientId)) throw invalid('client_id must be 1 to 64 characters.');
  const replyTo = body.reply_to ?? null;
  if (replyTo !== null && !(Number.isInteger(replyTo) && replyTo > 0)) throw invalid('reply_to is the seq of a message.');
  // The sender's name and marks come from the token or the guest pass. A page
  // can't claim to be a moderator.
  const own = body.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata) ? body.metadata : {};
  if (JSON.stringify(own).length > 3000) throw invalid('metadata is too large.');
  const { name, picture, guest, moderator } = profile(who);
  const metadata = { ...own, picture, guest, moderator };
  const { message, created } = await store.send(chat, user, { name, text, metadata, clientId, replyTo, files });
  return [created ? 201 : 200, { message }];
}

function readText(value, optional = false) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text && !optional) throw invalid('text is required.');
  if ([...text].length > MAX_TEXT) throw invalid(`text is at most ${MAX_TEXT} characters.`, 'too_long');
  return text;
}

async function session({ request, config, store }) {
  const body = await readBody(request);
  const form = new Map([['guest', String(body.guest || '')], ['name', String(body.name || '')]]);
  let user = await visitor(request, config, form);
  if (user.newGuest) {
    form.set('guest', await newGuestPass(config));
    user = await visitor(new Request(request.url), config, form);
  }
  if (!user.ok) throw new ChatError(user.status, 'unauthenticated', user.error, 'signin');

  const rooms = roomsFor(config.rooms, user.claims);
  const wanted = String(body.room || '');
  const listed = rooms.some((r) => r.id === wanted);
  const extra = wanted && !listed ? pageRoom(config.pageRooms, wanted) : null;
  if (wanted && !listed && !extra) throw notFound();
  return {
    user: { id: user.id, name: user.name, guest: Boolean(user.guest), moderator: Boolean(user.moderator) },
    guest: user.pass,
    can_write: user.canWrite,
    can_upload: Boolean(store.upload && !user.guest),
    rooms: (extra ? [extra] : rooms).map((r) => ({ id: r.id, key: r.key, title: r.title, keep_days: store.keepDays?.(r.id) || undefined })),
  };
}

async function channelAuth({ request, config, store }) {
  const form = await readForm(request);
  const socketId = form.get('socket_id') || '';
  if (!/^\d+\.\d+$/.test(socketId)) throw invalid('bad socket_id');
  const user = await visitor(request, config, form);
  if (!user.ok) throw new ChatError(user.status, 'unauthenticated', user.error, 'signin');

  const channel = form.get('channel_name') || '';
  const own = channel === `private-chat-user.${user.id}` && !user.guest;
  const m = channel.match(/^(private|presence)-chat\.([A-Za-z0-9_-]+)$/);
  if (!own && !(m && await openChat({ config, store }, user, m[2]))) throw forbidden('Channel not allowed.');
  if (own || m[1] === 'private') {
    return { auth: `${config.key}:${await hmac(config.secret, `${socketId}:${channel}`)}` };
  }
  const channelData = JSON.stringify({ user_id: user.id, user_info: profile(user) });
  return { auth: `${config.key}:${await hmac(config.secret, `${socketId}:${channel}:${channelData}`)}`, channel_data: channelData };
}

async function setupPage(request, env, config, store, { template, settings }) {
  const { origin } = new URL(request.url);
  let problem;
  if (config.appId && config.key && config.secret) {
    try {
      await limit(env.VISITORS, request.headers.get('CF-Connecting-IP') || 'local');
      problem = await store.problem();
      if (!problem && !await mayConnect(config, origin)) problem = 'originBlocked';
    } catch {
      problem = 'unreachable';
    }
  }
  return statusPage(request, {
    template,
    problem,
    status: config.ok ? 200 : 500,
    snippet: `<script src="${origin}/embed.js" async></script>`,
    settings: [
      { name: 'HIBIRA_APP_ID', set: Boolean(config.appId), required: true },
      { name: 'HIBIRA_KEY', set: Boolean(config.key), required: true },
      { name: 'HIBIRA_SECRET', set: Boolean(config.secret), required: true },
      ...(settings?.(env) || []),
      { name: 'ROOMS', set: Boolean(env.ROOMS), required: false },
      { name: 'ALLOW_GUESTS', set: config.guestMode !== 'off', required: false },
      { name: 'JWKS_URL', set: Boolean(config.jwksUrl), required: config.guestMode !== 'write' && !config.jwtSecret },
      { name: 'JWT_SECRET', set: Boolean(config.jwtSecret), required: false },
      { name: 'MODERATORS', set: config.moderators.length > 0, required: false },
      { name: 'PAGE_ROOMS', set: Boolean(config.pageRooms), required: false },
    ],
    endpoints: ['GET /', 'GET /embed.js'],
  });
}

// Checks the app ID, key and secret with a harmless read.
export async function credentialsProblem(config) {
  const res = await hibira(config, 'GET', '/channels');
  return res.ok ? undefined : res.status >= 500 ? 'unreachable' : 'badCredentials';
}

function corsHeaders(request, config) {
  const headers = cors(request, config);
  if (headers['Access-Control-Allow-Origin']) {
    headers['Access-Control-Allow-Methods'] = 'GET, POST, PATCH, DELETE, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Authorization, Content-Type, X-Chat-Guest';
  }
  return headers;
}

// The chat page itself always may. Behind Cloudflare Access the browser signs
// a visitor in by itself, so there "*" isn't enough: name the site.
function originAllowed(request, url, config) {
  const origin = request.headers.get('Origin');
  if (!origin || origin === url.origin || config.origins.includes(origin)) return true;
  return config.origins.includes('*') && !request.headers.has('Cf-Access-Jwt-Assertion');
}

async function limit(limiter, key) {
  if (!limiter) return;
  const { success } = await limiter.limit({ key });
  if (!success) throw new ChatError(429, 'rate_limited', 'Too many requests, slow down.', 'slow');
}

async function readBody(request) {
  let body;
  try {
    body = await request.json();
  } catch { /* handled below */ }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid('Send a JSON object.');
  return body;
}

function decode(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return '';
  }
}

export { isOn };
