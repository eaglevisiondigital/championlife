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
  let busy = false;

  if (brand === 'sowgo') {
    const logo = document.getElementById('sign-in-logo');
    logo.src = '/assets/images/sowgo-logo.png';
    logo.alt = 'SowGo';
    logo.width = 1240;
    logo.height = 249;
    document.title = 'Sign in | SowGo';
    document.body.dataset.accountBrand = brand;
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

  function emailDestination() {
    const callback = new URL(routes.finishPath(brand), location.origin);
    callback.searchParams.set('next', routes.sanitizeNext(next));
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

  emailForm.addEventListener('submit', event => {
    event.preventDefault();
    if (busy) return;
    const email = readEmail(emailInput);
    if (!email) return;
    submit(emailForm, 'Sending your sign-in email…', 'We could not send the sign-in email. Please try again.', async () => {
      const { error } = await api.signInWithOtp({
        email,
        options: { shouldCreateUser: true, emailRedirectTo: emailDestination() }
      });
      if (error) throw error;
      codeEmail = email;
      codeForm.reset();
      showForm(codeForm, codeInput);
      showMessage('Check your email for your code or sign-in link.');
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
      const { data, error } = await api.verifyOtp({ email: codeEmail, token, type: 'email' });
      if (error) throw error;
      await goNext(data?.session, codeEmail);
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

  for (const button of document.querySelectorAll('[data-back-to-email]')) {
    button.addEventListener('click', () => {
      if (busy) return;
      if (!passwordForm.hidden) emailInput.value = passwordEmail.value;
      passwordForm.reset();
      codeForm.reset();
      codeEmail = '';
      showMessage('');
      showForm(emailForm, emailInput);
    });
  }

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
    showForm(emailForm);
  }

  restoreSession();
})();
