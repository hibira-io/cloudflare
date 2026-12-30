import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker, { hmac, clearJwksCache } from '../src/index.js';

const enc = new TextEncoder();
const b64url = (bytes) => Buffer.from(bytes).toString('base64url');
const KEY = '278d425bdf160c739803';
const SECRET = '7ad3773142a6692b25b8';

async function rsaKeys(kid = 'k1') {
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true, ['sign', 'verify'],
  );
  const pub = await crypto.subtle.exportKey('jwk', pair.publicKey);
  return { kid, privateKey: pair.privateKey, jwk: { ...pub, kid, use: 'sig' } };
}

async function ecKeys(kid = 'e1') {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pub = await crypto.subtle.exportKey('jwk', pair.publicKey);
  return { kid, privateKey: pair.privateKey, jwk: { ...pub, kid } };
}

async function sign(alg, key, payload) {
  const head = b64url(enc.encode(JSON.stringify({ alg, typ: 'JWT', kid: key.kid })));
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const data = enc.encode(`${head}.${body}`);
  let sig;
  if (alg === 'HS256') {
    const k = await crypto.subtle.importKey('raw', enc.encode(key.secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    sig = await crypto.subtle.sign('HMAC', k, data);
  } else if (alg === 'RS256') {
    sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key.privateKey, data);
  } else {
    sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key.privateKey, data);
  }
  return `${head}.${body}.${b64url(new Uint8Array(sig))}`;
}

const exp = () => Math.floor(Date.now() / 1000) + 3600;

function post(path, fields, { token, origin } = {}) {
  const headers = { 'content-type': 'application/x-www-form-urlencoded' };
  if (token) headers.authorization = `Bearer ${token}`;
  if (origin) headers.origin = origin;
  return new Request(`https://auth.example.com${path}`, { method: 'POST', headers, body: new URLSearchParams(fields) });
}

let jwksBody;
let jwksFetches = 0;
beforeEach(() => {
  clearJwksCache();
  jwksFetches = 0;
  globalThis.fetch = async (url) => {
    jwksFetches++;
    assert.equal(String(url), 'https://login.example.com/.well-known/jwks.json');
    return new Response(JSON.stringify(jwksBody), { headers: { 'content-type': 'application/json' } });
  };
});

const jwksEnv = { HIBIRA_KEY: KEY, HIBIRA_SECRET: SECRET, JWKS_URL: 'https://login.example.com/.well-known/jwks.json' };

test('signs like the Pusher reference implementation', async () => {
  assert.equal(
    await hmac(SECRET, '1234.1234:private-foobar'),
    '58df8b0c36d6982b82c3ecf6b4662e34fe8c25bba48f5369f135bf843651c3a4',
  );
});

test('private channel for the signed-in user with an RS256 token', async () => {
  const key = await rsaKeys();
  jwksBody = { keys: [key.jwk] };
  const token = await sign('RS256', key, { sub: 'user_42', exp: exp() });
  const res = await worker.fetch(post('/pusher/auth', { socket_id: '1234.1234', channel_name: 'private-user-user_42' }, { token }), jwksEnv);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.auth, `${KEY}:${await hmac(SECRET, '1234.1234:private-user-user_42')}`);
});

test("another user's private channel is refused", async () => {
  const key = await rsaKeys();
  jwksBody = { keys: [key.jwk] };
  const token = await sign('RS256', key, { sub: 'user_42', exp: exp() });
  const res = await worker.fetch(post('/pusher/auth', { socket_id: '1.2', channel_name: 'private-user-user_7' }, { token }), jwksEnv);
  assert.equal(res.status, 403);
});

test('presence channel carries the chosen claims as user_info', async () => {
  const key = await ecKeys();
  jwksBody = { keys: [key.jwk] };
  const token = await sign('ES256', key, { sub: 'u1', name: 'Mei', picture: 'https://x/p.png', email: 'm@example.com', exp: exp() });
  const res = await worker.fetch(post('/pusher/auth', { socket_id: '1.2', channel_name: 'presence-room-a' }, { token }), jwksEnv);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(JSON.parse(body.channel_data), { user_id: 'u1', user_info: { name: 'Mei', picture: 'https://x/p.png' } });
  assert.equal(body.auth, `${KEY}:${await hmac(SECRET, `1.2:presence-room-a:${body.channel_data}`)}`);
});

