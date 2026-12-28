// Talks to the Worker: who the visitor is, the routes under /api/chat, and
// the live connection.

const PASS = 'hibira-chat-guest';
const NAME = 'hibira-chat-name';
const TOKEN_WAIT_MS = 8000;

export class RequestError extends Error {
  constructor(status, reason, message) {
    super(message);
    Object.assign(this, { status, reason });
  }
}

export const visitor = {
  token: '',
  pass: read(PASS),
  name: read(NAME),
  setName(name) {
    this.name = name;
    write(NAME, name);
  },
};

const embedded = window.parent !== window;
let waiting = [];
const listeners = {};

// Messages to and from embed.js in the page around the chat.
export function tellSite(type, data = {}) {
  if (embedded) window.parent.postMessage({ hibiraChat: type, ...data }, '*');
}
export function onSite(type, fn) {
  listeners[type] = fn;
}
window.addEventListener('message', (e) => {
  if (!embedded || e.source !== window.parent || !e.data?.hibiraChat) return;
  if (e.data.hibiraChat === 'token') {
    const token = typeof e.data.token === 'string' ? e.data.token : '';
    if (waiting.length) {
      waiting.forEach((done) => done(token));
      waiting = [];
    } else if (token !== visitor.token) {
      visitor.token = token;
      listeners.token?.();
    }
    return;
  }
  listeners[e.data.hibiraChat]?.(e.data);
});

function askSiteForToken() {
  return new Promise((resolve) => {
    waiting.push(resolve);
    tellSite('token?');
    setTimeout(() => resolve(''), TOKEN_WAIT_MS);
  });
}

// ?embed=1 means embed.js is around this page and may know the visitor. A
// link of your own can carry the token after #, which browsers never send.
export async function findToken() {
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get('token')) {
    visitor.token = hash.get('token');
    history.replaceState(null, '', location.pathname + location.search);
  } else if (embedded && new URLSearchParams(location.search).has('embed')) {
    visitor.token = await askSiteForToken();
  }
}

export async function call(method, path, body, retried = false) {
  const headers = {};
  if (visitor.token) headers.Authorization = `Bearer ${visitor.token}`;
  if (visitor.pass) headers['X-Chat-Guest'] = visitor.pass;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new RequestError(0, 'unavailable', 'offline');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (res.ok) return data;
  // A login token lives for minutes: get a new one and try again.
  if (res.status === 401 && visitor.token && embedded && !retried) {
    const fresh = await askSiteForToken();
    if (fresh && fresh !== visitor.token) {
      visitor.token = fresh;
      return call(method, path, body, true);
    }
  }
  throw new RequestError(res.status, data.error?.reason || 'unavailable', data.error?.message || '');
}

export async function startSession(room) {
  const session = await call('POST', '/api/chat/session', { room, guest: visitor.pass, name: visitor.name });
  if (session.guest) {
    visitor.pass = session.guest;
    write(PASS, session.guest);
  }
  return session;
}

export function connect({ key, host }) {
  const { hostname, port, protocol } = new URL(/^https?:/.test(host) ? host : `https://${host}`);
  const tls = protocol === 'https:';
  return new window.Pusher(key, {
    cluster: 'hibira',
    wsHost: hostname,
    wsPort: Number(port) || 80,
    wssPort: Number(port) || 443,
    forceTLS: tls,
    enabledTransports: ['ws', 'wss'],
    disableStats: true,
    channelAuthorization: {
      customHandler: ({ socketId, channelName }, done) => {
        call('POST', '/pusher/auth', { socket_id: socketId, channel_name: channelName, name: visitor.name })
          .then((auth) => done(null, auth), (err) => done(err, null));
      },
    },
  });
}

// Browsers can refuse storage (private windows, blocked cookies). The chat
// still works, the visitor is just new next time.
function read(key) {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch { /* not remembered */ }
}
