/*
 * What the live approval page says. Accounts on the live server are locked: an assistant reads only the readable copy the person's own
 * phone makes once they turn that on in the app, and each connection must also be allowed there. The words follow the app's own
 * (lib/assistant-switch.ts, consentWords, in the app's repository). The shared consent.js draws them; nothing else differs.
 */
(function (root) {
  'use strict';

  const LIVE_WORDS = {
    asks:
      'It can read only what you have chosen in the Lares app, under More, Your assistant. After you approve here, open Lares on your phone within ten minutes. Only if you started this yourself, type the four-digit code your assistant shows you there, then tap Allow. Until then it can see the email you sign in with, but none of your Lares things. After that, and once you have turned the assistant on there, it can ask for:',
    lookups: [
      { tool: 'whats_due', line: 'what is due soon, and what is overdue' },
      { tool: 'look_up_thing', line: 'one of your things, with its jobs and history' },
      { tool: 'what_i_have', line: 'the memberships, subscriptions and cover you have' },
      { tool: 'my_lists', line: 'your lists' },
      { tool: 'my_plans', line: 'your events and fitness routines' },
      { tool: 'my_suggestions', line: 'what became of its own suggestions' },
      { tool: 'check_money', line: 'money records, only if you also turn on money reading' },
    ],
    names:
      'To let it read these, your phone keeps a readable copy of the areas you choose on the Lares server. People who run Lares could read that copy too. It includes the names of people and things you keep Private. Health and care reminders are left out unless you say yes to them. Your income, saved answers, notes and photos are never copied.',
    suggests:
      'It can also suggest a change. Nothing is added, changed or deleted until you accept it in the Lares app. Turn it off in the app at any time and it can read nothing more.',
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = { LIVE_WORDS };
  else root.LaresConsentLogic = { ...root.LaresConsentLogic, CONSENT_WORDS: LIVE_WORDS };
})(typeof window !== 'undefined' ? window : globalThis);
