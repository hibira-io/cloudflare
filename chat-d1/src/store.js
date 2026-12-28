// Messages in D1. Every write is one batch, which D1 runs as a transaction:
// the conversation's counters, the message and the event about it are stored
// together or not at all.
//
// Live events say what changed ({ seq, rev, from }), never what was written:
// the text stays between your Worker and the visitor. LIVE_TEXT=true puts the
// message in the event, which saves a request per open page and message.

import { ChatError, credentialsProblem, forbidden, isOn, notFound } from './app.js';
import { eventStatement, publishNow } from './outbox.js';
import { privateChats } from './private.js';
import { keepDays } from './retention.js';

const MAX_CHANGES = 200;
const MAX_EMOJI = 20;
const MAX_LIVE_BYTES = 8000;

const MESSAGE = `m.*, q.name AS q_name, q.sender_id AS q_sender, substr(q.text, 1, 200) AS q_text, q.deleted_at AS q_deleted,
  (SELECT json_group_array(json_array(r.emoji, r.user_id, r.created_at)) FROM chat_reactions r
   WHERE r.conversation_id = m.conversation_id AND r.seq = m.seq) AS reactions`;
const FROM = `chat_messages m LEFT JOIN chat_messages q ON q.conversation_id = m.conversation_id AND q.seq = m.reply_to_seq`;

