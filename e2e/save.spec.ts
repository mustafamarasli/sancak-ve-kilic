import { expect, test, type Page } from '@playwright/test';

const stats = (page: Page) => page.evaluate(() => window.sancak?.());

test('AC-11: sayfa gizlenince otomatik kayıt yazılır ve Devam Et ile sürer', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?hizli');

  const food = page.locator('[data-hud="food"]');
  await expect(food).toHaveText('200');
  await page.getByRole('button', { name: 'Merkez' }).click();
  await page.getByRole('region', { name: 'Komutlar' }).getByRole('button', { name: /Köylü/ }).click();
  await expect(food).toHaveText('150');

  const savedFood = () => page.evaluate(async (path) => {
    const { loadGame } = await import(path) as typeof import('../src/save/store');
    return (await loadGame('oto'))?.state.players[0].stock.food;
  }, '/src/save/store.ts');
  expect(await savedFood()).toBeUndefined();

  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    Reflect.deleteProperty(document, 'visibilityState');
  });
  await expect.poll(savedFood).toBe(150);

  await page.getByRole('button', { name: 'Menü' }).click();
  page.once('dialog', dialog => void dialog.accept());
  await page.getByRole('button', { name: 'Ana menüye dön' }).click();
  await page.getByRole('button', { name: 'Devam Et' }).click();
  await expect(food).toHaveText('150');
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
