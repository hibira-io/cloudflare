// The control panel at ADMIN_PATH: Sign in with Hibira, the frame's
// sign-in token, and Cloudflare Access instead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac, generateKeyPairSync, createSign } from 'node:crypto';
import worker from '../src/index.js';
import { clientId } from '../src/admin.js';
import { clearJwksCache } from '../src/auth.js';

const SECRET = 'app-secret';
const BASE = 'https://shop.example.com';
const env = {
  HIBIRA_KEY: 'app-key',
  HIBIRA_SECRET: SECRET,
  HIBIRA_APP_ID: '42',
  HIBIRA_ROOM: 'presale',
  PROTECT_PATHS: '/*',
  ADMIN_PATH: '/hibira-admin',
};

function cookiesOf(res) {
  return (res.headers.getSetCookie?.() ?? [res.headers.get('set-cookie')]).filter(Boolean);
}

function jwtClaims(jwt, secret = SECRET) {
  const [h, p, s] = jwt.split('.');
  assert.equal(createHmac('sha256', secret).update(`${h}.${p}`).digest('base64url'), s, 'signed with the app secret');
  assert.deepEqual(JSON.parse(Buffer.from(h, 'base64url')), { alg: 'HS256', typ: 'JWT' });
  return JSON.parse(Buffer.from(p, 'base64url'));
}

function withFetch(handler) {
  const real = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    seen.push(req);
    return handler(req);
  };
  return { seen, restore: () => (globalThis.fetch = real) };
}

