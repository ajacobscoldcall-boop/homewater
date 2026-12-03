import { expect, test } from '@playwright/test';

/**
 * Performance after the round (docs/performance.md): the vignette and Documentary view's edge shadow are full-screen
 * layers like the flash, so they are hidden while fully faded (a transparent one left visible was repainted under
 * moving threat markers and grew the renderer's memory). They still show when they have something to show.
 */
test('idle full-screen layers are hidden; the vignette shows when the fish weakens', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.evaluate(() => window.__hw!.app.debugJump(1)); // the lake: no alevin danger to darken the edges
  await page.evaluate(() => document.getElementById('btn-play')?.click());
  await page.evaluate(() => window.__hw?.step(30));
  const vis = (id: string) => page.evaluate((i) => getComputedStyle(document.getElementById(i)!).visibility, id);

  await expect.poll(() => vis('vignette')).toBe('hidden');
  expect(await vis('edge-shadow')).toBe('hidden');
  // Paused from here, so the lake can't move on while the edges are checked: on a loaded machine this test ran for a
  // minute of real time and a predator could take the idle fry. The HUD (and the vignette) still update while paused.
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => window.__hw!.app.mode)).toBe('paused');

  // A spent fish: the edges darken, so the vignette is shown.
  await page.evaluate(() => {
    const w = window.__hw!.app.world!;
    (window as unknown as { __tired: number }).__tired = window.setInterval(() => (w.body.energy = 0.05), 20);
  });
  await expect.poll(() => vis('vignette')).toBe('visible');
  expect(Number(await page.evaluate(() => document.getElementById('vignette')!.style.opacity))).toBeGreaterThan(0.5);

  // Rested again: faded out, then hidden.
  await page.evaluate(() => {
    window.clearInterval((window as unknown as { __tired: number }).__tired);
    window.__hw!.app.world!.body.energy = 1;
  });
  // Polled with room for a slow runner; on a failure the message says what the vignette was doing.
  const vignette = () =>
    page.evaluate(() => {
      const v = document.getElementById('vignette')!;
      return `${getComputedStyle(v).visibility} (opacity ${v.style.opacity}, computed ${getComputedStyle(v).opacity}, class "${v.className}", energy ${window.__hw!.app.world!.body.energy}, mode ${window.__hw!.app.mode})`;
    });
  await expect.poll(vignette, { timeout: 30_000 }).toMatch(/^hidden/);
  expect(errors).toEqual([]);
});
