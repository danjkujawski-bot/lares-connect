'use strict';
// The live server's pages (live/) beside the test server's: neither may ever name the other, and the shared scripts must work for both.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const LIVE = 'qqrsrcypadeifgpwiznk';
const TEST = 'yfikbtpboxivnmopjbkb';
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const configOf = (file) => {
  const window = {};
  vm.runInNewContext(read(file), { window });
  return JSON.parse(JSON.stringify(window.LARES_CONNECT));
};
const filesUnder = (dir) =>
  fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? filesUnder(path.join(dir, f.name)) : [path.join(dir, f.name)]));
/** Every file a page loads, as a path from the top of the repository, in order. */
const loads = (page) => [...read(page).matchAll(/<(?:script src|link rel="stylesheet" href)="([^"]+)"/g)].map((m) => path.normalize(path.join(path.dirname(page), m[1])));
const PAGES = { live: ['live/oauth/consent/index.html', 'live/connections/index.html'], test: ['oauth/consent/index.html', 'connections/index.html'] };

test('nothing a live page loads names the test project, and nothing a test page loads names the live one', () => {
  for (const [side, other, otherKey] of [['live', TEST, configOf('config.js').publishableKey], ['test', LIVE, configOf('live/config.js').publishableKey]]) {
    for (const page of PAGES[side]) {
      for (const file of [page, ...loads(page)]) {
        assert.equal(read(file).includes(other), false, `${file} names the other project`);
        assert.equal(read(file).includes(otherKey), false, `${file} holds the other project's key`);
      }
    }
  }
  for (const file of filesUnder('live')) assert.equal(read(file).includes(TEST), false, file);
});

test('each live page may speak only to the live project, and every file it loads exists', () => {
  for (const page of PAGES.live) {
    const policy = /Content-Security-Policy" content="([^"]+)"/.exec(read(page))[1];
    assert.equal(policy, `default-src 'none'; script-src 'self'; style-src 'self'; connect-src https://${LIVE}.supabase.co; img-src 'self'; base-uri 'none'; form-action 'none'`);
    assert.ok(loads(page).includes('live/config.js'));
    assert.equal(loads(page).includes('config.js'), false);
    for (const file of loads(page)) assert.ok(fs.existsSync(path.join(ROOT, file)), `${page} loads ${file}, which does not exist`);
  }
});

test('the live settings hold a publishable key, never a secret or old-style one, and list Claude only', () => {
  const config = configOf('live/config.js');
  assert.equal(config.supabaseUrl, `https://${LIVE}.supabase.co`);
  assert.match(config.publishableKey, /^sb_publishable_[A-Za-z0-9_-]{10,}$/);
  for (const file of filesUnder('live')) assert.doesNotMatch(read(file), /sb_secret_|eyJ[A-Za-z0-9]/);
  assert.deepEqual(config.knownApps, [{ name: 'Claude', redirectUris: ['https://claude.ai/api/mcp/auth_callback', 'https://claude.com/api/mcp/auth_callback'] }]);
});

test('the test pages and the scripts they share are byte for byte as published at e04f86a, but for consent.js as put right on 23 December 2026', () => {
  const published = {
    'index.html': '8e9c1be4048dd93c41d96fbfc69f31bd682228fdfe338ad7ea0cb81776cebc82', 'config.js': '1573f6806a68cf407b411a387504c11461118fa3cca09d9b6dd47b09d934f147', 'style.css': '7a3fb9f3c6694d72311b933126cb25371bc4e26daf7c9d202822bbc99ab3e2c3',
    'oauth/consent/index.html': 'cfabd9bc7cf275aeb21c6d7ba2fba4db38d2bf23a3cebcf85a74bdea05374d7f', 'oauth/consent/consent.js': '58acde86ee2e57f3ac87ea98e039f9881bed2ce25c59870f2ef144b61aba9593', 'oauth/consent/consent-logic.js': '3c8a4e24a9533c8e9549fed5fe4e884cdb4a7d219200a5465ac4208576df2042',
    'connections/index.html': 'b5ae89301c78ac19e23297f66bc8aa375a4407161d3041b88fd34d03c313d13d', 'connections/connections.js': '063af53a0ddb1ef3a2bb9b4101cb50b18d2a9cf24c876b66335051add76609fa', 'connections/connections-logic.js': 'db8c6481dc76604a41e5dcdfe32a9a2fc840f70274f504fcfa7a80d55ef5168f', 'vendor/supabase.js': '8816af04d9915dbba1882d6f84f0b402dc40268063a63d9c66d24f52f371c263',
  };
  for (const [file, sum] of Object.entries(published)) assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, file))).digest('hex'), sum, file);
});

test('the live words replace the shared ones, in the shape the shared page draws, and keep every other decision', () => {
  const window = {};
  const context = vm.createContext({ window, URL, URLSearchParams });
  vm.runInContext(read('oauth/consent/consent-logic.js'), context);
  const before = window.LaresConsentLogic;
  vm.runInContext(read('live/oauth/consent/live-words.js'), context);
  const after = window.LaresConsentLogic;
  assert.deepEqual(Object.keys(after).sort(), Object.keys(before).sort());
  assert.deepEqual(Object.keys(after.CONSENT_WORDS).sort(), Object.keys(before.CONSENT_WORDS).sort());
  assert.equal(after.matchKnownApp, before.matchKnownApp);
  assert.equal(after.safeReturn, before.safeReturn);
  assert.deepEqual(after.CONSENT_WORDS.lookups.map((l) => l.tool).sort(), before.CONSENT_WORDS.lookups.map((l) => l.tool).sort());
});

test('the live words say what a locked account gives, and claim nothing more', () => {
  const { LIVE_WORDS: w } = require('../live/oauth/consent/live-words.js');
  assert.match(w.asks, /Only if you started this yourself, type the four-digit code/);
  assert.match(w.asks, /it can see the email you sign in with, but none of your Lares things/);
  assert.match(w.asks, /within ten minutes/);
  assert.match(w.asks, /once you have turned the assistant on there/);
  assert.doesNotMatch(w.asks, /the code there matches/);
  assert.match(w.names, /readable copy/);
  assert.match(w.names, /People who run Lares could read that copy too/);
  assert.match(w.names, /Health and care reminders are left out unless you say yes/);
  assert.match(w.suggests, /until you accept it in the Lares app/);
  const all = [w.asks, ...w.lookups.map((l) => l.line), w.names, w.suggests].join(' ');
  assert.doesNotMatch(all.toLowerCase(), /encrypt|zero knowledge|military|bank.grade|unhackable|audited|certified|100%|!/);
});

test('a live sign-in is kept under its own name, and the shared clearing still removes it', () => {
  const seen = [];
  const window = { supabase: { other: 1, createClient: (...args) => seen.push(args) } };
  vm.runInNewContext(read('live/session.js'), { window });
  window.supabase.createClient('u', 'k', { auth: { flowType: 'implicit', storageKey: 'lares-connect-session' } });
  assert.deepEqual(JSON.parse(JSON.stringify(seen)), [['u', 'k', { auth: { flowType: 'implicit', storageKey: 'lares-connect-session-live' } }]]);
  assert.equal(window.supabase.other, 1);
  for (const page of PAGES.live) {
    const order = loads(page);
    const at = order.indexOf('live/session.js');
    assert.ok(at > order.indexOf('vendor/supabase.js') && at < order.length - 1, page);
  }
  for (const file of ['oauth/consent/consent.js', 'connections/connections.js']) {
    assert.match(read(file), /storageKey: STORAGE_KEY/);
    assert.match(read(file), /key\.startsWith\(STORAGE_KEY\)/);
  }
});