test('sign in with hibira', async () => {
  let verifierSeen = '';
  const { seen, restore } = withFetch(async (req) => {
    if (req.url === 'https://hibira.io/oauth/token') {
      const form = new URLSearchParams(await req.text());
      assert.equal(form.get('grant_type'), 'authorization_code');
      assert.equal(form.get('code'), 'the-code');
      assert.equal(form.get('redirect_uri'), `${BASE}/hibira-admin/callback`);
      assert.equal(form.get('client_id'), clientId(`${BASE}/hibira-admin/callback`));
      verifierSeen = form.get('code_verifier');
      return Response.json({ access_token: 'hksi_x', token_type: 'Bearer', scope: 'email' });
    }
    if (req.url === 'https://hibira.io/oauth/userinfo') {
      assert.equal(req.headers.get('authorization'), 'Bearer hksi_x');
      return Response.json({ sub: 'acct_9', email: 'mei@shop.example.com', email_verified: true, name: 'Mei' });
    }
    return new Response('origin');
  });
  try {
    // Not signed in: off to hibira.io, never through the queue or the origin.
    const first = await worker.fetch(new Request(`${BASE}/hibira-admin`), env);
    assert.equal(first.status, 302);
    assert.equal(first.headers.get('location'), `${BASE}/hibira-admin/login`);

    const login = await worker.fetch(new Request(`${BASE}/hibira-admin/login`), env);
    const to = new URL(login.headers.get('location'));
    assert.equal(to.origin + to.pathname, 'https://hibira.io/oauth/authorize');
    assert.equal(to.searchParams.get('scope'), 'email');
    assert.equal(to.searchParams.get('code_challenge_method'), 'S256');
    const client = JSON.parse(Buffer.from(to.searchParams.get('client_id').slice(4), 'base64url'));
    assert.deepEqual(client, { n: 'Waiting room control panel', r: [`${BASE}/hibira-admin/callback`] });
    const oauth = cookiesOf(login)[0];
    assert.match(oauth, /^__Host-hibira_admin_oauth=[^;]+; Path=\/; Max-Age=600; HttpOnly; Secure; SameSite=Lax$/);
    const oauthValue = oauth.split(';')[0];
    const state = to.searchParams.get('state');

    // A callback without the state cookie, or with another state, is refused.
    assert.equal((await worker.fetch(new Request(`${BASE}/hibira-admin/callback?code=the-code&state=${state}`), env)).status, 400);
    assert.equal((await worker.fetch(new Request(`${BASE}/hibira-admin/callback?code=the-code&state=other`, { headers: { cookie: oauthValue } }), env)).status, 400);
    assert.equal(seen.length, 0);

    const cb = await worker.fetch(new Request(`${BASE}/hibira-admin/callback?code=the-code&state=${state}`, { headers: { cookie: oauthValue } }), env);
    assert.equal(cb.status, 302);
    assert.equal(cb.headers.get('location'), `${BASE}/hibira-admin`);
    assert.equal(createHash('sha256').update(verifierSeen).digest('base64url'), to.searchParams.get('code_challenge'));
    const session = cookiesOf(cb).find((c) => c.startsWith('__Host-hibira_admin='));
    assert.match(session, /Max-Age=28800; HttpOnly; Secure; SameSite=Lax$/);
    const cookie = session.split(';')[0];

    // The panel page: the loader, framing the Worker's own sign-in.
    const panel = await worker.fetch(new Request(`${BASE}/hibira-admin`, { headers: { cookie } }), env);
    assert.equal(panel.status, 200);
    const html = await panel.text();
    assert.match(html, /data-url="\/hibira-admin\/sign-in"/);
    assert.match(html, /<script src="https:\/\/hibira.io\/embed\/waiting-room\/v1.js" async><\/script>/);
    assert.match(html, /mei@shop.example.com/);
    assert.doesNotMatch(html, / style="/);
    const csp = panel.headers.get('content-security-policy');
    assert.match(csp, /frame-src 'self' https:\/\/hibira.io/);
    assert.match(csp, /frame-ancestors 'none'/);

    // The frame's sign-in: a two-minute token for the hibira.io account.
    const signIn = await worker.fetch(new Request(`${BASE}/hibira-admin/sign-in?embed=1&return_to=lang%3Dja`, { headers: { cookie } }), env);
    const sso = new URL(signIn.headers.get('location'));
    assert.equal(sso.origin + sso.pathname, 'https://hibira.io/embed/waiting-room/sso');
    assert.equal(sso.searchParams.get('return_to'), 'lang=ja');
    const claims = jwtClaims(sso.searchParams.get('jwt'));
    assert.equal(claims.iss, '42');
    assert.equal(claims.room, 'presale');
    assert.equal(claims.sub, 'acct_9');
    assert.equal(claims.hibira_user, 'acct_9');
    assert.equal(claims.name, 'mei@shop.example.com');
    assert.equal(claims.role, 'operator');
    assert.ok(claims.exp - claims.iat <= 120 && claims.jti);

    // A forged or stale cookie is no session; another app secret ends it.
    const forged = cookie.replace(/\.[^.]+$/, '.00');
    assert.equal((await worker.fetch(new Request(`${BASE}/hibira-admin/sign-in`, { headers: { cookie: forged } }), env)).status, 401);
    assert.equal((await worker.fetch(new Request(`${BASE}/hibira-admin`, { headers: { cookie } }), { ...env, HIBIRA_SECRET: 'rotated' })).status, 302);

    const out = await worker.fetch(new Request(`${BASE}/hibira-admin/logout`, { headers: { cookie } }), env);
    assert.match(cookiesOf(out)[0], /^__Host-hibira_admin=; Path=\/; Max-Age=0/);
    assert.equal((await worker.fetch(new Request(`${BASE}/hibira-admin/nope`, { headers: { cookie } }), env)).status, 404);
    assert.equal((await worker.fetch(new Request(`${BASE}/hibira-admin`, { method: 'POST' }), env)).status, 405);
  } finally {
    restore();
  }
});

test('unverified email and cancelled sign-in', async () => {
  const { restore } = withFetch(async (req) => {
    if (req.url.endsWith('/oauth/token')) return Response.json({ access_token: 'hksi_y' });
    return Response.json({ sub: 'acct_1', email: 'x@example.com', email_verified: false });
  });
  try {
    const login = await worker.fetch(new Request(`${BASE}/hibira-admin/login`), env);
    const state = new URL(login.headers.get('location')).searchParams.get('state');
    const cookie = cookiesOf(login)[0].split(';')[0];
    const res = await worker.fetch(new Request(`${BASE}/hibira-admin/callback?code=c&state=${state}`, { headers: { cookie } }), env);
    assert.equal(res.status, 400);
    assert.match(await res.text(), /Confirm your email/);
    assert.ok(!cookiesOf(res).some((c) => c.startsWith('__Host-hibira_admin=')));
    const denied = await worker.fetch(new Request(`${BASE}/hibira-admin/callback?error=access_denied&state=${state}`, { headers: { cookie } }), env);
    assert.equal(denied.status, 400);
  } finally {
    restore();
  }
});

test('off, misconfigured, and the queue still in front of the rest', async () => {
  const { restore } = withFetch(async () => new Response('origin'));
  try {
    const off = await worker.fetch(new Request(`${BASE}/hibira-admin`), { ...env, ADMIN_PATH: '' });
    assert.equal(off.status, 302);
    assert.match(off.headers.get('location'), /^https:\/\/ws\.hibira\.io\/wait\//);
    const noApp = await worker.fetch(new Request(`${BASE}/hibira-admin`), { ...env, HIBIRA_APP_ID: '' });
    assert.equal(noApp.status, 500);
    assert.match(await noApp.text(), /HIBIRA_APP_ID/);
    const role = await worker.fetch(new Request(`${BASE}/hibira-admin`), { ...env, ADMIN_ROLE: 'admin' });
    assert.equal(role.status, 500);
    assert.equal((await worker.fetch(new Request(`${BASE}/hibira-adminx`), env)).status, 302);
  } finally {
    restore();
  }
});

test('cloudflare access instead', async () => {
  clearJwksCache();
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', use: 'sig' };
  const team = 'https://acme.cloudflareaccess.com';
  const sign = (claims) => {
    const h = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'k1' })).toString('base64url');
    const p = Buffer.from(JSON.stringify(claims)).toString('base64url');
    const s = createSign('RSA-SHA256').update(`${h}.${p}`).sign(privateKey).toString('base64url');
    return `${h}.${p}.${s}`;
  };
  const now = Math.floor(Date.now() / 1000);
  const good = sign({ iss: team, aud: ['aud-tag'], email: 'ops@shop.example.com', sub: 'u1', exp: now + 600 });
  const { restore } = withFetch(async (req) => {
    assert.equal(req.url, `${team}/cdn-cgi/access/certs`);
    return Response.json({ keys: [jwk] });
  });
  const accessEnv = { ...env, ACCESS_TEAM_DOMAIN: 'acme.cloudflareaccess.com', ACCESS_AUD: 'aud-tag', ADMIN_ROLE: 'viewer' };
  try {
    assert.equal((await worker.fetch(new Request(`${BASE}/hibira-admin`), accessEnv)).status, 403);
    const wrongAud = sign({ iss: team, aud: ['other'], email: 'ops@shop.example.com', exp: now + 600 });
    assert.equal((await worker.fetch(new Request(`${BASE}/hibira-admin`, { headers: { 'Cf-Access-Jwt-Assertion': wrongAud } }), accessEnv)).status, 403);

    const panel = await worker.fetch(new Request(`${BASE}/hibira-admin`, { headers: { 'Cf-Access-Jwt-Assertion': good } }), accessEnv);
    assert.equal(panel.status, 200);
    assert.doesNotMatch(await panel.text(), /Sign out/);
    const signIn = await worker.fetch(new Request(`${BASE}/hibira-admin/sign-in`, { headers: { 'Cf-Access-Jwt-Assertion': good } }), accessEnv);
    const claims = jwtClaims(new URL(signIn.headers.get('location')).searchParams.get('jwt'));
    assert.equal(claims.sub, 'ops@shop.example.com');
    assert.equal(claims.role, 'viewer');
    assert.equal(claims.hibira_user, undefined);
  } finally {
    restore();
  }
});
