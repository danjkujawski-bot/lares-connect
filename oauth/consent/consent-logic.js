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
   * What the page tells the person an assistant can do (D137, Dan, 14 December 2026: "Fix it now"). The page said three things and
   * "no way to add, change or delete anything"; the connector now answers seven questions and can suggest a change. The seven are the
   * Lares connector's own read tools, by the names the Lares app gives them (lib/assistant-surface.ts in the app's repository), and
   * each is one call to the Lares database with the person's own sign-in: none sends anything to an outside service.
   */
  const CONSENT_WORDS = {
    asks: 'Through this connection it can ask Lares for:',
    lookups: [
      { tool: 'whats_due', line: 'what is due soon, and what is overdue' },
      { tool: 'look_up_thing', line: 'one of your things, with its jobs and recent history' },
      { tool: 'what_i_have', line: 'what you have: memberships, subscriptions and cover' },
      { tool: 'my_lists', line: 'your lists' },
      { tool: 'my_plans', line: 'your events and routines' },
      { tool: 'my_suggestions', line: 'what became of its own suggestions' },
      { tool: 'check_money', line: 'your money records, only if you have switched that on in Lares' },
    ],
    names: 'It is shown the names you have given your things (a home’s address, for example), and the dates and costs held for them.',
    suggests: 'It can also suggest a change. A suggestion waits in Lares, and nothing is added, changed or deleted until you accept it there.',
  };

  const api = { validAuthorizationId, matchKnownApp, safeReturn, linkProblem, CONSENT_WORDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LaresConsentLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
