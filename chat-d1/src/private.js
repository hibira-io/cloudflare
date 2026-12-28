// Private conversations between signed-in people (PRIVATE_CHATS=true): one to
// one and groups, with members, read marks and unread counts. The chat page
// shows rooms only; these routes are for your own screens, for example with
// createChatClient from @hibira-io/chat-ui
// (https://hibira.io/guides/chat-own-database).

import { ChatError, forbidden, invalid, notFound } from './app.js';
import { eventStatement } from './outbox.js';
import { ulid } from './store.js';

const MAX_MEMBERS = 100;
const USER_ID = /^[A-Za-z0-9_-]{1,64}$/;

export function privateChats(db, { publish }) {
  const now = () => new Date().toISOString();
  const member = (id, userId) => db.prepare('SELECT * FROM chat_conversation_members WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL').bind(id, userId).first();
  const members = async (id) => (await db.prepare('SELECT user_id, name, role, last_read_seq, joined_at FROM chat_conversation_members WHERE conversation_id = ? AND left_at IS NULL ORDER BY joined_at, user_id').bind(id).all()).results;

  // Tells people's own channels, so their conversation lists move.
  const tell = (users, event, payload) => eventStatement(db, { channels: users.map((u) => `private-chat-user.${u}`), event, payload: '?', from: '', values: [JSON.stringify(payload)] });
  const send = async (statements) => {
    const results = await db.batch(statements);
    publish(results.flatMap((r) => r.results.filter((row) => row?.channels)));
    return results;
  };

  const LIST = `SELECT c.*, me.role, me.last_read_seq, me.muted_until, me.archived_at,
      (SELECT count(*) FROM chat_messages m WHERE m.conversation_id = c.id AND m.seq > me.last_read_seq AND m.deleted_at IS NULL AND m.sender_id <> me.user_id) AS unread
    FROM chat_conversation_members me JOIN chat_conversations c ON c.id = me.conversation_id
    WHERE me.user_id = ? AND me.left_at IS NULL`;
  const view = (row, people) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    visibility: 'private',
    metadata: row.metadata ? JSON.parse(row.metadata) : null,
    last_seq: row.last_seq,
    rev: row.rev,
    unread: row.unread,
    last_read_seq: row.last_read_seq,
    last_message_at: row.last_message_at,
    muted: Boolean(row.muted_until && row.muted_until > now()),
    archived: Boolean(row.archived_at),
    role: row.role,
    channel: `private-chat.${row.id}`,
    ...(people ? { members: people } : {}),
  });
  const load = async (id, userId) => {
    const row = await db.prepare(`${LIST} AND c.id = ?`).bind(userId, id).first();
    if (!row) throw notFound();
    return view(row, await members(id));
  };

  const title = (v) => (v === undefined || v === null ? null : String(v).slice(0, 100));
  const metadata = (v) => {
    if (v === undefined || v === null) return null;
    const s = JSON.stringify(v);
    if (typeof v !== 'object' || Array.isArray(v) || s.length > 3000) throw invalid('metadata is an object of up to 3,000 characters.');
    return s;
  };

  async function create(user, body) {
    const type = body.type;
    if (type !== 'direct' && type !== 'group') throw invalid('type is direct or group.');
    const others = [...new Set((Array.isArray(body.members) ? body.members : []).map(String))].filter((id) => id !== user.id);
    if (!others.every((id) => USER_ID.test(id))) throw invalid('members are user IDs.');
    if (type === 'direct' && others.length !== 1) throw invalid('A direct conversation has one other member.');
    if (others.length >= MAX_MEMBERS) throw invalid(`A group has at most ${MAX_MEMBERS} members.`);
    const key = type === 'direct' ? [user.id, others[0]].sort().join(' ') : null;
    const id = ulid();
    const at = now();
    const add = (userId, name, role) => db.prepare(
      `INSERT INTO chat_conversation_members (conversation_id, user_id, name, role, joined_at)
       SELECT id, ?, ?, ?, ? FROM chat_conversations WHERE id = ?`,
    ).bind(userId, name, role, at, id);
    const [created] = await db.batch([
      db.prepare('INSERT INTO chat_conversations (id, type, direct_key, title, metadata, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING id')
        .bind(id, type, key, title(body.title), metadata(body.metadata), user.id, at),
      add(user.id, user.name, 'owner'),
      ...others.map((other) => add(other, null, type === 'direct' ? 'owner' : 'member')),
    ]);
    if (!created.results.length) {
      const found = await db.prepare('SELECT id FROM chat_conversations WHERE direct_key = ?').bind(key).first();
      return [200, { conversation: await load(found.id, user.id) }];
    }
    await send([tell([user.id, ...others], 'conversation', { id, rev: 0 })]);
    return [201, { conversation: await load(id, user.id) }];
  }

  async function list(user, url) {
    const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 50, 1), 100);
    const offset = Math.max(Number(url.searchParams.get('cursor')) || 0, 0);
    const archived = url.searchParams.get('archived') === 'true';
    const { results } = await db.prepare(`${LIST} AND me.archived_at IS ${archived ? 'NOT NULL' : 'NULL'} ORDER BY coalesce(c.last_message_at, c.created_at) DESC, c.id LIMIT ? OFFSET ?`)
      .bind(user.id, limit + 1, offset).all();
    return { conversations: results.slice(0, limit).map((r) => view(r)), next_cursor: results.length > limit ? String(offset + limit) : null };
  }

  async function removeMember(chat, user, id) {
    if (id !== user.id && !(chat.type === 'group' && ['owner', 'admin'].includes(chat.role))) throw forbidden();
    const target = await member(chat.id, id);
    if (!target) throw notFound();
    if (target.role === 'owner' && id !== user.id) throw forbidden("The owner can't be removed.");
    await send([
      db.prepare('UPDATE chat_conversation_members SET left_at = ? WHERE conversation_id = ? AND user_id = ?').bind(now(), chat.id, id),
      eventStatement(db, { channels: [`private-chat.${chat.id}`], event: 'member.removed', payload: '?', from: '', values: [JSON.stringify({ user: id })] }),
      tell([id], 'conversation.removed', { id: chat.id }),
    ]);
  }

  return {
    async access(user, id) {
      if (user.guest || !/^[0-9A-Z]{26}$/.test(id)) return null;
      const row = await db.prepare(
        `SELECT c.id, c.type, me.role FROM chat_conversation_members me JOIN chat_conversations c ON c.id = me.conversation_id
         WHERE me.conversation_id = ? AND me.user_id = ? AND me.left_at IS NULL`,
      ).bind(id, user.id).first();
      return row && { id: row.id, type: row.type, role: row.role };
    },

    // After a message: the members' lists.
    async touched(chat, rev) {
      await send([tell((await members(chat.id)).map((m) => m.user_id), 'conversation', { id: chat.id, rev })]);
    },

    async route({ user, chat, path, method, url, body }) {
      if (user.guest) return null;
      if (!chat) {
        if (path !== '/conversations') return null;
        if (method === 'GET') return list(user, url);
        return method === 'POST' ? create(user, await body()) : null;
      }
      if (chat.room) return null;
      const manages = chat.type === 'group' && ['owner', 'admin'].includes(chat.role);
      if (path === '' && method === 'GET') return { conversation: await load(chat.id, user.id) };
      if (path === '' && method === 'PATCH') {
        const b = await body();
        const statements = [];
        if ('title' in b || 'metadata' in b) {
          if (!manages) throw forbidden();
          if ('title' in b) statements.push(db.prepare('UPDATE chat_conversations SET title = ?, rev = rev + 1 WHERE id = ?').bind(title(b.title), chat.id));
          if ('metadata' in b) statements.push(db.prepare('UPDATE chat_conversations SET metadata = ?, rev = rev + 1 WHERE id = ?').bind(metadata(b.metadata), chat.id));
        }
        const mine = (column, value) => statements.push(db.prepare(`UPDATE chat_conversation_members SET ${column} = ? WHERE conversation_id = ? AND user_id = ?`).bind(value, chat.id, user.id));
        if ('muted_until' in b) {
          const until = b.muted_until === null ? null : new Date(b.muted_until);
          if (until && Number.isNaN(until.getTime())) throw invalid('muted_until is a date.');
          mine('muted_until', until && until.toISOString());
        }
        if ('archived' in b) mine('archived_at', b.archived ? now() : null);
        if (statements.length) await db.batch(statements);
        return { conversation: await load(chat.id, user.id) };
      }
      if (path === '/read' && method === 'POST') {
        const { seq } = await body();
        if (!Number.isInteger(seq) || seq < 0) throw invalid('seq must be a non-negative integer.');
        await send([
          db.prepare(
            `UPDATE chat_conversation_members SET last_read_seq = max(last_read_seq, min(?, (SELECT last_seq FROM chat_conversations WHERE id = ?)))
             WHERE conversation_id = ? AND user_id = ?`,
          ).bind(seq, chat.id, chat.id, user.id),
          eventStatement(db, {
            channels: [`private-chat.${chat.id}`],
            event: 'read',
            payload: "json_object('user', user_id, 'seq', last_read_seq)",
            from: 'FROM chat_conversation_members WHERE conversation_id = ? AND user_id = ?',
            values: [chat.id, user.id],
          }),
        ]);
        const { unread, last_read_seq } = await load(chat.id, user.id);
        return { unread, last_read_seq };
      }
      if (path === '/members' && method === 'GET') return { members: await members(chat.id) };
      if (path === '/members' && method === 'POST') {
        if (!manages) throw forbidden();
        const b = await body();
        const id = String(b.user_id || '');
        if (!USER_ID.test(id)) throw invalid('user_id is required.');
        const people = await members(chat.id);
        if (people.length >= MAX_MEMBERS) throw new ChatError(409, 'conflict', `A group has at most ${MAX_MEMBERS} members.`);
        await send([
          db.prepare(
            `INSERT INTO chat_conversation_members (conversation_id, user_id, role, joined_at) VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT DO UPDATE SET left_at = NULL, role = ?3, joined_at = ?4 WHERE left_at IS NOT NULL`,
          ).bind(chat.id, id, b.role === 'admin' ? 'admin' : 'member', now()),
          tell([id], 'conversation', { id: chat.id, rev: 0 }),
        ]);
        return [201, { members: await members(chat.id) }];
      }
      const target = path.match(/^\/members\/([^/]+)$/);
      if (target && method === 'DELETE') {
        await removeMember(chat, user, decodeURIComponent(target[1]));
        return undefined;
      }
      return null;
    },
  };
}
