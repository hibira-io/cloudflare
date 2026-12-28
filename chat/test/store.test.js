// The Chat API store, against a stand-in for Hibira that keeps members like
// the real one: only members write.

import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/store.js';

const config = { appId: '7', key: 'key', secret: 'app-secret', host: 'ws.hibira.io' };
const chat = { id: 'room-general', title: 'Lobby', room: true };
const user = { id: 'u1', name: 'Mia' };
const realFetch = globalThis.fetch;
let conversation;
let requests;
let next;

const answer = (status, body) => new Response(JSON.stringify(body), { status });
beforeEach(() => {
  conversation = null;
  requests = [];
  next = null;
  globalThis.fetch = async (url, { method, body }) => {
    const { pathname, searchParams } = new URL(url);
    const path = pathname.replace('/apps/7/chat', '');
    const data = body && JSON.parse(body);
    requests.push({ method, path, data, query: searchParams });
    assert.ok(searchParams.get('auth_signature'));
    if (next) return next({ method, path, data, query: searchParams });
    if (path === '/conversations/room-general') {
      if (method === 'PUT') conversation = { ...conversation, ...data, messages: conversation?.messages || [], members: data.members.map((id) => ({ user_id: id })) };
      return conversation ? answer(200, { conversation }) : answer(404, { error: 'conversation not found' });
    }
    if (!conversation) return answer(404, { error: 'conversation not found' });
    if (method === 'GET') {
      const last_seq = conversation.messages.length;
      const after = searchParams.has('last') ? last_seq - 1 : Number(searchParams.get('after'));
      return answer(200, { messages: conversation.messages.slice(after, after + Number(searchParams.get('limit') || 1)), last_seq });
    }
    const who = data?.user_id || searchParams.get('user_id');
    if (who && !conversation.members.some((m) => m.user_id === who)) return answer(403, { error: 'user_id is not a member of the conversation' });
    if (method === 'POST') {
      const message = { seq: conversation.messages.length + 1, sender: who, text: data.text };
      conversation.messages.push(message);
      return answer(201, { message });
    }
    return answer(200, { message: { seq: 1, text: data?.text || '' } });
  };
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

const say = (store, who, text) => store.send(chat, { id: who, name: who }, { name: who, text, metadata: {}, clientId: null, replyTo: null, files: [] });

test('the first message creates the room, with the room channel watching', async () => {
  const { message, created } = await say(createStore(config), 'u1', 'hi');
  assert.equal(created, true);
  assert.equal(message.seq, 1);
  assert.equal(conversation.name, 'Lobby');
  assert.deepEqual(conversation.watchers, ['private-chat.room-general']);
});

test('only the latest 20 writers stay members', async () => {
  const store = createStore(config);
  for (let i = 0; i < 25; i++) await say(store, `u${i}`, 'hi');
  assert.equal(conversation.members.length, 20);
  assert.equal(conversation.members[0].user_id, 'u24');
});

test('a retry carries the same key, per person', async () => {
  const store = createStore(config);
  const keys = [];
  for (const [id, clientId] of [['u1', 'a'], ['u1', 'a'], ['u2', 'a']]) {
    await store.send(chat, { id, name: id }, { name: id, text: 'x', metadata: {}, clientId, replyTo: null, files: [] });
    keys.push(requests.at(-1).data.idempotency_key);
  }
  assert.equal(keys[0], keys[1]);
  assert.notEqual(keys[0], keys[2]);
});

test('an empty room has no messages', async () => {
  assert.deepEqual((await createStore(config).messages(chat, { before: 1e9, limit: 50 })).messages, []);
});

test('history goes backwards, and a sync brings new and changed ones', async () => {
  const store = createStore(config);
  for (let i = 0; i < 70; i++) await say(store, 'u1', `m${i + 1}`);
  const latest = await store.messages(chat, { before: Number.MAX_SAFE_INTEGER, limit: 50 });
  assert.deepEqual([latest.messages[0].seq, latest.messages.at(-1).seq, latest.has_more], [21, 70, true]);
  const older = await store.messages(chat, { before: 21, limit: 50 });
  assert.deepEqual([older.messages[0].seq, older.messages.at(-1).seq, older.has_more], [1, 20, false]);
  const sync = await store.messages(chat, { after: 68, limit: 50 });
  assert.deepEqual(sync.messages.map((m) => m.seq), [69, 70]);
  assert.equal(sync.changes.length, 50);
  assert.equal(sync.has_more, false);
});

test('notes for your own staff never leave the Worker', async () => {
  const store = createStore(config);
  await say(store, 'u1', 'hi');
  conversation.messages.push({ seq: 2, text: 'internal', visible_to: ['staff'] });
  const page = await store.messages(chat, { before: 1e9, limit: 50 });
  assert.deepEqual(page.messages.map((m) => m.seq), [1]);
  assert.equal(page.last_seq, 2);
});

test('people delete as themselves, moderators as the app', async () => {
  const store = createStore(config);
  await say(store, 'u1', 'hi');
  await store.remove(chat, user, 1);
  assert.equal(requests.at(-1).query.get('user_id'), 'u1');
  await store.remove(chat, { id: 'm', moderator: true }, 1);
  assert.equal(requests.at(-1).query.get('user_id'), null);
});

test('what Hibira refuses becomes a reason the page can explain', async () => {
  const store = createStore(config);
  for (const [status, error, reason] of [
    [429, 'monthly active users reached', 'full'], [429, 'rate limit exceeded', 'slow'], [422, 'blocked word', 'word'],
    [403, 'user is banned from this app\'s chat', 'blocked'], [401, 'bad signature', 'setup'], [500, 'x', 'unavailable'],
  ]) {
    next = () => answer(status, { error });
    await assert.rejects(say(store, 'u1', 'x'), (err) => err.reason === reason, reason);
  }
});

test('files: signed-in people only, up to 25 MB, and only when turned on', async () => {
  const store = createStore(config);
  await assert.rejects(store.upload(chat, { id: 'g', guest: true }, { size: 5 }), (e) => e.status === 403);
  await assert.rejects(store.upload(chat, user, { size: 26 * 1024 * 1024 }), (e) => e.reason === 'file_size');
  assert.equal(createStore(config, { files: false }).upload, undefined);
});

test('setup says what is wrong', async () => {
  const store = createStore(config);
  next = ({ path }) => (path.startsWith('/usage') ? answer(403, { error: 'chat is not enabled for this app' }) : answer(200, {}));
  assert.equal(await store.problem(), 'chatOff');
  next = () => answer(401, { error: 'x' });
  assert.equal(await store.problem(), 'badCredentials');
  next = () => answer(200, {});
  assert.equal(await store.problem(), undefined);
});
