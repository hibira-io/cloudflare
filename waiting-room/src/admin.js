// The waiting room's live control panel, served by this Worker at
// ADMIN_PATH (for example /hibira-admin): the numbers, open, pause, sold
// out, the admission rate, admit now and the waiting page notice.
//
// Staff sign in with their hibira.io account ("Sign in with Hibira"). The
// panel then takes the team role they have on hibira.io: the app's owner
// and team members get in, viewer members only look, and the activity log
// shows who changed what. With ACCESS_TEAM_DOMAIN and ACCESS_AUD set, the
// path sits behind Cloudflare Access instead and everyone Access lets in
// gets ADMIN_ROLE.
//
// The panel page frames ADMIN_PATH/sign-in, which signs a short token with
// the app secret and sends the frame to hibira.io's panel. The room must
// list this Worker's origin in embed_origins, and the panel comes with
// every paid waiting room plan and the event pass.
import { b64urlText, hmac, verifyJwt } from './auth.js';

const SESSION_COOKIE = '__Host-hibira_admin';
const OAUTH_COOKIE = '__Host-hibira_admin_oauth';
const SESSION_SECONDS = 8 * 60 * 60;
const CLIENT_NAME = 'Waiting room control panel';
const enc = new TextEncoder();
const MARK = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="16" cy="16" r="2.6" fill="currentColor" stroke="none"/><path d="M16 22a6 6 0 0 1 0-12"/><path d="M16 26a10 10 0 0 1 0-20"/><path d="M16 30.2a14.2 14.2 0 0 1 0-28.4"/><path d="M19.86 11.4a6 6 0 0 1 0 9.2"/><path d="M22.43 8.34a10 10 0 0 1 0 15.32"/><path d="M25.13 5.12a14.2 14.2 0 0 1 0 21.76"/></svg>';

export function readAdmin(env) {
  const path = trimSlashes(String(env.ADMIN_PATH || '').trim());
  if (!path) return null;
  if (!/^\/[A-Za-z0-9._~\/-]+$/.test(path)) return { path, error: 'ADMIN_PATH must be a path such as /hibira-admin' };
  if (!env.HIBIRA_APP_ID) return { path, error: 'set HIBIRA_APP_ID (your app ID, on the app page at hibira.io) to use ADMIN_PATH' };
  const team = trimSlashes(String(env.ACCESS_TEAM_DOMAIN || '').trim());
  const access = team && env.ACCESS_AUD
    ? { issuer: team.startsWith('https://') ? team : `https://${team}`, audience: String(env.ACCESS_AUD).trim() }
    : null;
  const role = String(env.ADMIN_ROLE || 'operator').trim();
  if (role !== 'operator' && role !== 'viewer') return { path, error: 'ADMIN_ROLE must be operator or viewer' };
  return {
    path,
    appId: String(env.HIBIRA_APP_ID).trim(),
    hibira: trimSlashes(String(env.HIBIRA_URL || 'https://hibira.io')),
    access,
    role,
  };
}

export function isAdminPath(pathname, admin) {
  return !!admin && (pathname === admin.path || pathname.startsWith(admin.path + '/'));
}

export async function handleAdmin(request, url, admin, room) {
  if (admin.error) return page(500, 'Waiting room panel', `<p>${esc(admin.error)}.</p>`);
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { allow: 'GET' } });
  const sub = url.pathname.slice(admin.path.length) || '/';

  if (admin.access) {
    const who = await accessUser(request, admin.access);
    if (!who) return page(403, 'Waiting room panel', '<p>Cloudflare Access did not sign this request in. Put this path behind your Access application.</p>');
    if (sub === '/sign-in') return toPanel(url, admin, room, { sub: who, name: who });
    if (sub === '/') return panelPage(admin, room, who, false);
    return notFound();
  }

  switch (sub) {
    case '/login':
      return startLogin(url, admin);
    case '/callback':
      return finishLogin(request, url, admin, room);
    case '/logout':
      return redirect(url.origin + admin.path + '/signed-out', { 'set-cookie': cookie(SESSION_COOKIE, '', 0) });
    case '/signed-out':
      return page(200, 'Signed out', `<p>You signed out of the waiting room panel.</p><p><a href="${esc(admin.path)}/login">Sign in again</a></p>`);
  }
  const session = await readSession(request, room.secret[0]);
  if (sub === '/sign-in') {
    if (!session) return page(401, 'Signed out', `<p>Your session ended. <a href="${esc(admin.path)}" target="_top">Sign in again</a>.</p>`);
    return toPanel(url, admin, room, { sub: session.u, name: session.e, hibiraUser: session.u });
  }
  if (sub !== '/') return notFound();
  if (!session) return redirect(url.origin + admin.path + '/login');
  return panelPage(admin, room, session.e, true);
}

