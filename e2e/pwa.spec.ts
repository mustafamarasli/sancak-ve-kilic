import { expect, test } from '@playwright/test';

// Derlenmiş sürüm `vite preview` ile (playwright.config webServer) sunulur.
const PREVIEW = 'http://127.0.0.1:4173/';

test('AC-19: manifest ve ikonlar; service worker sonrası ağsız açılır ve oyun başlar', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Service worker ağsız benzetimi Chromium ile doğrulanır');
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(PREVIEW);
  const manifest = await page.locator('link[rel="manifest"]').getAttribute('href');
  const body = await (await page.request.get(new URL(manifest!, PREVIEW).href)).json();
  expect(body).toMatchObject({ name: 'Sancak ve Kılıç', display: 'fullscreen', lang: 'tr' });
  for (const icon of body.icons) expect((await page.request.get(new URL(icon.src, PREVIEW).href)).ok(), icon.src).toBe(true);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Serbest Savaş' })).toBeVisible();
  await page.goto(`${PREVIEW}?hizli&model=glb`);
  await expect.poll(async () => (await page.evaluate(() => window.sancak?.()))?.tick ?? 0, { timeout: 30_000 }).toBeGreaterThan(40);
  // Modeller de önbellekten gelir.
  expect((await page.evaluate(() => window.sancak?.()))?.models).toBeGreaterThan(10);
  await context.setOffline(false);
  expect(errors).toEqual([]);
});
