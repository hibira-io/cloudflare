// Enough of D1 for the tests, on Node's own SQLite (Node 22 and later).
import { readFileSync, readdirSync } from 'node:fs';

const sqlite = await import('node:sqlite').catch(() => null);
export const skip = sqlite ? false : 'needs node:sqlite (Node 22)';

export function database() {
  const db = new sqlite.DatabaseSync(':memory:');
  const dir = new URL('../migrations/', import.meta.url);
  for (const file of readdirSync(dir).sort()) db.exec(readFileSync(new URL(file, dir), 'utf8'));
  const statement = (sql, values = []) => ({
    bind: (...v) => statement(sql, v),
    all: async () => ({ results: db.prepare(sql).all(...values).map((r) => ({ ...r })) }),
    first: async () => db.prepare(sql).get(...values) ?? null,
    run: async () => { db.prepare(sql).run(...values); return {}; },
    now: () => ({ results: db.prepare(sql).all(...values).map((r) => ({ ...r })) }),
  });
  return {
    prepare: (sql) => statement(sql),
    async batch(statements) {
      db.exec('BEGIN');
      try {
        const results = statements.map((s) => s.now());
        db.exec('COMMIT');
        return results;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
  };
}
