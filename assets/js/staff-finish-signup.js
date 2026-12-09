(() => {
  'use strict';

  const previewOrigin = 'https://deploy-preview-218--championlifechurch.netlify.app';
  const backend = 'https://eoaewbocjejdiljemoht.supabase.co';
  const pagePaths = new Set(['/staff-finish-signup.html', '/staff-finish-signup']);
  const classroomPath = '/staff-classroom-check-in.html';
  const linkTypes = new Set(['signup', 'invite', 'recovery']);
  const implicitFields = new Set(['access_token', 'refresh_token', 'type', 'expires_in', 'expires_at', 'token_type']);

  function captureCallback() {
    if (!location.search && !location.hash) return { mode: 'signin' };
    const query = new URLSearchParams(location.search);
    const fragment = new URLSearchParams(location.hash.slice(1));
    try {
      // Clear link credentials before loading the Auth SDK or opening any connections.
      history.replaceState(null, '', location.pathname);
    } catch {
      return { mode: 'invalid' };
    }

    if (query.size === 2 && fragment.size === 0) {
      const token = query.get('token_hash');
      const type = query.get('type');
      if (linkTypes.has(type) && /^[A-Za-z0-9_-]{32,256}$/.test(token || '')) {
        return { mode: 'otp', type, token };
      }
    } else if (!query.size && [...fragment.keys()].every(key => implicitFields.has(key) && fragment.getAll(key).length === 1)) {
      const access = fragment.get('access_token');
      const refresh = fragment.get('refresh_token');
      const type = fragment.get('type');
      const bearer = !fragment.has('token_type') || fragment.get('token_type') === 'bearer';
      if (linkTypes.has(type) && bearer && access?.length <= 8192 && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(access) &&
          /^[A-Za-z0-9._~-]{6,512}$/.test(refresh || '')) {
        return { mode: 'implicit', access, refresh };
      }
    }
    return { mode: 'invalid' };
  }

  let callback = captureCallback();

  function recentEmailVerification(access) {
    try {
      const encoded = access.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const claims = JSON.parse(atob(encoded));
      const now = Math.floor(Date.now() / 1000);
      return claims.iss === `${backend}/auth/v1` && claims.aud === 'authenticated' &&
        Number.isInteger(claims.iat) && claims.iat <= now + 60 && claims.iat >= now - 15 * 60 &&
        Number.isInteger(claims.exp) && claims.exp > now &&
        Array.isArray(claims.amr) && claims.amr.some(method => method?.method === 'otp' &&
          Number.isInteger(method.timestamp) && method.timestamp <= now + 60 && method.timestamp >= now - 15 * 60);
    } catch {
      return false;
    }
  }

  async function verifiedUser(auth, session) {
    if (!session?.access_token || !session.refresh_token || !session.user?.id) return null;
    const { data, error } = await auth.getUser(session.access_token);
    const user = data?.user;
    return !error && user?.id === session.user.id && user.email && user.email_confirmed_at && user.is_anonymous !== true ? user : null;
  }

  function start() {
    const status = document.getElementById('staff-finish-status');
    const account = document.getElementById('staff-finish-account');
    const finish = document.getElementById('staff-finish-password-form');
    const password = document.getElementById('staff-finish-password');
    const confirm = document.getElementById('staff-finish-confirm');
    const signin = document.getElementById('staff-finish-signin-form');
    const email = document.getElementById('staff-finish-email');
    const signinPassword = document.getElementById('staff-finish-signin-password');
    const retry = document.getElementById('staff-finish-retry');
    const configuration = window.CHAMPION_LIFE_SUPABASE;
    const createClient = window.supabase?.createClient;
    let validatedUserId;
    let callbackAuth;
    let active = true;

    if (location.origin !== previewOrigin || !pagePaths.has(location.pathname) || configuration?.url !== backend ||
        !/^sb_publishable_[A-Za-z0-9_-]+$/.test(configuration?.publishableKey || '') || typeof createClient !== 'function') {
      callback = null;
      status.textContent = 'Staff account setup is unavailable at this address.';
      return;
    }

    function client(persist) {
      const auth = { persistSession: persist, autoRefreshToken: persist, detectSessionInUrl: false };
      if (!persist) auth.storageKey = 'classroom-staff-preview-temporary-auth';
      return createClient(backend, configuration.publishableKey, { auth }).auth;
    }

    async function retainSession(session, userId) {
      if (!active) return false;
      const auth = client(true);
      const { data, error } = await auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
      if (error || data?.session?.user?.id !== userId || !active) return false;
      location.replace(classroomPath);
      return true;
    }

    function showInvalidLink() {
      status.textContent = 'This staff signup or recovery link is invalid, expired, or already used. Open the latest email to try again.';
      retry.hidden = false;
    }

    async function verifyLink(link) {
      status.textContent = 'Verifying your staff account link…';
      try {
        if (link.mode === 'implicit' && !recentEmailVerification(link.access)) return showInvalidLink();
        const auth = client(false);
        const result = link.mode === 'otp' ? await auth.verifyOtp({ token_hash: link.token, type: link.type }) :
          await auth.setSession({ access_token: link.access, refresh_token: link.refresh });
        if (result.error || (link.mode === 'implicit' && result.data?.session?.access_token !== link.access)) {
          return showInvalidLink();
        }
        // The callback-derived session must belong to the user returned by this preview's Auth service.
        const user = await verifiedUser(auth, result.data?.session);
        if (!user) return showInvalidLink();
        if (link.mode === 'implicit') {
          // Check the other credential before retaining a session that can refresh later.
          const { data, error } = await auth.refreshSession({ refresh_token: link.refresh });
          if (error || data?.session?.user?.id !== user.id) return showInvalidLink();
        }
        if (!active) return;
        validatedUserId = user.id;
        callbackAuth = auth;
        account.textContent = user.email;
        account.hidden = false;
        status.textContent = 'Set the password for this preview staff account.';
        finish.hidden = false;
      } catch {
        showInvalidLink();
      }
    }

    finish.addEventListener('submit', async event => {
      event.preventDefault();
      const button = finish.querySelector('button[type=submit]');
      if (button.disabled || !active || !validatedUserId || !callbackAuth || finish.hidden) return;
      if (!password.value || password.value !== confirm.value) {
        status.textContent = 'Enter the same new password in both fields.';
        confirm.focus();
        return;
      }
      button.disabled = true;
      status.textContent = 'Saving your password…';
      let saved = false;
      try {
        const auth = callbackAuth;
        const { data, error } = await auth.updateUser({ password: password.value });
        if (error || data?.user?.id !== validatedUserId) throw new Error();
        saved = true;
        callbackAuth = null;
        finish.hidden = true;
        const { data: currentSession, error: sessionError } = await auth.getSession();
        if (sessionError || currentSession?.session?.user?.id !== validatedUserId ||
            !(await retainSession(currentSession.session, validatedUserId))) throw new Error();
      } catch {
        status.textContent = saved ? 'Your password was saved. Sign in to continue.' :
          'The password could not be saved. Check the password requirements or use a new link.';
        retry.hidden = false;
      } finally {
        password.value = '';
        confirm.value = '';
        button.disabled = false;
      }
    });

    signin.addEventListener('submit', async event => {
      event.preventDefault();
      const button = signin.querySelector('button[type=submit]');
      if (button.disabled || !active || signin.hidden || !email.value.trim() || !signinPassword.value) return;
      button.disabled = true;
      status.textContent = 'Signing in…';
      try {
        const auth = client(false);
        const { data, error } = await auth.signInWithPassword({ email: email.value.trim(), password: signinPassword.value });
        const user = error ? null : await verifiedUser(auth, data?.session);
        if (!user || !(await retainSession(data.session, user.id))) throw new Error();
      } catch {
        status.textContent = 'The email and password could not be verified for this preview.';
      } finally {
        signinPassword.value = '';
        button.disabled = false;
      }
    });

    window.addEventListener('pagehide', () => {
      active = false;
      callbackAuth = null;
      validatedUserId = null;
      finish.reset();
      signin.reset();
      finish.hidden = true;
      signin.hidden = true;
      account.textContent = '';
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted) location.reload();
    });

    const link = callback;
    callback = null;
    if (link.mode === 'signin') {
      status.textContent = 'Sign in with your preview staff email and password.';
      signin.hidden = false;
    } else if (link.mode === 'invalid') showInvalidLink();
    else void verifyLink(link);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
