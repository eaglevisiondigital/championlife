(() => {
  'use strict';

  // Email proof lives on a separate Auth client. Do not publish that session to
  // other tabs until the user completes setup or accepts a normal sign-in.
  async function verifiedUser(auth, session) {
    if (!session?.access_token || !session.refresh_token || !session.user?.id) return null;
    const { data, error } = await auth.getUser(session.access_token);
    const user = data?.user;
    return !error && user?.id === session.user.id && user.email && user.email_confirmed_at &&
      user.is_anonymous !== true ? user : null;
  }

  function passwordStep({ sharedAuth, next, show }) {
    const form = document.getElementById('finish-password-form');
    const account = document.getElementById('finish-account');
    const password = document.getElementById('finish-password');
    const confirm = document.getElementById('finish-confirm-password');
    const submit = form.querySelector('button[type=submit]');
    const routes = window.ChampionLifeTenantAccount;
    let pending = null;
    let active = true;

    function clear() {
      pending = null;
      form.reset();
      form.hidden = true;
      account.textContent = '';
      account.hidden = true;
    }

    async function retain(session, userId) {
      if (!active || session?.user?.id !== userId) throw new Error('Session ended');
      const { data, error } = await sharedAuth.setSession({
        access_token: session.access_token, refresh_token: session.refresh_token,
      });
      const retained = error ? null : await verifiedUser(sharedAuth, data?.session);
      if (retained?.id !== userId) throw new Error('Session changed');
      const destination = window.StaffSections ? await window.StaffSections.landing(retained, next) : next;
      if (active) location.replace(routes.sanitizeNext(destination));
    }

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!active || !pending || form.hidden || submit.disabled) return;
      if (!password.value || password.value !== confirm.value) {
        show('Enter the same new password in both fields.');
        confirm.focus();
        return;
      }
      submit.disabled = true;
      show('Saving your password…');
      const { auth, userId } = pending;
      let saved = false;
      try {
        const current = await auth.getSession();
        const user = current.error ? null : await verifiedUser(auth, current.data?.session);
        if (!active || user?.id !== userId) throw new Error('Account changed');
        const result = await auth.updateUser({ password: password.value });
        if (result.error?.code === 'weak_password') {
          show('Choose a longer, stronger password and try again.');
          return;
        }
        if (result.error?.code === 'same_password') {
          show('Choose a different password and try again.');
          return;
        }
        if (result.error || result.data?.user?.id !== userId) throw new Error('Password change failed');
        saved = true;
        clear();
        const updated = await auth.getSession();
        if (updated.error) throw new Error('Session ended');
        await retain(updated.data?.session, userId);
      } catch {
        if (!active) return;
        show(saved ? 'Your password was saved. Return to sign-in to continue.' :
          'We could not save your password. Return to sign-in and request a new email.', true);
      } finally {
        form.reset();
        submit.disabled = false;
      }
    });

    window.addEventListener('pagehide', () => {
      active = false;
      clear();
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted) location.reload();
    });

    function open(auth, user, mode) {
      if (!active) return;
      pending = { auth, userId: user.id };
      account.textContent = user.email;
      account.hidden = false;
      show(mode === 'recovery' ? 'Choose a new password for your account.' :
          'Set your password to finish setting up your account.');
      form.hidden = false;
      password.focus();
    }

    return { open, retain };
  }

  window.ChampionLifeTenantPassword = { verifiedUser, passwordStep };
})();
