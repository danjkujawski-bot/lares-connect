/* The decisions the Connections page makes, kept apart from the screen so they can be tested with `node --test test/connections-logic.test.js`. */
(function (root) {
  'use strict';

  const CLIENT_ID = /^[A-Za-z0-9_-]{8,64}$/;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const MAX_ROWS = 50;

  const firstString = (...values) => values.find((v) => typeof v === 'string' && v.trim() !== '');

  /** A date such as 2026-11-26T16:48:03Z written as "26 November 2026" (UTC), or '' when it cannot be read. */
  function dayOf(value) {
    if (typeof value !== 'string') return '';
    const t = Date.parse(value);
    if (Number.isNaN(t)) return '';
    const d = new Date(t);
    return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  }

  /**
   * One grant as the page needs it. Supabase describes a grant with the app inside it (client.id, client.name, granted_at); the older
   * documentation shows it flat (client_id, client_name, created_at). Both are read. A grant with no usable app id cannot be removed
   * from here, so it is left out rather than shown with a button that does nothing.
   */
  function grantRow(grant) {
    if (!grant || typeof grant !== 'object') return null;
    const client = grant.client && typeof grant.client === 'object' ? grant.client : {};
    const id = firstString(client.id, grant.client_id);
    if (id === undefined || !CLIENT_ID.test(id)) return null;
    const name = (firstString(client.name, grant.client_name) || 'An app').trim().slice(0, 80);
    return { clientId: id, name, grantedOn: dayOf(firstString(grant.granted_at, grant.created_at, grant.updated_at)) };
  }

  /** The list for the screen: usable grants only, newest first when dates are known, never more than MAX_ROWS. */
  function grantRows(list) {
    if (!Array.isArray(list)) return [];
    return list
      .map((g, i) => ({ row: grantRow(g), order: Date.parse(firstString(g && g.granted_at, g && g.created_at, g && g.updated_at) || '') || 0, i }))
      .filter((x) => x.row !== null)
      .sort((a, b) => b.order - a.order || a.i - b.i)
      .slice(0, MAX_ROWS)
      .map((x) => x.row);
  }

  /** A sign-in link that failed comes back with the reason after a `#`. */
  function linkProblem(hash) {
    if (typeof hash !== 'string' || hash.length < 2) return false;
    const params = new URLSearchParams(hash.slice(1));
    return params.has('error') || params.has('error_code');
  }

  const api = { dayOf, grantRow, grantRows, linkProblem };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LaresConnectionsLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
