import { quickGivingSelection } from './gp-quick-giving.mjs';

const formatMoney = (amountMinor, currency) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amountMinor / 100);

export function amountInCents(value) {
  if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(value)) return 0;
  const [whole, fraction = ''] = value.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

export async function mountGpGivingCheckout(win) {
  const doc = win.document;
  const element = id => doc.getElementById('gp-checkout-' + id);
  const message = element('message');
  const config = win.CHAMPION_GP_GIVING;
  const sandbox = config?.sandbox === true;
  if (!config || !win.supabase?.createClient ||
      (sandbox && (config.project !== 'https://rypmibgtfdynbxcrdtvc.supabase.co' || config.origin !== win.location.origin))) {
    message.textContent = sandbox ? 'Sandbox giving is held.' : 'Rehearsal is unavailable.';
    return;
  }
  const auth = win.supabase.createClient(config.project, config.publishableKey);
  const signIn = element('sign-in');
  const editor = element('designations');
  const review = element('review');
  const submit = element('submit');
  const settle = element('settle');
  const lines = element('lines');
  if (sandbox) {
    submit.textContent = 'Submit sandbox gift';
    settle.textContent = 'Check sandbox settlement';
  }
  const quick = quickGivingSelection(win.location.search);
  if (quick) {
    const query = new URLSearchParams({ source: quick.source, stream: quick.stream, fund: quick.fund });
    if (quick.amountCents !== null) query.set('amount_cents', String(quick.amountCents));
    element('enroll').href = '/gp-giving-enrollment.html?' + query;
  }
  let funds = [];
  let selectedFund;
  let session;
  let draft;
  let checkout;
  let dispatchStarted = false;
  let inFlight = false;
  const scope = quick ? [quick.source, quick.stream, quick.fund, quick.amountCents].join(':') : 'web';
  const cacheKey = () => [sandbox ? 'gp-giving-sandbox' : 'gp-giving-rehearsal',
    config.organizationId, session.user.id, scope].join(':');

  async function call(data) {
    const liveSession = (await auth.auth.getSession()).data.session;
    if (!liveSession || session.user.id !== liveSession.user.id) throw new Error('Sign in again to continue.');
    const headers = { 'Content-Type': 'application/json', apikey: config.publishableKey,
      Authorization: 'Bearer ' + liveSession.access_token };
    if (sandbox) headers['X-GP-Candidate-Sha'] = config.candidateSha;
    const response = await win.fetch(config.project + '/functions/v1/gp-giving-checkout', {
      method: 'POST',
      headers,
      body: JSON.stringify(data)
    });
    const result = await response.json();
    if (result.error === 'enrollment_required') throw new Error('Set up a rehearsal card before checking out.');
    if (response.status === 403) throw new Error('Giving rehearsal is unavailable for this account.');
    if (!response.ok) throw new Error(sandbox ? 'The sandbox request could not be confirmed. Reconcile the current gift before another submission.' :
      'The rehearsal request could not be confirmed. You can retry it.');
    return result;
  }

  function cache() {
    win.sessionStorage.setItem(cacheKey(), JSON.stringify({ draft, checkout, dispatchStarted }));
  }

  function addLine(fundId, amountCents, lockFund = false) {
    const row = doc.createElement('div');
    const fund = doc.createElement('select');
    const amount = doc.createElement('input');
    const fundLabel = doc.createElement('label');
    const amountLabel = doc.createElement('label');
    const remove = doc.createElement('button');
    fund.required = true;
    fund.disabled = lockFund;
    for (const choice of funds) {
      const option = doc.createElement('option');
      option.value = choice.id;
      option.textContent = choice.name;
      fund.append(option);
    }
    if (fundId) fund.value = fundId;
    amount.required = true;
    amount.inputMode = 'decimal';
    amount.value = amountCents ? (amountCents / 100).toFixed(2) : '';
    fundLabel.append('Fund', fund);
    amountLabel.append('Amount (' + funds[0].currency + ')', amount);
    remove.type = 'button';
    remove.textContent = 'Remove designation';
    remove.hidden = lockFund;
    remove.addEventListener('click', () => {
      if (lines.children.length > 1) row.remove();
    });
    row.append(fundLabel, amountLabel, remove);
    lines.append(row);
  }

  function renderReview() {
    editor.hidden = true;
    review.hidden = false;
    const list = checkout.legs.map(leg => {
      const item = doc.createElement('li');
      item.textContent = leg.fundName + ' · ' + formatMoney(leg.amountMinor, checkout.currency) + ' · ' + leg.state;
      return item;
    });
    element('leg-list').replaceChildren(...list);
    element('total').textContent = 'Total ' + formatMoney(checkout.totalMinor, checkout.currency);
    const pending = checkout.legs.some(leg => leg.state === 'pending');
    submit.hidden = !pending || (sandbox && dispatchStarted);
    settle.hidden = sandbox ? !dispatchStarted : !submit.hidden || !checkout.legs.some(leg => leg.state === 'submitted');
    if (sandbox) element('new').disabled = dispatchStarted && pending;
  }

  function run(button, action) {
    return async event => {
      event.preventDefault();
      if (inFlight) return;
      inFlight = true;
      button.disabled = true;
      message.textContent = '';
      try {
        await action();
      } catch (error) {
        message.textContent = error.message || 'Please try again.';
      } finally {
        button.disabled = false;
        inFlight = false;
      }
    };
  }

  async function prepare(current) {
    session = current;
    signIn.hidden = Boolean(session);
    if (!session) {
      message.textContent = 'Sign in with your rehearsal account.';
      return;
    }
    const catalog = await call({ action: 'funds' });
    funds = catalog.funds;
    if (!funds.length) {
      message.textContent = 'No rehearsal funds are configured.';
      return;
    }
    selectedFund = quick && funds.find(fund => fund.code === quick.fund);
    if (quick && !selectedFund) {
      message.textContent = 'The fund associated with this link is unavailable in rehearsal.';
      return;
    }
    element('ready').hidden = false;
    let saved;
    try {
      saved = JSON.parse(win.sessionStorage.getItem(cacheKey()));
    } catch {
      saved = null;
    }
    draft = saved?.draft;
    checkout = saved?.checkout;
    dispatchStarted = saved?.dispatchStarted === true;
    if (checkout) {
      renderReview();
      checkout = await call({ action: 'status', checkoutId: checkout.id });
      cache();
      renderReview();
    } else if (draft) {
      for (const [index, line] of draft.designations.entries()) {
        addLine(line.fundId, line.amountCents, index === 0 && Boolean(draft.attributedFundCode));
      }
    } else {
      addLine(selectedFund?.id, quick?.amountCents, Boolean(selectedFund));
    }
    message.textContent = catalog.enrolled ? '' : 'Set up a rehearsal card before reviewing a gift.';
  }

  signIn.addEventListener('submit', run(signIn.querySelector('button'), async () => {
    const fields = new win.FormData(signIn);
    const { data, error } = await auth.auth.signInWithPassword({ email: fields.get('email'), password: fields.get('password') });
    signIn.reset();
    if (error || !data.session) throw new Error('Could not sign in to the rehearsal account.');
    await prepare(data.session);
  }));
  element('add').addEventListener('click', () => {
    if (lines.children.length < 20) addLine();
  });
  editor.addEventListener('submit', run(editor.querySelector('[type=submit]'), async () => {
    const designations = [...lines.children].map(row => ({
      fundId: row.querySelector('select').value,
      amountCents: amountInCents(row.querySelector('input').value.trim())
    }));
    if (designations.some(line => line.amountCents === 0)) throw new Error('Enter a positive amount for each designation.');
    if (!draft || JSON.stringify(designations) !== JSON.stringify(draft.designations)) {
      draft = { action: 'create', requestKey: win.crypto.randomUUID(), designations, source: quick?.source || 'web' };
      if (quick) Object.assign(draft, { attributedFundCode: quick.fund, streamTag: quick.stream });
      cache();
    }
    checkout = await call(draft);
    cache();
    renderReview();
    message.textContent = 'Review each designation before submitting.';
  }));
  for (const [button, action, confirmation] of [
    [submit, 'submit', sandbox ? 'Sandbox submission recorded. Check settlement before collecting evidence.' : 'Fake submissions recorded.'],
    [settle, 'settle', sandbox ? 'Sandbox settlement status refreshed.' : 'Fake settlement recorded.']
  ]) {
    button.addEventListener('click', run(button, async () => {
      if (sandbox && action === 'submit') {
        dispatchStarted = true;
        cache();
        renderReview();
      }
      checkout = await call({ action, checkoutId: checkout.id });
      cache();
      renderReview();
      message.textContent = action === 'submit' && checkout.legs.some(leg => leg.state === 'pending')
        ? sandbox ? 'Some designations require reconciliation before another submission.' :
          'Some designations are still pending. Retry submission shortly.'
        : confirmation;
    }));
  }
  element('new').addEventListener('click', () => {
    if (inFlight || (sandbox && dispatchStarted && checkout?.legs.some(leg => leg.state === 'pending'))) return;
    draft = undefined;
    checkout = undefined;
    dispatchStarted = false;
    cache();
    lines.replaceChildren();
    addLine(selectedFund?.id, quick?.amountCents, Boolean(selectedFund));
    review.hidden = true;
    editor.hidden = false;
    message.textContent = '';
  });

  try {
    await prepare((await auth.auth.getSession()).data.session);
  } catch (error) {
    message.textContent = error.message || 'Rehearsal is unavailable.';
  }
}

if (typeof window !== 'undefined') mountGpGivingCheckout(window);
