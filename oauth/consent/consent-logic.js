/* The decisions this page makes, kept apart from the screen so they can be tested with `node --test test/`. */
(function (root) {
  'use strict';

  const ID = /^[A-Za-z0-9_-]{8,128}$/;

  /** The approval request's id comes from the address. Only a plain token is used. */
  function validAuthorizationId(value) {
    return typeof value === 'string' && ID.test(value);
  }

  /** The app is known only when the address it asks to be sent back to is one of the listed ones, character for character. */
  function matchKnownApp(redirectUri, knownApps) {
    if (typeof redirectUri !== 'string' || !Array.isArray(knownApps)) return null;
    for (const app of knownApps) {
      if (app && Array.isArray(app.redirectUris) && app.redirectUris.includes(redirectUri)) return app;
    }
    return null;
  }

  /**
   * Where the browser is sent after a decision. It must be https and the same place the app asked to be sent back to
   * (same site, same path; only the code and state on the end may differ). Anything else is refused.
   */
  function safeReturn(returnUrl, redirectUri) {
    try {
      const to = new URL(returnUrl);
      const expected = new URL(redirectUri);
      if (to.protocol !== 'https:' || expected.protocol !== 'https:') return null;
      if (to.username !== '' || to.password !== '') return null;
      if (to.origin !== expected.origin || to.pathname !== expected.pathname) return null;
      return to.toString();
    } catch {
      return null;
    }
  }

  /** A sign-in link that failed comes back with the reason after a `#`. */
  function linkProblem(hash) {
    if (typeof hash !== 'string' || hash.length < 2) return false;
    const params = new URLSearchParams(hash.slice(1));
    return params.has('error') || params.has('error_code');
  }

  /**
   * What the approval card says about what the assistant can read (row 0p, end-to-end encryption, design section 5).
   * `lockedAccounts` is config.js's `e2e`, which stays false until the encrypted build is released: while it is false the words are
   * exactly today's, character for character (a test checks it), so nobody sees a change. Once true, they say that the assistant reads
   * only a readable copy the person's own phone keeps on the server, of the areas they chose in the Lares app, and nothing at all
   * until they turn that on there. Nothing here says "encrypted".
   */
  function consentWords(appName, lockedAccounts) {
    const name = typeof appName === 'string' && appName !== '' ? appName : 'This app';
    if (lockedAccounts !== true) {
      return {
        title: `${name} wants to read your Lares things.`,
        intro: 'Through this connection it can ask Lares for:',
        items: ['what is due soon, and what is overdue', 'one of your things, with its jobs', 'the history and costs of one thing'],
        notes: ['It is shown the names you have given your things (a home’s address, for example), and the dates and costs held for them.', 'Lares offers it no way to add, change or delete anything.'],
      };
    }
    return {
      title: `${name} wants to read your Lares things.`,
      intro: 'It can read only what you have chosen in the Lares app, under More, Your assistant. Until you turn that on there, it gets nothing.',
      items: [
        'what is due soon, and what is overdue',
        'one of your things, with its jobs and history',
        'the memberships, subscriptions and cover you have',
        'your lists, events and fitness routines',
        'money records, only if you also turn on money reading',
        'what became of its own suggestions',
      ],
      notes: [
        'To let it read these, your phone keeps a readable copy of the areas you choose on the Lares server. People who run Lares could read that copy too. Your income, saved answers, notes and photos are never copied.',
        'It can suggest a change, such as adding a job or a list line. Nothing changes until you accept it in the Lares app.',
        'Turn it off in the Lares app at any time and it can read nothing more. The readable copy is then deleted, or, while your account is still being moved, as soon as the move is finished.',
      ],
    };
  }

  const api = { validAuthorizationId, matchKnownApp, safeReturn, linkProblem, consentWords };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LaresConsentLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