test('user sign-in returns signed user_data', async () => {
  const token = await sign('HS256', { secret: 'shh', kid: undefined }, { sub: 'abc', name: 'Ann', exp: exp() });
  const env = { HIBIRA_KEY: KEY, HIBIRA_SECRET: SECRET, JWT_SECRET: 'shh' };
  const res = await worker.fetch(post('/pusher/user-auth', { socket_id: '9.9' }, { token }), env);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(JSON.parse(body.user_data), { id: 'abc', user_info: { name: 'Ann' } });
  assert.equal(body.auth, `${KEY}:${await hmac(SECRET, `9.9::user::${body.user_data}`)}`);
});

test('rules can use other claims', async () => {
  const token = await sign('HS256', { secret: 'shh' }, { sub: 'abc', org_id: 'acme', exp: exp() });
  const env = { HIBIRA_KEY: KEY, HIBIRA_SECRET: SECRET, JWT_SECRET: 'shh', CHANNELS: 'private-org-{org_id}-*' };
  const ok = await worker.fetch(post('/pusher/auth', { socket_id: '1.2', channel_name: 'private-org-acme-orders' }, { token }), env);
  assert.equal(ok.status, 200);
  const other = await worker.fetch(post('/pusher/auth', { socket_id: '1.2', channel_name: 'private-org-globex-orders' }, { token }), env);
  assert.equal(other.status, 403);
});

test('expired, tampered and wrong-issuer tokens are refused', async () => {
  const env = { HIBIRA_KEY: KEY, HIBIRA_SECRET: SECRET, JWT_SECRET: 'shh', JWT_ISSUER: 'https://login.example.com' };
  const req = (token) => worker.fetch(post('/pusher/auth', { socket_id: '1.2', channel_name: 'private-user-abc' }, { token }), env);
  const expired = await sign('HS256', { secret: 'shh' }, { sub: 'abc', iss: 'https://login.example.com', exp: 1000 });
  assert.equal((await req(expired)).status, 401);
  const wrongIss = await sign('HS256', { secret: 'shh' }, { sub: 'abc', iss: 'https://evil.example.com', exp: exp() });
  assert.equal((await req(wrongIss)).status, 401);
  const good = await sign('HS256', { secret: 'shh' }, { sub: 'abc', iss: 'https://login.example.com', exp: exp() });
  const [h, , s] = good.split('.');
  const forged = `${h}.${b64url(enc.encode(JSON.stringify({ sub: 'abc', iss: 'https://login.example.com', exp: exp() + 1 })))}.${s}`;
  assert.equal((await req(forged)).status, 401);
  assert.equal((await req(good)).status, 200);
});

test('alg none and HS256 against a JWKS setup are refused', async () => {
  const none = `${b64url(enc.encode('{"alg":"none"}'))}.${b64url(enc.encode(JSON.stringify({ sub: 'a', exp: exp() })))}.`;
  const res = await worker.fetch(post('/pusher/auth', { socket_id: '1.2', channel_name: 'private-user-a' }, { token: none }), jwksEnv);
  assert.equal(res.status, 401);
  const hs = await sign('HS256', { secret: 'anything' }, { sub: 'a', exp: exp() });
  const res2 = await worker.fetch(post('/pusher/auth', { socket_id: '1.2', channel_name: 'private-user-a' }, { token: hs }), jwksEnv);
  assert.equal(res2.status, 401);
});

