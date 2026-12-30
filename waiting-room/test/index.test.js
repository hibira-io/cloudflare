// Runs the Worker against a stand-in origin, with @hibira-io/waiting-room
// from node_modules (npm install first).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import worker, { isProtected, readConfig } from '../src/index.js';

const SECRET = 'app-secret';
function sign(claims, secret = SECRET) {
  const p = Buffer.from(JSON.stringify(claims)).toString('base64url');
  return p + '.' + createHmac('sha256', secret).update('hibira-waitroom-pass.' + p).digest('base64url');
}
const fresh = (room = 'presale') => {
  const now = Math.floor(Date.now() / 1000);
  return sign({ v: 1, app: '1', room, n: 7, tid: 't7', iat: now, exp: now + 600 });
};

test('cloudflare worker', async () => {
  const env = {
    HIBIRA_KEY: 'app-key',
    HIBIRA_SECRET: SECRET,
    HIBIRA_ROOM: 'presale',
    PROTECT_PATHS: '/drop,/drop/*',
    SKIP_PATHS: '*.css,*.png',
    ORIGIN: '',
  };

  const seen = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    seen.push(typeof input === 'string' ? input : input.url);
    return new Response('origin');
  };
  try {
    const cfg = readConfig(env);
    for (const [path, want] of [['/drop', true], ['/drop/1', true], ['/drop/a.css', false], ['/dropx', false], ['/', false]]) {
      assert.equal(isProtected(path, cfg), want, path);
    }

    const none = await worker.fetch(new Request('https://shop.example.com/drop/1?a=b'), env);
    assert.equal(none.status, 302);
    assert.equal(none.headers.get('location'), 'https://ws.hibira.io/wait/app-key/presale?return=https%3A%2F%2Fshop.example.com%2Fdrop%2F1%3Fa%3Db');
    assert.equal((await worker.fetch(new Request('https://shop.example.com/drop/1', { method: 'POST' }), env)).status, 403);

    const pass = fresh();
    const back = await worker.fetch(new Request('https://shop.example.com/drop/1?hibira_pass=' + pass), env);
    assert.equal(back.headers.get('location'), 'https://shop.example.com/drop/1');
    assert.match(back.headers.get('set-cookie'), /^hibira_wr_presale=.+; HttpOnly; SameSite=Lax; Secure$/);

    assert.equal(seen.length, 0);
    const ok = await worker.fetch(new Request('https://shop.example.com/drop/1', { headers: { cookie: 'hibira_wr_presale=' + pass } }), env);
    assert.equal(await ok.text(), 'origin');
    assert.equal(await (await worker.fetch(new Request('https://shop.example.com/about'), env)).text(), 'origin');
    assert.equal(await (await worker.fetch(new Request('https://shop.example.com/drop/a.css'), env)).text(), 'origin');
    assert.deepEqual(seen, ['https://shop.example.com/drop/1', 'https://shop.example.com/about', 'https://shop.example.com/drop/a.css']);

    seen.length = 0;
    await worker.fetch(new Request('https://hibira-waiting-room.acme.workers.dev/about?x=1'), { ...env, ORIGIN: 'https://shop.example.com' });
    assert.deepEqual(seen, ['https://shop.example.com/about?x=1']);

    const rotated = { ...env, HIBIRA_SECRET: 'new-secret', HIBIRA_PREVIOUS_SECRET: SECRET };
    assert.equal(await (await worker.fetch(new Request('https://shop.example.com/drop', { headers: { cookie: 'hibira_wr_presale=' + pass } }), rotated)).text(), 'origin');

    const unset = await worker.fetch(new Request('https://shop.example.com/drop'), { ...env, HIBIRA_SECRET: '' });
    assert.equal(unset.status, 503);
    assert.match(await unset.text(), /HIBIRA_SECRET/);
    assert.match(await (await worker.fetch(new Request('https://shop.example.com/', { headers: { 'accept-language': 'ko' } }), { ...env, HIBIRA_KEY: '' })).text(), /설정이 아직 끝나지 않았습니다/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('an optional setting left at none is off', async (t) => {
  const seen = [];
  t.mock.method(globalThis, 'fetch', async (request) => { seen.push(request.url); return new Response('origin'); });
  const off = { HIBIRA_KEY: 'k', HIBIRA_SECRET: 's', PROTECT_PATHS: '/drop', ORIGIN: 'none', HIBIRA_LANG: 'none', ADMIN_PATH: 'none', HIBIRA_APP_ID: 'none', ACCESS_TEAM_DOMAIN: 'none', ACCESS_AUD: 'none' };
  const open = await worker.fetch(new Request('https://shop.example.com/none'), off);
  assert.equal(await open.text(), 'origin');
  assert.deepEqual(seen, ['https://shop.example.com/none']);
  const held = await worker.fetch(new Request('https://shop.example.com/drop', { headers: { accept: 'text/html' } }), off);
  assert.doesNotMatch(held.headers.get('location') || '', /none/);
});

test('Cloudflare\'s form: only what everyone fills in starts empty, the rest says none', () => {
  const vars = [...readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8').matchAll(/"([A-Z_]+)": "(.*?)"/g)];
  assert.deepEqual(vars.filter(([, , value]) => !value).map(([, name]) => name), ['HIBIRA_KEY']);
});
