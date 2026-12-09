import { expect, test } from '@playwright/test';
import { strings } from '../src/data/strings';

test('mobil WebKit üzerinde boş Babylon sahnesi çizilir', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/');
  await expect(page).toHaveTitle(strings.gameTitle);
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAccessibleName(strings.gameCanvas);

  await expect.poll(() => canvas.evaluate((element) => {
    if (!(element instanceof HTMLCanvasElement)) return [];
    const context = element.getContext('webgl2') ?? element.getContext('webgl');
    return context ? Array.from(context.getParameter(context.COLOR_CLEAR_VALUE) as Float32Array) : [];
  })).toEqual([0.0625, 0.125, 0.1875, 1]);

  expect(errors).toEqual([]);
});
