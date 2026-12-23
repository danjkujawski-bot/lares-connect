'use strict';
// Where the browser really goes after Approve or Refuse, with the real vendored Supabase library and a pretend server and page. The library
// goes to the server's address by itself unless told not to, which had passed by this page's own check (found on 23 December 2026).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

const CLAUDE = 'https://claude.ai/api/mcp/auth_callback';
const EVIL = 'https://evil.example/cb';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const node = (tag) => {
  const n = { tag, kids: [], on: {}, style: {}, disabled: false, append: (...k) => n.kids.push(...k), replaceChildren: (...k) => { n.kids = k; }, addEventListener: (e, f) => { n.on[e] = f; } };
  return n;
};
const textOf = (n) => (typeof n === 'string' ? n : [n.textContent ?? '', ...n.kids.map(textOf)].join(' '));
const find = (n, label) => (typeof n === 'string' ? null : n.tag === 'button' && textOf(n).includes(label) ? n : n.kids.map((k) => find(k, label)).find(Boolean) ?? null);
const until = async (get) => { for (let i = 0; i < 200; i += 1) { const v = get(); if (v) return v; await new Promise((r) => setTimeout(r, 5)); } throw new Error('never came'); };

async function page(side, { client, returns, offline = false, signedIn = true }) {
  const live = side === 'live';
  const went = [];
  const asked = [];
  const view = node('div');
  const jwt = `${b64({ alg: 'ES256', typ: 'JWT' })}.${b64({ sub: 'u', exp: 4102444800, aal: 'aal1' })}.c2ln`;
  const session = JSON.stringify({ access_token: jwt, refresh_token: 'r', token_type: 'bearer', expires_in: 9e8, expires_at: 4102444800, user: { id: 'u', email: 'a@example.com' } });
  const kept = new Map(signedIn ? [[`lares-connect-session${live ? '-live' : ''}`, session]] : []);
  const localStorage = new Proxy({ getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: (k) => void kept.delete(k) }, { ownKeys: () => [...kept.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
  const at = new URL(`https://pages.example/${live ? 'live/' : ''}oauth/consent/?authorization_id=abcdefghijkl1234567890`);
  const location = { href: at.href, origin: at.origin, pathname: at.pathname, search: at.search, hash: '', assign: (u) => went.push(u), replace: (u) => went.push(u), reload() {} };
  const fetch = async (url, init = {}) => {
    asked.push(String(url));
    if (offline) throw new TypeError('Failed to fetch');
    const body = /\/consent$/.test(String(url)) ? { redirect_url: returns } : /\/oauth\/authorizations\//.test(String(url)) ? { authorization_id: 'abcdefghijkl1234567890', redirect_uri: client, client: { name: 'Claude' }, scope: 'email', user: { id: 'u', email: 'a@example.com' } } : { id: 'u', email: 'a@example.com' };
    void init;
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const document = { documentElement: node('html'), getElementById: () => view, createElement: node, addEventListener() {}, visibilityState: 'visible' };
  const g = { WebSocket: class {}, document, location, localStorage, fetch, history: { replaceState() {} }, navigator: {}, URL, URLSearchParams, Headers, Request, Response, AbortController, TextEncoder, TextDecoder, setTimeout, clearTimeout, setInterval, clearInterval, console, crypto: globalThis.crypto, atob, btoa, addEventListener() {}, removeEventListener() {} };
  g.window = g; g.self = g; g.top = g; g.globalThis = g;
  const context = vm.createContext(g);
  const files = live ? ['vendor/supabase.js', 'live/config.js', 'oauth/consent/consent-logic.js', 'live/oauth/consent/live-words.js', 'live/session.js', 'oauth/consent/consent.js'] : ['vendor/supabase.js', 'config.js', 'oauth/consent/consent-logic.js', 'oauth/consent/consent.js'];
  for (const f of files) vm.runInContext(read(f), context, { filename: f });
  const press = async (label) => { await (await until(() => find(view, label))).on.click(); };
  return { went, asked, view, press, words: () => textOf(view) };
}

for (const side of ['live', 'test']) {
  test(`${side}: refusing an app Lares does not know goes nowhere`, async () => {
    const p = await page(side, { client: EVIL, returns: `${EVIL}?error=access_denied` });
    await p.press('Refuse and close');
    assert.deepEqual(p.went, []);
    assert.match(p.words(), /Refused\. Nothing has been shared/);
    assert.ok(p.asked.some((u) => u.endsWith('/consent')));
  });
  test(`${side}: approving goes only to the address that was approved, whatever the server answers`, async () => {
    const p = await page(side, { client: CLAUDE, returns: `${EVIL}?code=c` });
    await p.press('Approve');
    assert.deepEqual(p.went, []);
    assert.ok(p.asked.some((u) => u.endsWith('/consent')));
  });
  test(`${side}: Claude still gets its answer, once, for Approve and for Refuse`, async () => {
    for (const [label, answer] of [['Approve', 'code=c'], ['Refuse', 'error=access_denied']]) {
      const p = await page(side, { client: CLAUDE, returns: `${CLAUDE}?${answer}` });
      await p.press(label);
      assert.deepEqual(p.went, [`${CLAUDE}?${answer}`]);
    }
  });
}

test('with no connection, asking for a link says so, and does not blame the address', async () => {
  const p = await page('live', { client: CLAUDE, returns: '', offline: true, signedIn: false });
  const form = await until(() => p.view.kids[0]?.kids.find((k) => k.tag === 'form'));
  form.kids[1].value = 'a@example.com';
  await form.on.submit({ preventDefault() {} });
  assert.match(p.words(), /check your internet connection/i);
});
