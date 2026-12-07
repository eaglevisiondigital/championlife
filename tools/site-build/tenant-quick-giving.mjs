import { escapeHtml } from './tenant-page.mjs';

const configKeys = new Set(['currency', 'suggestedAmountsMinor']);
const invalidConfig = 'Invalid quick giving configuration. Provide a currency code and distinct positive amounts in minor units.';

export function validateTenantQuickGiving(config) {
  if (!config || typeof config !== 'object' || Object.keys(config).some(key => !configKeys.has(key)) ||
      typeof config.currency !== 'string' || !/^[A-Z]{3}$/.test(config.currency) ||
      !Array.isArray(config.suggestedAmountsMinor)) {
    throw new Error(invalidConfig);
  }
  const amounts = new Set();
  for (const amount of config.suggestedAmountsMinor) {
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1_000_000_000_000 || amounts.has(amount)) {
      throw new Error(invalidConfig);
    }
    amounts.add(amount);
  }
  return config;
}

export function renderTenantQuickGiving({ givingLabel, quickGiving }) {
  const { currency, suggestedAmountsMinor } = validateTenantQuickGiving(quickGiving);
  const format = new Intl.NumberFormat('en', { style: 'currency', currency });
  const minorUnitsPerMajor = 10 ** format.resolvedOptions().maximumFractionDigits;
  const amounts = suggestedAmountsMinor.map(amount =>
    `<li>${escapeHtml(format.format(amount / minorUnitsPerMajor))}</li>`).join('');

  return `<section class="quick-giving" aria-labelledby="quick-giving-title">
    <h1 id="quick-giving-title">${escapeHtml(givingLabel)}</h1>
    <p>Payment processing is disabled in this preview.</p>
    <dl class="quick-giving-details">
      <div><dt>Donation type</dt><dd>One-time</dd></div>
      <div><dt>Currency</dt><dd>${escapeHtml(currency)}</dd></div>
      ${amounts ? `<div><dt>Suggested amounts</dt><dd><ul class="quick-giving-amounts">${amounts}</ul></dd></div>` : ''}
    </dl>
  </section>`;
}