test('JWKS is cached and refetched for a new key', async () => {
  const k1 = await rsaKeys('k1');
  const k2 = await rsaKeys('k2');
  jwksBody = { keys: [k1.jwk] };
  const call = async (key) => worker.fetch(post('/pusher/auth', { socket_id: '1.2', channel_name: 'private-user-a' }, { token: await sign('RS256', key, { sub: 'a', exp: exp() }) }), jwksEnv);
  assert.equal((await call(k1)).status, 200);
  assert.equal((await call(k1)).status, 200);
  assert.equal(jwksFetches, 1);
  jwksBody = { keys: [k1.jwk, k2.jwk] };
  assert.equal((await call(k2)).status, 200);
  assert.equal(jwksFetches, 2);
});

test('no token means 401 unless guests are allowed', async () => {
  const res = await worker.fetch(post('/pusher/auth', { socket_id: '1.2', channel_name: 'presence-room-a' }), jwksEnv);
  assert.equal(res.status, 401);
  const env = { HIBIRA_KEY: KEY, HIBIRA_SECRET: SECRET, ALLOW_GUESTS: 'true', CHANNELS: 'presence-room-*,private-user-{id}' };
  const guest = await worker.fetch(post('/pusher/auth', { socket_id: '1.2', channel_name: 'presence-room-a', user_id: 'p1', name: 'Kai' }), env);
  assert.equal(guest.status, 200);
  assert.deepEqual(JSON.parse((await guest.json()).channel_data), { user_id: 'guest-p1', user_info: { name: 'Kai' } });
  const steal = await worker.fetch(post('/pusher/auth', { socket_id: '1.2', channel_name: 'private-user-p1', user_id: 'p1' }), env);
  assert.equal(steal.status, 403);
});

test('origins outside ALLOWED_ORIGINS are refused', async () => {
  const env = { ...jwksEnv, ALLOWED_ORIGINS: 'https://shop.example.com' };
  const res = await worker.fetch(post('/pusher/auth', { socket_id: '1.2', channel_name: 'private-user-a' }, { origin: 'https://evil.example.com' }), env);
  assert.equal(res.status, 403);
  const pre = await worker.fetch(new Request('https://auth.example.com/pusher/auth', { method: 'OPTIONS', headers: { origin: 'https://shop.example.com' } }), env);
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('access-control-allow-origin'), 'https://shop.example.com');
  assert.match(pre.headers.get('access-control-allow-headers'), /Authorization/);
});

test('encrypted and public channels are not signed', async () => {
  const token = await sign('HS256', { secret: 'shh' }, { sub: 'a', exp: exp() });
  const env = { HIBIRA_KEY: KEY, HIBIRA_SECRET: SECRET, JWT_SECRET: 'shh', CHANNELS: '*' };
  for (const channel_name of ['private-encrypted-x', 'orders']) {
    const res = await worker.fetch(post('/pusher/auth', { socket_id: '1.2', channel_name }, { token }), env);
    assert.equal(res.status, 403);
  }
});

test('missing settings say what to set', async () => {
  const res = await worker.fetch(post('/pusher/auth', { socket_id: '1.2', channel_name: 'private-a' }), {});
  assert.equal(res.status, 500);
  assert.match((await res.json()).error, /HIBIRA_KEY and HIBIRA_SECRET/);
});

test('Auth0-style IDs and nested claims', async () => {
  const token = await sign('HS256', { secret: 'shh' }, { sub: 'auth0|abc', user_metadata: { full_name: 'Lin' }, exp: exp() });
  const env = { HIBIRA_KEY: KEY, HIBIRA_SECRET: SECRET, JWT_SECRET: 'shh', USER_INFO: 'name=user_metadata.full_name' };
  const priv = await worker.fetch(post('/pusher/auth', { socket_id: '1.2', channel_name: 'private-user-auth0_abc' }, { token }), env);
  assert.equal(priv.status, 200);
  const pres = await worker.fetch(post('/pusher/auth', { socket_id: '1.2', channel_name: 'presence-team' }, { token }), env);
  assert.deepEqual(JSON.parse((await pres.json()).channel_data), { user_id: 'auth0|abc', user_info: { name: 'Lin' } });
});

