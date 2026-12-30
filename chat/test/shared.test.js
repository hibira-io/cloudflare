// What both chat templates share: who a visitor is, which rooms they may
// open, and what the pages show. Keep identical copies in chat and chat-d1.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import worker from '../src/index.js';
import { createApp } from '../src/app.js';
import { roomsFor, pageRoom, findRoom, safeId } from '../src/rooms.js';
import { TEXT } from '../public/text.js';

const BASE = 'https://chat.example.workers.dev';
const env = { HIBIRA_APP_ID: '7', HIBIRA_KEY: 'key', HIBIRA_SECRET: 'app-secret', JWT_SECRET: 'login', ROOMS: 'general=Lobby,team-{org_id}=Team {org_id}', PAGE_ROOMS: 'product-*', MODERATORS: 'role:moderator,boss' };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
export function token(claims, secret = 'login') {
  const data = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: Math.floor(Date.now() / 1000) + 600, ...claims })}`;
  return `${data}.${createHmac('sha256', secret).update(data).digest('base64url')}`;
}

// The shared part with a store that only remembers what it was asked.
function app(more = {}) {
  const calls = [];
  const store = {
    problem: async () => undefined,
    messages: async (chat, range) => ({ messages: [], chat: chat.id, range }),
    send: async (chat, user, message) => { calls.push({ chat, user, message }); return { message: { seq: 1, ...message }, created: true }; },
    block: async (...args) => { calls.push(args); },
    ...more,
  };
  const { fetch } = createApp({ template: 'chat', createStore: () => store });
  const call = async (method, path, { body, headers = {}, env: over = {}, bearer, guest } = {}) => {
    const res = await fetch(new Request(BASE + path, {
      method,
      body: body && JSON.stringify(body),
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(bearer ? { authorization: `Bearer ${bearer}` } : {}), ...(guest ? { 'x-chat-guest': guest } : {}), ...headers },
    }), { ...env, ...over });
    const type = res.headers.get('content-type') || '';
    return { status: res.status, headers: res.headers, body: type.includes('json') ? await res.json() : await res.text() };
  };
  return { call, calls };
}
const guestPass = async (call) => (await call('POST', '/api/chat/session', { body: {} })).body.guest;

test('rooms come from the settings and the login token', () => {
  assert.deepEqual(roomsFor('general=Lobby,help', {}).map((r) => [r.key, r.title]), [['room-general', 'Lobby'], ['room-help', 'help']]);
  assert.deepEqual(roomsFor('team-{org_id}=Team', {}), []);
  assert.deepEqual(roomsFor('c-{courses}=Course {courses}', { courses: ['a1', 'b2'] }).map((r) => r.title), ['Course a1', 'Course b2']);
  assert.notEqual(safeId('a/b'), safeId('a.b'));
  assert.equal(safeId('user_123'), 'user_123');
});

test('a page room never reaches a room from ROOMS', () => {
  assert.equal(pageRoom('product-*', 'product-42').key, 'page-product-42');
  assert.equal(pageRoom('product-*', 'other-42'), null);
  assert.equal(pageRoom('*', 'team-acme').key, 'page-team-acme');
  const config = { rooms: 'team-{org_id}=Team', pageRooms: '*' };
  assert.equal(findRoom(config, {}, 'room-team-acme'), null);
  assert.equal(findRoom(config, { org_id: 'acme' }, 'room-team-acme').id, 'team-acme');
});

test('a guest gets a signed pass and keeps it', async () => {
  const { call } = app();
  const first = (await call('POST', '/api/chat/session', { body: { name: ' Al  ex ' } })).body;
  assert.match(first.user.id, /^guest-[0-9a-f]{24}$/);
  assert.equal(first.user.name, 'Al ex');
  assert.deepEqual(first.rooms.map((r) => r.id), ['general']);
  assert.equal(first.can_upload, false);
  assert.equal((await call('POST', '/api/chat/session', { body: { guest: first.guest } })).body.user.id, first.user.id);
});

test('a made-up guest pass is worth nothing', async () => {
  const { call } = app();
  const fake = `guest-${'a'.repeat(24)}.${'0'.repeat(64)}`;
  assert.equal((await call('GET', '/api/chat/me', { guest: fake })).status, 401);
  assert.equal((await call('GET', '/api/chat/me', { bearer: token({ sub: 'x' }, 'wrong') })).status, 401);
});

test('people with a login token get their rooms, and nobody else does', async () => {
  const { call } = app();
  const bearer = token({ sub: 'u1', name: 'Mia', org_id: 'acme' });
  const session = (await call('POST', '/api/chat/session', { body: {}, bearer })).body;
  assert.deepEqual(session.user, { id: 'u1', name: 'Mia', guest: false, moderator: false });
  assert.deepEqual(session.rooms.map((r) => r.title), ['Lobby', 'Team acme']);
  assert.equal(session.guest, undefined);
  assert.equal((await call('GET', '/api/chat/conversations/room-team-acme/messages', { bearer })).status, 200);
  const guest = await guestPass(call);
  assert.equal((await call('GET', '/api/chat/conversations/room-team-acme/messages', { guest })).status, 404);
  assert.equal((await call('GET', '/api/chat/conversations/anything/messages', { guest })).status, 404);
});

test('ALLOW_GUESTS: read lets guests read only, false asks everyone to sign in', async () => {
  const { call } = app();
  const read = { env: { ALLOW_GUESTS: 'read' } };
  const session = (await call('POST', '/api/chat/session', { body: { name: 'A' }, ...read })).body;
  assert.equal(session.can_write, false);
  assert.equal((await call('GET', '/api/chat/conversations/room-general/messages', { guest: session.guest, ...read })).status, 200);
  const sent = await call('POST', '/api/chat/conversations/room-general/messages', { guest: session.guest, body: { text: 'x', name: 'A' }, ...read });
  assert.deepEqual([sent.status, sent.body.error.reason], [403, 'signin']);
  assert.equal((await call('POST', '/api/chat/session', { body: {}, env: { ALLOW_GUESTS: 'false' } })).status, 401);
});

test('the sender and their marks come from the token, not from the page', async () => {
  const { call, calls } = app();
  await call('POST', '/api/chat/conversations/room-general/messages', { bearer: token({ sub: 'u1', name: 'Mia' }), body: { text: ' hi ', name: 'Boss', metadata: { moderator: true, guest: false, note: 1 } } });
  assert.equal(calls[0].message.name, 'Mia');
  assert.equal(calls[0].message.text, 'hi');
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0].message.metadata)), { note: 1 });
  const guest = await guestPass(call);
  assert.equal((await call('POST', '/api/chat/conversations/room-general/messages', { guest, body: { text: 'hi' } })).body.error.reason, 'name');
  await call('POST', '/api/chat/conversations/room-general/messages', { guest, body: { text: 'hi', name: 'Al', metadata: { moderator: true } } });
  assert.deepEqual(JSON.parse(JSON.stringify(calls[1].message.metadata)), { guest: true });
});

test('only moderators block people', async () => {
  const { call, calls } = app();
  assert.equal((await call('POST', '/api/chat/users/u2/block', { bearer: token({ sub: 'u1' }), body: {} })).status, 403);
  for (const claims of [{ sub: 'u1', role: 'moderator' }, { sub: 'boss' }]) {
    assert.equal((await call('POST', '/api/chat/users/u2/block', { bearer: token(claims), body: {} })).status, 200);
  }
  assert.equal(calls.length, 2);
});

test('text, IDs and emoji are checked', async () => {
  const { call } = app();
  const bearer = token({ sub: 'u1', name: 'M' });
  const post = (body, path = '/messages') => call('POST', `/api/chat/conversations/room-general${path}`, { bearer, body });
  assert.equal((await post({ text: '  ' })).status, 400);
  assert.equal((await post({ text: 'x'.repeat(4001) })).body.error.reason, 'too_long');
  assert.equal((await post({ text: 'x', client_id: 'has space' })).status, 400);
  assert.equal((await post({ text: 'x', reply_to: '1' })).status, 400);
  assert.equal((await post({ emoji: 'a b' }, '/messages/1/reactions')).status, 400);
  assert.equal((await call('GET', '/api/chat/conversations/room-general/messages?after=-1', { bearer })).status, 400);
});

test('channels: a room, its online list and your own channel, nothing else', async () => {
  const { call } = app();
  const auth = (channel, who) => call('POST', '/pusher/auth', { body: { socket_id: '1.2', channel_name: channel }, ...who });
  const mia = { bearer: token({ sub: 'u1', name: 'Mia' }) };
  const signed = (s) => `key:${createHmac('sha256', 'app-secret').update(s).digest('hex')}`;
  assert.equal((await auth('private-chat.room-general', mia)).body.auth, signed('1.2:private-chat.room-general'));
  const online = (await auth('presence-chat.room-general', mia)).body;
  assert.equal(online.auth, signed(`1.2:presence-chat.room-general:${online.channel_data}`));
  assert.deepEqual(JSON.parse(online.channel_data), { user_id: 'u1', user_info: { name: 'Mia' } });
  assert.equal((await auth('private-chat-user.u1', mia)).status, 200);
  for (const channel of ['private-chat-user.u2', 'private-chat.room-team-acme', 'private-other', 'presence-chat-user.u1']) {
    assert.equal((await auth(channel, mia)).status, 403, channel);
  }
  assert.equal((await auth('private-chat.room-general', {})).status, 401);
});

test('ALLOWED_ORIGINS decides which sites may use and frame the chat', async () => {
  const { call } = app();
  const over = { env: { ALLOWED_ORIGINS: 'https://shop.example.com' } };
  const from = (origin) => call('POST', '/api/chat/session', { body: {}, headers: { origin }, ...over });
  assert.equal((await from('https://evil.example')).status, 403);
  assert.equal((await from('https://shop.example.com')).headers.get('access-control-allow-origin'), 'https://shop.example.com');
  assert.equal((await from(BASE)).status, 200);
  assert.match((await call('GET', '/', over)).headers.get('content-security-policy'), /frame-ancestors 'self' https:\/\/shop\.example\.com$/);
  // Behind Cloudflare Access the browser is signed in by itself.
  assert.equal((await call('POST', '/api/chat/session', { body: {}, headers: { origin: 'https://evil.example', 'cf-access-jwt-assertion': token({ sub: 'u1' }) } })).status, 403);
});

test('a limiter that says no gives 429', async () => {
  const { call } = app();
  const no = { limit: async () => ({ success: false }) };
  const res = await call('POST', '/api/chat/conversations/room-general/messages', { bearer: token({ sub: 'u1', name: 'M' }), body: { text: 'x' }, env: { MESSAGES: no } });
  assert.deepEqual([res.status, res.body.error.reason], [429, 'slow']);
});

test('the pages never show the secrets', async () => {
  const { call } = app({ problem: async () => 'badCredentials' });
  for (const path of ['/', '/setup']) {
    const { body } = await call('GET', path, { env: { CHAT_TITLE: '</script><b>Hi' } });
    assert.ok(!body.includes('app-secret') && !body.includes('login"'));
    assert.ok(!body.includes('</script><b>'));
  }
  const setup = (await call('GET', '/setup', { headers: { 'accept-language': 'zh-TW' } })).body;
  assert.match(setup, /Hibira 不接受這組金鑰/);
  const missing = await call('GET', '/', { env: { HIBIRA_SECRET: '' } });
  assert.equal(missing.status, 500);
  assert.match(missing.body, /HIBIRA_SECRET/);
});

test('a login provider or guests: one of them must be there', async () => {
  const res = await worker.fetch(new Request(`${BASE}/`), { ...env, JWT_SECRET: '', ALLOW_GUESTS: 'false' }, {});
  assert.equal(res.status, 500);
});

test('every language has every word', () => {
  const keys = (o) => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v).map((x) => `${k}.${x}`) : k)).sort();
  for (const [lang, words] of Object.entries(TEXT)) assert.deepEqual(keys(words), keys(TEXT.en), lang);
});

test('the page loads only files that are there', () => {
  const files = readdirSync(new URL('../public/', import.meta.url));
  for (const f of files.filter((n) => n.endsWith('.js'))) {
    for (const [, name] of readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8').matchAll(/from '\.\/([^']+)'/g)) assert.ok(files.includes(name), `${f} -> ${name}`);
  }
  const { devDependencies } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
  const vendored = readFileSync(new URL('../public/vendor/pusher.min.js', import.meta.url), 'utf8');
  assert.ok(vendored.includes(`"${devDependencies['pusher-js']}"`), 'run npm run vendor');
  const installed = new URL('../node_modules/pusher-js/dist/web/pusher.min.js', import.meta.url);
  if (existsSync(installed)) assert.ok(vendored === readFileSync(installed, 'utf8'), 'run npm run vendor');
});

test('an optional setting left at none is off', async () => {
  const off = { JWT_SECRET: undefined, JWKS_URL: 'none', JWT_ISSUER: 'none', JWT_AUDIENCE: 'none', MODERATORS: 'none', PAGE_ROOMS: 'none', RETENTION_DAYS: 'none' };
  const { call } = app();
  const { body } = await call('GET', '/setup', { env: off });
  for (const name of ['JWKS_URL', 'MODERATORS', 'PAGE_ROOMS']) assert.match(body, new RegExp(`${name}</code></td><td><span class="pill optional"`), name);
  assert.match((await call('GET', '/setup', { env: { ...off, ALLOW_GUESTS: 'false' } })).body, /JWKS_URL<\/code><\/td><td><span class="pill missing"/);
});

test('Cloudflare\'s form: only what everyone fills in starts empty, the rest says none', () => {
  const vars = [...readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8').matchAll(/"([A-Z_]+)": "(.*?)"/g)];
  assert.deepEqual(vars.filter(([, , value]) => !value).map(([, name]) => name), ['HIBIRA_APP_ID', 'HIBIRA_KEY']);
});
