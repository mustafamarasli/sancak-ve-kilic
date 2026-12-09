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

test('serbest savaş sahnesi çizilir ve simülasyon ilerler', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await expect(page).toHaveTitle(strings.gameTitle);
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAccessibleName(strings.gameCanvas);
  await expect.poll(async () => (await stats(page))?.tick ?? 0).toBeGreaterThan(40);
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
