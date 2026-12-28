// One room's messages, kept in step with the server.
//
// A live event either carries the message (chat.message) or only says that
// something changed ("message", "message.updated", ...). Either way, whatever
// is missing is read again from the Worker, so a lost event never loses a
// message.

import { call } from './connection.js';

const PAGE = 50;

export class Room {
  constructor(key, onchange) {
    this.key = key;
    this.path = `/api/chat/conversations/${encodeURIComponent(key)}`;
    this.onchange = onchange;
    this.messages = new Map(); // seq -> message
    this.pending = [];
    this.last = 0;
    this.rev = 0;
    this.more = false;
    this.loaded = false;
  }

  sorted() {
    return [...this.messages.values()].sort((a, b) => a.seq - b.seq);
  }

  async open() {
    const page = await call('GET', `${this.path}/messages?before=${Number.MAX_SAFE_INTEGER}&limit=${PAGE}`);
    page.messages.forEach((m) => this.put(m));
    this.last = Math.max(this.last, page.last_seq || 0);
    this.rev = Math.max(this.rev, page.rev || 0);
    this.more = page.has_more;
    this.loaded = true;
    this.onchange();
  }

  async older() {
    const first = Math.min(...this.messages.keys(), this.oldest ?? Infinity);
    if (!Number.isFinite(first)) return;
    const page = await call('GET', `${this.path}/messages?before=${first}&limit=${PAGE}`);
    page.messages.forEach((m) => this.put(m));
    // A page can hold nothing to show; go on from where it started.
    this.oldest = Math.max(first - PAGE, 1);
    this.more = page.has_more;
    this.onchange();
  }

  // Reads what is new and what changed. Calls that come in meanwhile become
  // one more read at the end.
  async sync() {
    if (!this.loaded) return;
    if (this.syncing) {
      this.again = true;
      return;
    }
    this.syncing = true;
    try {
      do {
        this.again = false;
        const page = await call('GET', `${this.path}/messages?after=${this.last}&since_rev=${this.rev}&limit=100`);
        for (const m of page.changes || []) if (this.messages.has(m.seq)) this.put(m);
        page.messages.forEach((m) => this.put(m));
        this.rev = Math.max(this.rev, page.rev || 0);
        this.last = Math.max(this.last, page.has_more ? page.messages.at(-1)?.seq ?? this.last : page.last_seq || 0);
        if (page.has_more && page.messages.length) this.again = true;
      } while (this.again);
      this.onchange();
    } finally {
      this.syncing = false;
    }
  }

  // Many people get the same event at once; a short random wait spreads their
  // reads and turns a burst of events into one read.
  syncSoon() {
    this.timer ??= setTimeout(() => {
      this.timer = undefined;
      this.sync().catch(() => {});
    }, 50 + Math.random() * 250);
  }

  // Returns the message when the event brought a new one from someone.
  event(name, data) {
    const { message } = data;
    if (message) {
      const isNew = !this.messages.has(message.seq) && message.seq > this.last;
      const gap = message.seq > this.last + 1;
      if (isNew || this.messages.has(message.seq)) this.put(message);
      if (gap || message.rev > this.rev + 1) this.syncSoon();
      else {
        this.last = Math.max(this.last, message.seq);
        this.rev = Math.max(this.rev, message.rev || 0);
      }
      this.onchange();
      return isNew ? message : null;
    }
    if (!(data.rev <= this.rev)) this.syncSoon();
    return name === 'message' && data.seq > this.last ? { sender: data.from } : null;
  }

  put(raw) {
    if (raw.visible_to?.length) return;
    const m = {
      ...raw,
      metadata: raw.metadata || {},
      quote: raw.quote || (raw.reply_to && typeof raw.reply_to === 'object' ? raw.reply_to : null),
      files: (raw.attachments || []).map((f) => ({ ...f, type: f.content_type || f.mime || '' })),
    };
    const known = this.messages.get(m.seq);
    if (known?.rev && m.rev && known.rev > m.rev) return;
    this.messages.set(m.seq, m);
    this.pending = this.pending.filter((p) => p.seq !== m.seq && !(m.client_id && p.client_id === m.client_id));
  }

  // The message shows at once and is marked when it couldn't be sent.
  async send(draft) {
    draft.failed = false;
    if (!this.pending.includes(draft)) this.pending.push(draft);
    this.onchange();
    try {
      const { message } = await call('POST', `${this.path}/messages`, {
        text: draft.text,
        name: draft.name,
        client_id: draft.client_id,
        ...(draft.reply_to ? { reply_to: draft.reply_to } : {}),
        ...(draft.files?.length ? { files: draft.files } : {}),
      });
      this.pending = this.pending.filter((p) => p !== draft);
      if (message.seq > this.last + 1) this.syncSoon();
      else this.last = Math.max(this.last, message.seq);
      this.put(message);
    } catch (err) {
      draft.failed = true;
      throw err;
    } finally {
      this.onchange();
    }
  }

  async change(method, seq, path, body) {
    const { message } = await call(method, `${this.path}/messages/${seq}${path}`, body);
    if (message) this.put(message);
    this.onchange();
  }
  edit(seq, text) {
    return this.change('PATCH', seq, '', { text });
  }
  remove(seq) {
    return this.change('DELETE', seq, '');
  }
  react(seq, emoji, on) {
    return on ? this.change('POST', seq, '/reactions', { emoji }) : this.change('DELETE', seq, `/reactions?emoji=${encodeURIComponent(emoji)}`);
  }

  typing() {
    return call('POST', `${this.path}/typing`, {}).catch(() => {});
  }

  // Asks for a place, then sends the file straight to storage.
  async upload(file) {
    const info = { name: file.name || 'file', content_type: file.type || 'application/octet-stream' };
    const place = await call('POST', `${this.path}/files`, { ...info, size: file.size });
    const res = await fetch(place.upload.url, { method: place.upload.method, headers: place.upload.headers, body: file });
    if (!res.ok) throw Object.assign(new Error('upload failed'), { reason: 'files' });
    return { id: place.id ?? place.attachment?.id, ...info };
  }
}
