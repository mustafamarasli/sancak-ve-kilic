import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { startWorker, type LocalWorker } from '../tests/helpers/worker';

let worker: LocalWorker;
const contexts: BrowserContext[] = [];
test.beforeAll(async () => { worker = await startWorker(); });
// İki oyun sayfası açık kalırsa sonraki testlerin kare hızı ölçümünü bozar.
test.afterEach(async () => { await Promise.all(contexts.splice(0).map(context => context.close())); });
test.afterAll(async () => { await worker?.stop(); });

async function player(browser: Browser, use: object, name: string): Promise<{ page: Page; errors: string[] }> {
  const { browserName: _ignored, ...options } = use as { browserName?: string };
  const context = await browser.newContext(options);
  contexts.push(context);
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => void dialog.accept());
  await page.goto(`/?api=${encodeURIComponent(worker.url)}`);
  await page.getByRole('button', { name: 'Çevrimiçi' }).click();
  await page.getByLabel('Kullanıcı adı').fill(name);
  await page.getByLabel('Parola').fill('FAKE_parola_123');
  await page.getByRole('button', { name: 'Kayıt ol' }).click();
  await expect(page.getByText(`Giriş yapan: ${name}`)).toBeVisible();
  await expect(page.locator('.hata')).toHaveText('');
  return { page, errors };
}

const tick = (page: Page) => page.evaluate(() => window.sancak?.()?.tick ?? 0);

test('TS-09: iki oyuncu kayıt olur, oda kodu ile buluşur, maç iki tarafta da ilerler', async ({ browser }, testInfo) => {
  test.setTimeout(120_000);
  const host = await player(browser, testInfo.project.use, 'Kilic_e2e');
  const guest = await player(browser, testInfo.project.use, 'Kalkan_e2e');

  await host.page.getByRole('button', { name: 'Oda Kur' }).click();
  const code = (await host.page.locator('.oda-kodu').textContent())!;
  expect(code).toMatch(/^[A-HJ-NP-Z]{6}$/);

  await guest.page.getByLabel('Oda kodu').fill(code.toLowerCase());
  await guest.page.getByRole('button', { name: 'Kodla Katıl' }).click();
  await expect(guest.page.getByText('Oda sahibinin başlatması bekleniyor')).toBeVisible();
  await guest.page.getByLabel('Medeniyet').selectOption('mongols');
  await guest.page.getByRole('button', { name: 'Hazırım' }).click();
  await expect(host.page.locator('[data-koltuk="1"]')).toContainText('Kalkan_e2e');
  await expect(host.page.locator('[data-koltuk="1"]')).toContainText('hazır');
  await expect(host.page.locator('[data-koltuk="1"]')).toContainText('Moğollar');

  await host.page.getByRole('button', { name: 'Başlat' }).click();
  for (const { page } of [host, guest]) {
    await expect(page.locator('#game')).toBeVisible();
    await expect.poll(() => tick(page), { timeout: 30_000 }).toBeGreaterThan(100);
  }
  // Oturum sahibine göre: ev sahibi 0. oyuncu, misafir 1. oyuncu (Moğol).
  expect(await guest.page.evaluate(() => window.sancakTest!.units(1).length)).toBeGreaterThan(0);
  await expect(host.page.getByRole('dialog')).toHaveCount(0);

  // Ev sahibi çıkınca misafire bekleme şeridi gösterilir.
  await host.page.getByRole('button', { name: 'Menü' }).click();
  await host.page.getByRole('button', { name: 'Ana menüye dön' }).click();
  await expect(guest.page.getByRole('status').filter({ hasText: 'Kilic_e2e bekleniyor' })).toBeVisible();
  const paused = await tick(guest.page);
  await guest.page.waitForTimeout(1000);
  expect(await tick(guest.page)).toBe(paused);

  expect([...host.errors, ...guest.errors]).toEqual([]);
});
