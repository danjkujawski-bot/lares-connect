/*
 * The live pages and the test pages share one website, and a browser keeps one store for a website. The shared scripts keep the
 * sign-in under one name, so a sign-in left by a test page would be sent to the live server, refused, and shown as "expired". This
 * gives the live pages a name of their own. It starts with the shared name, so the shared scripts' own clearing removes it too.
 */
(function () {
  'use strict';
  const create = window.supabase.createClient;
  const live = (url, key, options) => {
    const auth = (options && options.auth) || {};
    return create(url, key, { ...options, auth: { ...auth, storageKey: `${auth.storageKey}-live` } });
  };
  window.supabase = { ...window.supabase, createClient: live };
})();
