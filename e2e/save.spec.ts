import { expect, test, type Page } from '@playwright/test';

const stats = (page: Page) => page.evaluate(() => window.sancak?.());

test('AC-11: sayfa gizlenince otomatik kayıt yazılır ve Devam Et ile sürer', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?hizli');
  await expect.poll(async () => (await stats(page))?.tick ?? 0).toBeGreaterThan(60);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const saved = (await stats(page))!.tick;
  await page.waitForTimeout(500);
  await page.goto('/');
  await page.getByRole('button', { name: 'Devam Et' }).click();
  await expect.poll(async () => (await stats(page))?.tick ?? 0).toBeGreaterThanOrEqual(saved - 2);
  expect((await stats(page))!.units).toBeGreaterThanOrEqual(8);
  expect(errors).toEqual([]);
});

test('AC-11: elle 5 yuvadan birine kaydedilir ve Kayıtlı Oyunlar’dan açılır', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('dialog', dialog => void dialog.accept());
  await page.goto('/?hizli');
  await expect.poll(async () => (await stats(page))?.tick ?? 0).toBeGreaterThan(40);
  await page.getByRole('button', { name: 'Menü' }).click();
  await page.getByRole('button', { name: 'Kaydet' }).click();
  const slots = page.getByRole('navigation', { name: 'Kaydet' }).getByRole('button');
  await expect(slots).toHaveCount(5);
  await page.getByRole('button', { name: /^Yuva 2:/ }).click();
  await expect(page.getByRole('status')).toHaveText('Kaydedildi');
  await page.getByRole('button', { name: 'Ana menüye dön' }).click();
  await page.getByRole('button', { name: 'Kayıtlı Oyunlar' }).click();
  const slot = page.getByRole('button', { name: /^Yuva 2: Ova/ });
  await expect(slot).toBeEnabled();
  await expect(page.getByRole('button', { name: /^Yuva 3: Boş/ })).toBeDisabled();
  await slot.click();
  await expect.poll(async () => (await stats(page))?.tick ?? 0).toBeGreaterThan(40);
  expect(errors).toEqual([]);
});
