import { expect, test } from '@playwright/test';

test('AC-16: görev 1 hedef listesiyle başlar, zaferle görev 2 açılır ve ilerleme kalır', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'Kampanya' }).click();
  await expect(page.getByRole('button', { name: /^2\. Bursa Kuşatması · Kilitli/ })).toBeDisabled();
  await page.getByRole('button', { name: /^1\. Söğüt/ }).click();
  const goals = page.getByRole('region', { name: 'Hedefler' });
  await expect(goals).toContainText('20 köylüye ulaş');
  await expect(goals).toContainText('(3/20)');
  await expect.poll(async () => (await page.evaluate(() => window.sancak?.()))?.tick ?? 0).toBeGreaterThan(10);
  await page.evaluate(() => window.sancakTest?.finish(0));
  const dialog = page.getByRole('dialog', { name: 'Zafer' });
  await expect(dialog).toBeVisible();
  await page.waitForTimeout(300);
  await dialog.getByRole('button', { name: 'Ana menü' }).click();
  await expect(page.getByRole('button', { name: /^1\. Söğüt.*✓/ })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Kampanya' }).click();
  await expect(page.getByRole('button', { name: /^2\. Bursa Kuşatması$/ })).toBeEnabled();
  expect(errors).toEqual([]);
});
