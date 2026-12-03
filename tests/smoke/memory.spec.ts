import { expect, test } from '@playwright/test';

/**
 * Overlay memory (docs/performance.md, "Memory over minutes of play"): the edge flash keeps one shadow per kind and
 * fades only its opacity, so the browser paints its full-screen blur once instead of every frame of the fade (a
 * software-rasterising browser kept each painted blur in its Skia cache and grew by hundreds of MB). It still shows
 * for each kind, keeps its shadow while fading out, and is hidden when idle.
 */
test('the edge flash fades by opacity with a fixed shadow, and is hidden when idle', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.evaluate(() => document.getElementById('btn-play')?.click());
  await page.evaluate(() => window.__hw?.step(30));
  const style = () =>
    page.evaluate(() => {
      const c = getComputedStyle(document.getElementById('flash')!);
      return { visibility: c.visibility, opacity: Number(c.opacity), shadow: c.boxShadow, transition: c.transitionProperty };
    });

  const idle = await style();
  expect(idle.visibility).toBe('hidden');
  expect(idle.opacity).toBe(0);
  expect(idle.transition).not.toMatch(/shadow|all/);

  const shadows: Record<string, string> = {};
  for (const kind of ['on', 'opening', 'hit'] as const) {
    // Held lit (its end timer cancelled) until fully in.
    await page.evaluate((k) => {
      const m = window.__hw!.app.messages as unknown as { flash(k: string): void; flashTimer: number };
      m.flash(k);
      clearTimeout(m.flashTimer);
    }, kind);
    await expect.poll(async () => (await style()).opacity).toBe(1);
    const lit = await style();
    expect(lit.visibility).toBe('visible');
    expect(lit.transition).not.toMatch(/shadow|all/);
    shadows[kind] = lit.shadow;
    // Fading out: the same shadow, only the opacity falls; then hidden.
    await page.evaluate(() => document.getElementById('flash')!.classList.remove('lit'));
    expect((await style()).shadow).toBe(lit.shadow);
    await expect.poll(async () => (await style()).visibility).toBe('hidden');
  }
  // Each kind has its own look.
  expect(new Set(Object.values(shadows)).size).toBe(3);
  expect(errors).toEqual([]);
});
