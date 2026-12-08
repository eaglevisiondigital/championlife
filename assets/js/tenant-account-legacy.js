(() => {
  const routes = window.ChampionLifeTenantAccount;
  const path = location.pathname.replace(/\/$/, '');
  const query = new URLSearchParams(location.search);
  const fragment = new URLSearchParams(location.hash.slice(1));
  const callbackFields = ['type', 'token_hash', 'code', 'sb_flow_id', 'access_token', 'refresh_token', 'expires_in', 'expires_at',
    'token_type', 'error', 'error_code', 'error_description'];
  const authFields = callbackFields.filter(key => key !== 'type');
  const root = path === '' || path === '/index.html';
  const hasCallback = authFields.some(key => query.has(key) || fragment.has(key));
  if (root && ![query, fragment].some(params =>
    ['token_hash', 'access_token', 'refresh_token', 'error_code'].some(key => params.has(key)) ||
    /^[A-Za-z0-9_-]{16,256}$/.test(params.get('code') || ''))) return;
  const legacyLogin = routes.legacyLogins.includes(path);
  const legacyFinish = routes.legacyFinishes.includes(path);
  if (!root && !legacyLogin && !legacyFinish && !(routes.signInPath === path && hasCallback)) return;

  const sowgo = routes.isSowGo();
  const finish = legacyFinish || hasCallback;
  const destination = new URL(finish ? routes.finishPath(sowgo ? 'sowgo' : '') : routes.signInPath, location.origin);
  if (!finish && sowgo) destination.searchParams.set('brand', 'sowgo');
  if (query.getAll('next').length === 1) {
    const next = routes.sanitizeNext(query.get('next'));
    if (next !== routes.homePath) destination.searchParams.set('next', next);
  }
  if (finish) {
    const hash = new URLSearchParams();
    for (const key of callbackFields) {
      for (const value of query.getAll(key)) destination.searchParams.append(key, value);
      for (const value of fragment.getAll(key)) hash.append(key, value);
    }
    destination.hash = hash.toString();
  }
  routes.forwarding = true;
  location.replace(destination.href);
})();
