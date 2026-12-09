import { expect, test, type Page } from '@playwright/test';

type Hooks = NonNullable<Window['sancakTest']>;
type Screen = { x: number; y: number };

const hooks = <T>(page: Page, fn: (h: Hooks, arg: number) => T, arg = 0) =>
  page.evaluate(({ source, arg }) => {
    const call = new Function('h', 'arg', `return (${source})(h, arg)`);
    return call(window.sancakTest, arg);
  }, { source: fn.toString(), arg }) as Promise<T>;

async function touchDrag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, browserName: string) {
  if (browserName !== 'chromium') {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
    return;
  }
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  for (let i = 1; i <= 8; i++) {
    const point = { x: from.x + (to.x - from.x) * i / 8, y: from.y + (to.y - from.y) * i / 8 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('AC-12: dokunuş seçer, yürütür, saldırtır; kutu modu çoklu seçer', async ({ page, browserName }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?ordu=12');
  await expect.poll(async () => (await page.evaluate(() => window.sancak?.()))?.frames ?? 0).toBeGreaterThan(10);

  const own = await hooks(page, h => h.units(0).filter(u => u.type === 'swordsman').map(u => u.id));
  await expect.poll(async () => {
    const at = await hooks(page, (h, id) => h.screenOf(id) as Screen, own[0]);
    await page.touchscreen.tap(at.x, at.y);
    return (await hooks(page, h => h.selected())).length;
  }).toBe(1);
  const picked = (await hooks(page, h => h.selected()))[0];
  expect(own.concat(await hooks(page, h => h.units(0).map(u => u.id)))).toContain(picked);

  const ground = await hooks(page, h => h.screenOfTile(36, 27));
  await page.touchscreen.tap(ground.x, ground.y);
  await expect.poll(() => hooks(page, (h, id) => h.order(id), picked)).toBe('move');

  const enemy = await hooks(page, h => h.units(1).find(u => u.type === 'swordsman')!.id);
  await expect.poll(async () => {
    const target = await hooks(page, (h, id) => h.screenOf(id) as Screen, enemy);
    await page.touchscreen.tap(target.x, target.y);
    return hooks(page, (h, id) => h.order(id), picked);
  }).toBe('attack');

  await page.getByRole('button', { name: 'Kutu seçimi' }).tap();
  await expect(page.locator('#kutu')).toHaveAttribute('aria-pressed', 'true');
  const corners = await hooks(page, h => [h.screenOfTile(25, 27), h.screenOfTile(39, 31)]);
  const from = { x: Math.min(corners[0].x, corners[1].x), y: Math.min(corners[0].y, corners[1].y) };
  const to = { x: Math.max(corners[0].x, corners[1].x), y: Math.max(corners[0].y, corners[1].y) };
  await touchDrag(page, from, to, browserName);
  await expect.poll(async () => (await hooks(page, h => h.selected())).length).toBeGreaterThan(1);
  await expect(page.locator('#kutu')).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
});
