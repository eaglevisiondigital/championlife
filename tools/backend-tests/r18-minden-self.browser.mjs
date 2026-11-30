import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const start = 'https://sowgo.org/register';
const intake = 'https://championlifefwb.com/outreach-register.html?campaign=minden-2026';
const configUrl = 'https://exdocjbmylgxssanymjk.supabase.co/rest/v1/rpc/outreach_registration_config';
const submitUrl = 'https://exdocjbmylgxssanymjk.supabase.co/functions/v1/outreach-registration-submit';
const waiverId = '2402b492-ba03-48b2-ac34-ca45e6a9530e';
const warning = 'For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.';
const runId = process.env.GITHUB_RUN_ID ?? 'manual-local';
const fixture = `r18-minden-self-ci-${runId}-${process.env.GITHUB_RUN_ATTEMPT ?? '1'}@example.test`;

const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE || undefined });
try {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  let submitAttempts = 0;
  // A regression must fail the proof without writing to production.
  await context.route(submitUrl, async route => {
    submitAttempts++;
    await route.abort();
  });
  const page = await context.newPage();
  const [config, navigation] = await Promise.all([
    page.waitForResponse(response => response.url() === configUrl && response.request().method() === 'POST', { timeout: 25000 }),
    page.goto(start, { waitUntil: 'domcontentloaded', timeout: 25000 }),
  ]);
  assert.equal(navigation?.status(), 200);
  assert.equal(page.url(), intake);
  assert.equal(navigation.request().redirectedFrom()?.url(), start);
  assert.equal((await navigation.request().redirectedFrom()?.response())?.status(), 302);
  assert.equal(config.status(), 200);

  const settings = await config.json();
  assert.equal(settings.slug, 'minden-2026');
  assert.equal(settings.waiver?.id, waiverId);
  assert.equal(settings.waiver?.version, 1);
  assert.equal(settings.waiver_required, true);
  assert.equal(settings.waiver.media_required, true);
  assert.equal(settings.waiver.media_initials_required, true);
  assert.match(await page.locator('#registration-hosted-by').innerText(), /Living Word Minden/);
  assert.match(await page.locator('#registration-event-details').innerText(), /Victory Park/);
  console.log(`Minden hosted form: 302 ${start} -> 200 ${intake}; config 200; waiver=${waiverId} v1; host=Living Word Minden; venue=Victory Park`);
  console.log(`Synthetic Self fixture: ${fixture}`);

  const form = page.locator('#outreach-registration-app form');
  const submit = form.getByRole('button', { name: 'Submit Household Registration' });
  await submit.waitFor({ timeout: 10000 });

  for (const [label, value] of Object.entries({
    'Primary Adult First Name': 'Morgan',
    'Primary Adult Last Name': 'Synthetic',
    Email: fixture,
    'Mobile Phone': '+12025550100',
    'Street Address': '100 Synthetic Avenue',
    City: 'Minden',
    'State / Province': 'LA',
    'Postal / ZIP Code': '71055',
    'Emergency Telephone Number': '+12025550101',
  })) {
    await form.getByLabel(label).fill(value);
  }

  await form.getByRole('button', { name: 'Add Child' }).click();
  const members = form.locator('fieldset.registration-member');
  const adult = members.nth(0);
  const child = members.nth(1);
  await adult.getByLabel('Attendee First Name').fill('Morgan');
  await adult.getByLabel('Attendee Last Name').fill('Synthetic');
  await adult.getByLabel('Age').fill('38');
  await child.getByLabel('Attendee First Name').fill('Alex');
  await child.getByLabel('Attendee Last Name').fill('Synthetic');
  await child.getByLabel('Age').fill('9');
  await child.getByLabel('Relationship to Primary').selectOption('child');
  await child.getByLabel('Guardian Relationship (Required for Minors)').fill('Parent');

  await form.getByLabel('Morgan Synthetic', { exact: true }).check();
  await form.getByLabel('Alex Synthetic', { exact: true }).check();
  await form.getByLabel('I give permission under the media release above.').check();
  await form.getByLabel('Media Release Initials').fill('MS');
  await form.getByLabel('Typed Legal Name').fill('Morgan Synthetic');
  const signer = form.getByLabel('Signer Relationship');
  await signer.selectOption('self');
  await form.getByLabel('I have read and acknowledge this waiver.').check();
  await form.getByLabel('I am an adult with authority to sign for each selected attendee.').check();

  const controls = form.locator('input:not([type="hidden"]), select, textarea');
  const snapshot = () => controls.evaluateAll(elements => elements.map(element => ({
    value: element.value,
    checked: element.checked ?? null,
  })));
  const before = await snapshot();
  await submit.click();
  const alert = form.getByRole('alert');
  await alert.waitFor({ timeout: 5000 });
  assert.equal(await alert.innerText(), warning);
  assert.equal(await signer.evaluate(element => element === document.activeElement), true);
  assert.deepEqual(await snapshot(), before);
  assert.equal(submitAttempts, 0);
  console.log(`Minden hosted Self warning: "${warning}"`);
  console.log('PASS hosted Self plus covered minor: signer focused, all entered controls retained, zero registration submit attempts, zero production writes');
} finally {
  await browser.close();
}
