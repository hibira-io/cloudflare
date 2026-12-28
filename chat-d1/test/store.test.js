// The D1 store: messages, live events, retention and private conversations.
// CI also runs Hibira's conformance suite against the running Worker.

import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { publishWaiting, tidy } from '../src/outbox.js';
import { keepDays, purge } from '../src/retention.js';
import { createStore, ulid } from '../src/store.js';
import { database, skip } from './d1.js';

const config = { appId: '7', key: 'key', secret: 'app-secret', host: 'ws.hibira.io' };
const chat = { id: 'room-general', title: 'Lobby', room: true };
const mia = { id: 'u1', name: 'Mia' };
const bob = { id: 'u2', name: 'Bob' };
const realFetch = globalThis.fetch;
let db;
let events;
let up;
let waiting;

beforeEach(() => {
  db = skip ? null : database();
  events = [];
  up = true;
  waiting = [];
  globalThis.fetch = async (url, { body }) => {
    if (!up) return new Response('{}', { status: 503 });
    const { name, channels, data } = JSON.parse(body);
    events.push({ name, channels, data: JSON.parse(data) });
    return new Response('{}');
  };
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

const open = (env = {}) => createStore(config, { DB: db, ...env }, { waitUntil: (p) => waiting.push(p) });
const settled = () => Promise.all(waiting);
const say = (store, user, text, more = {}) => store.send(chat, user, { name: user.name, text, metadata: {}, clientId: null, replyTo: null, ...more });
const count = async (table) => (await db.prepare(`SELECT count(*) AS n FROM ${table}`).first()).n;

test('a message is stored and announced without its text', { skip }, async () => {
  const store = open();
  const { message, created } = await say(store, mia, 'secret plan');
  assert.deepEqual([message.seq, message.rev, message.sender, message.name, created], [1, 1, 'u1', 'Mia', true]);
  await settled();
  assert.deepEqual(events, [{ name: 'message', channels: ['private-chat.room-general'], data: { seq: 1, from: 'u1', rev: 1 } }]);
  assert.equal(await count('chat_outbox'), 0);
});

test('LIVE_TEXT puts the message in the event, unless it is too big', { skip }, async () => {
  const store = open({ LIVE_TEXT: 'true' });
  await say(store, mia, 'hello');
  await store.edit(chat, mia, 1, 'hello!');
  await say(store, mia, '字'.repeat(3000));
  await settled();
  assert.deepEqual(events.map((e) => [e.name, e.data.message?.text]), [['message', 'hello'], ['message.updated', 'hello!'], ['message', undefined]]);
});

test('the same client_id stores one message', { skip }, async () => {
  const store = open();
  const first = await say(store, mia, 'once', { clientId: 'c1' });
  const again = await say(store, mia, 'once', { clientId: 'c1' });
  assert.deepEqual([again.created, again.message.id], [false, first.message.id]);
  assert.equal((await say(store, bob, 'mine', { clientId: 'c1' })).created, true);
  assert.equal(await count('chat_messages'), 2);
});

test('history, sync and changes', { skip }, async () => {
  const store = open();
  for (let i = 1; i <= 7; i++) await say(store, mia, `m${i}`);
  const latest = await store.messages(chat, { before: Number.MAX_SAFE_INTEGER, limit: 3 });
  assert.deepEqual([latest.messages.map((m) => m.seq), latest.has_more, latest.last_seq, latest.rev], [[5, 6, 7], true, 7, 7]);
  assert.equal((await store.messages(chat, { before: 4, limit: 3 })).has_more, false);
  await store.edit(chat, mia, 2, 'new');
  await store.react(chat, bob, 3, '👍', true);
  await store.remove(chat, mia, 4);
  const sync = await store.messages(chat, { after: 7, sinceRev: 7, limit: 50 });
  assert.deepEqual(sync.changes.map((m) => [m.seq, m.text, m.reactions]), [[2, 'new', {}], [3, 'm3', { '👍': ['u2'] }], [4, '', {}]]);
  assert.equal(sync.rev, 10);
  await settled();
  assert.deepEqual(events.slice(7).map((e) => [e.name, e.data]), [['message.updated', { seq: 2, rev: 8 }], ['reaction', { seq: 3, rev: 9 }], ['message.deleted', { seq: 4, rev: 10 }]]);
  assert.deepEqual((await store.messages({ id: 'room-empty' }, { before: 9, limit: 5 })).messages, []);
});

test('a quote follows the message it quotes', { skip }, async () => {
  const store = open();
  await say(store, mia, 'question');
  const { message } = await say(store, bob, 'answer', { replyTo: 1 });
  assert.deepEqual(message.quote, { seq: 1, sender: 'u1', name: 'Mia', text: 'question', deleted: false });
  assert.equal((await say(store, bob, 'x', { replyTo: 99 })).message.reply_to, null);
  await store.remove(chat, mia, 1);
  const { messages } = await store.messages(chat, { after: 1, limit: 5 });
  assert.deepEqual([messages[0].quote.text, messages[0].quote.deleted], ['', true]);
});

test('who may change a message', { skip }, async () => {
  const store = open();
  await say(store, mia, 'mine');
  await assert.rejects(store.edit(chat, bob, 1, 'x'), (e) => e.status === 403);
  await assert.rejects(store.remove(chat, bob, 1), (e) => e.status === 403);
  await assert.rejects(store.edit(chat, mia, 9, 'x'), (e) => e.status === 404);
  await store.react(chat, bob, 1, '🎉', true);
  const gone = await store.remove(chat, { ...bob, moderator: true }, 1);
  assert.deepEqual([gone.text, gone.reactions, Boolean(gone.deleted_at)], ['', {}, true]);
  await assert.rejects(store.edit(chat, mia, 1, 'x'), (e) => e.status === 409);
  assert.equal(await count('chat_reactions'), 0);
});

test('a blocked person writes nothing until unblocked', { skip }, async () => {
  const store = open();
  await say(store, bob, 'spam');
  await store.block('u2', true, mia);
  await assert.rejects(say(store, bob, 'more'), (e) => e.reason === 'blocked');
  await assert.rejects(store.edit(chat, bob, 1, 'more'), (e) => e.reason === 'blocked');
  await assert.rejects(store.react(chat, bob, 1, '👍', true), (e) => e.reason === 'blocked');
  await store.block('u2', false, mia);
  assert.equal((await say(store, bob, 'sorry')).message.seq, 2);
});

test('an event Hibira missed goes out later, and is given up on in the end', { skip }, async () => {
  const store = open();
  up = false;
  await say(store, mia, 'hi');
  await settled();
  assert.equal(await count('chat_outbox'), 1);
  assert.equal(await publishWaiting(db, config), 0); // not due yet
  await db.prepare('UPDATE chat_outbox SET available_at = 0').run();
  up = true;
  assert.equal(await publishWaiting(db, config), 1);
  assert.deepEqual([events.length, await count('chat_outbox')], [1, 0]);

  up = false;
  await say(store, mia, 'again');
  await settled();
  await db.prepare('UPDATE chat_outbox SET available_at = 0, attempts = 11').run();
  await publishWaiting(db, config);
  await db.prepare('UPDATE chat_outbox SET available_at = 0').run();
  assert.equal(await publishWaiting(db, config), 0);
  await tidy(db);
  assert.equal(await count('chat_outbox'), 1);
  await tidy(db, Date.now() + 8 * 86_400_000);
  assert.equal(await count('chat_outbox'), 0);
});

test('RETENTION_DAYS: one number, and rooms that differ', () => {
  assert.equal(keepDays('', 'general'), 0);
  assert.equal(keepDays(undefined, 'general'), 0);
  assert.equal(keepDays('0', 'general'), 0);
  assert.equal(keepDays('90', 'general'), 90);
  const rules = 'help=365, product-*=30, 90, legal=0';
  assert.deepEqual(['general', 'help', 'product-7', 'legal'].map((r) => keepDays(rules, r)), [90, 365, 30, 0]);
  assert.equal(keepDays('help=30', 'general'), 0);
  for (const typo of ['-1', '30d', '1.5', 'x=', '=5x']) assert.equal(keepDays(typo, 'x'), 0, typo);
});

test('messages past their days are deleted, others stay', { skip }, async () => {
  const store = open();
  for (const id of ['room-general', 'room-help', 'page-product-7']) {
    for (let i = 0; i < 4; i++) await store.send({ id, title: id, room: true }, mia, { name: 'Mia', text: `${i}`, metadata: {}, clientId: null, replyTo: null });
    await store.react({ id }, bob, 1, '👍', true);
  }
  const old = new Date(Date.now() - 40 * 86_400_000).toISOString();
  await db.prepare('UPDATE chat_messages SET created_at = ? WHERE seq <= 3').bind(old).run();
  const left = async () => (await db.prepare('SELECT conversation_id AS id, count(*) AS n FROM chat_messages GROUP BY 1 ORDER BY 1').all()).results.map((r) => r.n);

  assert.equal(await purge(db, { RETENTION_DAYS: '' }), 0);
  assert.equal(await purge(db, { RETENTION_DAYS: '365,product-*=30' }), 3);
  assert.deepEqual(await left(), [1, 4, 4]);
  assert.equal(await purge(db, { RETENTION_DAYS: '30,help=0', PURGE_PER_HOUR: '2' }), 2);
  assert.deepEqual(await left(), [1, 2, 4]);
  assert.equal(await purge(db, { RETENTION_DAYS: '30,help=0' }), 1);
  assert.deepEqual(await left(), [1, 1, 4]);
  assert.equal(await count('chat_reactions'), 1);
  // Numbers go on where they were, and paging ends at what is left.
  assert.equal((await say(store, mia, 'next')).message.seq, 5);
  assert.equal((await store.messages(chat, { before: 1e9, limit: 50 })).has_more, false);
});

test('private conversations are off until PRIVATE_CHATS, and for members only', { skip }, async () => {
  assert.equal(open().route, undefined);
  const store = open({ PRIVATE_CHATS: 'true' });
  const call = (user, path, method, body, room) => store.route({ user, path, method, chat: room, url: new URL('https://x/'), body: async () => body });
  const [status, { conversation }] = await call(mia, '/conversations', 'POST', { type: 'direct', members: ['u2'] });
  assert.equal(status, 201);
  assert.ok(await store.access(bob, conversation.id));
  assert.equal(await store.access({ id: 'u3' }, conversation.id), null);
  assert.equal(await store.access({ id: 'u1', guest: true }, conversation.id), null);
  assert.equal(await call({ ...mia, guest: true }, '/conversations', 'GET'), null);
  // A moderator of the rooms has no say in private conversations.
  const direct = await store.access(bob, conversation.id);
  await store.send(direct, mia, { name: 'Mia', text: 'hi', metadata: {}, clientId: null, replyTo: null });
  await assert.rejects(store.remove(direct, { ...bob, moderator: true }, 1), (e) => e.status === 403);
  await settled();
  assert.deepEqual(events.at(-1), { name: 'conversation', channels: ['private-chat-user.u1', 'private-chat-user.u2'], data: { id: conversation.id, rev: 1 } });
});

test('IDs sort by time', () => {
  assert.match(ulid(), /^[0-9A-HJKMNP-TV-Z]{26}$/);
  assert.ok(ulid(1000) < ulid(2000));
});
