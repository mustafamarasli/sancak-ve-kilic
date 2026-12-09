import { expect, test, type Page } from '@playwright/test';
import { catalogFiles } from '../src/render/catalog';

const stats = (page: Page) => page.evaluate(() => window.sancak?.());

test('T-401: CC0 modeller yüklenir, oyun hatasız ilerler', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/?hizli&model=glb');
  await expect.poll(async () => (await stats(page))?.models, { timeout: 30_000 }).toBe(catalogFiles().length);
  await expect.poll(async () => (await stats(page))?.tick ?? 0).toBeGreaterThan(60);
  expect(errors).toEqual([]);
});

test('T-401: bir model dosyası yoksa o tür kodla çizilir, oyun sürer', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/models/mini-characters/character-worker.glb', route => route.fulfill({ status: 404, body: '' }));
  await page.goto('/?hizli&model=glb');
  await expect.poll(async () => (await stats(page))?.models, { timeout: 30_000 }).toBe(catalogFiles().length - 1);
  await expect.poll(async () => (await stats(page))?.tick ?? 0).toBeGreaterThan(60);
  expect(errors).toEqual([]);
});

test('T-401: yazılımsal çizicide (SwiftShader) varsayılan kodla çizilen modeller', async ({ page }) => {
  await page.goto('/?hizli');
  await expect.poll(async () => (await stats(page))?.tick ?? 0).toBeGreaterThan(40);
  expect((await stats(page))?.models).toBe(0);
});
