// All Google APIs below are in-memory fixtures, including the POST receipt.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {champion} from '../../worship/core.mjs';
import {createYouTubeComposer} from '../../worship/youtube-composer.mjs';
const {JSDOM} = createRequire(new URL('../backend-tests/package.json', import.meta.url))('jsdom');
const client = '123456-test.apps.googleusercontent.com', id = '123456789ab';
const scope = 'https://www.googleapis.com/auth/youtube.force-ssl';
const video = {
  id, snippet: {channelId: champion.channelId, liveBroadcastContent: 'live'},
  liveStreamingDetails: {activeLiveChatId: 'current-chat'},
};
const grant = {access_token: 'synthetic', expires_in: 3600, scope};
const accept = {id: 'receipt', snippet: {liveChatId: 'current-chat'}};
const tick = () => new Promise(resolve => setImmediate(resolve));

async function fixture(t, clientId = client) {
  const {window} = new JSDOM(`<div hidden><form>
    <input name="message"><button data-send>Send</button>
    <button type="button" data-sign-in>Sign in</button>
    <button type="button" data-disconnect>Disconnect here</button>
    <span data-status></span></form></div>`, {url: 'https://watch.example.invalid'});
  const root = window.document.querySelector('div');
  const form = root.querySelector('form'), input = form.elements.namedItem('message');
  const signIn = root.querySelector('[data-sign-in]'), status = root.querySelector('[data-status]');
  const composer = createYouTubeComposer({root, clientId});
  t.after(() => { composer.dispose(); window.close(); });
  const calls = [], auth = [];
  window.google = {accounts: {oauth2: {initTokenClient: config => ({
    requestAccessToken: () => auth.push(config),
  })}}};
  window.fetch = async (url, options) => {
    calls.push({url: new URL(url), options});
    return options.method === 'POST' ? Response.json(accept) : Response.json({items: [video]});
  };
  const submit = () => form.onsubmit({preventDefault() {}});
  const connect = () => { signIn.click(); auth.at(-1).callback(grant); };
  composer.update(id);
  await tick();
  return {composer, root, form, input, signIn, status, auth, calls, connect, submit, window};
}

test('no client or verified ID means no OAuth or API traffic', async t => {
  const f = await fixture(t, 'untrusted.example.com');
  assert(f.root.hidden);
  f.signIn.click();
  assert.equal(f.auth.length, 0);
  assert.equal(f.calls.length, 0);
  const valid = await fixture(t);
  valid.composer.update(null);
  delete valid.window.google;
  valid.composer.update('https://youtu.be/' + id);
  assert(valid.root.hidden);
  assert.equal(valid.window.document.scripts.length, 0);
  valid.composer.update(id);
  valid.composer.update(id);
  assert.equal(valid.window.document.scripts.length, 1);
  assert.equal(valid.window.document.scripts[0].src, 'https://accounts.google.com/gsi/client');
  valid.window.document.scripts[0].dispatchEvent(new valid.window.Event('error'));
  await tick();
  assert(valid.signIn.disabled);
  assert.match(valid.status.textContent, /unavailable/);
});

test('exact video and chat, one explicit post, matching receipt required', async t => {
  const f = await fixture(t);
  f.connect();
  assert.equal(f.auth[0].scope, scope);
  assert.equal(f.auth[0].include_granted_scopes, false);
  assert.equal(f.auth[0].client_id, client);
  f.input.value = '   ';
  await f.submit();
  f.input.value = 'A'.repeat(201);
  await f.submit();
  assert.equal(f.calls.length, 0);
  f.input.value = '  Hello!  ';
  f.composer.update(id);
  await Promise.all([f.submit(), f.submit()]);
  assert.equal(f.calls.length, 2);
  const [lookup, post] = f.calls;
  assert.equal(lookup.url.pathname, '/youtube/v3/videos');
  assert.equal(lookup.url.searchParams.get('id'), id);
  for (const {url, options} of f.calls) {
    assert.equal(url.origin, 'https://www.googleapis.com');
    assert(!url.href.includes(grant.access_token));
    assert.equal(options.headers.Authorization, 'Bearer ' + grant.access_token);
    assert.equal(options.redirect, 'error');
    assert.equal(options.credentials, 'omit');
  }
  assert.equal(post.url.pathname, '/youtube/v3/liveChat/messages');
  assert.equal(post.options.method, 'POST');
  assert.deepEqual(JSON.parse(post.options.body), {snippet: {
    liveChatId: 'current-chat', type: 'textMessageEvent', textMessageDetails: {messageText: 'Hello!'},
  }});
  assert.equal(f.input.value, '');
  assert.match(f.status.textContent, /accepted/);
  assert(!f.root.outerHTML.includes(grant.access_token));
  assert.equal(f.window.localStorage.length + f.window.sessionStorage.length, 0);
  f.root.querySelector('[data-disconnect]').click();
  assert(f.input.disabled);
});

