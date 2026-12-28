// This page is published only on PR #242. Authenticated reads use RLS.
// The public intake RPC takes a publishable key, never the staff token.
const cfg = window.CHAMPION_LIFE_SUPABASE;
const base = 'https://nlntehumnadomoianqxx.supabase.co';
const status = document.querySelector('#status');
const form = document.querySelector('form');
const receipt = document.querySelector('dl');
const logout = document.querySelector('#logout');
const identity = document.querySelector('#identity');
const title = document.querySelector('h1');
const tenant = document.querySelector('#tenant');
const login = document.querySelector('#login');
let client;

async function read(query) {
  const { data, error } = await query.single();
  if (error || !data) throw Error('Record unavailable');
  return data;
}

async function showDelivery(org, request) {
  const row = await read(client.from('tenant_intake_submissions')
    .select('person_id,submitted_at,request_id,mode').eq('organization_id', org.id)
    .eq('request_id', request).in('mode', ['lead', 'one_time']));
  const person = await read(client.from('organization_people').select('first_name,last_name,email')
    .eq('organization_id', org.id).eq('id', row.person_id));
  const details = [
    ['Contact', person.first_name + ' ' + person.last_name], ['Email', person.email],
  ];
  if (row.mode === 'lead') {
    const tag = await read(client.from('organization_tags').select('id,name')
      .eq('organization_id', org.id).eq('name', 'Lead').eq('active', true));
    await read(client.from('organization_person_tags').select('id')
      .eq('organization_id', org.id).eq('person_id', row.person_id).eq('tag_id', tag.id).eq('active', true));
    details.push(['Tag', tag.name]);
  } else if (row.mode === 'one_time') {
    await read(client.from('tenant_donor_records').select('id')
      .eq('organization_id', org.id).eq('request_id', request).eq('person_id', row.person_id)
      .eq('mode', row.mode).eq('status', 'handoff_only'));
    details.push(['Record type', 'One-time donor'], ['Payments', 'Disabled']);
  } else throw Error('Record unavailable');
  details.push(['Delivered at', new Date(row.submitted_at).toUTCString()], ['Request ID', row.request_id]);
  for (const [key, value] of details) {
    const label = document.createElement('dt');
    const detail = document.createElement('dd');
    label.textContent = key;
    detail.textContent = value;
    receipt.append(label, detail);
  }
  status.textContent = 'Verified in ' + org.name + ' People.';
  receipt.hidden = false;
  title.textContent = row.mode === 'lead' ? 'Lead delivered' : 'Donor record delivered';
}

async function start() {
  if (location.origin !== 'https://deploy-preview-242--championlifechurch.netlify.app' ||
      cfg?.url !== base || !cfg.publishableKey?.startsWith('sb_publishable_')) throw Error();
  client = window.supabase.createClient(base, cfg.publishableKey, { auth: { detectSessionInUrl: false } });
  const params = new URLSearchParams(location.search);
  const request = params.get('request');
  if (params.getAll('request').length > 1 || params.getAll('tenant').length > 1 || (params.has('request') && params.has('tenant'))) throw Error();
  if (params.has('request') && !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(request)) throw Error();
  const slug = params.get('tenant');
  const previews = { 'remnant-nation': 'Remnant Nation', lockliel: 'LOCKLIEL' };
  if (params.has('tenant')) {
    if (!Object.hasOwn(previews, slug)) throw Error();
    tenant.dataset.slug = slug;
    tenant.textContent = previews[slug];
    identity.textContent = 'Public intake · Synthetic contacts only';
    enableIntake(slug, false);
    return;
  }
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user?.email_confirmed_at || !user.email?.endsWith('@example.test')) {
    if (request) login.href = '/account/champion-life/sign-in?next=' + encodeURIComponent('/tenant-intake?request=' + request);
    login.hidden = false;
    status.textContent = 'Sign in with a test staff account.';
    return;
  }
  logout.hidden = false;
  logout.onclick = async () => {
    document.querySelector('main').hidden = true;
    await client.auth.signOut({ scope: 'local' });
    location.replace('/tenant-intake');
  };
  client.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || session && session.user.id !== user.id) location.replace('/tenant-intake');
  });
  const org = await read(client.from('organizations').select('id,name,slug').in('slug', ['remnant-nation','lockliel']));
  tenant.dataset.slug = org.slug;
  tenant.textContent = org.name;
  identity.textContent = 'Signed in as ' + user.email;
  if (request) return showDelivery(org, request);
  enableIntake(org.slug, true);
}

function enableIntake(slug, signedIn) {
  const mode = form.elements.namedItem('mode');
  mode.onchange = () => {
    title.textContent = mode.value === 'one_time' ? 'Donor intake' : 'Lead intake';
  };
  mode.onchange();
  status.textContent = '';
  form.hidden = false;
  const id = crypto.randomUUID();
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    if (button.disabled) return;
    const fields = new FormData(form);
    const selected = fields.get('mode');
    if (!['lead', 'one_time'].includes(selected)) return;
    const email = fields.get('email').trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._+-]{0,62}@example\.test$/.test(email)) {
      status.textContent = 'Use an @example.test address.';
      return;
    }
    button.disabled = mode.disabled = true;
    status.textContent = 'Submitting…';
    try {
      const response = await fetch(base + '/rest/v1/rpc/submit_tenant_intake', {
        method: 'POST', redirect: 'error', credentials: 'omit',
        headers: { apikey: cfg.publishableKey, 'content-type': 'application/json' },
        body: JSON.stringify({ p_slug: slug, p_mode: selected, p_request: id,
          p_first: fields.get('first').trim(), p_last: fields.get('last').trim(), p_email: email }),
      });
      // The TEST RPC can return a donor handoff. Never render or follow it.
      const { accepted, request_id, handoff } = await response.json();
      if (!response.ok || accepted !== true || request_id !== id || (selected === 'lead' && handoff !== null)) throw Error();
      if (signedIn) return location.replace('/tenant-intake?request=' + id);
      form.reset();
      form.hidden = true;
      title.textContent = 'Intake accepted';
      status.textContent = 'Request ID · ' + id;
      login.href = '/account/champion-life/sign-in?next=' + encodeURIComponent('/tenant-intake?request=' + id);
      login.textContent = 'Sign in to verify delivery';
      login.hidden = false;
    } catch {
      status.textContent = 'Unable to confirm submission. Check the contact details and try again.';
      button.disabled = mode.disabled = false;
    }
  };
}

start().catch(() => { status.textContent = 'This record or workspace is unavailable.'; });
