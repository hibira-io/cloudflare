// How long messages are kept: RETENTION_DAYS.
//
//   ""  or "0"                      for good
//   "90"                            90 days
//   "90,help=365,product-*=30"      90 days, but a year in the room "help"
//                                   and 30 days in every product room
//   "help=30"                       30 days in "help", for good elsewhere
//
// Older messages are deleted from the database, not hidden. D1's Time Travel
// can still bring the database back to an earlier minute for 7 days (30 on
// Workers Paid).

import { escape, list } from './auth.js';

const DAY = 86_400_000;

export function keepDays(rules, room) {
  let days = 0;
  let exact = false;
  for (const rule of list(rules || '')) {
    const [name, value] = rule.includes('=') ? rule.split('=').map((s) => s.trim()) : ['', rule];
    const n = Number(value);
    // A rule nobody can read must never delete anything.
    if (!/^\d{1,5}$/.test(value)) continue;
    if (!name) {
      if (!exact) days = n;
    } else if (new RegExp(`^${name.split('*').map(escape).join('.*')}$`).test(room)) {
      days = n;
      exact = true;
    }
  }
  return days;
}

// The room's name in the settings, from the conversation's ID.
const roomName = (id) => id.replace(/^(room|page)-/, '');

// Deletes at most PURGE_PER_HOUR messages a run. D1's free plan counts
// deletes as writes, and a long backlog shouldn't use up the day's writes.
export async function purge(db, env, now = Date.now()) {
  if (!list(env.RETENTION_DAYS || '').length) return 0;
  let left = Math.max(Number(env.PURGE_PER_HOUR) || 500, 1);
  let deleted = 0;
  const { results } = await db.prepare(
    `SELECT c.id, (SELECT m.created_at FROM chat_messages m WHERE m.conversation_id = c.id ORDER BY m.seq LIMIT 1) AS oldest
     FROM chat_conversations c`,
  ).all();
  for (const { id, oldest } of results) {
    const days = keepDays(env.RETENTION_DAYS, roomName(id));
    if (!days || !oldest || left <= 0) continue;
    const cutoff = new Date(now - days * DAY).toISOString();
    if (oldest >= cutoff) continue;
    const first = await db.prepare('SELECT seq, created_at FROM chat_messages WHERE conversation_id = ? ORDER BY seq LIMIT ?').bind(id, left).all();
    const old = first.results.filter((m) => m.created_at < cutoff);
    const upTo = old.at(-1).seq;
    await db.batch([
      db.prepare('DELETE FROM chat_reactions WHERE conversation_id = ? AND seq <= ?').bind(id, upTo),
      db.prepare('DELETE FROM chat_messages WHERE conversation_id = ? AND seq <= ?').bind(id, upTo),
    ]);
    deleted += old.length;
    left -= old.length;
  }
  return deleted;
}
