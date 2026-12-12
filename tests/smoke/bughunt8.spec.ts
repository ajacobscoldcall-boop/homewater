import { expect, test } from '@playwright/test';

/**
 * Bug hunt 8 (docs/bughunt8.md), in the real build.
 */

const SHOTS = 'tests/smoke/screenshots';

test("a stage that ends takes its captions with it: the egg's line never shows in the lake", async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  // Wild: no Field guide step covers the egg's opening line.
  await page.click('text=Wild');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.click('#btn-play');
  // The egg's opening line is on screen.
  await expect(page.locator('#hud-captions .caption')).toHaveAttribute('data-caption-id', 'egg.intro');
  // The world moves on to the lake without a stage card (the review-shot scripts do this; any other way in too).
  await page.evaluate(() => {
    const app = window.__hw!.app;
    app.world!.debugJumpTo(1);
    app.stepSim(1);
  });
  await page.waitForTimeout(500);
  const ids = await page.evaluate(() => [...document.querySelectorAll('#hud-captions .caption:not(.fade)')].map((c) => c.getAttribute('data-caption-id')));
  expect(ids.some((id) => id?.startsWith('egg.'))).toBe(false);
  await page.screenshot({ path: `${SHOTS}/bughunt8-lake-captions.png` });
  expect(errors).toEqual([]);
});

test('letting the season pass puts its card up first, then works the season out (no frozen frame with no word)', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.resolve();
  });
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  await page.locator('[aria-labelledby="setup-sex"] button.choice').nth(0).click();
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.evaluate(() => window.__hw!.app.debugJump(5));
  await page.click('#btn-play');
  // Her eggs covered and guarded long enough: the pass is offered.
  const ready = await page.evaluate(() => {
    const w = window.__hw!.app.world!;
    const s = w.stage as { spawned: boolean; burial: number; buriedAt?: number };
    for (const b of w.live('bear')) b.alive = false;
    s.spawned = true;
    s.burial = 1;
    s.buriedAt = w.stageTime - 30;
    // Note whether the season had passed when the cover went up.
    (window as unknown as { __cover: unknown }).__cover = null;
    new MutationObserver(() => {
      const el = document.getElementById('season-cover');
      const me = window as unknown as { __cover: unknown };
      if (el && me.__cover === null) me.__cover = { passed: (w.stage as { passed?: boolean }).passed === true, text: el.textContent };
    }).observe(document.getElementById('app')!, { childList: true });
    return w.status;
  });
  expect(ready).toBe('playing');
  await page.keyboard.press('KeyR');
  await expect.poll(() => page.evaluate(() => (window as unknown as { __cover: unknown }).__cover)).not.toBeNull();
  const cover = await page.evaluate(() => (window as unknown as { __cover: { passed: boolean; text: string } }).__cover);
  expect(cover.passed).toBe(false);
  expect(cover.text).toContain('The season passes');
  // Then the season is worked out and the life ends; the cover goes.
  await expect.poll(() => page.evaluate(() => window.__hw!.app.world!.status)).not.toBe('playing');
  await expect(page.locator('#season-cover')).toHaveCount(0, { timeout: 5000 });
  expect(errors).toEqual([]);
});
