/* Approve or refuse one assistant's request to read a Lares account. Everything shown is put on the page as plain text. */
(function () {
  'use strict';

  // A page that is framed could be clicked for the person. It is never shown inside another page.
  if (window.top !== window.self) {
    document.documentElement.style.display = 'none';
    return;
  }

  const logic = window.LaresConsentLogic;
  const config = window.LARES_CONNECT;
  const view = document.getElementById('view');
  const STORAGE_KEY = 'lares-connect-session';

  function el(tag, props, ...kids) {
    const node = document.createElement(tag);
    if (props) for (const [k, v] of Object.entries(props)) node[k] = v;
    for (const kid of kids) node.append(kid);
    return node;
  }
  const show = (...nodes) => view.replaceChildren(...nodes);
  const note = (text, className) => el('p', { className: className || '' }, text);

  /** The sign-in is kept only until the decision is made, and then removed from this browser. */
  function forgetSession() {
    try {
      for (const key of Object.keys(localStorage)) if (key.startsWith(STORAGE_KEY)) localStorage.removeItem(key);
    } catch {
      /* storage may be unavailable; nothing to remove */
    }
  }

  const params = new URLSearchParams(location.search);
  const authorizationId = params.get('authorization_id');

  if (!logic.validAuthorizationId(authorizationId)) {
    show(
      el('div', { className: 'card' }, note('There is no approval request here.', 'warn'), note('Start again from the assistant you want to connect.', 'muted')),
    );
    return;
  }

  const client = window.supabase.createClient(config.supabaseUrl, config.publishableKey, {
    auth: { flowType: 'implicit', persistSession: true, autoRefreshToken: false, detectSessionInUrl: true, storageKey: STORAGE_KEY },
  });

  function renderSignIn(problem) {
    const email = el('input', { type: 'email', id: 'email', autocomplete: 'email', required: true, inputMode: 'email' });
    const send = el('button', { type: 'submit', className: 'primary' }, 'Email me a sign-in link');
    const status = note('', 'muted');
    const form = el(
      'form',
      { noValidate: false },
      el('label', { htmlFor: 'email' }, 'The email you use for Lares'),
      email,
      el('div', { className: 'row' }, send),
      status,
    );
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      send.disabled = true;
      status.textContent = 'Sending…';
      const back = `${location.origin}${location.pathname}?authorization_id=${encodeURIComponent(authorizationId)}`;
      const { error } = await client.auth.signInWithOtp({ email: email.value.trim(), options: { emailRedirectTo: back, shouldCreateUser: false } });
      if (error) {
        status.textContent =
          error.name === 'AuthRetryableFetchError' || error.status === 0
            ? 'That did not work. Check your internet connection and try again.'
            : 'That did not work. Check the address, or wait a few minutes and try again.';
        send.disabled = false;
        return;
      }
      status.textContent = 'Check your email and open the link on this phone. This page then carries on by itself.';
    });
    show(
      el(
        'div',
        { className: 'card' },
        problem ? note('That sign-in link has expired or has already been used. Ask for a new one.', 'warn') : '',
        note('An assistant has asked to read your Lares things. Sign in first, so Lares knows it is you.'),
        form,
      ),
    );
  }

  async function decide(kind, details, app) {
    // Without this the library sends the browser to the server's address itself, before the check below has looked at it.
    const stay = { skipBrowserRedirect: true };
    const call = kind === 'approve' ? client.auth.oauth.approveAuthorization(authorizationId, stay) : client.auth.oauth.denyAuthorization(authorizationId, stay);
    const { data, error } = await call;
    forgetSession();
    if (error || !data) {
      show(el('div', { className: 'card' }, note('Lares could not finish that. Go back to the assistant and try connecting again.', 'warn')));
      return;
    }
    // A refused request from an app Lares does not know is closed here and the browser is not sent anywhere.
    const target = app ? logic.safeReturn(data.redirect_url, details.redirect_uri) : null;
    if (target) {
      location.replace(target);
      return;
    }
    show(
      el(
        'div',
        { className: 'card' },
        note(kind === 'approve' ? 'Approved, but Lares did not send you back automatically. Go back to the assistant.' : 'Refused. Nothing has been shared. You can close this page.'),
      ),
    );
  }

  function renderConsent(details, app, email) {
    const name = (details.client && typeof details.client.name === 'string' && details.client.name.trim()) || 'An app';
    const address = el('p', { className: 'addr muted' }, String(details.redirect_uri || ''));

    if (!app) {
      const refuse = el('button', { type: 'button', className: 'primary' }, 'Refuse and close');
      refuse.addEventListener('click', async () => {
        refuse.disabled = true;
        await decide('deny', details, null);
      });
      show(
        el(
          'div',
          { className: 'card' },
          note('Lares does not recognise this app.', 'warn'),
          note(`It calls itself “${name}” and asks to be sent back to:`),
          address,
          note('Nothing has been shared, and this page will not approve an app it does not recognise. If you did not start this, close the page.', 'muted'),
          el('div', { className: 'row' }, refuse),
        ),
      );
      return;
    }

    const approve = el('button', { type: 'button', className: 'primary' }, 'Approve');
    const refuse = el('button', { type: 'button' }, 'Refuse');
    const other = el('button', { type: 'button' }, 'Not you? Use another email');
    const busy = (on) => {
      approve.disabled = on;
      refuse.disabled = on;
    };
    approve.addEventListener('click', async () => {
      busy(true);
      await decide('approve', details, app);
    });
    refuse.addEventListener('click', async () => {
      busy(true);
      await decide('deny', details, app);
    });
    other.addEventListener('click', () => {
      forgetSession();
      location.reload();
    });
    show(
      el(
        'div',
        { className: 'card' },
        note(`${app.name} wants to read your Lares things.`, ''),
        note(logic.CONSENT_WORDS.asks),
        el('ul', null, ...logic.CONSENT_WORDS.lookups.map((lookup) => el('li', null, lookup.line))),
        note(logic.CONSENT_WORDS.names, 'muted'),
        note(logic.CONSENT_WORDS.suggests, 'muted'),
        el('p', { className: 'muted' }, 'You can see and remove connections at any time on the ', el('a', { href: '../../connections/' }, 'Connections page'), '.'),
        note('What you ask the assistant, and what it is shown, is then handled by that assistant’s own provider under its own terms.', 'muted'),
        email ? note(`Signed in as ${email}.`, 'muted') : '',
        el('div', { className: 'row' }, approve, refuse),
        el('div', { className: 'row' }, other),
      ),
    );
  }

  async function start() {
    const problem = logic.linkProblem(location.hash);
    const { data: sessionData } = await client.auth.getSession();
    const session = sessionData && sessionData.session;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    if (!session) {
      renderSignIn(problem);
      return;
    }
    const { data, error } = await client.auth.oauth.getAuthorizationDetails(authorizationId);
    if (error || !data) {
      show(el('div', { className: 'card' }, note('This approval request has expired or is not valid. Go back to the assistant and try connecting again.', 'warn')));
      return;
    }
    // Already approved before: Supabase gives the address to go back to straight away.
    if (!('authorization_id' in data)) {
      const target = typeof data.redirect_url === 'string' ? data.redirect_url : '';
      forgetSession();
      let ok = null;
      try {
        ok = new URL(target).protocol === 'https:' && logic.matchKnownApp(`${new URL(target).origin}${new URL(target).pathname}`, config.knownApps) ? target : null;
      } catch {
        ok = null;
      }
      if (ok) location.replace(ok);
      else show(el('div', { className: 'card' }, note('This request was already answered. Go back to the assistant.')));
      return;
    }
    renderConsent(data, logic.matchKnownApp(data.redirect_uri, config.knownApps), session.user && session.user.email);
  }

  start().catch(() => {
    show(el('div', { className: 'card' }, note('Something went wrong on this page. Close it and try connecting again.', 'warn')));
  });
})();
