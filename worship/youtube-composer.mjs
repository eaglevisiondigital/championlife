import {champion} from './core.mjs';

const scope = 'https://www.googleapis.com/auth/youtube.force-ssl';
const api = 'https://www.googleapis.com/youtube/v3/';

// The caller supplies only fresh, verified live IDs while the strip is open.
// Neither the viewer's grant nor their draft goes to a Champion Life service.
export function createYouTubeComposer({root, clientId}) {
  const doc = root.ownerDocument, win = doc.defaultView;
  const form = root.querySelector('form'), input = form.elements.namedItem('message');
  const signIn = root.querySelector('[data-sign-in]'), send = root.querySelector('[data-send]');
  const disconnect = root.querySelector('[data-disconnect]'), status = root.querySelector('[data-status]');
  const configured = typeof clientId === 'string' && /^\d+-[\w-]+\.apps\.googleusercontent\.com$/.test(clientId);
  let session = null, disposed = false, loading;
  root.hidden = true;

  function loadGoogle() {
    if (win.google?.accounts?.oauth2) return Promise.resolve(win.google.accounts.oauth2);
    if (!loading) loading = new Promise((resolve, reject) => {
      const script = doc.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = () => win.google?.accounts?.oauth2 ? resolve(win.google.accounts.oauth2) : reject();
      script.onerror = reject;
      doc.head.append(script);
    });
    return loading;
  }

  function render(message) {
    const signedIn = !!session?.token;
    signIn.hidden = signedIn;
    signIn.disabled = !session?.oauth || !!session?.waiting;
    disconnect.hidden = !signedIn;
    input.disabled = send.disabled = !signedIn || !!session?.pending;
    status.textContent = message;
  }

  function reset(id, message = 'Sign in to post publicly on YouTube.') {
    if (session) {
      clearTimeout(session.expiry);
      clearTimeout(session.waiting);
      session.token = null;
      session.pending?.abort();
    }
    input.value = '';
    root.hidden = !id;
    session = id ? {id} : null;
    render(id ? message : '');
    if (!id) return;
    const current = session;
    loadGoogle().then(oauth => {
      if (session !== current) return;
      current.oauth = oauth;
      render(message);
    }, () => {
      loading = null;
      if (session === current) render('Sign-in unavailable. Open YouTube to chat.');
    });
  }

  signIn.onclick = () => {
    const current = session;
    if (!current?.oauth || current.token || current.waiting || win.navigator.userActivation?.isActive === false) return;
    const cancel = () => {
      if (session === current && current.waiting) reset(current.id, 'Sign-in incomplete. Try again or open YouTube.');
    };
    current.waiting = setTimeout(cancel, 120000);
    render('Finish signing in with Google.');
    try {
      current.oauth.initTokenClient({
        client_id: clientId, scope, include_granted_scopes: false,
        error_callback: cancel,
        callback(result) {
          if (session !== current || !current.waiting) return;
          const seconds = Number(result?.expires_in);
          if (typeof result?.access_token !== 'string' || !result.access_token || result.error ||
              typeof result.scope !== 'string' || !result.scope.split(' ').includes(scope) ||
              !Number.isFinite(seconds) || seconds <= 0) return cancel();
          clearTimeout(current.waiting);
          current.waiting = null;
          current.token = result.access_token;
          current.expires = Date.now() + Math.min(seconds, 3600) * 1000;
          current.expiry = setTimeout(() => {
            if (session === current) reset(current.id, 'Session expired. Sign in again.');
          }, current.expires - Date.now());
          render('Signed in. Messages are public on YouTube.');
        },
      }).requestAccessToken();
    } catch { cancel(); }
  };
  disconnect.onclick = () => { if (session) reset(session.id); };

  form.onsubmit = async event => {
    event.preventDefault();
    const current = session, messageText = input.value.trim();
    if (!current?.token || current.pending || win.navigator.userActivation?.isActive === false) return;
    if (Date.now() >= current.expires) return reset(current.id, 'Session expired. Sign in again.');
    if (!messageText || messageText.length > 200) return render('Enter 1–200 characters.');
    const controller = new AbortController();
    current.pending = controller;
    const timeout = setTimeout(() => controller.abort(), 12000);
    const options = {
      credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer',
      signal: controller.signal, headers: {Authorization: 'Bearer ' + current.token},
    };
    render('Checking YouTube chat…');
    let posting = false;
    try {
      const query = new URLSearchParams({
        id: current.id, part: 'snippet,liveStreamingDetails',
        fields: 'items(id,snippet(channelId,liveBroadcastContent),liveStreamingDetails(activeLiveChatId,actualEndTime))',
      });
      const lookup = await win.fetch(api + 'videos?' + query, options);
      if (session !== current) return;
      if (lookup.status === 401) return reset(current.id, 'Sign in again to post.');
      if (!lookup.ok) throw Error();
      const {items} = await lookup.json();
      if (session !== current) return;
      if (controller.signal.aborted) throw Error();
      const video = items?.[0], details = video?.liveStreamingDetails, liveChatId = details?.activeLiveChatId;
      if (items?.length !== 1 || video.id !== current.id || video.snippet?.channelId !== champion.channelId ||
          video.snippet.liveBroadcastContent !== 'live' || details?.actualEndTime ||
          typeof liveChatId !== 'string' || !liveChatId) throw Error();
      if (Date.now() >= current.expires) return reset(current.id, 'Sign in again to post.');
      posting = true;
      render('Sending to YouTube…');
      const response = await win.fetch(api + 'liveChat/messages?part=snippet', {
        ...options, method: 'POST', headers: {...options.headers, 'Content-Type': 'application/json'},
        body: JSON.stringify({snippet: {liveChatId, type: 'textMessageEvent', textMessageDetails: {messageText}}}),
      });
      if (session !== current) return;
      if (response.status === 401) return reset(current.id, 'Sign in again to post.');
      if (!response.ok) throw Error();
      const receipt = await response.json();
      if (session !== current) return;
      if (!receipt?.id || receipt.snippet?.liveChatId !== liveChatId) throw Error();
      input.value = '';
      render('YouTube accepted your message.');
    } catch {
      if (session === current) render(posting ? 'Delivery unconfirmed. Check YouTube before retrying.' : 'Chat unavailable. Check YouTube.');
    } finally {
      clearTimeout(timeout);
      current.pending = null;
      if (session === current) render(status.textContent);
    }
  };

  return {
    update(value) {
      if (disposed) return;
      const id = configured && typeof value === 'string' && /^[\w-]{11}$/.test(value) ? value : null;
      if (id !== (session?.id ?? null)) reset(id);
    },
    dispose() {
      disposed = true;
      reset(null);
      signIn.onclick = disconnect.onclick = form.onsubmit = null;
    },
  };
}