// "Sign in with Hibira": OAuth 2 with PKCE (S256), scope email. The client
// ID carries the client's name and redirect URI, so there is nothing to
// register; hibira.io asks the person to confirm the first time.
export function clientId(redirectUri) {
  const json = JSON.stringify({ n: CLIENT_NAME, r: [redirectUri] });
  return 'hkc_' + b64url(enc.encode(json));
}

async function startLogin(url, admin) {
  const state = randomToken();
  const verifier = randomToken() + randomToken();
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(verifier))));
  const redirectUri = url.origin + admin.path + '/callback';
  const to = new URL(admin.hibira + '/oauth/authorize');
  to.search = new URLSearchParams({
    response_type: 'code',
    client_id: clientId(redirectUri),
    redirect_uri: redirectUri,
    scope: 'email',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  }).toString();
  return redirect(to.toString(), { 'set-cookie': cookie(OAUTH_COOKIE, `${state}.${verifier}`, 600) });
}

async function finishLogin(request, url, admin, room) {
  const clear = cookie(OAUTH_COOKIE, '', 0);
  const [state, verifier] = (readCookie(request, OAUTH_COOKIE) || '').split('.');
  const failed = (why) => page(400, "Couldn't sign in", `<p>${esc(why)}</p><p><a href="${esc(admin.path)}/login">Try again</a></p>`, { 'set-cookie': clear });
  if (url.searchParams.get('error')) return failed('Signing in was cancelled.');
  if (!state || !verifier || url.searchParams.get('state') !== state) return failed('The sign-in link expired. Start again from the panel.');

  const redirectUri = url.origin + admin.path + '/callback';
  const tokenRes = await fetch(admin.hibira + '/oauth/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code: url.searchParams.get('code') || '',
      redirect_uri: redirectUri,
      client_id: clientId(redirectUri),
      code_verifier: verifier,
    }),
  });
  if (!tokenRes.ok) return failed('hibira.io did not accept the sign-in. Start again from the panel.');
  const { access_token: token } = await tokenRes.json();
  const infoRes = await fetch(admin.hibira + '/oauth/userinfo', { headers: { authorization: `Bearer ${token}`, accept: 'application/json' } });
  if (!infoRes.ok) return failed('hibira.io did not say who signed in. Start again from the panel.');
  const info = await infoRes.json();
  if (!info.sub || !info.email) return failed('hibira.io did not say who signed in. Start again from the panel.');
  if (!info.email_verified) return failed('Confirm your email address at hibira.io first, then sign in again.');

  const value = await makeSession(room.secret[0], { u: String(info.sub), e: String(info.email), x: Math.floor(Date.now() / 1000) + SESSION_SECONDS });
  const headers = new Headers({ location: url.origin + admin.path, 'cache-control': 'no-store' });
  headers.append('set-cookie', clear);
  headers.append('set-cookie', cookie(SESSION_COOKIE, value, SESSION_SECONDS));
  return new Response(null, { status: 302, headers });
}

// The frame's sign-in: a token signed with the app secret, good for two
// minutes and once, then on to hibira.io's panel.
async function toPanel(url, admin, room, who) {
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: admin.appId, room: room.room, sub: who.sub, name: who.name, role: admin.role, jti: crypto.randomUUID(), iat: now, exp: now + 120 };
  if (who.hibiraUser) claims.hibira_user = who.hibiraUser;
  const jwt = await signJwt(claims, room.secret[0]);
  const to = new URL(admin.hibira + '/embed/waiting-room/sso');
  to.search = new URLSearchParams({ jwt, return_to: (url.searchParams.get('return_to') || '').slice(0, 190) }).toString();
  return redirect(to.toString(), { 'referrer-policy': 'no-referrer' });
}