export function createStore(config, env, ctx) {
  const db = env.DB;
  const liveText = isOn(env.LIVE_TEXT);
  const priv = isOn(env.PRIVATE_CHATS) ? privateChats(db, { publish: (rows) => later(rows) }) : null;

  function later(rows) {
    const work = publishNow(db, config, rows).catch((err) => console.error(err));
    if (ctx?.waitUntil) ctx.waitUntil(work);
  }

  // The event goes out with the message in it when LIVE_TEXT is on and it
  // fits. The stored row keeps the short form for a retry.
  function announce(rows, message) {
    if (liveText && message) {
      rows = rows.map((row) => {
        const payload = JSON.stringify({ ...JSON.parse(row.payload), message });
        const fits = row.event.startsWith('message') || row.event === 'reaction';
        return fits && new TextEncoder().encode(payload).length <= MAX_LIVE_BYTES ? { ...row, payload } : row;
      });
    }
    if (rows.length) later(rows);
  }

  const one = (chat, seq) => db.prepare(`SELECT ${MESSAGE} FROM ${FROM} WHERE m.conversation_id = ? AND m.seq = ?`).bind(chat.id, seq);

  async function mayWrite(user) {
    if (await db.prepare('SELECT 1 FROM chat_blocked_users WHERE user_id = ?').bind(user.id).first()) {
      throw new ChatError(403, 'forbidden', 'You were blocked in this chat.', 'blocked');
    }
  }

  // Runs statements that change one message, moves the conversation's rev and
  // stores the event. where decides, inside the transaction, whether the
  // change still applies.
  async function change(chat, seq, event, where, values, statements) {
    const applies = `EXISTS (SELECT 1 FROM chat_messages WHERE conversation_id = ? AND seq = ? AND deleted_at IS NULL ${where})`;
    const results = await db.batch([
      db.prepare(`UPDATE chat_conversations SET rev = rev + 1 WHERE id = ? AND ${applies} RETURNING rev`).bind(chat.id, chat.id, seq, ...values),
      eventStatement(db, {
        channels: [`private-chat.${chat.id}`],
        event,
        payload: "json_object('seq', ?, 'rev', c.rev)",
        from: `FROM chat_conversations c WHERE c.id = ? AND ${applies}`,
        values: [seq, chat.id, chat.id, seq, ...values],
      }),
      ...statements,
      one(chat, seq),
    ]);
    if (!results[0].results.length) throw new ChatError(409, 'conflict', 'This message has changed since. Reload it.');
    const message = toMessage(results.at(-1).results[0]);
    announce(results[1].results, message);
    return message;
  }

  async function existing(chat, seq) {
    const row = await one(chat, seq).first();
    if (!row) throw new ChatError(404, 'not_found', 'Message not found.');
    if (row.deleted_at) throw new ChatError(409, 'conflict', 'This message was deleted.');
    return row;
  }
  const rev = '(SELECT rev FROM chat_conversations WHERE id = ?)';

  return {
    keepDays: (room) => keepDays(env.RETENTION_DAYS, room),
    access: priv?.access,
    route: priv?.route,

    async problem() {
      try {
        await db.prepare('SELECT 1 FROM chat_outbox LIMIT 1').first();
      } catch {
        return 'noDatabase';
      }
      return credentialsProblem(config);
    },

    async messages(chat, { after, sinceRev, before, limit }) {
      const conversation = db.prepare('SELECT last_seq, rev FROM chat_conversations WHERE id = ?').bind(chat.id);
      const list = (where, order, ...values) => db.prepare(`SELECT ${MESSAGE} FROM ${FROM} WHERE m.conversation_id = ? AND ${where} ORDER BY ${order} LIMIT ?`).bind(chat.id, ...values);
      if (before !== undefined) {
        const [state, page] = await db.batch([conversation, list('m.seq < ?', 'm.seq DESC', before, limit + 1)]);
        const { last_seq = 0, rev: now = 0 } = state.results[0] || {};
        return { messages: page.results.slice(0, limit).reverse().map(toMessage), changes: [], rev: now, last_seq, has_more: page.results.length > limit };
      }
      const from = after ?? 0;
      const [state, page, changed] = await db.batch([
        conversation,
        list('m.seq > ?', 'm.seq', from, limit + 1),
        ...(sinceRev === undefined ? [] : [list('m.changed_rev > ? AND m.seq <= ?', 'm.changed_rev', sinceRev, from, MAX_CHANGES)]),
      ]);
      const { last_seq = 0, rev: now = 0 } = state.results[0] || {};
      const changes = (changed?.results || []).map(toMessage);
      return {
        messages: page.results.slice(0, limit).map(toMessage),
        changes,
        // Cut short: the next read goes on from the last change in here.
        rev: changes.length === MAX_CHANGES ? changes.at(-1).rev : now,
        last_seq,
        has_more: page.results.length > limit,
      };
    },

    async send(chat, user, { name, text, metadata, clientId, replyTo }) {
      const id = ulid();
      const now = new Date().toISOString();
      // Nothing is stored when this message already is, or for someone blocked.
      const fresh = `NOT EXISTS (SELECT 1 FROM chat_messages WHERE conversation_id = ? AND sender_id = ? AND client_id = ?)
        AND NOT EXISTS (SELECT 1 FROM chat_blocked_users WHERE user_id = ?)`;
      const freshValues = [chat.id, user.id, clientId, user.id];
      const results = await db.batch([
        db.prepare("INSERT INTO chat_conversations (id, type, title, created_at) SELECT ?, 'room', ?, ? WHERE ? = 1 ON CONFLICT DO NOTHING").bind(chat.id, chat.title || null, now, chat.room ? 1 : 0),
        db.prepare(`UPDATE chat_conversations SET last_seq = last_seq + 1, rev = rev + 1, last_message_at = ? WHERE id = ? AND ${fresh}`).bind(now, chat.id, ...freshValues),
        db.prepare(
          `INSERT INTO chat_messages (conversation_id, seq, id, rev, sender_id, name, text, metadata, reply_to_seq, client_id, created_at)
           SELECT c.id, c.last_seq, ?, c.rev, ?, ?, ?, ?, (SELECT seq FROM chat_messages WHERE conversation_id = c.id AND seq = ?), ?, ?
           FROM chat_conversations c WHERE c.id = ? AND ${fresh}`,
        ).bind(id, user.id, name, text, JSON.stringify(metadata), replyTo, clientId, now, chat.id, ...freshValues),
        eventStatement(db, {
          channels: [`private-chat.${chat.id}`],
          event: 'message',
          payload: "json_object('seq', m.seq, 'from', m.sender_id, 'rev', m.rev)",
          from: 'FROM chat_conversations c JOIN chat_messages m ON m.conversation_id = c.id AND m.seq = c.last_seq WHERE c.id = ? AND m.id = ?',
          values: [chat.id, id],
        }),
        db.prepare(`SELECT ${MESSAGE} FROM chat_conversations c JOIN ${FROM} WHERE c.id = ? AND m.conversation_id = c.id AND m.seq = c.last_seq AND m.id = ?`).bind(chat.id, id),
      ]);
      const stored = results.at(-1).results[0];
      if (stored) {
        const message = toMessage(stored);
        announce(results[3].results, message);
        if (!chat.room) await priv.touched(chat, message.rev);
        return { message, created: true };
      }
      const earlier = clientId && await db.prepare(`SELECT ${MESSAGE} FROM ${FROM} WHERE m.conversation_id = ? AND m.sender_id = ? AND m.client_id = ?`).bind(chat.id, user.id, clientId).first();
      if (earlier) return { message: toMessage(earlier), created: false };
      await mayWrite(user);
      throw notFound();
    },

    async edit(chat, user, seq, text) {
      await mayWrite(user);
      if ((await existing(chat, seq)).sender_id !== user.id) throw forbidden('Only the sender can edit a message.');
      return change(chat, seq, 'message.updated', 'AND sender_id = ?', [user.id], [
        db.prepare(`UPDATE chat_messages SET text = ?, edited_at = ?, rev = ${rev}, changed_rev = ${rev} WHERE conversation_id = ? AND seq = ? AND sender_id = ? AND deleted_at IS NULL`)
          .bind(text, new Date().toISOString(), chat.id, chat.id, chat.id, seq, user.id),
      ]);
    },

    // The text and the reactions are gone from the database too.
    async remove(chat, user, seq) {
      if ((await existing(chat, seq)).sender_id !== user.id && !(user.moderator && chat.room)) throw forbidden('Only the sender or a moderator can delete a message.');
      return change(chat, seq, 'message.deleted', '', [], [
        db.prepare(`UPDATE chat_messages SET text = '', metadata = NULL, deleted_at = ?, rev = ${rev}, changed_rev = ${rev} WHERE conversation_id = ? AND seq = ? AND deleted_at IS NULL`)
          .bind(new Date().toISOString(), chat.id, chat.id, chat.id, seq),
        db.prepare('DELETE FROM chat_reactions WHERE conversation_id = ? AND seq = ?').bind(chat.id, seq),
      ]);
    },

    async react(chat, user, seq, emoji, on) {
      await mayWrite(user);
      const message = toMessage(await existing(chat, seq));
      if (Boolean(message.reactions[emoji]?.includes(user.id)) === on) return message;
      if (on && !message.reactions[emoji] && Object.keys(message.reactions).length >= MAX_EMOJI) throw new ChatError(409, 'conflict', `A message has at most ${MAX_EMOJI} different reactions.`);
      return change(chat, seq, 'reaction', '', [], [
        on
          ? db.prepare('INSERT INTO chat_reactions (conversation_id, seq, user_id, emoji, created_at) SELECT ?1, ?2, ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM chat_messages WHERE conversation_id = ?1 AND seq = ?2 AND deleted_at IS NULL) ON CONFLICT DO NOTHING')
            .bind(chat.id, seq, user.id, emoji, new Date().toISOString())
          : db.prepare('DELETE FROM chat_reactions WHERE conversation_id = ? AND seq = ? AND user_id = ? AND emoji = ?').bind(chat.id, seq, user.id, emoji),
        db.prepare(`UPDATE chat_messages SET rev = ${rev}, changed_rev = ${rev} WHERE conversation_id = ? AND seq = ? AND deleted_at IS NULL`).bind(chat.id, chat.id, chat.id, seq),
      ]);
    },

    async block(id, on, by) {
      await (on
        ? db.prepare('INSERT INTO chat_blocked_users (user_id, blocked_by, created_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING').bind(id, by.id, new Date().toISOString())
        : db.prepare('DELETE FROM chat_blocked_users WHERE user_id = ?').bind(id)).run();
    },
  };
}

