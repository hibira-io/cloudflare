// Messages in the Hibira Chat API (https://hibira.io/chat-api/reference).
//
// Everyone in a room follows it on the room's channel (a watcher of the
// conversation), however many they are. Only people who write become members,
// and only the latest writers stay members: that is fewer events per message,
// and a room holds more people than a conversation has members.

import { createHash } from 'node:crypto';
import { ChatError, credentialsProblem, forbidden, invalid } from './app.js';
import { hibira } from './hibira.js';

const WRITERS = 20;
const MAX_FILE = 25 * 1024 * 1024;
// How many earlier messages a page that comes back re-reads for changes.
const RECHECK = 50;

export function createStore(config, { files = true } = {}) {
  const api = (method, path, options) => hibira(config, method, `/chat${path}`, options);
  const conversation = (chat) => `/conversations/${encodeURIComponent(chat.id)}`;

  async function join(chat, userId) {
    const found = await api('GET', conversation(chat));
    if (!found.ok && found.status !== 404) return found;
    const current = found.data.conversation;
    const others = (current?.members || [])
      .filter((m) => m.user_id !== userId)
      .sort((a, b) => (b.read_seq || 0) - (a.read_seq || 0))
      .slice(0, WRITERS - 1)
      .map((m) => m.user_id);
    return api('PUT', conversation(chat), {
      body: {
        name: current?.name || chat.title,
        metadata: current?.metadata || { source: 'cloudflare-chat' },
        members: [userId, ...others],
        watchers: [`private-chat.${chat.id}`],
      },
    });
  }

  // Runs a call as the user, adding them to the conversation if they aren't.
  async function asMember(chat, userId, call) {
    let res = await call();
    for (let i = 0; i < 3 && needsMember(res); i++) {
      const joined = await join(chat, userId);
      if (!joined.ok) throw apiError(joined);
      res = await call();
    }
    if (!res.ok) throw apiError(res);
    return res;
  }

  return {
    async problem() {
      const res = await api('GET', '/usage');
      if (res.ok) return undefined;
      if (res.status === 403 && /not enabled/i.test(res.data.error || '')) return 'chatOff';
      return credentialsProblem(config);
    },

    // Notes limited to a role (visible_to) are for your own staff tools and
    // never leave this Worker.
    async messages(chat, { after, before, limit }) {
      let query;
      let from = 0;
      if (before !== undefined) {
        const last = await api('GET', `${conversation(chat)}/messages`, { query: { last: '1' } });
        if (last.status === 404) return { messages: [], changes: [], rev: 0, last_seq: 0, has_more: false };
        if (!last.ok) throw apiError(last);
        const end = Math.min(before, last.data.last_seq + 1);
        from = Math.max(end - 1 - limit, 0);
        if (end - 1 - from < 1) return { messages: [], changes: [], rev: 0, last_seq: last.data.last_seq, has_more: false };
        query = { after: from, limit: end - 1 - from };
      } else {
        from = Math.max((after ?? 0) - RECHECK, 0);
        query = { after: from, limit: limit + (after ?? 0) - from };
      }
      const res = await api('GET', `${conversation(chat)}/messages`, { query: { after: String(query.after), limit: String(query.limit) } });
      if (res.status === 404) return { messages: [], changes: [], rev: 0, last_seq: 0, has_more: false };
      if (!res.ok) throw apiError(res);
      const all = (res.data.messages || []).filter((m) => !m.visible_to?.length);
      const messages = before !== undefined ? all : all.filter((m) => m.seq > (after ?? 0));
      const end = res.data.messages?.at(-1)?.seq ?? query.after;
      return {
        messages,
        changes: before !== undefined ? [] : all.filter((m) => m.seq <= (after ?? 0)),
        rev: 0,
        last_seq: res.data.last_seq || 0,
        has_more: before !== undefined ? from > 0 : end < (res.data.last_seq || 0),
      };
    },

    async send(chat, user, { name, text, metadata, clientId, replyTo, files: attached }) {
      if (attached.length && user.guest) throw forbidden('Guests cannot send files.');
      const body = {
        user_id: user.id,
        name,
        text,
        metadata,
        push: 'never',
        ...(replyTo ? { reply_to: replyTo } : {}),
        ...(attached.length
          ? { attachments: attached.map((f) => ({ id: String(f?.id), name: String(f?.name), content_type: String(f?.content_type) })) }
          : clientId ? { idempotency_key: createHash('sha256').update(`${user.id}\n${clientId}`).digest('hex') } : {}),
      };
      const res = await asMember(chat, user.id, () => api('POST', `${conversation(chat)}/messages`, { body }));
      return { message: res.data.message, created: !res.data.duplicate };
    },

    async edit(chat, user, seq, text) {
      const res = await asMember(chat, user.id, () => api('PUT', `${conversation(chat)}/messages/${seq}`, { body: { user_id: user.id, text } }));
      return res.data.message;
    },

    // People delete their own messages; a moderator deletes any, as the app.
    async remove(chat, user, seq) {
      const path = `${conversation(chat)}/messages/${seq}`;
      if (!user.moderator) return (await asMember(chat, user.id, () => api('DELETE', path, { query: { user_id: user.id } }))).data.message;
      const res = await api('DELETE', path);
      if (!res.ok) throw apiError(res);
      return res.data.message;
    },

    async react(chat, user, seq, emoji, on) {
      const path = `${conversation(chat)}/messages/${seq}/reactions`;
      const res = await asMember(chat, user.id, () => (on
        ? api('POST', path, { body: { user_id: user.id, emoji } })
        : api('DELETE', path, { query: { user_id: user.id, emoji } })));
      return res.data.message;
    },

    async block(id, on, by) {
      const path = `/users/${encodeURIComponent(id)}/ban`;
      const res = on ? await api('POST', path, { body: { reason: `blocked by ${by.id}` } }) : await api('DELETE', path);
      if (!res.ok) throw apiError(res);
    },

    // The page uploads the file straight to storage with the link this gives.
    ...(files ? {
      async upload(chat, user, body) {
        if (user.guest) throw forbidden('Guests cannot send files.');
        const size = Number(body.size);
        if (!Number.isInteger(size) || size < 1 || size > MAX_FILE) throw invalid('Files can be up to 25 MB.', 'file_size');
        const file = {
          user_id: user.id,
          name: String(body.name || 'file').replace(/[/\\\0]/g, '_').slice(0, 200),
          content_type: String(body.content_type || 'application/octet-stream'),
          size,
        };
        return (await asMember(chat, user.id, () => api('POST', `${conversation(chat)}/attachments`, { body: file }))).data;
      },
    } : {}),
  };
}

function needsMember(res) {
  return (res.status === 404 && /conversation not found/i.test(res.data.error || ''))
    || (res.status === 403 && /not a member/i.test(res.data.error || ''));
}

function apiError({ status, data }) {
  const said = data.error || `Hibira answered ${status}`;
  if (status === 429) return new ChatError(429, 'rate_limited', said, /monthly active/i.test(said) ? 'full' : 'slow');
  if (status === 422) return new ChatError(422, 'invalid', said, 'word');
  if (status === 403 && /banned|muted/i.test(said)) return new ChatError(403, 'forbidden', said, 'blocked');
  if (status === 403 && /storage is full/i.test(said)) return new ChatError(403, 'forbidden', said, 'files');
  if (status === 503 && /attachments/i.test(said)) return new ChatError(503, 'error', said, 'files');
  if (status === 401 || (status === 403 && /not enabled/i.test(said))) return new ChatError(502, 'error', said, 'setup');
  const code = { 400: 'invalid', 403: 'forbidden', 404: 'not_found', 409: 'conflict' }[status];
  return code ? new ChatError(status, code, said) : new ChatError(502, 'error', said, 'unavailable');
}
