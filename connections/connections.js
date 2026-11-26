/* See, and remove, the assistants connected to a Lares account. Everything shown is put on the page as plain text. */
(function () {
  'use strict';

  // A page that is framed could be clicked for the person. It is never shown inside another page.
  if (window.top !== window.self) {
    document.documentElement.style.display = 'none';
    return;
  }

  const logic = window.LaresConnectionsLogic;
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

  /** The sign-in is kept in this browser only while the page is in use. "Finish" removes it. */
  function forgetSession() {
    try {
      for (const key of Object.keys(localStorage)) if (key.startsWith(STORAGE_KEY)) localStorage.removeItem(key);
    } catch {
      /* storage may be unavailable; nothing to remove */
    }
  }

  const client = window.supabase.createClient(config.supabaseUrl, config.publishableKey, {
    auth: { flowType: 'implicit', persistSession: true, autoRefreshToken: false, detectSessionInUrl: true, storageKey: STORAGE_KEY },
  });

  function renderSignIn(problem) {
    const email = el('input', { type: 'email', id: 'email', autocomplete: 'email', required: true, inputMode: 'email' });
    const send = el('button', { type: 'submit', className: 'primary' }, 'Email me a sign-in link');
    const status = note('', 'muted');
    const form = el('form', { noValidate: false }, el('label', { htmlFor: 'email' }, 'The email you use for Lares'), email, el('div', { className: 'row' }, send), status);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      send.disabled = true;
      status.textContent = 'Sending…';
      const back = `${location.origin}${location.pathname}`;
      const { error } = await client.auth.signInWithOtp({ email: email.value.trim(), options: { emailRedirectTo: back, shouldCreateUser: false } });
      if (error) {
        status.textContent = 'That did not work. Check the address, or wait a few minutes and try again.';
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
        note('Sign in to see which assistants are connected to your Lares account, and to remove any of them.'),
        form,
      ),
    );
  }

  function renderGrant(row, email) {
    const remove = el('button', { type: 'button' }, 'Remove');
    const keep = el('button', { type: 'button', hidden: true }, 'Keep it');
    let armed = false;
    remove.addEventListener('click', async () => {
      if (!armed) {
        armed = true;
        remove.textContent = 'Tap again to remove it';
        remove.className = 'primary';
        keep.hidden = false;
        return;
      }
      remove.disabled = true;
      keep.disabled = true;
      const { error } = await client.auth.oauth.revokeGrant({ clientId: row.clientId });
      await renderList(email, error ? `Lares could not remove ${row.name}. Try again in a moment.` : `Removed. ${row.name} can no longer ask Lares anything.`, Boolean(error));
    });
    keep.addEventListener('click', () => {
      armed = false;
      remove.textContent = 'Remove';
      remove.className = '';
      keep.hidden = true;
    });
    return el(
      'div',
      { className: 'card' },
      note(row.name),
      note(row.grantedOn ? `Connected on ${row.grantedOn}.` : 'Connected.', 'muted'),
      el('div', { className: 'row' }, remove, keep),
    );
  }

  async function renderList(email, message, isProblem) {
    const { data, error } = await client.auth.oauth.listGrants();
    if (error) {
      show(el('div', { className: 'card' }, note('Lares could not load your connections. Close this page and try again in a moment.', 'warn')));
      return;
    }
    const rows = logic.grantRows(data);
    const finish = el('button', { type: 'button' }, 'Finish and sign out of this page');
    finish.addEventListener('click', () => {
      forgetSession();
      location.reload();
    });
    show(
      message ? note(message, isProblem ? 'warn' : '') : '',
      ...(rows.length === 0
        ? [el('div', { className: 'card' }, note('No assistant is connected to your Lares account.'))]
        : rows.map((row) => renderGrant(row, email))),
      el(
        'div',
        { className: 'card' },
        note('Removing a connection stops that assistant at once. Anything it has already been shown stays with the assistant’s provider.', 'muted'),
        email ? note(`Signed in as ${email}.`, 'muted') : '',
        el('div', { className: 'row' }, finish),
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
    await renderList(session.user && session.user.email, '', false);
  }

  start().catch(() => {
    show(el('div', { className: 'card' }, note('Something went wrong on this page. Close it and try again.', 'warn')));
  });
})();
