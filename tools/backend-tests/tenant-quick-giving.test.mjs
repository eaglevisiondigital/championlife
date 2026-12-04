import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderTenantQuickGiving, validateTenantQuickGiving } from '../site-build/tenant-quick-giving.mjs';

const quickGiving = { currency: 'USD', suggestedAmountsMinor: [2500, 5000, 10000] };
assert.equal(validateTenantQuickGiving(quickGiving), quickGiving);
for (const invalid of [
  null, {}, { ...quickGiving, currency: 'usd' }, { ...quickGiving, currency: '<p>' },
  { ...quickGiving, suggestedAmountsMinor: [0] }, { ...quickGiving, suggestedAmountsMinor: [1.5] },
  { ...quickGiving, suggestedAmountsMinor: [1, 1] }, { ...quickGiving, suggestedAmountsMinor: [1e13] },
  { ...quickGiving, enabled: true }, { ...quickGiving, checkoutUrl: 'https://example.invalid' },
  { ...quickGiving, provider: 'example' }
]) {
  assert.throws(() => validateTenantQuickGiving(invalid), /Invalid quick giving configuration/);
}

const tenantA = { givingLabel: 'Tenant A <img src=x>', quickGiving };
const tenantB = {
  givingLabel: 'Tenant B Quick Giving',
  quickGiving: { currency: 'JPY', suggestedAmountsMinor: [4000] }
};

for (const [tenant, otherTenant, expectedAmounts] of [
  [tenantA, tenantB, ['$25.00', '$50.00', '$100.00']],
  [tenantB, tenantA, ['¥4,000']]
]) {
  const dom = new JSDOM(renderTenantQuickGiving(tenant));
  const { document } = dom.window;
  assert.equal(document.querySelector('h1').textContent, tenant.givingLabel);
  assert.ok(document.body.textContent.includes(tenant.quickGiving.currency));
  assert.ok(document.body.textContent.includes('Payment processing is disabled in this preview.'));
  assert.ok(!document.body.textContent.includes(otherTenant.givingLabel));
  assert.deepEqual([...document.querySelectorAll('li')].map(item => item.textContent), expectedAmounts);
  assert.equal(document.querySelector('a, button, form, input, iframe, img, script, [action], [onclick]'), null);
  dom.window.close();
}

const noPresets = renderTenantQuickGiving({ ...tenantA, quickGiving: { ...quickGiving, suggestedAmountsMinor: [] } });
assert.ok(!noPresets.includes('Suggested amounts'));
console.log('Tenant quick giving tests passed for isolated labels and amounts, currency scales, and configuration-only rendering.');
