// Cloudflare Worker: a ready chat page whose messages Hibira stores
// (https://hibira.io/chat-api). This Worker decides who a visitor is and
// which rooms they may open, and signs each call with your app secret, which
// never leaves Cloudflare. It keeps no data. Settings: wrangler.jsonc.
//
// To keep the messages in your own database instead, see ../chat-d1.

import { createApp, isOn } from './app.js';
import { createStore } from './store.js';

export default createApp({
  template: 'chat',
  createStore: (config, env) => createStore(config, { files: isOn(env.ALLOW_FILES ?? 'true') }),
});
