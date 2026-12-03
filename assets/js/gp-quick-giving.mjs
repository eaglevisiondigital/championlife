import { renderSVG } from './vendor/uqr-0.1.2.mjs';

// The owner can switch every quick-giving surface by changing this route.
const routeTarget = '/giving-portal.html';
const quickAmounts = [2500, 5000, 10000];
const surfaceFunds = Object.freeze({ watch: 'main', app: 'main' });
const gatheringKeys = 'morning-prayer|sunday-prayer|sunday-worship|wednesday-worship';
const scheduledStream = new RegExp(`^scheduled-(?:${gatheringKeys})-[0-9]{13}$`);
const watchStream = /^(?:watch|youtube-[A-Za-z0-9_-]{11}|facebook-[0-9]{1,25})$/;
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const controls = new WeakMap();

export function watchGivingStream({ provider, identity, gathering }) {
  if (provider === 'youtube' && /^[A-Za-z0-9_-]{11}$/.test(identity ?? '')) return `youtube-${identity}`;
  if (provider === 'facebook') {
    const match = /^https:\/\/www\.facebook\.com\/ChampionLifeFWB\/videos\/([0-9]{1,25})\/$/.exec(identity ?? '');
    if (match) return `facebook-${match[1]}`;
  }
  const stream = `scheduled-${gathering?.key}-${gathering?.startsAt}`;
  return scheduledStream.test(stream) ? stream : 'watch';
}

function fundFor(source, stream) {
  if (source === 'watch' && (watchStream.test(stream) || scheduledStream.test(stream))) return surfaceFunds.watch;
  if (source === 'app' && ['give', 'tap'].includes(stream)) return surfaceFunds.app;
  return null;
}

export function quickGivingSelection(search) {
  const query = new URLSearchParams(search);
  const fields = ['fund', 'source', 'stream', 'amount_cents'];
  if (fields.some(field => query.getAll(field).length > 1)) return null;
  const fund = query.get('fund');
  const source = query.get('source');
  const stream = query.get('stream');
  if (!fund || !stream || fund !== fundFor(source, stream)) return null;
  const amount = query.get('amount_cents');
  const amountCents = amount === null ? null : Number(amount);
  if (amount !== null && (!quickAmounts.includes(amountCents) || String(amountCents) !== amount)) return null;
  return { fund, source, stream, amountCents };
}

export function quickGivingURL(origin, { source, stream, amountCents = null }) {
  const fund = fundFor(source, stream);
  if (!fund || amountCents !== null && !quickAmounts.includes(amountCents)) return null;
  const url = new URL(routeTarget, origin);
  url.search = new URLSearchParams({ fund, source, stream });
  if (amountCents !== null) url.searchParams.set('amount_cents', String(amountCents));
  return url;
}

function buildControls(root) {
  const doc = root.ownerDocument;
  const amounts = doc.createElement('div');
  amounts.className = 'gp-quick-giving-amounts';
  amounts.setAttribute('role', 'group');
  amounts.setAttribute('aria-label', 'Quick gift amounts');
  const links = quickAmounts.map(amount => {
    const link = doc.createElement('a');
    link.textContent = currency.format(amount / 100).replace(/\.00$/, '');
    link.setAttribute('aria-label', `Give ${link.textContent}`);
    return link;
  });
  amounts.append(...links);

  const qr = doc.createElement('details');
  const summary = doc.createElement('summary');
  summary.textContent = 'Giving QR code';
  const qrLink = doc.createElement('a');
  const qrImage = doc.createElement('img');
  qrImage.alt = 'Scan or open giving';
  qrImage.width = 160;
  qrImage.height = 160;
  qrLink.append(qrImage);
  qr.append(summary, qrLink);
  root.replaceChildren(amounts, qr);
  const group = { links, qrLink, qrImage };
  controls.set(root, group);
  return group;
}

export function mountQuickGiving(root, selection) {
  if (!root) return;
  const origin = root.ownerDocument.location.origin;
  const qrURL = quickGivingURL(origin, selection);
  if (!qrURL) {
    root.hidden = true;
    return;
  }
  const group = controls.get(root) ?? buildControls(root);
  if (group.qrLink.href !== qrURL.href) {
    group.links.forEach((link, index) => {
      link.href = quickGivingURL(origin, { ...selection, amountCents: quickAmounts[index] }).href;
    });
    group.qrLink.href = qrURL.href;
    group.qrImage.src = `data:image/svg+xml,${encodeURIComponent(renderSVG(qrURL.href, { border: 4, pixelSize: 1 }))}`;
  }
  root.hidden = false;
}

export function mountGiveHubSelection(root) {
  if (!root) return;
  const selection = quickGivingSelection(root.ownerDocument.location.search);
  if (selection?.amountCents == null) return;
  root.textContent = `Selected amount ${currency.format(selection.amountCents / 100)}. Enter it and confirm your designation in GiveHub.`;
  root.hidden = false;
}

if (typeof document !== 'undefined') {
  for (const root of document.querySelectorAll('[data-gp-quick-giving="app"]')) {
    mountQuickGiving(root, { source: 'app', stream: root.dataset.stream });
  }
  mountGiveHubSelection(document.querySelector('[data-gp-givehub-selection]'));
}
