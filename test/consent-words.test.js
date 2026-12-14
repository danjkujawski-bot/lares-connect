'use strict';
// Lares row 0p (end-to-end encryption, design section 5): the approval card's words, behind config.js's `e2e`, which stays false.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { consentWords } = require('../oauth/consent/consent-logic.js');

test('while the switch is off the words are exactly today\'s, so nobody sees a change', () => {
  assert.deepEqual(consentWords('Claude', false), {
    title: 'Claude wants to read your Lares things.',
    intro: 'Through this connection it can ask Lares for:',
    items: ['what is due soon, and what is overdue', 'one of your things, with its jobs', 'the history and costs of one thing'],
    notes: ['It is shown the names you have given your things (a home’s address, for example), and the dates and costs held for them.', 'Lares offers it no way to add, change or delete anything.'],
  });
  assert.deepEqual(consentWords('Claude', undefined), consentWords('Claude', false));
  assert.deepEqual(consentWords('Claude', 'true'), consentWords('Claude', false));
});

test('the switch is off in config.js, and the page reads it only as exactly true', () => {
  const config = fs.readFileSync(path.join(__dirname, '..', 'config.js'), 'utf8');
  assert.match(config, /\be2e: false,/);
  const page = fs.readFileSync(path.join(__dirname, '..', 'oauth', 'consent', 'consent.js'), 'utf8');
  assert.match(page, /logic\.consentWords\(app\.name, config\.e2e === true\)/);
});

test('once on, the words say it reads only a readable copy the person turned on, and what it can do', () => {
  const w = consentWords('Claude', true);
  const all = [w.title, w.intro, ...w.items, ...w.notes].join(' ');
  assert.match(w.intro, /Until you turn that on there, it gets nothing/);
  assert.match(all, /readable copy/);
  assert.match(all, /People who run Lares could read that copy/);
  assert.match(all, /Nothing changes until you accept it in the Lares app/);
  assert.match(all, /money records, only if you also turn on money reading/);
  assert.match(all, /income/);
  assert.equal(w.items.length, 6);
});

test('no words claim encryption or anything the design forbids, in either state', () => {
  for (const on of [false, true]) {
    const w = consentWords('Claude', on);
    for (const line of [w.title, w.intro, ...w.items, ...w.notes]) {
      assert.doesNotMatch(line.toLowerCase(), /encrypt|zero knowledge|military|bank.grade|unhackable|audited|certified|100%/);
      assert.doesNotMatch(line, /!/);
    }
  }
});

test('a missing app name does not break the words', () => {
  assert.equal(consentWords(undefined, true).title, 'This app wants to read your Lares things.');
});
