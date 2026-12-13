import { expect, test } from '@playwright/test';

/**
 * Review 16 (docs/review16.md), browser-only findings: the screens loaded when first wanted (src/app/lazyScreens.ts:
 * Settings, its Play log tab, Running dry's screens), when their file cannot be fetched.
 */

const mode = (page: import('@playwright/test').Page) => page.evaluate(() => window.__hw?.app.mode);

test('Settings\' Play log tab that cannot be fetched says so in its place, keeps Settings, and has a Back', async ({ page }) => {
  await page.route('**/assets/playLogPanel-*.js', (route) => route.abort());
  await page.goto('./?quality=low');
  await page.click('#btn-settings');
  await page.click('#btn-playlog');
  await expect(page.locator('#playlog-unavailable')).toBeVisible({ timeout: 15_000 });
  // Settings and its tabs are still there; no whole-screen "could not be loaded" whose Back reopened the same tab.
  await expect(page.locator('#settings')).toBeVisible();
  await expect(page.locator('#screen-unavailable')).toHaveCount(0);
  await page.click('#playlog-unavailable [data-back]');
  await expect(page.locator('#btn-new')).toBeVisible();
});

test('a screen from the title that fails after the player has moved on does not come up over where they are', async ({ page }) => {
  await page.route('**/assets/playLogPanel-*.js', (route) => route.abort());
  await page.route('**/assets/challenge-*.js', (route) => route.abort());
  await page.goto('./?quality=low');
  // Settings: the Play log tab, then at once another tab.
  await page.click('#btn-settings');
  await page.click('#btn-playlog');
  await page.click('#tab-gameplay');
  await expect(page.locator('#btn-gameplay-back')).toBeVisible();
  await page.waitForTimeout(5500);
  await expect(page.locator('#playlog-unavailable')).toHaveCount(0);
  await expect(page.locator('#screen-unavailable')).toHaveCount(0);
  await page.click('#btn-gameplay-back');
  // The title: Running dry, then at once New lineage (by keys, as a keyboard player would).
  await page.locator('#btn-challenge').focus();
  await page.keyboard.press('Enter');
  await page.click('#btn-new');
  await expect(page.locator('#btn-setup-next')).toBeVisible();
  // Past the fetch's tries (four, a second apart).
  await page.waitForTimeout(5500);
  await expect(page.locator('#screen-unavailable')).toHaveCount(0);
  await expect(page.locator('#btn-setup-next')).toBeVisible();
});

test('Settings chosen from the pause menu and then Resume: it does not come up over play when it loads or fails', async ({ page }) => {
  await page.route('**/assets/settings-*.js', (route) => route.abort());
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.click('#btn-play');
  await expect.poll(() => mode(page)).toBe('playing');
  await page.keyboard.press('Escape');
  await expect(page.locator('#btn-pause-settings')).toBeVisible();
  await page.click('#btn-pause-settings');
  await page.click('#btn-resume');
  await expect.poll(() => mode(page)).toBe('playing');
  await page.waitForTimeout(5500);
  await expect(page.locator('#screen-unavailable')).toHaveCount(0);
  await expect(page.locator('#settings')).toHaveCount(0);
  expect(await mode(page)).toBe('playing');
  // Still on the pause menu, the failure is said there, and Back returns to it.
  await page.keyboard.press('Escape');
  await page.click('#btn-pause-settings');
  await expect(page.locator('#screen-unavailable')).toBeVisible({ timeout: 15_000 });
  await page.click('#btn-unavailable-back');
  await expect(page.locator('#btn-resume')).toBeVisible();
});
