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

  const api = { validAuthorizationId, matchKnownApp, safeReturn, linkProblem };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LaresConsentLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
