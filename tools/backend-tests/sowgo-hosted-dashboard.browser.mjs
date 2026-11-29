import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const hostedOrigin = 'https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app';
const route = '/staff-outreach-registration.html';
const huntsville = {
  id: '031beee0-42a4-4000-8000-000000000001',
  name: 'Huntsville Outreach / City Hangout',
  totals: { households: 8, adults: 11, minors: 4, attendees: 15 }
};
const minden = {
  id: '031beee0-42a4-4000-8000-000000000002',
  name: 'Minden, Louisiana — December 19, 2026',
  totals: { households: 2, adults: 2, minors: 1, attendees: 3 }
};
const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE || undefined });

async function open(page, campaign) {
  const url = new URL(route, hostedOrigin);
  if (campaign) url.searchParams.set('campaign', campaign.id);
  const response = await page.goto(url.toString());
  assert.equal(response?.status(), 200);
  assert.equal(new URL(page.url()).origin, hostedOrigin);
}

async function viewCity(page, city) {
  await page.getByRole('heading', { name: city.name, exact: true }).waitFor();
  const totals = page.getByRole('region', { name: 'Campaign Attendance Totals' });
  await totals.waitFor();
  for (const [key, value] of Object.entries(city.totals)) {
    assert.equal(await totals.locator(`[data-metric="${key}"] strong`).textContent(), String(value));
  }
  assert.equal(await page.getByText('Event-Day Check-In Totals (Separate)').count(), 1);
  console.log('PASS hosted fixture renders', city.name, JSON.stringify(city.totals));
}

async function fixture(allowed, restrictedCity, label) {
  const page = await browser.newPage();
  const intercepted = [];
  try {
    // Fetch the deployed dashboard and assets; replace only the auth adapter in
    // this browser session. All identities and RPC data are test fixtures.
    await page.route(`${hostedOrigin}/assets/js/champion-life-auth.js`, async route => {
      const response = await route.fetch();
      assert.equal(response.status(), 200);
      intercepted.push(route.request().url());
      await route.fulfill({
        contentType: 'application/javascript',
        body: `
          const allowedCities = ${JSON.stringify(allowed)};
          window.ChampionLifeAuth = {
            getUser: async () => ({ id: 'synthetic-staff', email: 'staff@example.test' }),
            client: {
              auth: { onAuthStateChange() {} },
              async rpc(name, { p_action: action, p_campaign: id }) {
                if (name !== 'outreach_registration_workspace') throw new Error('Unexpected RPC');
                if (action === 'campaigns') return { data: allowedCities.map(({ id, name }) => ({ id, name })) };
                const city = allowedCities.find(city => city.id === id);
                if (!city) return { error: { code: '42501' } };
                if (action === 'context') return { data: { name: city.name, capabilities: ['registration.view'] } };
                if (action === 'list') return { data: { summary: city.totals, registrations: [] } };
                throw new Error('Unexpected dashboard action');
              }
            }
          };
        `
      });
    });
    await open(page);
    await page.getByRole('heading', { name: 'Choose an Outreach Campaign' }).waitFor();
    const options = page.locator('#outreach-registration-staff a.campaign-button');
    assert.deepEqual(await options.allTextContents(), allowed.map(city => city.name));
    console.log('PASS hosted fixture campaign picker', label, JSON.stringify(allowed.map(city => city.name)));
    for (const city of allowed) {
      await page.getByRole("link", { name: city.name, exact: true }).click();
      assert.equal(new URL(page.url()).searchParams.get('campaign'), city.id);
      await viewCity(page, city);
      await open(page);
      await page.getByRole('heading', { name: 'Choose an Outreach Campaign' }).waitFor();
    }
    if (restrictedCity) {
      await open(page, restrictedCity);
      await page.getByRole('heading', { name: 'Registration Access Unavailable' }).waitFor();
      assert.equal(await page.getByRole('region', { name: 'Campaign Attendance Totals' }).count(), 0);
      assert.equal(await page.getByRole('heading', { name: restrictedCity.name }).count(), 0);
      console.log('PASS hosted fixture direct link denied', label, restrictedCity.name, '42501');
    }
    assert.ok(intercepted.length > 0, 'fixture adapter intercepted on hosted preview');
  } finally {
    await page.context().close();
  }
}

try {
  const anonymous = await browser.newPage();
  await open(anonymous);
  await anonymous.getByRole('heading', { name: 'Sign In to Continue' }).waitFor();
  assert.equal(await anonymous.getByRole('region', { name: 'Campaign Attendance Totals' }).count(), 0);
  assert.equal(await anonymous.getByRole('heading', { name: 'Choose an Outreach Campaign' }).count(), 0);
  console.log('PASS hosted anonymous gate HTTP 200 and Sign In to Continue; no campaign list or totals');
  await anonymous.context().close();

  await fixture([huntsville], minden, 'Huntsville-only staff');
  await fixture([minden], huntsville, 'Minden-only staff');
  await fixture([huntsville, minden], null, 'cross-city staff');
} finally {
  await browser.close();
}