test('cancelled, stale, insufficient and expired consent never enable posting', async t => {
  const f = await fixture(t);
  const gesture = {isActive: false};
  Object.defineProperty(f.window.navigator, 'userActivation', {value: gesture});
  f.signIn.click();
  assert.equal(f.auth.length, 0);
  gesture.isActive = true;
  f.signIn.click();
  f.auth[0].error_callback({type: 'popup_closed'});
  await tick();
  f.auth[0].callback(grant);
  assert(f.input.disabled);
  for (const invalid of [{scope: 'profile'}, {expires_in: 0}, {error: 'access_denied'}]) {
    f.signIn.click();
    f.auth.at(-1).callback({...grant, ...invalid});
    await tick();
    assert(f.input.disabled);
  }
  f.signIn.click();
  f.composer.update('abcdefghijk');
  f.auth.at(-1).callback(grant);
  assert(f.input.disabled);
  await tick();
  f.connect();
  gesture.isActive = false;
  f.input.value = 'no gesture';
  await f.submit();
  assert.equal(f.calls.length, 0);
  gesture.isActive = true;
  f.input.value = 'expired';
  t.mock.method(Date, 'now', () => Number.MAX_SAFE_INTEGER);
  await f.submit();
  assert(f.input.disabled);
  assert.equal(f.calls.length, 0);
});

test('wrong video, wrong channel, ended stream, or no active chat cannot receive posts', async t => {
  const f = await fixture(t);
  f.connect();
  f.input.value = 'unsent';
  const methods = [];
  for (const invalid of [
    {id: 'abcdefghijk'}, {snippet: {...video.snippet, channelId: 'other'}},
    {snippet: {...video.snippet, liveBroadcastContent: 'upcoming'}},
    {liveStreamingDetails: {...video.liveStreamingDetails, actualEndTime: '2026-01-02'}},
    {liveStreamingDetails: {}},
  ]) {
    f.window.fetch = async (_, options) => {
      methods.push(options.method || 'GET');
      return Response.json({items: [{...video, ...invalid}]});
    };
    await f.submit();
    assert.equal(f.input.value, 'unsent');
    assert.match(f.status.textContent, /unavailable/);
  }
  assert.deepEqual(methods, Array(5).fill('GET'));
});

test('closing during lookup cancels the request and invalidates delayed results', async t => {
  const f = await fixture(t);
  f.connect();
  f.input.value = 'unsent';
  const lookup = Promise.withResolvers();
  f.window.fetch = (_, options) => { f.calls.push(options); return lookup.promise; };
  const task = f.submit();
  f.composer.update(null);
  assert(f.calls[0].signal.aborted);
  assert(f.root.hidden);
  assert.equal(f.input.value, '');
  lookup.resolve(Response.json({items: [video]}));
  await task;
  assert.equal(f.calls.length, 1);
  f.composer.dispose();
  f.composer.update(id);
  assert(f.root.hidden);
});

test('unconfirmed delivery retains the draft and never retries automatically', async t => {
  const f = await fixture(t);
  f.connect();
  f.input.value = 'check first';
  let writes = 0;
  f.window.fetch = async (_, {method}) => {
    if (method !== 'POST') return Response.json({items: [video]});
    writes++;
    return Response.json({id: 'receipt', snippet: {liveChatId: 'different'}});
  };
  await f.submit();
  await tick();
  assert.equal(writes, 1);
  assert.match(f.status.textContent, /unconfirmed/);
  assert.equal(f.input.value, 'check first');
});
