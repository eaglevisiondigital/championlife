(() => {
  const root = '/account/champion-life';
  const signInPath = root + '/sign-in';
  const homePath = root + '/home';
  const finishPath = brand => root + '/finish' + (brand === 'sowgo' ? '/sowgo' : '');
  const legacyLogins = ['/discipleship-login', '/discipleship-login.html', '/outreach-login', '/outreach-login.html'];
  const legacyFinishes = ['/staff-finish-signup', '/staff-finish-signup.html'];
  const cleanPath = pathname => pathname.replace(/\/$/, '').toLowerCase();
  const authPaths = [signInPath, finishPath(), finishPath('sowgo'), ...legacyLogins, ...legacyFinishes];
  const urlFields = new Set([
    'access_token', 'refresh_token', 'token_hash', 'code', 'sb_flow_id', 'error', 'error_code', 'error_description',
  ]);

  function isAuthPath(pathname = location.pathname) {
    return authPaths.includes(cleanPath(pathname)) ||
      /^\/tenant-account-(?:legacy|sign-in|finish)\.html$/.test(cleanPath(pathname));
  }

  function sanitizeNext(value) {
    if (typeof value !== 'string' || value.length > 2048 || !/^\/(?!\/)/.test(value) ||
        /[\\\s\u0000-\u001f\u007f]/.test(value) || /%(?:2f|5c|25)/i.test(value)) return homePath;
    try {
      const decoded = decodeURIComponent(value);
      const url = new URL(value, location.origin);
      const result = url.pathname + url.search + url.hash;
      const decodedPath = decodeURIComponent(url.pathname);
      if (/[\u0000-\u001f\u007f]/.test(decoded) || url.origin !== location.origin ||
          !/^https?:$/.test(url.protocol) || !/^\/(?!\/|\.)/.test(decodedPath) ||
          isAuthPath(decodedPath) || /^\/tenant-account-[a-z-]+\.html$/i.test(decodedPath) || result.length > 2048 ||
          [...url.searchParams.keys(), ...new URLSearchParams(url.hash.slice(1)).keys()].some(key => urlFields.has(key)) ||
          /^\/outreach-(?:partner|giving)(?:\.html)?\/?$/i.test(decodedPath)) return homePath;
      // Only destinations actually served by the loopback tenant preview.
      if (window.CHAMPION_LIFE_SUPABASE?.tenantPreview &&
          ![homePath, '/staff-people.html', '/tenant-owner-invite.html', '/partner-platform.html'].includes(decodedPath) &&
          !/^\/tenants\/(?:remnant-nation|lockliel)\/partner-platform\.html$/.test(decodedPath)) return homePath;
      return result;
    } catch {
      return homePath;
    }
  }

  function isSowGo(pathname = location.pathname, search = location.search) {
    const path = cleanPath(pathname);
    const brands = new URLSearchParams(search).getAll('brand');
    return path === finishPath('sowgo') || /^\/outreach-login(?:\.html)?$/.test(path) ||
      (path !== finishPath() && brands.length === 1 && brands[0] === 'sowgo');
  }

  window.ChampionLifeTenantAccount = {
    signInPath, finishPath, homePath, isAuthPath, isSowGo, sanitizeNext, legacyLogins, legacyFinishes,
    forwarding: false,
  };
})();
