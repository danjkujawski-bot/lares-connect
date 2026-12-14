'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validAuthorizationId, matchKnownApp, safeReturn, linkProblem, CONSENT_WORDS } = require('../oauth/consent/consent-logic.js');

const known = [{ name: 'Claude', redirectUris: ['https://claude.ai/api/mcp/auth_callback', 'https://claude.com/api/mcp/auth_callback'] }];

test('an approval id must be a plain token', () => {
  assert.equal(validAuthorizationId('3f0c2d1e-9a7b-4c55-8e21-5d6f7a8b9c0d'), true);
  assert.equal(validAuthorizationId('abc'), false);
  assert.equal(validAuthorizationId('x'.repeat(129)), false);
  assert.equal(validAuthorizationId('<script>alert(1)</script>'), false);
  assert.equal(validAuthorizationId(null), false);
  assert.equal(validAuthorizationId(undefined), false);
});

test('only the listed callback addresses are recognised, exactly', () => {
  assert.equal(matchKnownApp('https://claude.ai/api/mcp/auth_callback', known)?.name, 'Claude');
  assert.equal(matchKnownApp('https://claude.com/api/mcp/auth_callback', known)?.name, 'Claude');
  assert.equal(matchKnownApp('https://claude.ai/api/mcp/auth_callback/', known), null);
  assert.equal(matchKnownApp('https://claude.ai.evil.example/api/mcp/auth_callback', known), null);
  assert.equal(matchKnownApp('http://claude.ai/api/mcp/auth_callback', known), null);
  assert.equal(matchKnownApp('https://claude.ai/api/mcp/auth_callback?x=1', known), null);
  assert.equal(matchKnownApp(undefined, known), null);
  assert.equal(matchKnownApp('https://claude.ai/api/mcp/auth_callback', null), null);
});

test('the browser is sent back only to the place the app asked for', () => {
  const asked = 'https://claude.ai/api/mcp/auth_callback';
  assert.equal(safeReturn('https://claude.ai/api/mcp/auth_callback?code=abc&state=xyz', asked), 'https://claude.ai/api/mcp/auth_callback?code=abc&state=xyz');
  assert.equal(safeReturn('https://evil.example/api/mcp/auth_callback?code=abc', asked), null);
  assert.equal(safeReturn('https://claude.ai/other?code=abc', asked), null);
  assert.equal(safeReturn('http://claude.ai/api/mcp/auth_callback?code=abc', asked), null);
  assert.equal(safeReturn('https://user:pw@claude.ai/api/mcp/auth_callback?code=abc', asked), null);
  assert.equal(safeReturn('javascript:alert(1)', asked), null);
  assert.equal(safeReturn('not a url', asked), null);
  assert.equal(safeReturn('https://claude.ai/api/mcp/auth_callback', 'not a url'), null);
});

test('a failed sign-in link is noticed', () => {
  assert.equal(linkProblem('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid'), true);
  assert.equal(linkProblem('#access_token=abc&refresh_token=def'), false);
  assert.equal(linkProblem(''), false);
  assert.equal(linkProblem(undefined), false);
});

test('the page names the seven things an assistant can ask for, and that it can only suggest a change (D137)', () => {
  // The Lares connector's read tools, as its tool list gives them (lares-mcp).
  assert.deepEqual(CONSENT_WORDS.lookups.map((l) => l.tool).sort(), ['check_money', 'look_up_thing', 'my_lists', 'my_plans', 'my_suggestions', 'what_i_have', 'whats_due']);
  assert.equal(new Set(CONSENT_WORDS.lookups.map((l) => l.line)).size, 7);
  // Money is said to be off unless the person has switched it on.
  assert.match(CONSENT_WORDS.lookups.find((l) => l.tool === 'check_money').line, /only if you have switched that on in Lares/);
  // It can suggest, and nothing changes until the person accepts in Lares. The old sentence was no longer true.
  assert.match(CONSENT_WORDS.suggests, /suggest a change/);
  assert.match(CONSENT_WORDS.suggests, /nothing is added, changed or deleted until you accept it there/);
  const fs = require('node:fs');
  const screen = fs.readFileSync(require('node:path').join(__dirname, '../oauth/consent/consent.js'), 'utf8');
  assert.equal(screen.includes('no way to add, change or delete anything'), false);
  assert.equal(screen.includes('the history and costs of one thing'), false);
  // The screen draws the words from here, so the two cannot drift apart.
  assert.equal(screen.includes('logic.CONSENT_WORDS.lookups.map('), true);
  assert.equal(screen.includes('note(logic.CONSENT_WORDS.suggests'), true);
});