function toMessage(row) {
  const reactions = {};
  for (const [emoji, user] of JSON.parse(row.reactions).sort((a, b) => a[2].localeCompare(b[2]))) (reactions[emoji] ??= []).push(user);
  return {
    id: row.id,
    seq: row.seq,
    rev: row.rev,
    sender: row.sender_id,
    name: row.name || undefined,
    kind: 'text',
    text: row.text,
    metadata: row.metadata ? JSON.parse(row.metadata) : null,
    reply_to: row.reply_to_seq,
    quote: row.reply_to_seq && row.q_sender ? { seq: row.reply_to_seq, sender: row.q_sender, name: row.q_name || undefined, text: row.q_text, deleted: Boolean(row.q_deleted) } : undefined,
    client_id: row.client_id,
    reactions,
    attachments: [],
    created_at: row.created_at,
    edited_at: row.edited_at,
    deleted_at: row.deleted_at,
  };
}

// An ID that sorts by time (https://github.com/ulid/spec).
export function ulid(now = Date.now()) {
  const chars = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  let time = '';
  for (let i = 0, n = now; i < 10; i++, n = Math.floor(n / 32)) time = chars[n % 32] + time;
  return time + [...crypto.getRandomValues(new Uint8Array(16))].map((b) => chars[b % 32]).join('');
}
