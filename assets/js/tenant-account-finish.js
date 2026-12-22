(() => {
  'use strict';

  const routes = window.ChampionLifeTenantAccount;
  const path = location.pathname.replace(/\/$/, '');
  const validPath = path === routes?.finishPath() || path === routes?.finishPath('sowgo');
  const sowgo = Boolean(validPath && routes.isSowGo());
  const linkTypes = new Set(['signup', 'invite', 'recovery', 'magiclink', 'email']);
  const { verifiedUser, passwordStep } = window.ChampionLifeTenantPassword;
  const implicitFields = new Set(['access_token', 'refresh_token', 'type', 'expires_in', 'expires_at', 'token_type', 'sb']);
  const badLink = 'This account link is invalid, expired, or already used. Open your latest email or return to sign-in.';

  function takeCallback() {
    const query = new URLSearchParams(location.search);
    const fragment = new URLSearchParams(location.hash.slice(1));
    const next = routes?.sanitizeNext(query.get('next'));
    try {
      // Scrub credentials before the Auth SDK and any third-party resource loads.
      if (location.search || location.hash) history.replaceState(null, '', location.pathname);
    } catch {
      return { next, mode: 'invalid' };
    }
    if (!validPath || query.getAll('next').length > 1) return { next, mode: 'invalid' };
    query.delete('next');
    if (query.has('setup') && (query.getAll('setup').length !== 1 || query.get('setup') !== '1')) {
      return { next, mode: 'invalid' };
    }
    const setup = query.has('setup');
    query.delete('setup');

    const type = query.get('type');
    const token = query.get('token_hash');
    if (!fragment.size && query.size === 2 && linkTypes.has(type) && /^[A-Za-z0-9_-]{32,256}$/.test(token || '')) {
      return { next, setup, mode: 'otp', type, token };
    }

    const code = query.get('code');
    const flowId = query.get('sb_flow_id');
    if (!fragment.size && /^[A-Za-z0-9_-]{16,256}$/.test(code || '') &&
        query.size === (flowId ? 2 : 1) && (!flowId || /^[a-f0-9]{32}$/.test(flowId))) {
      return { next, setup, mode: 'code', code, flowId };
    }

    if (!query.size && (!fragment.has('sb') || fragment.get('sb') === '') &&
        [...fragment.keys()].every(key => implicitFields.has(key) && fragment.getAll(key).length === 1)) {
      const access = fragment.get('access_token');
      const refresh = fragment.get('refresh_token');
      const kind = fragment.get('type');
      const bearer = !fragment.has('token_type') || fragment.get('token_type') === 'bearer';
      if (linkTypes.has(kind) && bearer && access?.length <= 8192 && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(access) &&
          /^[A-Za-z0-9._~-]{6,512}$/.test(refresh || '')) {
        return { next, setup, mode: 'implicit', type: kind, access, refresh };
      }
    }
    return { next, mode: query.size || fragment.size ? 'invalid' : 'empty' };
  }

  let callback = takeCallback();

  function decodeClaims(token) {
    try {
      return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    } catch {
      return null;
    }
  }

  function recentEmailClaims(access, backend) {
    const claims = decodeClaims(access);
    const now = Math.floor(Date.now() / 1000);
    const recent = time => Number.isInteger(time) && time <= now + 60 && time >= now - 15 * 60;
    const verified = claims?.iss === `${backend}/auth/v1` && claims.aud === 'authenticated' &&
      recent(claims.iat) && Number.isInteger(claims.exp) && claims.exp > now &&
      Array.isArray(claims.amr) && claims.amr.some(method => method?.method === 'otp' && recent(method.timestamp));
    return verified ? claims : null;
  }

  function pkceStorage(storageKey, backend, flowId) {
    const appKey = `sb-${new URL(backend).hostname.split('.')[0]}-auth-token`;
    const verifierKeys = new Set(['-code-verifier', '-flows-code-verifier']);
    if (flowId) verifierKeys.add(`-flow-${flowId}-code-verifier`);
    const memory = new Map();
    const sharedKey = key => {
      const suffix = key.slice(storageKey.length);
      return key.startsWith(storageKey) && verifierKeys.has(suffix) ? appKey + suffix : null;
    };
    return {
      getItem(key) {
        const shared = sharedKey(key);
        return shared ? localStorage.getItem(shared) : memory.get(key) ?? null;
      },
      setItem(key, value) {
        const shared = sharedKey(key);
        if (shared) localStorage.setItem(shared, value);
        else memory.set(key, value);
      },
      removeItem(key) {
        const shared = sharedKey(key);
        if (shared) localStorage.removeItem(shared);
        else memory.delete(key);
      },
    };
  }

  function start() {
    const status = document.getElementById('finish-status');
    const retry = document.getElementById('finish-retry');
    const sharedAuth = window.ChampionLifeAuth?.client?.auth;
    const configuration = window.CHAMPION_LIFE_SUPABASE;
    const backend = configuration?.url?.replace(/\/$/, '');
    let active = true;
    // The captured callback is no longer reachable after verification starts.
    const link = callback;
    const requestedNext = link.next;
    callback = null;

    if (sowgo) {
      document.body.dataset.accountBrand = 'sowgo';
      document.title = 'Finish signing in | SowGo';
      const logo = document.getElementById('finish-logo');
      logo.src = '/assets/images/sowgo-logo.png';
      logo.alt = 'SowGo';
    }

    if (routes) {
      const next = routes.sanitizeNext(requestedNext);
      const destination = new URL(routes.signInPath, location.origin);
      if (sowgo) destination.searchParams.set('brand', 'sowgo');
      if (next !== routes.homePath) destination.searchParams.set('next', next);
      retry.href = destination.href;
    }

    function show(message, error = false) {
      if (!active) return;
      status.textContent = message;
      status.dataset.tone = error ? 'error' : 'info';
      retry.hidden = !error;
    }

    if (!sharedAuth || !backend || typeof window.supabase?.createClient !== 'function') {
      show('Account setup is unavailable here. Return to sign-in and try again.', true);
      return;
    }

    function callbackClient(link) {
      const auth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false,
        storageKey: 'champion-life-tenant-finish' };
      if (link.mode === 'code') {
        // Let the SDK consume the initiating page's verifier without sharing session storage.
        auth.storageKey += `-${crypto.randomUUID()}`;
        auth.persistSession = true;
        auth.flowType = 'pkce';
        auth.storage = pkceStorage(auth.storageKey, backend, link.flowId);
      }
      return window.supabase.createClient(backend, configuration.publishableKey, { auth }).auth;
    }

    const passwordFlow = passwordStep({ sharedAuth, next: requestedNext, show });

    async function validateLink(link) {
      const auth = callbackClient(link);
      if (link.mode === 'otp') return { auth, result: await auth.verifyOtp({ token_hash: link.token, type: link.type }) };
      if (link.mode === 'code') {
        const options = link.flowId ? { flowId: link.flowId } : undefined;
        return { auth, result: await auth.exchangeCodeForSession(link.code, options) };
      }
      const claims = recentEmailClaims(link.access, backend);
      if (!claims) throw new Error('Callback email verification is missing');
      const result = await auth.setSession({ access_token: link.access, refresh_token: link.refresh });
      if (result.error || result.data?.session?.access_token !== link.access) throw new Error('Callback access token mismatch');
      const user = await verifiedUser(auth, result.data.session);
      if (!user || user.id !== claims.sub) throw new Error('Callback access identity mismatch');
      // Prove the other callback credential can refresh the same signed session.
      const refreshed = await auth.refreshSession({ refresh_token: link.refresh });
      const refreshedClaims = decodeClaims(refreshed.data?.session?.access_token ?? '');
      if (refreshed.error || refreshed.data?.session?.user?.id !== user.id ||
          !claims.session_id || claims.session_id !== refreshedClaims?.session_id) {
        throw new Error('Callback refresh identity mismatch');
      }
      return { auth, result: refreshed };
    }

    async function finishLink(link) {
      try {
        const { auth, result } = await validateLink(link);
        const session = result.data?.session;
        const user = result.error ? null : await verifiedUser(auth, session);
        if (!user || (link.type === 'invite' && !user.invited_at)) throw new Error('Callback identity not verified');
        if (!active) return;
        const type = link.mode === 'code' ? result.data.redirectType : link.type;
        const required = link.setup || type === 'signup' || type === 'invite' || type === 'recovery';
        if (required) passwordFlow.open(auth, user, type);
        else await passwordFlow.retain(session, user.id);
      } catch {
        show(badLink, true);
      }
    }

    window.addEventListener('pagehide', () => { active = false; });

    if (link.mode === 'empty') show('Open the link from your account email, or return to sign-in.', true);
    else if (link.mode === 'invalid') show(badLink, true);
    else void finishLink(link);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
