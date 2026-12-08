(() => {
  'use strict';

  const auth = window.ChampionLifeAuth;
  const status = document.getElementById('guest-dream-status');
  const signIn = document.getElementById('guest-dream-sign-in');
  const join = document.getElementById('guest-dream-join');
  const start = document.getElementById('guest-dream-start');
  const switchAccount = document.getElementById('guest-dream-switch');
  let viewer;
  let revision = 0;

  function showSession(user) {
    if (viewer !== undefined && viewer?.id === user?.id) return;
    revision++;
    viewer = user;
    join.disabled = false;
    switchAccount.disabled = false;
    signIn.hidden = Boolean(user);
    join.hidden = !user;
    start.hidden = true;
    switchAccount.hidden = !user;
    status.textContent = '';
  }

  if (!auth?.client) {
    signIn.hidden = true;
    status.textContent = 'Dream Track sign-up is temporarily unavailable.';
    return;
  }

  auth.client.auth.onAuthStateChange((event, session) => {
    if (['SIGNED_IN', 'SIGNED_OUT', 'USER_UPDATED'].includes(event)) showSession(session?.user ?? null);
  });

  join.addEventListener('click', async () => {
    if (!viewer || join.disabled || join.hidden) return;
    const current = revision;
    join.disabled = true;
    status.textContent = 'Joining Dream Track…';
    try {
      const { data, error } = await auth.client.rpc('guest_flow_claim_dream_track');
      if (current !== revision) return;
      if (data === true && !error) {
        join.hidden = true;
        start.hidden = false;
        status.textContent = 'You’re enrolled in Dream Track.';
        start.focus();
      } else if (error?.code === '42501' || (data === false && !error)) {
        status.textContent = 'No invitation is available for this email. Try the email you shared with the Guest Team, or contact the Guest Team for help.';
      } else {
        status.textContent = 'We couldn’t join Dream Track. Please try again.';
      }
    } catch {
      if (current === revision) status.textContent = 'We couldn’t join Dream Track. Please try again.';
    } finally {
      if (current === revision) join.disabled = false;
    }
  });

  switchAccount.addEventListener('click', async () => {
    if (!viewer || switchAccount.disabled) return;
    const current = revision;
    switchAccount.disabled = true;
    try {
      await auth.signOut();
      if (current === revision) showSession(null);
      signIn.focus();
    } catch {
      if (current === revision) {
        switchAccount.disabled = false;
        status.textContent = 'We couldn’t sign out. Please try again.';
      }
    }
  });

  const initialRevision = revision;
  auth.getUser().then(user => {
    if (initialRevision === revision) showSession(user);
  }).catch(() => {
    if (initialRevision === revision) {
      showSession(null);
      status.textContent = 'We couldn’t check your sign-in. Sign in to continue.';
    }
  });
})();