function panelPage(admin, room, who, canSignOut) {
  const nonce = randomToken();
  const lang = room.lang ? ` data-lang="${esc(room.lang)}"` : '';
  const out = canSignOut ? ` · <a href="${esc(admin.path)}/logout">Sign out</a>` : '';
  const body = `<header><span class="title">${MARK}<strong>Hibira waiting room</strong><span class="room">${esc(room.room)}</span></span><span class="who">${esc(who)}${out}</span></header>
<div data-hibira-waiting-room data-url="${esc(admin.path)}/sign-in"${lang}></div>
<script src="${esc(admin.hibira)}/embed/waiting-room/v1.js" async></script>`;
  const csp = `default-src 'none'; script-src ${admin.hibira}; frame-src 'self' ${admin.hibira}; style-src 'nonce-${nonce}'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`;
  return html(200, `Waiting room · ${room.room}`, body, nonce, { 'content-security-policy': csp });
}

async function accessUser(request, access) {
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) return null;
  const result = await verifyJwt(token, { jwksUrl: `${access.issuer}/cdn-cgi/access/certs`, issuer: access.issuer, audience: access.audience });
  if (!result.ok) return null;
  const who = result.claims.email || result.claims.sub;
  return who ? String(who) : null;
}

// The session cookie: who signed in and until when, with an HMAC keyed
// from the app secret, so rotating the secret signs everyone out.
async function makeSession(secret, data) {
  const body = b64url(enc.encode(JSON.stringify(data)));
  return `${body}.${await hmac(await sessionKey(secret), body)}`;
}

export async function readSession(request, secret) {
  const raw = readCookie(request, SESSION_COOKIE);
  if (!raw) return null;
  const [body, mac] = raw.split('.');
  if (!body || !mac || !safeEqual(mac, await hmac(await sessionKey(secret), body))) return null;
  try {
    const data = JSON.parse(b64urlText(body));
    if (!data.u || !data.e || !(data.x > Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

async function sessionKey(secret) {
  return hmac(secret, 'hibira-waiting-room-admin-session');
}

async function signJwt(claims, secret) {
  const head = b64url(enc.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const body = b64url(enc.encode(JSON.stringify(claims)));
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(`${head}.${body}`));
  return `${head}.${body}.${b64url(new Uint8Array(sig))}`;
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function readCookie(request, name) {
  for (const part of (request.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

function cookie(name, value, maxAge) {
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

function randomToken() {
  return b64url(crypto.getRandomValues(new Uint8Array(24)));
}

function trimSlashes(s) {
  let end = s.length;
  while (end > 0 && s[end - 1] === '/') end--;
  return s.slice(0, end);
}

function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function redirect(location, headers = {}) {
  return new Response(null, { status: 302, headers: { location, 'cache-control': 'no-store', ...headers } });
}

function notFound() {
  return new Response('Not found\n', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}

function page(status, title, body, headers = {}) {
  const nonce = randomToken();
  const csp = `default-src 'none'; style-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`;
  return html(status, title, `<main>${body}</main>`, nonce, { 'content-security-policy': csp, ...headers });
}

function html(status, title, body, nonce, headers) {
  const doc = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>
<style nonce="${nonce}">
:root{color-scheme:light dark;--page:#faf9f7;--ink:#151514;--muted:#6f6d66;--border:#e2e0db;--brand:#e5484d}
@media (prefers-color-scheme:dark){:root{--page:#0f0f10;--ink:#f3f2ef;--muted:#9a9890;--border:#313135;--brand:#ff6369}}
body{margin:0;background:var(--page);color:var(--ink);font:14px/1.6 system-ui,-apple-system,"Segoe UI","Noto Sans",sans-serif}
header{display:flex;flex-wrap:wrap;gap:6px 16px;justify-content:space-between;align-items:center;max-width:1100px;margin:0 auto;padding:12px 16px;border-bottom:2px solid var(--brand)}
.title{display:inline-flex;align-items:center;gap:8px;min-width:0}.title svg{width:24px;height:24px;flex:none;color:var(--brand)}
.room{color:var(--muted);overflow-wrap:anywhere}.who{color:var(--muted);overflow-wrap:anywhere}a{color:inherit}
@media (max-width:520px){header{padding:10px 12px}.title strong{font-size:15px}[data-hibira-waiting-room]{padding:8px 0}}
[data-hibira-waiting-room]{max-width:1100px;margin:0 auto;padding:16px}
main{max-width:440px;margin:15vh auto 0;padding:0 16px;text-align:center}main a{color:var(--brand);font-weight:600}
</style></head><body>${body}</body></html>`;
  return new Response(doc, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
      'x-robots-tag': 'noindex',
      ...headers,
    },
  });
}
