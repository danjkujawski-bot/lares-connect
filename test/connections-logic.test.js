'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { dayOf, grantRow, grantRows, linkProblem } = require('../connections/connections-logic.js');

const ID1 = '9a8b7c6d-5e4f-3a2b-1c0d-9e8f7a6b5c4d';
const ID2 = '11111111-2222-3333-4444-555555555555';

test('writes a date as day, month name and year, and gives nothing for one it cannot read', () => {
  assert.equal(dayOf('2026-11-26T16:48:03.000Z'), '26 November 2026');
  assert.equal(dayOf('2026-01-01T00:00:00Z'), '1 January 2026');
  for (const bad of ['', 'not a date', undefined, null, 5, {}]) assert.equal(dayOf(bad), '');
});

test('reads a grant in the nested shape and in the flat one', () => {
  assert.deepEqual(grantRow({ client: { id: ID1, name: 'Claude' }, scopes: ['email'], granted_at: '2026-11-26T16:48:03Z' }), { clientId: ID1, name: 'Claude', grantedOn: '26 November 2026' });
  assert.deepEqual(grantRow({ client_id: ID1, client_name: 'Claude', created_at: '2026-11-26T16:48:03Z' }), { clientId: ID1, name: 'Claude', grantedOn: '26 November 2026' });
});

test('names an app with no name, trims and caps a long one, and never trusts the shape', () => {
  assert.equal(grantRow({ client: { id: ID1 } }).name, 'An app');
  assert.equal(grantRow({ client: { id: ID1, name: '  Claude  ' } }).name, 'Claude');
  assert.equal(grantRow({ client: { id: ID1, name: 'x'.repeat(200) } }).name.length, 80);
  assert.equal(grantRow({ client: { id: ID1, name: 'Claude' } }).grantedOn, '');
});

test('leaves out a grant that has no usable app id, because it could not be removed from here', () => {
  for (const bad of [null, undefined, 'x', 5, [], {}, { client: {} }, { client: { id: '' } }, { client_id: 'short' }, { client: { id: 'has spaces and symbols !!' } }, { client: { id: 'a'.repeat(65) } }]) {
    assert.equal(grantRow(bad), null);
  }
});

test('lists usable grants newest first, keeps the order of undated ones, and caps the list', () => {
  const rows = grantRows([
    { client: { id: ID1, name: 'Older' }, granted_at: '2026-01-01T00:00:00Z' },
    { client: { id: ID2, name: 'Newer' }, granted_at: '2026-11-01T00:00:00Z' },
    { client: { id: '' }, granted_at: '2026-12-01T00:00:00Z' },
  ]);
  assert.deepEqual(rows.map((r) => r.name), ['Newer', 'Older']);
  assert.deepEqual(grantRows([{ client: { id: ID1, name: 'A' } }, { client: { id: ID2, name: 'B' } }]).map((r) => r.name), ['A', 'B']);
  assert.deepEqual(grantRows(null), []);
  assert.deepEqual(grantRows('nope'), []);
  const many = Array.from({ length: 80 }, (_, i) => ({ client: { id: `client-id-${String(i).padStart(4, '0')}`, name: `App ${i}` } }));
  assert.equal(grantRows(many).length, 50);
});

test('spots a sign-in link that failed', () => {
  assert.equal(linkProblem('#error=access_denied&error_code=otp_expired'), true);
  assert.equal(linkProblem('#access_token=abc&type=magiclink'), false);
  assert.equal(linkProblem(''), false);
  assert.equal(linkProblem(undefined), false);
});
