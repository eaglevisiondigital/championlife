// Run on an isolated Android emulator. The app uses its normal activity, message port,
// OS location service and notifications. Only the WebView transport is replaced.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createClassroomPreviewFixture, users, organization } from './classroom-checkin-preview.fixture.mjs';
import { startTestAuth } from './classroom-preview-auth.mjs';

const output = resolve(process.argv[2]);
await mkdir(output, { recursive: true });
const host = process.env.CLASSROOM_PREVIEW_URL;
if (host) assert.match(host, /^https:\/\/[a-f0-9]{24}--championlifechurch\.netlify\.app$/);
const files = [
  'classroom-check-in.html', 'assets/css/family-hub.css', 'assets/css/classroom-checkin-family.css',
  'assets/js/champion-life-auth.js', 'assets/js/classroom-checkin-profile.js',
  'assets/js/classroom-checkin-qr.js', 'assets/js/classroom-checkin-family.js', 'assets/js/vendor/qrcode-generator.js',
];
const events = [];
const assets = new Map();
for (const file of files) {
  const expected = await readFile('dist/' + file);
  let body = expected;
  if (host) {
    const response = await fetch(host + '/' + file, {redirect:'error', signal:AbortSignal.timeout(20000)});
    assert.equal(response.status, 200);
    body = Buffer.from(await response.arrayBuffer());
    // Netlify may rewrite HTML links. The hosted browser suite checks its DOM separately.
    if (file.endsWith('.html')) assert(body.includes('id="arrival-toggle"'));
    else assert(body.equals(expected), file + ' must match the draft');
  }
  assets.set('/' + file, body);
}
assets.set('/assets/js/supabase-config.js', 'window.CHAMPION_LIFE_SUPABASE={url:"https://kids-preview.example.invalid",publishableKey:"TEST"};');

function androidSdk(user) {
  const auth = {
    getSession: async () => ({data: {session: {user}}}),
    onAuthStateChange: callback => queueMicrotask(() => callback('INITIAL_SESSION', {user})),
  };
  async function rpc(name, args) {
    const params = new URLSearchParams({name, args: JSON.stringify(args)});
    return (await fetch('/test-rpc?' + params, {cache: 'no-store'})).json();
  }
  window.supabase = {createClient: () => ({auth, rpc})};
}

let verified = false;
const family = users.parent;
const fixture = await createClassroomPreviewFixture({staffNavigation:true});
const auth = await startTestAuth();
const relay = createServer(socket => {
  socket.on('error', () => socket.destroy());
  socket.setTimeout(30000, () => socket.destroy());
  let request = '';
  socket.on('data', chunk => {
    request += chunk;
    if (request.length > 4096) return socket.destroy();
    if (!request.endsWith('\n')) return;
    socket.removeAllListeners('data');
    serve(request.trim()).then(body => socket.end(body), error => {
      console.error('Test relay failed', error.message);
      socket.destroy();
    });
  });
});

async function serve(path) {
  if (assets.has(path)) {
    if (path.endsWith('.html') || path.endsWith('checkin-family.js')) events.push({page:path});
    return assets.get(path);
  }
  if (path === '/test-sdk.js') {
    assert(verified);
    return '(' + androidSdk + ')(' + JSON.stringify(family) + ')';
  }
  if (!path.startsWith('/test-rpc?')) return '';
  const params = new URLSearchParams(path.split('?')[1]);
  const name = params.get('name');
  const args = JSON.parse(params.get('args'));
  assert(verified && (args.p_organization == null || args.p_organization === organization));
  assert(['classroom_checkin_arrival_plan','classroom_account_notices'].includes(name) ||
    (name === 'classroom_checkin_family' && ['context','member_details','geofence_prompt'].includes(args.p_action)));
  const data = await fixture.rpc('parent',name,args);
  events.push({rpc:name, action:args.p_action, prompt:data?.prompt,
    ...(name === 'classroom_checkin_arrival_plan' ? {services:data.length} : {})});
  return JSON.stringify({data});
}

let connected = false;
try {
  const otp = await auth.begin(family);
  verified = await auth.verify(family, otp);
  assert(verified);
  events.push({account:'synthetic parent', verifiedBy:'GoTrue email code and user lookup'});
  relay.listen(0, '127.0.0.1');
  await once(relay, 'listening');
  execFileSync('adb',['reverse','tcp:17659','tcp:' + relay.address().port]);
  connected = true;
  const child = spawn('python3',['tools/kids-arrival/proof.py',resolve(process.argv[3]),output],{stdio:'inherit'});
  const [status] = await once(child,'exit');
  assert.equal(status,0,'Android arrival test');
  assert.equal(events.filter(row => row.action === 'geofence_prompt' && row.prompt === true).length,2);
  assert.equal((await fixture.db.query('select count(*)::int as n from private.classroom_attendance')).rows[0].n,0);
  events.push({attendance:0, result:'Both taps opened an authorized prompt. Neither checked in a child.'});
} finally {
  await writeFile(resolve(output,'hosted-android.json'),JSON.stringify({host,files,events},null,2));
  if (connected) execFileSync('adb',['reverse','--remove','tcp:17659']);
  relay.close();
  await auth.close();
  await fixture.close();
}
