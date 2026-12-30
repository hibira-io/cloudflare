import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash, createHmac } from 'node:crypto';
import { MockLanguageModelV4 } from 'ai/test';
import { simulateReadableStream } from 'ai';
import worker, { ChatRoom, ownsChat, hibiraClient } from '../src/index.js';
import { hmac } from '../src/auth.js';

const enc = new TextEncoder();
const b64url = (b) => Buffer.from(b).toString('base64url');
const exp = () => Math.floor(Date.now() / 1000) + 3600;
async function hs256(payload, secret = 'shh') {
  const head = b64url(enc.encode('{"alg":"HS256","typ":"JWT"}'));
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const sig = createHmac('sha256', secret).update(`${head}.${body}`).digest();
  return `${head}.${body}.${b64url(sig)}`;
}

function model(text) {
  return new MockLanguageModelV4({
    doStream: async () => ({
      stream: simulateReadableStream({
        chunks: [
          { type: 'stream-start', warnings: [] },
          { type: 'text-start', id: 't' },
          ...text.split(' ').map((w, i) => ({ type: 'text-delta', id: 't', delta: (i ? ' ' : '') + w })),
          { type: 'text-end', id: 't' },
          { type: 'finish', finishReason: { unified: 'stop', raw: 'stop' }, usage: { inputTokens: { total: 3 }, outputTokens: { total: 3 } } },
        ],
      }),
    }),
  });
}

class Storage {
  constructor() { this.m = new Map(); }
  async get(k) { return this.m.get(k); }
  async put(k, v) { this.m.set(k, structuredClone(v)); }
  async delete(k) { this.m.delete(k); }
}

let published;
let rooms;
let env;
beforeEach(() => {
  published = [];
  rooms = new Map();
  globalThis.fetch = async (url, init) => {
    const u = new URL(url);
    assert.equal(u.host, 'ws.hibira.io');
    published.push({ url: u, body: JSON.parse(init.body) });
    return new Response('{}');
  };
  env = {
    HIBIRA_APP_ID: '42', HIBIRA_KEY: 'key', HIBIRA_SECRET: 'secret', JWT_SECRET: 'shh',
    MODEL: model('Hello from the edge'),
  };
  env.CHAT = {
    idFromName: (name) => name,
    get: (id) => {
      if (!rooms.has(id)) {
        const pending = [];
        const ctx = { storage: new Storage(), waitUntil: (p) => pending.push(p) };
        const room = new ChatRoom(ctx, env);
        room.pending = pending;
        rooms.set(id, room);
      }
      const room = rooms.get(id);
      return { fetch: (u, init) => room.fetch(new Request(u, init)) };
    },
  };
});

const userMessage = { id: 'm1', role: 'user', parts: [{ type: 'text', text: 'Hi' }] };

async function ask(token, body) {
  return worker.fetch(new Request('https://ai.example.com/api/chat', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }), env);
}

test('a run streams to the chat channel and the answer is kept', async () => {
  const token = await hs256({ sub: 'u1', exp: exp() });
  const res = await ask(token, { id: 'u1-chat1', runId: 'r1', messages: [userMessage] });
  assert.equal(res.status, 202);
  assert.deepEqual(await res.json(), { runId: 'r1' });
  await Promise.all(rooms.get('u1-chat1').pending);

  assert.ok(published.length >= 2);
  for (const p of published) {
    assert.deepEqual(p.body.channels, ['private-ai-chat-u1-chat1']);
    assert.equal(p.body.name, 'ai-ui');
    const md5 = createHash('md5').update(JSON.stringify(p.body)).digest('hex');
    assert.equal(p.url.searchParams.get('body_md5'), md5);
  }
  const events = published.map((p) => JSON.parse(p.body.data));
  assert.ok(events.every((e) => e.r === 'r1'));
  assert.equal(events.at(-1).d, 1);
  const text = events.flatMap((e) => e.k ?? []).filter((c) => c.type === 'text-delta').map((c) => c.delta).join('');
  assert.equal(text, 'Hello from the edge');

  const saved = await worker.fetch(new Request('https://ai.example.com/api/chat/u1-chat1', { headers: { authorization: `Bearer ${token}` } }), env);
  const { messages } = await saved.json();
  assert.equal(messages.length, 2);
  assert.equal(messages[1].role, 'assistant');
  assert.equal(messages[1].parts.find((p) => p.type === 'text').text, 'Hello from the edge');
  // The saved answer has the id the stream announced, so a reloaded page
  // can match a replayed run to it.
  const start = events.flatMap((e) => e.k ?? []).find((c) => c.type === 'start');
  assert.match(messages[1].id, /^msg-/);
  assert.equal(start.messageId, messages[1].id);
});

