// The page behind the link in "Your Lares account will be deleted on ...". Opening it changes nothing and asks the server nothing: mail
// scanners open links, and some run a page's script too. Only the button does anything. The link's token is after the '#', so it is never
// sent to the site that holds this page; the button sends it to the Lares server named in config.js, and nowhere else.
(function () {
  'use strict';
  var view = document.getElementById('view');
  var token = window.location.hash.slice(1);
  var IN_THE_APP = 'You can also do it in the Lares app: More, then Sign in and sync, then Keep my account.';

  function show(lines, button) {
    view.replaceChildren();
    lines.forEach(function (line) {
      var p = document.createElement('p');
      p.textContent = line;
      view.appendChild(p);
    });
    if (button) view.appendChild(button);
  }

  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    show(['This link is not complete. Open it from the email again.', IN_THE_APP]);
    return;
  }

  var button = document.createElement('button');
  button.type = 'button';
  button.className = 'primary';
  button.textContent = 'Keep my account';

  function ask() {
    show(['Someone asked for your Lares account to be deleted. To stop that, tap the button. Nothing changes until you do.', IN_THE_APP], button);
  }

  function failed() {
    button.disabled = false;
    show(['That did not work, so your account may still be going to be deleted. Check your internet and tap the button again.', IN_THE_APP], button);
  }

  button.addEventListener('click', function () {
    if (button.disabled) return;
    button.disabled = true;
    fetch(window.LARES_CONNECT.supabaseUrl + '/functions/v1/delete-account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'cancel_link', token: token }),
      credentials: 'omit',
      cache: 'no-store',
    })
      .then(function (r) {
        if (!r.ok) throw new Error('refused');
        return r.json();
      })
      .then(function (said) {
        if (said.stopped === true) {
          show(['Done. Your Lares account will not be deleted.', 'If you did not ask for it to be deleted, someone may be able to get into your email or your phone. Change your email password, and check your authenticator app is still only on your own phone.']);
        } else if (said.stopped === false) {
          show(['There is no deletion waiting for this link. It may have been stopped already, replaced by a newer email, or the account has already been deleted.', 'To be sure, open the Lares app: More, then Sign in and sync. It says so there if your account is going to be deleted.']);
        } else {
          failed();
        }
      })
      .catch(failed);
  });

  ask();
})();
