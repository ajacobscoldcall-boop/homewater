import { expect, test } from '@playwright/test';

/**
 * Review 12 (docs/review12.md), in the real build: back out at the coast after the home river there is one "home river"
 * mark, not two (the stuck watch and the coast's mark each drew one there).
 */

const SHOTS = 'tests/smoke/screenshots';

test('back out at the coast after the home river: one "home river" mark', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.resolve();
  });
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  // Wild: no Field guide box over the marks.
  await page.click('text=Wild');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.evaluate(() => window.__hw!.app.debugJump(4));
  await page.click('#btn-play');
  // Up the home river's mouth a moment, then back out at sea beside it, facing the shore.
  await page.evaluate(() => {
    const app = window.__hw!.app;
    const w = app.world!;
    for (const b of w.live('bear')) b.alive = false;
    const home = (w.stage as unknown as { homeMouth: number }).homeMouth;
    w.body.pos = { x: 96, y: -1.5, z: home };
    app.stepSim(10);
    w.body.pos = { x: 84, y: -2, z: home + 6 };
    w.body.yaw = 0;
    app.stepSim(1);
  });
  const count = () =>
    page.evaluate(() => [...document.querySelectorAll('#threats .threat')].filter((el) => (el as HTMLElement).offsetParent !== null && /home river/.test(el.textContent ?? '')).length);
  await expect.poll(count, { timeout: 10_000 }).toBeGreaterThan(0);
  await page.waitForTimeout(400);
  // Every mark on screen: one ring, green and named (before: a blue "home river" ring with a nameless green one beside it).
  const marks = await page.evaluate(() => [...document.querySelectorAll('#threats .threat')].filter((el) => (el as HTMLElement).offsetParent !== null).map((el) => ({ cls: el.className, text: el.textContent ?? '' })));
  expect(marks).toHaveLength(1);
  // Named "home river"; on a slow runner the camera may not have turned yet, so it can add "· behind · turn …".
  expect(marks[0]!.text).toMatch(/^home river( · |$)/);
  expect(marks[0]!.cls).toContain('opening');
  await page.screenshot({ path: `${SHOTS}/review12-home-river.png` });
  expect(errors).toEqual([]);
});