test("another user's chat is refused", async () => {
  const token = await hs256({ sub: 'u2', exp: exp() });
  assert.equal((await ask(token, { id: 'u1-chat1', messages: [userMessage] })).status, 403);
  const get = await worker.fetch(new Request('https://ai.example.com/api/chat/u1-chat1', { headers: { authorization: `Bearer ${token}` } }), env);
  assert.equal(get.status, 403);
});

test('no token, no answer', async () => {
  const res = await worker.fetch(new Request('https://ai.example.com/api/chat', { method: 'POST', body: JSON.stringify({ id: 'u1-x', messages: [userMessage] }) }), env);
  assert.equal(res.status, 401);
});

test('channel auth only for your own chats', async () => {
  const token = await hs256({ sub: 'auth0|abc', exp: exp() });
  const auth = (channel) => worker.fetch(new Request('https://ai.example.com/pusher/auth', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ socket_id: '1.2', channel_name: channel }),
  }), env);
  const ok = await auth('private-ai-chat-auth0_abc-c9');
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).auth, `key:${await hmac('secret', '1.2:private-ai-chat-auth0_abc-c9')}`);
  assert.equal((await auth('private-ai-chat-auth0_abcd-c9')).status, 403);
  assert.equal((await auth('private-user-auth0_abc')).status, 403);
});

test('one answer at a time per chat', async () => {
  const token = await hs256({ sub: 'u1', exp: exp() });
  assert.equal((await ask(token, { id: 'u1-busy', runId: 'a', messages: [userMessage] })).status, 202);
  assert.equal((await ask(token, { id: 'u1-busy', runId: 'b', messages: [userMessage] })).status, 409);
  await Promise.all(rooms.get('u1-busy').pending);
  assert.equal((await ask(token, { id: 'u1-busy', runId: 'c', messages: [userMessage] })).status, 202);
});

test('rate limit answers 429', async () => {
  const token = await hs256({ sub: 'u1', exp: exp() });
  env.RUNS = { limit: async ({ key }) => ({ success: key !== 'u1' }) };
  assert.equal((await ask(token, { id: 'u1-rl', messages: [userMessage] })).status, 429);
});

test('ownsChat', () => {
  assert.equal(ownsChat({ id: 'u1' }, 'u1-abc'), true);
  assert.equal(ownsChat({ id: 'u1' }, 'u10-abc'), false);
  assert.equal(ownsChat({ id: 'u1' }, 'u1-'), false);
  assert.equal(ownsChat({ id: 'u1' }, 'u1-a b'), false);
});

test('trigger signs like the Pusher HTTP API', async () => {
  await hibiraClient({ HIBIRA_APP_ID: '42', HIBIRA_KEY: 'key', HIBIRA_SECRET: 'secret' }).trigger('c', 'e', { a: 1 });
  const { url } = published[0];
  const params = [...url.searchParams].filter(([k]) => k !== 'auth_signature').map(([k, v]) => `${k}=${v}`).sort().join('&');
  const want = createHmac('sha256', 'secret').update(`POST\n/apps/42/events\n${params}`).digest('hex');
  assert.equal(url.searchParams.get('auth_signature'), want);
});

test('the Worker address shows the setup page', async () => {
  const res = await worker.fetch(new Request('https://chat.example.com/', { headers: { 'accept-language': 'vi' } }), { HIBIRA_KEY: 'k' });
  assert.equal(res.status, 500);
  const html = await res.text();
  assert.match(html, /Chưa cài đặt xong/);
  assert.match(html, /HIBIRA_APP_ID/);
});

test('an optional setting left at none is off', async () => {
  const off = { HIBIRA_APP_ID: '42', HIBIRA_KEY: 'k', HIBIRA_SECRET: 's', JWKS_URL: 'none', JWT_ISSUER: 'none', JWT_AUDIENCE: 'none' };
  const res = await worker.fetch(new Request('https://ai.example.com/'), off);
  assert.match(await res.text(), /JWKS_URL<\/code><\/td><td><span class="pill missing"/);
});

test('Cloudflare\'s form: only what everyone fills in starts empty, the rest says none', () => {
  const vars = [...readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8').matchAll(/"([A-Z_]+)": "(.*?)"/g)];
  assert.deepEqual(vars.filter(([, , value]) => !value).map(([, name]) => name), ['HIBIRA_APP_ID', 'HIBIRA_KEY']);
});
