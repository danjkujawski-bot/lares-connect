'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validAuthorizationId, matchKnownApp, safeReturn, linkProblem } = require('../oauth/consent/consent-logic.js');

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
