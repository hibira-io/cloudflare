// Shared by the Hibira chat templates: the settings, and who is asking.
//
// A login token (your provider's JWT, see auth.js) makes a visitor
// themselves. Without one a guest gets a pass signed by this Worker: a guest
// picks a name, never an ID, so nobody can write as someone else.

import { timingSafeEqual } from 'node:crypto';
import { claim, hmac, identify, isOn, list, pickInfo } from './auth.js';
import { safeId } from './rooms.js';

export function readConfig(env) {
  const missing = ['HIBIRA_APP_ID', 'HIBIRA_KEY', 'HIBIRA_SECRET'].filter((k) => !env[k]);
  const login = Boolean(env.JWKS_URL || env.JWT_SECRET);
  const allow = String(env.ALLOW_GUESTS ?? 'true').trim().toLowerCase();
  const guestMode = allow === 'read' ? 'read' : isOn(allow) ? 'write' : 'off';
  if (!login && guestMode !== 'write') missing.push('JWKS_URL or JWT_SECRET (or ALLOW_GUESTS)');
  return {
    ok: missing.length === 0,
    missing,
    appId: env.HIBIRA_APP_ID || '',
    key: env.HIBIRA_KEY || '',
    secret: env.HIBIRA_SECRET || '',
    host: env.HIBIRA_HOST || 'ws.hibira.io',
    title: (env.CHAT_TITLE || 'Chat').slice(0, 60),
    accent: /^#[0-9a-f]{6}$/i.test(env.ACCENT_COLOR || '') ? env.ACCENT_COLOR : '#3e63dd',
    rooms: env.ROOMS || 'general=General',
    pageRooms: env.PAGE_ROOMS || '',
    guestMode,
    moderators: list(env.MODERATORS || ''),
    origins: list(env.ALLOWED_ORIGINS || '*'),
    // What auth.js reads.
    jwksUrl: env.JWKS_URL || '',
    jwtSecret: env.JWT_SECRET || '',
    issuer: env.JWT_ISSUER || '',
    audience: env.JWT_AUDIENCE || '',
    idClaim: env.USER_ID_CLAIM || 'sub',
    infoClaims: list(env.USER_INFO || 'name,picture'),
    guests: false, // guests have a signed pass here instead
  };
}

export async function visitor(request, config, form = new Map()) {
  const signedIn = await identify(request, form, config);
  if (signedIn.ok) {
    const info = pickInfo(signedIn, config) || {};
    const picture = typeof info.picture === 'string' && info.picture.startsWith('https://') ? info.picture.slice(0, 500) : '';
    return {
      ok: true,
      id: safeId(signedIn.id),
      name: String(info.name || signedIn.id).slice(0, 60),
      picture,
      claims: signedIn.claims,
      moderator: isModerator(signedIn, config),
      canWrite: true,
    };
  }
  if (signedIn.error !== 'sign in first' || config.guestMode === 'off') return signedIn;
  const pass = request.headers.get('X-Chat-Guest') || form.get('guest') || '';
  const id = await guestId(config, pass);
  if (!id) return { ok: false, status: 401, error: 'start a session first', newGuest: true };
  return { ok: true, id, guest: true, pass, name: guestName(form.get('name')), claims: {}, canWrite: config.guestMode === 'write' };
}

export async function newGuestPass(config) {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const id = `guest-${[...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
  return `${id}.${await guestSignature(config, id)}`;
}

export function guestName(name) {
  return String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
}

// What others see of a visitor. Filled in here, never taken from the page.
export function profile(user) {
  return {
    name: user.name,
    ...(user.picture ? { picture: user.picture } : {}),
    ...(user.guest ? { guest: true } : {}),
    ...(user.moderator ? { moderator: true } : {}),
  };
}

async function guestId(config, pass) {
  const m = pass.match(/^(guest-[0-9a-f]{24})\.([0-9a-f]{64})$/);
  if (!m) return null;
  return timingSafeEqual(Buffer.from(await guestSignature(config, m[1])), Buffer.from(m[2])) ? m[1] : null;
}

function guestSignature(config, id) {
  return hmac(config.secret, `hibira-chat-guest:${id}`);
}

// MODERATORS: user IDs, or claim:value such as role:moderator.
function isModerator(identity, config) {
  return config.moderators.some((entry) => {
    if (entry === identity.id) return true;
    const at = entry.indexOf(':');
    if (at < 1) return false;
    const value = claim(identity.claims, entry.slice(0, at));
    return (Array.isArray(value) ? value : [value]).some((v) => v !== undefined && String(v) === entry.slice(at + 1));
  });
}
