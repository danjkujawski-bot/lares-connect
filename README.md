# lares-connect

The Approve page for connecting an assistant to a Lares account. It is a static web page, with no server of its own.

When an assistant such as Claude asks to read someone's Lares things, Supabase (the service that holds the accounts) sends the person
here. The page signs them in with an emailed link, shows who is asking and what they will be able to read, and records the person's
answer, Approve or Refuse. Nothing else happens here, and no account data is stored by this page.

- `oauth/consent/` is the page. `consent-logic.js` holds the decisions (which app is recognised, where the browser may be sent back to) and `consent.js` the screens.
- `config.js` holds the public project address and publishable key, and the list of apps that can be approved. Any other app is shown to the person and refused.
- `vendor/supabase.js` is the Supabase browser library, copied unchanged (see `vendor/README.md`), so the page loads no script from anywhere else.
- The page declares a strict content policy, refuses to be shown inside another page, and removes its sign-in from the browser once a decision is made.

To run the tests: `node --test test/*.test.js` (Node 20 or later).

End-to-end encryption (Lares row 0p, branch `wip/e2e-connect` only): `config.js` has `e2e: false`. While false the approval page reads exactly as before (`test/consent-words.test.js`). The words for locked accounts are in `consentWords` in `oauth/consent/consent-logic.js`. Set it true only when the Lares app ships with its switch on.

## Connections page

`connections/` lets the owner of a Lares account sign in (email link, no account is created), see which assistants are connected and remove any of them. It uses Supabase's own `auth.oauth.listGrants()` and `revokeGrant({ clientId })`, which withdraw the permission, delete that app's sessions and invalidate its refresh tokens. Test with `node --test test/consent-logic.test.js test/connections-logic.test.js`.
