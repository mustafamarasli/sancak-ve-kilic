import { expect, test, type Page } from '@playwright/test';
import { strings } from '../src/data/strings';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

const stats = (page: Page) => page.evaluate(() => window.sancak?.());

test('AC-13: ana menü → serbest savaş kurulumu → oyun 30 sn hatasız çalışır', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await page.goto('/');
  await expect(page).toHaveTitle(strings.gameTitle);
  await page.getByRole('button', { name: 'Serbest Savaş' }).click();
  await page.getByLabel('Koltuk 2 · Zorluk').selectOption('hard');
  await page.getByLabel('Oyuncu sayısı').selectOption('3');
  await expect(page.getByLabel('Koltuk 3 · Medeniyet')).toBeVisible();
  await page.getByRole('button', { name: 'Başlat' }).click();
  const canvas = page.locator('#game');
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAccessibleName(strings.gameCanvas);
  await expect(page.locator('[data-hud="food"]')).toHaveText('200');
  await page.getByRole('button', { name: 'Merkez' }).click();
  await expect(page.getByRole('region', { name: 'Seçim' })).toContainText('Merkez');
  await page.getByRole('region', { name: 'Komutlar' }).getByRole('button', { name: /Köylü/ }).click();
  await expect(page.locator('[data-hud="food"]')).toHaveText('150');
  await page.waitForTimeout(30_000);
  expect((await stats(page))!.tick).toBeGreaterThan(500);
  expect(errors).toEqual([]);
});

test('AC-15: bitiş ekranı açılır ve ana menüye döner', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?hizli');
  await expect.poll(async () => (await stats(page))?.tick ?? 0).toBeGreaterThan(20);
  await page.evaluate(() => window.sancakTest?.finish(0));
  const dialog = page.getByRole('dialog', { name: 'Zafer' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Üretilen birim');
  await dialog.getByRole('button', { name: 'Ana menü' }).click();
  await expect(page.getByRole('button', { name: 'Serbest Savaş' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('200 birimle çizim akıcı kalır', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto('/?ordu=200');
  await expect.poll(async () => (await stats(page))?.frames ?? 0).toBeGreaterThan(30);
  const before = (await stats(page))!;
  await page.waitForTimeout(4000);
  const after = (await stats(page))!;
  const fps = (after.frames - before.frames) / 4;
  const tps = (after.tick - before.tick) / 4;
  info.annotations.push({ type: 'performans', description: `${fps.toFixed(1)} kare/sn, ${tps.toFixed(1)} tick/sn` });
  console.log(`performans: ${fps.toFixed(1)} kare/sn, ${tps.toFixed(1)} tick/sn, ${after.units} birim`);
  expect(before.units).toBeGreaterThanOrEqual(200);
  expect(tps).toBeGreaterThanOrEqual(18);
  expect(fps).toBeGreaterThanOrEqual(20);
  expect(errors).toEqual([]);
});
