(() => {
  const routes = window.ChampionLifeTenantAccount;
  if (!routes || routes.forwarding) return;

  const auth = window.ChampionLifeAuth;
  const api = auth?.client?.auth;
  const emailForm = document.getElementById('email-sign-in');
  const codeForm = document.getElementById('code-sign-in');
  const passwordForm = document.getElementById('password-sign-in');
  const emailInput = document.getElementById('sign-in-email');
  const codeInput = document.getElementById('sign-in-code');
  const passwordEmail = document.getElementById('password-email');
  const passwordInput = document.getElementById('sign-in-password');
  const message = document.getElementById('sign-in-message');
  const forms = [emailForm, codeForm, passwordForm];
  const brand = routes.isSowGo() ? 'sowgo' : 'champion-life';
  const requested = new URLSearchParams(location.search).getAll('next');
  const next = routes.sanitizeNext(requested.length === 1 ? requested[0] : null);
  let codeEmail = '';
  let setup = false;
  let busy = false;

  const isKids = !window.CHAMPION_LIFE_SUPABASE?.tenantPreview &&
    (window.CHAMPION_LIFE_SUPABASE?.tenantAccountSlug || 'champion-life') === 'champion-life' &&
    /^\/(?:staff-)?classroom-check-in(?:\.html)?\/?$/.test(new URL(next, location.origin).pathname);
  if (brand === 'sowgo') {
    const logo = document.getElementById('sign-in-logo');
    logo.src = '/assets/images/sowgo-logo.png';
    logo.alt = 'SowGo';
    logo.width = 1240;
    logo.height = 249;
    document.title = 'Sign in | SowGo';
    document.body.dataset.accountBrand = brand;
  } else if (isKids) {
    document.body.dataset.accountBrand = 'kids';
    const logo = document.getElementById('sign-in-logo');
    logo.src = '/brand-assets/champion-life/kids/champion-kids-logo-crown-color.jpg';
    logo.alt = 'Champion Kids';
    document.getElementById('sign-in-title').textContent = 'Kids Check-In';
    document.title = 'Sign In | Kids Check-In';
  }

  function showMessage(text, tone = 'info') {
    message.textContent = text;
    message.dataset.tone = tone;
    message.hidden = !text;
  }

  function showForm(active, focus) {
    for (const form of forms) form.hidden = form !== active;
    focus?.focus();
  }

  function readEmail(input) {
    const email = input.value.trim().toLowerCase();
    if (email && input.checkValidity()) return email;
    showMessage('Enter a valid email address.', 'error');
    input.focus();
    return null;
  }

  function emailDestination(setPassword = false) {
    const callback = new URL(routes.finishPath(brand), location.origin);
    callback.searchParams.set('next', routes.sanitizeNext(next));
    if (setPassword) callback.searchParams.set('setup', '1');
    return callback.href;
  }

  async function goNext(session, email) {
    if (!session?.access_token || !session.user?.id) throw new Error('Missing session');
    const { data, error } = await api.getUser(session.access_token);
    const user = data?.user;
    if (error || user?.id !== session.user.id || !user.email_confirmed_at || user.is_anonymous === true ||
        (email && user.email?.toLowerCase() !== email)) {
      throw new Error('The session identity could not be verified');
    }
    const destination = window.StaffSections ? await window.StaffSections.landing(user, next) : next;
    location.replace(routes.sanitizeNext(destination));
  }

  async function submit(form, progress, failure, action) {
    if (busy) return;
    busy = true;
    const buttons = form.querySelectorAll('button');
    for (const button of buttons) button.disabled = true;
    form.setAttribute('aria-busy', 'true');
    showMessage(progress);
    try {
      await action();
    } catch (_) {
      showMessage(failure, 'error');
    } finally {
      busy = false;
      form.removeAttribute('aria-busy');
      for (const button of buttons) button.disabled = false;
    }
  }

  if (!api) {
    showMessage('Sign-in is unavailable here. Please try again later.', 'error');
    return;
  }

  const retry = document.getElementById('finish-retry');
  const returnPath = new URL(routes.signInPath, location.origin);
  if (brand === 'sowgo') returnPath.searchParams.set('brand', 'sowgo');
  if (next !== routes.homePath) returnPath.searchParams.set('next', next);
  retry.href = returnPath.href;
  const { verifiedUser, passwordStep } = window.ChampionLifeTenantPassword;
  const passwordFlow = passwordStep({
    sharedAuth: api, next,
    show(text, error) {
      retry.hidden = !error;
      showMessage(text, error ? 'error' : 'info');
    }
  });

  emailForm.addEventListener('submit', event => {
    event.preventDefault();
    if (busy) return;
    const email = readEmail(emailInput);
    if (!email) return;
    submit(emailForm, 'Sending your sign-in email…', 'We could not send the sign-in email. Please try again.', async () => {
      const { error } = await api.signInWithOtp({
        email,
        options: { shouldCreateUser: setup, emailRedirectTo: emailDestination(setup) }
      });
      // An unknown address on the alternate path must not create an account
      // or reveal whether that email is registered.
      if (error && (setup || error.code !== 'otp_disabled')) throw error;
      codeEmail = email;
      codeForm.reset();
      showForm(codeForm, codeInput);
      showMessage(setup ? 'Check your email for a code and a link to set your password.' :
        'If you have an account, check your email for your sign-in code and link.');
    });
  });

  codeForm.addEventListener('submit', event => {
    event.preventDefault();
    if (busy || !codeEmail) return;
    const token = codeInput.value.trim();
    if (!/^(?:[0-9]{6}|[0-9]{8})$/.test(token)) {
      showMessage('Enter the 6- or 8-digit code from your email.', 'error');
      codeInput.focus();
      return;
    }
    submit(codeForm, 'Signing you in…', 'That code could not be verified. Check the code or request a new email.', async () => {
      const cfg = window.CHAMPION_LIFE_SUPABASE;
      const isolated = window.supabase.createClient(cfg.url, cfg.publishableKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false,
          storageKey: 'champion-life-tenant-code' }
      }).auth;
      const { data, error } = await isolated.verifyOtp({ email: codeEmail, token, type: 'email' });
      const user = error ? null : await verifiedUser(isolated, data?.session);
      if (user?.email?.toLowerCase() !== codeEmail) throw new Error('Account mismatch');
      if (!setup) {
        await passwordFlow.retain(data.session, user.id);
        return;
      }
      codeForm.reset();
      codeEmail = '';
      showForm(null);
      passwordFlow.open(isolated, user, 'setup');
    });
  });

  document.getElementById('open-password-sign-in').addEventListener('click', () => {
    if (busy) return;
    passwordForm.reset();
    passwordEmail.value = emailInput.value;
    showMessage('');
    showForm(passwordForm, passwordEmail);
  });

  passwordForm.addEventListener('submit', event => {
    event.preventDefault();
    if (busy) return;
    const email = readEmail(passwordEmail);
    if (!email) return;
    const password = passwordInput.value;
    if (!password) {
      showMessage('Enter your password.', 'error');
      passwordInput.focus();
      return;
    }
    submit(passwordForm, 'Signing you in…', 'We could not sign in with that email and password. Try an email code or reset your password.', async () => {
      const { data, error } = await api.signInWithPassword({ email, password });
      if (error) throw error;
      passwordInput.value = '';
      await goNext(data?.session, email);
    });
  });

  document.getElementById('forgot-sign-in-password').addEventListener('click', () => {
    if (busy) return;
    const email = readEmail(passwordEmail);
    if (!email) return;
    submit(passwordForm, 'Requesting a password reset link…', 'We could not request a password reset link. Please try again.', async () => {
      const { error } = await api.resetPasswordForEmail(email, { redirectTo: emailDestination() });
      if (error) throw error;
      showMessage('If there’s an account for that email address, you’ll receive a password reset link.');
    });
  });

  function chooseEmail(setPassword) {
    if (busy) return;
    setup = setPassword;
    if (!passwordForm.hidden) emailInput.value = passwordEmail.value;
    passwordForm.reset();
    codeForm.reset();
    codeEmail = '';
    showMessage(setup ? 'New here or signing in without a password? Verify your email to set your password.' :
      'Use the email address on your account. For a new account, choose Set your password on the sign-in page.');
    showForm(emailForm, emailInput);
  }

  document.getElementById('open-email-sign-in').addEventListener('click', () => chooseEmail(false));
  document.getElementById('open-password-setup').addEventListener('click', () => chooseEmail(true));
  document.querySelector('[data-back-to-email]').addEventListener('click', () => chooseEmail(setup));

  async function restoreSession() {
    showMessage('Checking your sign-in…');
    try {
      const session = await auth.getSession();
      if (session) {
        await goNext(session);
        return;
      }
      showMessage('');
    } catch (_) {
      showMessage('We could not restore your sign-in. Please sign in again.', 'error');
    }
    showForm(passwordForm);
  }

  restoreSession();
})();
