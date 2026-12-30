// Cloudflare Worker: a ready chat page whose messages live in your own D1
// database. Hibira (https://hibira.io) carries the live part: it tells open
// pages that something changed, and they read it from this Worker. Settings:
// wrangler.jsonc, tables: migrations/.
//
// To let Hibira store the messages instead, see ../chat.

import { createApp } from './app.js';
import { settings as cleanSettings } from './auth.js';
import { publishWaiting, tidy } from './outbox.js';
import { purge } from './retention.js';
import { createStore } from './store.js';
import { readConfig } from './visitor.js';

const app = createApp({
  template: 'chat-d1',
  createStore,
  settings: (env) => [
    { name: 'DB (D1)', set: Boolean(env.DB), required: true },
    { name: 'RETENTION_DAYS', set: Boolean(env.RETENTION_DAYS), required: false },
  ],
});

export default {
  ...app,
  // Every minute (triggers in wrangler.jsonc): events Hibira didn't get the
  // first time. Every hour: messages older than RETENTION_DAYS.
  async scheduled(event, vars) {
    const env = cleanSettings(vars);
    await publishWaiting(env.DB, readConfig(env));
    if (new Date(event.scheduledTime).getUTCMinutes() !== 0) return;
    await tidy(env.DB);
    await purge(env.DB, env);
  },
};
