import { expect, test, type Page } from '@playwright/test';

/**
 * The title's living backdrop (src/render/title): it draws behind the menu, holds one still
 * frame with reduced motion, stops while the tab is hidden, hands over to the game without a
 * blank frame, and frees its GPU resources: renderer.info.memory does not grow over ten trips
 * title -> game -> title.
 */

const SHOTS = 'tests/smoke/screenshots';

const draws = (page: Page) => page.evaluate(() => window.__hw!.app.titleView.backdrop.draws);
const memory = (page: Page) => page.evaluate(() => ({ ...window.__hw!.app.renderer.renderer.info.memory }));

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

test('backdrop: draws behind the menu, still with reduced motion, stops while hidden', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?quality=low');
  await page.waitForFunction(() => window.__hw?.app.titleView.backdrop.active);
  await expect(page.locator('body')).toHaveClass(/title-backdrop/);
  expect(await page.evaluate(() => window.__hw!.app.titleView.backdrop.place)).toBe('creek');
  const a = await draws(page);
  // Frames keep coming (polled: on a slow runner one frame can take most of a second).
  await expect.poll(() => draws(page)).toBeGreaterThan(a);
  await page.screenshot({ path: `${SHOTS}/title-backdrop.png` });

  // A hidden tab draws nothing.
  await page.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }));
  await page.waitForTimeout(100);
  const b = await draws(page);
  await page.waitForTimeout(500);
  expect(await draws(page)).toBe(b);
  await page.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }));

  // Reduced motion: one still frame, then nothing more until something changes.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.waitForFunction(() => window.__hw?.app.titleView.backdrop.active);
  // Its shaders are warmed a few a frame before it first draws (src/render/shaderWarm.ts): wait for that frame.
  await expect.poll(() => draws(page)).toBeGreaterThanOrEqual(1);
  await page.waitForTimeout(300);
  const c = await draws(page);
  await page.waitForTimeout(600);
  expect(await draws(page)).toBe(c);
  expect(c).toBe(1);
  expect(errors).toEqual([]);
});

test('backdrop: hands over to the game and frees its GPU memory over ten trips', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = watchErrors(page);
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  // The stage card: the game's world has the screen; the backdrop is gone.
  await expect(page.locator('#btn-play')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__hw!.app.titleView.backdrop.active), { timeout: 5000 }).toBe(false);
  await expect(page.locator('body')).not.toHaveClass(/title-backdrop/);

  const trip = async () => {
    await page.evaluate(() => window.__hw!.click('#btn-play'));
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__hw!.app.pause());
    await page.evaluate(() => window.__hw!.click('#btn-quit'));
    await expect(page.locator('#btn-continue')).toBeVisible();
    await page.waitForFunction(() => window.__hw?.app.titleView.backdrop.active);
    await page.waitForTimeout(300);
    const m = await memory(page);
    // Back into the game: Continue opens the stage card over the game's world, never a blank frame.
    await page.click('#btn-continue');
    await expect(page.locator('#btn-play')).toBeVisible();
    // The backdrop hands over on the game's first frame, which a slow runner may draw later than 200 ms.
    await expect.poll(() => page.evaluate(() => window.__hw!.app.titleView.backdrop.active), { timeout: 5000 }).toBe(false);
    return m;
  };
  const first = await trip();
  let last = first;
  for (let i = 1; i < 10; i++) last = await trip();
  console.log(`renderer.info.memory at the title: trip 1 ${JSON.stringify(first)}, trip 10 ${JSON.stringify(last)}`);
  expect(last.geometries).toBeLessThanOrEqual(first.geometries);
  expect(last.textures).toBeLessThanOrEqual(first.textures);
  expect(errors).toEqual([]);
});
