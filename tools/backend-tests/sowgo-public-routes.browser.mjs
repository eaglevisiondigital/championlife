import { chromium } from 'playwright';

const targets = [
  'https://sowgo.org/register',
  'https://sowgo.org/go',
  'https://sowgo.org/minden/',
  'https://championlifefwb.com/minden-serve'
];
const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE || undefined });

try {
  for (const target of targets) {
    const page = await browser.newPage();
    try {
      const redirects = [];
      page.on('response', response => {
        if (response.request().isNavigationRequest()) {
          redirects.push({
            status: response.status(),
            url: response.url(),
            location: response.headers().location || null
          });
        }
      });
      await page.goto(target, { waitUntil: 'domcontentloaded', timeout: 20000 });
      const heading = await page.locator('h1').first().textContent({ timeout: 5000 }).catch(() => null);
      console.log('PUBLIC GET', JSON.stringify({ target, redirects, final: page.url(), heading }));
    } catch (error) {
      console.log('PUBLIC GET ERROR', JSON.stringify({ target, error: error.message }));
      process.exitCode = 1;
    } finally {
      await page.context().close();
    }
  }
} finally {
  await browser.close();
}
