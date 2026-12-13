import { expect, test } from '@playwright/test';

/**
 * AI first-timer round 4 (docs/aiplay/fixes-firsttimer4.md), in the real build: Enter pressed on the death beat's
 * "Any key to skip" skips the beat and nothing else. It had also pressed Accept on the naming screen that came up in
 * the same moment (its keypress), so the death screen's cause and sibling count went by unseen.
 */
test('Enter on "Any key to skip" skips the death beat, not the death screen after it', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // No pointer lock: headless Chromium floods a locked page with synthetic mouse moves, which read as a mouse player
  // (menuNav.ts) and would hide the keyboard focus this test is about.
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = function () {} as never;
  });
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  // The lake, where the playtest's fish was taken by a Dolly Varden.
  await page.waitForSelector('#btn-play');
  await page.evaluate(() => window.__hw!.app.debugJump(1));
  // A keyboard player (as the playtester was): menus give the keyboard focus to their first choice.
  await page.focus('#btn-play');
  await page.keyboard.press('ArrowDown');
  await page.focus('#btn-play');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__hw?.app.world?.status === 'playing' && window.__hw.app.world.stageId === 'fry');
  const name = await page.evaluate(() => window.__hw!.app.world!.fish.name);

  // Taken by a predator (a death beat plays), then Enter as the hint says.
  await page.evaluate(() => {
    window.__hw!.app.world!.die('trout');
    window.__hw!.step(0);
  });
  await expect(page.locator('.gore-skip')).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press('Enter');

  // The death screen is up, with its cause and the sibling line, and the naming under it is still waiting.
  await expect(page.locator('#death-sibling')).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(600);
  await expect(page.locator('#death-sibling')).toBeVisible();
  await expect(page.locator('#btn-accept-name')).toBeVisible();
  await expect(page.locator('#btn-play')).toHaveCount(0);
  expect(await page.evaluate(() => window.__hw!.app.world!.fish.name)).toBe(name);
  await page.screenshot({ path: 'tests/smoke/screenshots/aifix-ft4-death-screen.png' });

  // Accept has the keyboard's focus: a fresh Enter now chooses it, on to the sibling's card.
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('btn-accept-name');
  await page.keyboard.press('Enter');
  await expect(page.locator('#btn-play')).toBeVisible({ timeout: 10_000 });
  expect(await page.evaluate(() => window.__hw!.app.world!.fish.name)).not.toBe(name);
  expect(errors).toEqual([]);
});
