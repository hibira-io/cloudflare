// Live events. Each one is stored in the same transaction as the change it
// announces, so a change is never announced that didn't happen, and never
// forgotten when Hibira can't be reached for a moment.

import { hibira } from './hibira.js';

const HOLD_MS = 30_000; // how long a request has to publish its own event
const MAX_ATTEMPTS = 12;
const MAX_WAIT_MS = 5 * 60_000;

// The statement that stores an event, for the batch with the change.
// payload is SQL and from is what follows it: the row must only appear when
// the change did. values fill the question marks in both. RETURNING gives the row back for publishNow.
export function eventStatement(db, { channels, event, payload, from, values = [] }) {
  return db.prepare(
    `INSERT INTO chat_outbox (channels, event, available_at, payload)
     SELECT ?, ?, ?, ${payload} ${from} RETURNING id, channels, event, payload, attempts`,
  ).bind(channels.join(' '), event, Date.now() + HOLD_MS, ...values);
}

export async function publishNow(db, config, rows) {
  await Promise.all(rows.map(async (row) => {
    const res = await hibira(config, 'POST', '/events', {
      body: { name: row.event, channels: row.channels.split(' '), data: row.payload },
    });
    if (res.ok) {
      await db.prepare('DELETE FROM chat_outbox WHERE id = ?').bind(row.id).run();
      return;
    }
    const attempts = row.attempts + 1;
    const wait = Math.min(1000 * 2 ** attempts, MAX_WAIT_MS) * (0.75 + Math.random() / 2);
    console.error(`event ${row.id} not published (${res.status}), attempt ${attempts}`);
    await db.prepare('UPDATE chat_outbox SET attempts = ?, available_at = ?, dead_at = ? WHERE id = ?')
      .bind(attempts, Math.round(Date.now() + wait), attempts >= MAX_ATTEMPTS ? new Date().toISOString() : null, row.id).run();
  }));
}

// What is left over. Taking a row moves its time, so two runs never publish
// the same one.
export async function publishWaiting(db, config) {
  const { results } = await db.prepare(
    `UPDATE chat_outbox SET available_at = ?1 + 60000
     WHERE id IN (SELECT id FROM chat_outbox WHERE dead_at IS NULL AND available_at <= ?1 ORDER BY id LIMIT 40)
     RETURNING id, channels, event, payload, attempts`,
  ).bind(Date.now()).all();
  if (results.length) await publishNow(db, config, results);
  return results.length;
}

// Events given up on stay for a week, so you can look into it.
export function tidy(db, now = Date.now()) {
  return db.prepare('DELETE FROM chat_outbox WHERE dead_at < ?').bind(new Date(now - 7 * 86_400_000).toISOString()).run();
}
