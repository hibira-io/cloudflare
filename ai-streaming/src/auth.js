// Shared by the Hibira Cloudflare templates: checks the visitor's login token
// (JWT, against your provider's JWKS or a shared HS256 secret) or lets a
// guest in, and signs with your app secret. Keep identical copies in every
// template folder; CI compares them.

const enc = new TextEncoder();
export const CHANNEL_CHARS = /^[A-Za-z0-9_\-=@,.;]{1,164}$/;
const JWKS_TTL_MS = 10 * 60 * 1000;
const jwksCache = new Map();
const missedKids = new Map();

export async function verifyJwt(token, config, now = Date.now()) {
  const parts = String(token).split('.');
  if (parts.length !== 3) return fail('malformed token');
  let header, payload;
  try {
    header = JSON.parse(b64urlText(parts[0]));
    payload = JSON.parse(b64urlText(parts[1]));
  } catch {
    return fail('malformed token');
  }
  const data = enc.encode(`${parts[0]}.${parts[1]}`);
  const sig = b64urlBytes(parts[2]);

  let valid = false;
  if (header.alg === 'HS256' && config.jwtSecret) {
    const key = await crypto.subtle.importKey('raw', enc.encode(config.jwtSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    valid = await crypto.subtle.verify('HMAC', key, sig, data);
  } else if ((header.alg === 'RS256' || header.alg === 'ES256') && config.jwksUrl) {
    const jwk = await findKey(config.jwksUrl, header.kid, header.alg);
    if (!jwk) return fail('unknown signing key');
    const algo = header.alg === 'RS256'
      ? { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }
      : { name: 'ECDSA', namedCurve: 'P-256' };
    const key = await crypto.subtle.importKey('jwk', jwk, algo, false, ['verify']);
    valid = await crypto.subtle.verify(header.alg === 'RS256' ? algo : { name: 'ECDSA', hash: 'SHA-256' }, key, sig, data);
  } else {
    return fail(`token algorithm ${header.alg} is not accepted`);
  }
  if (!valid) return fail('bad token signature');

  const seconds = Math.floor(now / 1000);
  const leeway = 60;
  if (typeof payload.exp !== 'number' || payload.exp + leeway < seconds) return fail('token expired');
  if (typeof payload.nbf === 'number' && payload.nbf - leeway > seconds) return fail('token not valid yet');
  if (config.issuer && payload.iss !== config.issuer) return fail('wrong token issuer');
  if (config.audience) {
    const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!aud.includes(config.audience)) return fail('wrong token audience');
  }
  return { ok: true, claims: payload };
}

export async function hmac(secret, message) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function clearJwksCache() {
  jwksCache.clear();
  missedKids.clear();
}

export async function identify(request, form, config) {
  const bearer = (request.headers.get('Authorization') || '').match(/^Bearer\s+(.+)$/i);
  const token = bearer ? bearer[1].trim() : request.headers.get('Cf-Access-Jwt-Assertion') || form.get('token') || '';
  if (token && (config.jwksUrl || config.jwtSecret)) {
    const result = await verifyJwt(token, config);
    if (!result.ok) return { ok: false, status: 401, error: result.error };
    const id = result.claims[config.idClaim];
    if (id === undefined || id === null || id === '') return { ok: false, status: 401, error: `token has no ${config.idClaim} claim` };
    return { ok: true, id: String(id), claims: { ...result.claims, id: String(id) } };
  }
  if (!config.guests) return { ok: false, status: 401, error: 'sign in first' };

  const raw = (form.get('user_id') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48) || crypto.randomUUID();
  const id = `guest-${raw}`;
  const name = (form.get('name') || '').trim().slice(0, 40) || 'Guest';
  return { ok: true, id, guest: true, claims: { id, name } };
}

export function pickInfo(identity, config) {
  const entries = identity.guest ? ['name'] : config.infoClaims;
  const info = {};
  for (const entry of entries) {
    const [as, path] = entry.includes('=') ? entry.split('=', 2).map((s) => s.trim()) : [entry.split('.').pop(), entry];
    const v = claim(identity.claims, path);
    if (v !== undefined && v !== null && typeof v !== 'object') info[as] = v;
  }
  return Object.keys(info).length ? info : null;
}

export function channelSafe(value) {
  return String(value).replace(/[^A-Za-z0-9_\-=@,.;]/g, '_');
}

export function claim(claims, path) {
  return String(path).split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), claims);
}

export async function findKey(url, kid, alg) {
  let keys = await loadJwks(url, false);
  let jwk = pick(keys, kid, alg);
  const missKey = `${url} ${kid}`;
  const lastMiss = missedKids.get(missKey) || 0;
  if (!jwk && lastMiss < Date.now() - 30_000) {
    missedKids.set(missKey, Date.now());
    if (missedKids.size > 100) missedKids.delete(missedKids.keys().next().value);
    keys = await loadJwks(url, true);
    jwk = pick(keys, kid, alg);
  }
  if (!jwk) return null;
  const { kty, n, e, crv, x, y } = jwk;
  return kty === 'RSA' ? { kty, n, e } : { kty, crv, x, y };
}

export function pick(keys, kid, alg) {
  const kty = alg === 'RS256' ? 'RSA' : 'EC';
  return keys.find((k) => k.kty === kty && (!kid || k.kid === kid) && (!k.use || k.use === 'sig'));
}

export async function loadJwks(url, force) {
  const hit = jwksCache.get(url);
  if (hit && !force && hit.until > Date.now()) return hit.keys;
  const res = await fetch(url, { headers: { accept: 'application/json' } });
  if (!res.ok) return hit ? hit.keys : [];
  const body = await res.json();
  const keys = Array.isArray(body.keys) ? body.keys : [];
  jwksCache.set(url, { keys, until: Date.now() + JWKS_TTL_MS });
  return keys;
}

export async function readForm(request) {
  const type = request.headers.get('content-type') || '';
  if (type.includes('application/json')) {
    try {
      const body = await request.json();
      return new Map(Object.entries(body).map(([k, v]) => [k, String(v)]));
    } catch {
      return new Map();
    }
  }
  return new URLSearchParams(await request.text());
}

export function originAllowed(request, config) {
  if (config.origins.includes('*')) return true;
  const origin = request.headers.get('Origin');
  return !origin || config.origins.includes(origin);
}

export function cors(request, config) {
  const origin = request.headers.get('Origin') || '';
  const allow = config.origins.includes('*') ? '*' : config.origins.includes(origin) ? origin : '';
  if (!allow) return {};
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export function list(v) {
  return String(v).split(',').map((s) => s.trim()).filter(Boolean);
}

// Cloudflare's deploy form can't be sent with an empty field, so an optional
// setting that is off says `none`. The Worker reads that as empty.
export function settings(env) {
  return Object.fromEntries(Object.entries(env).map(([k, v]) => [k, typeof v === 'string' && v.trim().toLowerCase() === 'none' ? '' : v]));
}

export function isOn(v) {
  return ['1', 'true', 'yes', 'on'].includes(String(v ?? '').trim().toLowerCase());
}

export function escape(s) {
  return s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
}

export function b64urlBytes(s) {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function b64urlText(s) {
  return new TextDecoder().decode(b64urlBytes(s));
}

export function fail(error) {
  return { ok: false, error };
}

export function json(status, body, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers },
  });
}

export function text(status, body, headers) {
  return new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8', ...headers } });
}