test('Cloudflare Access assertion header is accepted', async () => {
  const key = await rsaKeys('acc');
  jwksBody = { keys: [key.jwk] };
  const token = await sign('RS256', key, { sub: 'acc-1', email: 'a@example.com', exp: exp() });
  const req = new Request('https://auth.example.com/pusher/auth', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', 'cf-access-jwt-assertion': token },
    body: new URLSearchParams({ socket_id: '1.2', channel_name: 'private-user-acc-1' }),
  });
  assert.equal((await worker.fetch(req, jwksEnv)).status, 200);
});

function publish(body, { token, origin } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  if (origin) headers.origin = origin;
  return new Request('https://auth.example.com/publish', { method: 'POST', headers, body: JSON.stringify(body) });
}

function captureHibira() {
  const calls = [];
  const jwks = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith('https://ws.hibira.io/')) {
      calls.push({ url: new URL(url), body: init.body });
      return new Response('{}', { status: 200 });
    }
    return jwks(url, init);
  };
  return calls;
}

const publishEnv = { ...jwksEnv, HIBIRA_APP_ID: '42', PUBLISH: 'presence-room-*,private-user-{id}', PUBLISH_EVENTS: 'message,reaction' };

test('publish is off until PUBLISH is set', async () => {
  const res = await worker.fetch(publish({ channel: 'presence-room-a', event: 'message', data: {} }), jwksEnv);
  assert.equal(res.status, 404);
});

test('publish sends a signed event with the sender stamped from the token', async () => {
  const key = await rsaKeys();
  jwksBody = { keys: [key.jwk] };
  const calls = captureHibira();
  const token = await sign('RS256', key, { sub: 'user_42', name: 'Mei', exp: exp() });
  const res = await worker.fetch(publish({ channel: 'presence-room-a', event: 'message', data: { text: 'hi', sender: { id: 'admin' } }, socket_id: '1.2' }, { token }), publishEnv);
  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  const { url, body } = calls[0];
  assert.equal(url.pathname, '/apps/42/events');
  const sent = JSON.parse(body);
  assert.deepEqual(sent.channels, ['presence-room-a']);
  assert.equal(sent.name, 'message');
  assert.equal(sent.socket_id, '1.2');
  assert.deepEqual(JSON.parse(sent.data), { text: 'hi', sender: { id: 'user_42', name: 'Mei' } });

  const { createHash, createHmac } = await import('node:crypto');
  assert.equal(url.searchParams.get('body_md5'), createHash('md5').update(body).digest('hex'));
  const params = [...url.searchParams].filter(([k]) => k !== 'auth_signature').sort(([a], [b]) => a.localeCompare(b));
  const query = params.map(([k, v]) => `${k}=${v}`).join('&');
  assert.equal(url.searchParams.get('auth_signature'), createHmac('sha256', SECRET).update(`POST\n/apps/42/events\n${query}`).digest('hex'));
});

test('publish refuses other channels, events, bad data and missing login', async () => {
  const key = await rsaKeys();
  jwksBody = { keys: [key.jwk] };
  const calls = captureHibira();
  const token = await sign('RS256', key, { sub: 'user_42', exp: exp() });
  const status = async (body, opts = { token }) => (await worker.fetch(publish(body, opts), publishEnv)).status;
  assert.equal(await status({ channel: 'private-user-someone', event: 'message', data: {} }), 403);
  assert.equal(await status({ channel: 'private-user-user_42', event: 'delete-all', data: {} }), 403);
  assert.equal(await status({ channel: 'presence-room-a', event: 'pusher:subscribe', data: {} }), 400);
  assert.equal(await status({ channel: 'presence-room-a', event: 'client-typing', data: {} }), 400);
  assert.equal(await status({ channel: 'presence-room-a', event: 'message', data: 'text' }), 400);
  assert.equal(await status({ channel: 'presence-room-a', event: 'message', data: { t: 'x'.repeat(11000) } }), 413);
  assert.equal(await status({ channel: 'presence-room-a', event: 'message', data: {} }, {}), 401);
  assert.equal(calls.length, 0);
  assert.equal(await status({ channel: 'private-user-user_42', event: 'reaction', data: { emoji: '👍' } }), 200);
});

