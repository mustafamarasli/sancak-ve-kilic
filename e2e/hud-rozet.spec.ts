import { expect, test } from '@playwright/test';

// Oyun Kapısı rozeti (sağ üst, sabit) ile Menü düğmesi çakışmamalı.
const rozet = `position:fixed;top:8px;right:8px;width:180px;height:30px;z-index:99;background:#07110e`;

for (const [ad, w, h] of [['yatay', 844, 390], ['dikey', 390, 844]] as const) {
  test(`HUD Menü düğmesi rozetle çakışmaz (${ad})`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?ordu=12');
    await page.evaluate((css) => {
      const d = document.createElement('div');
      d.id = 'sahte-rozet';
      d.style.cssText = css;
      document.body.append(d);
    }, rozet);
    const menu = page.locator('.menu-dugmesi');
    await expect(menu).toBeVisible();
    const a = (await menu.boundingBox())!;
    const b = (await page.locator('#sahte-rozet').boundingBox())!;
    const cakisir = a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
    if (ad === 'dikey') {
      // Dikeyde oyun "telefonu yatır" örtüsünü gösterir; HUD ekran içinde kalmalı.
      expect(a.x + a.width).toBeLessThanOrEqual(w + 1);
      await expect(page.locator('.dikey')).toBeVisible();
      return;
    }
    expect(cakisir).toBe(false);
    {
      await menu.click();
      await expect(page.getByRole('dialog').or(page.locator('.duraklat, .pause, .menu').first())).toBeVisible();
    }
  });
}
