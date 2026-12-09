import { expect, test } from '@playwright/test';

// Nasıl Oynanır? rehberi: yatay ve dikey telefonda metin ve dönüş düğmesi erişilebilir.
for (const [ad, w, h] of [['yatay', 844, 390], ['dikey', 390, 844]] as const) {
  test(`Nasıl Oynanır? rehberi açılır ve ana menüye döner (${ad})`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    const open = page.getByRole('button', { name: 'Nasıl Oynanır?' });
    if (ad === 'dikey') {
      // Dikeyde oyun "Telefonu yan çevirin" örtüsünü gösterir (tasarım gereği); rehber yine taşmamalı.
      await expect(page.locator('.dikey')).toBeVisible();
      await open.dispatchEvent('click');
      const fit = await page.locator('.rehber').evaluate(n => n.getBoundingClientRect().right <= innerWidth && n.scrollWidth <= n.clientWidth + 1);
      expect(fit).toBe(true);
      return;
    }
    await open.click();
    await expect(page.getByRole('heading', { name: 'İlk maç' })).toBeVisible();
    const back = page.getByRole('button', { name: 'Ana menüye dön' });
    await expect(back).toBeVisible();
    const box = (await back.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(h);
    // Son bölüme kaydırınca da başlık ve dönüş görünür kalır.
    await page.getByRole('heading', { name: 'Harita ve hedefler' }).scrollIntoViewIfNeeded();
    await expect(page.getByRole('heading', { name: 'Harita ve hedefler' })).toBeVisible();
    await expect(back).toBeVisible();
    await back.click();
    await expect(page.getByRole('button', { name: 'Serbest Savaş' })).toBeVisible();
  });
}
