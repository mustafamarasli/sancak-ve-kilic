import { expect, test } from '@playwright/test';

const sounds = (page: import('@playwright/test').Page) => page.evaluate(() => window.sancakTest?.sounds() ?? {});

test('T-402: ses ayarları kaydedilir ve yeniden açılışta korunur', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Ayarlar' }).click();
  await page.getByLabel('Müzik').fill('0');
  await page.getByLabel('Birim sesleri').fill('40');
  await expect(page.locator('.kaydirici output').first()).toHaveText('0');
  await page.reload();
  await page.getByRole('button', { name: 'Ayarlar' }).click();
  await expect(page.getByLabel('Müzik')).toHaveValue('0');
  await expect(page.getByLabel('Birim sesleri')).toHaveValue('40');
  await expect(page.getByLabel('Efektler')).toHaveValue('65');
});

test('T-402: dokunuş sesi açar; seçim, komut, birim cevabı ve üretim sesleri çalar', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const voices: string[] = [];
  page.on('response', response => {
    const file = /audio\/voices\/(\w+\/[\w-]+)\.mp3/.exec(response.url())?.[1];
    if (file) voices.push(`${file} ${response.status()}`);
  });
  await page.goto('/?ordu=12');
  await expect.poll(async () => (await page.evaluate(() => window.sancak?.()))?.frames ?? 0).toBeGreaterThan(10);
  const soldier = await page.evaluate(() => window.sancakTest!.units(0).find(unit => unit.type === 'swordsman')!.id);
  const at = await page.evaluate(id => window.sancakTest!.screenOf(id)!, soldier);
  await page.touchscreen.tap(at.x, at.y);
  await expect.poll(() => sounds(page)).toMatchObject({ running: 1, select: 1, voice: 1 });
  const ground = await page.evaluate(() => window.sancakTest!.screenOfTile(36, 27));
  await page.touchscreen.tap(ground.x, ground.y);
  await expect.poll(async () => (await sounds(page)).command ?? 0).toBeGreaterThanOrEqual(1);
  expect((await sounds(page)).voice).toBe(2);
  // Seslendirme kaydı birim türü ve emre göre indirilir (Mustafa'nın Türkçe kaydı).
  await expect.poll(() => voices.join(' | ')).toMatch(/\/swordsman-select (200|206).*\/swordsman-move (200|206)/);
  // Merkezden köylü üret: birim çıkınca "trained" efekti.
  await page.getByRole('button', { name: 'Merkez' }).tap();
  await page.getByRole('button', { name: /^Köylü/ }).first().tap();
  await expect.poll(async () => (await sounds(page)).trained ?? 0, { timeout: 30_000 }).toBeGreaterThanOrEqual(1);
  expect(errors).toEqual([]);
});