test('publish needs HIBIRA_APP_ID and honours the rate limit', async () => {
  const key = await rsaKeys();
  jwksBody = { keys: [key.jwk] };
  captureHibira();
  const token = await sign('RS256', key, { sub: 'user_42', exp: exp() });
  const body = { channel: 'presence-room-a', event: 'message', data: {} };
  assert.equal((await worker.fetch(publish(body, { token }), { ...publishEnv, HIBIRA_APP_ID: '' })).status, 500);
  const keys = [];
  const PUBLISHES = { limit: async ({ key }) => { keys.push(key); return { success: false }; } };
  assert.equal((await worker.fetch(publish(body, { token }), { ...publishEnv, PUBLISHES })).status, 429);
  assert.deepEqual(keys, ['user_42']);
});

test('guests can publish only where the rules allow', async () => {
  const calls = captureHibira();
  const env = { HIBIRA_KEY: KEY, HIBIRA_SECRET: SECRET, HIBIRA_APP_ID: '42', ALLOW_GUESTS: 'true', PUBLISH: 'presence-room-*' };
  const ok = await worker.fetch(publish({ channel: 'presence-room-a', event: 'vote', data: { pick: 2 }, user_id: 'p1', name: 'Kai' }), env);
  assert.equal(ok.status, 200);
  assert.deepEqual(JSON.parse(JSON.parse(calls[0].body).data), { pick: 2, sender: { id: 'guest-p1', name: 'Kai' } });
  const no = await worker.fetch(publish({ channel: 'private-user-p1', event: 'vote', data: {}, user_id: 'p1' }), env);
  assert.equal(no.status, 403);
});

test('the Worker address shows a branded setup page in the visitor language', async () => {
  const get = (env, lang = 'en') => worker.fetch(new Request('https://auth.example.com/', { headers: { 'accept-language': lang } }), env);
  const ready = await get(jwksEnv);
  assert.equal(ready.status, 200);
  const html = await ready.text();
  assert.match(html, /This Worker is running/);
  assert.match(html, /https:\/\/auth\.example\.com\/pusher\/auth/);
  assert.doesNotMatch(html, new RegExp(SECRET));
  assert.doesNotMatch(html, /\/publish</);

  const todo = await get({ HIBIRA_KEY: KEY, PUBLISH: 'presence-*' }, 'zh-TW,zh;q=0.9');
  assert.equal(todo.status, 500);
  const zh = await todo.text();
  assert.match(zh, /設定還沒完成/);
  assert.match(zh, /HIBIRA_APP_ID/);
  assert.match(zh, /README\.zh-TW\.md/);
  assert.match(await (await get(jwksEnv, 'ja-JP')).text(), /lang="ja"/);
});

test('an optional setting left at none is off', async () => {
  const off = { HIBIRA_KEY: KEY, HIBIRA_SECRET: SECRET, JWKS_URL: 'none', JWT_ISSUER: 'none', JWT_AUDIENCE: 'none', PUBLISH: 'none', HIBIRA_APP_ID: 'none' };
  const get = (env) => worker.fetch(new Request('https://auth.example.com/'), env);
  const todo = await get(off);
  assert.equal(todo.status, 500);
  assert.match(await todo.text(), /JWKS_URL<\/code><\/td><td><span class="pill missing"/);
  const ready = await get({ ...off, ALLOW_GUESTS: 'true' });
  assert.equal(ready.status, 200);
  assert.doesNotMatch(await ready.text(), /\/publish</);
});

test('Cloudflare\'s form: only what everyone fills in starts empty, the rest says none', () => {
  const vars = [...readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8').matchAll(/"([A-Z_]+)": "(.*?)"/g)];
  assert.deepEqual(vars.filter(([, , value]) => !value).map(([, name]) => name), ['HIBIRA_KEY']);
});
