import { expect, test } from '@playwright/test';

/**
 * Keyboard-and-voice playtest 5 (docs/aiplay/fixes-keyboard-voice5.md), menus: Left and Right keep to the Settings
 * tabs (wrapping at the ends) and never drop into the panel, a panel's Left and Right never climb into the tabs, and Up
 * from a panel lands on the open tab.
 */
test('Settings tabs: arrows stay on the tab row and wrap; the panel never jumps into the tabs', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await expect(page.locator('#btn-settings')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.locator('#btn-settings').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#settings')).toBeVisible();
  const focused = () => page.evaluate(() => document.activeElement?.id ?? '');

  // Right from the last tab (Play log) wraps to the first, and Left from the first back to the last.
  await page.locator('#btn-playlog').focus();
  await page.keyboard.press('ArrowRight');
  expect(await focused()).toBe('tab-gameplay');
  await page.keyboard.press('ArrowLeft');
  expect(await focused()).toBe('btn-playlog');
  // Walking right along the row visits every tab and nothing else, and presses nothing.
  const seen: string[] = [];
  for (let i = 0; i < 7; i++) {
    await page.keyboard.press('ArrowRight');
    seen.push(await focused());
  }
  expect(seen).toEqual(['tab-gameplay', 'btn-controls', 'btn-access', 'tab-graphics', 'tab-audio', 'tab-content', 'btn-playlog']);

  // Readability: arrows in the panel stay in it; High contrast is never pressed by arriving on it.
  await page.locator('#btn-access').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#access-panel')).toBeVisible();
  const before = await page.locator('[data-opt^="highContrast"][aria-pressed="true"]').getAttribute('data-opt');
  await page.locator('[data-opt="captionSize:largest"]').focus();
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('ArrowRight');
    expect(await page.evaluate(() => document.activeElement?.getAttribute('role'))).not.toBe('tab');
  }
  expect(await page.locator('[data-opt^="highContrast"][aria-pressed="true"]').getAttribute('data-opt')).toBe(before);
  // Up from the panel's first row lands on the open tab, Readability.
  await page.locator('[data-opt="captionSize:largest"]').focus();
  for (let i = 0; i < 3 && (await focused()) !== 'btn-access'; i++) await page.keyboard.press('ArrowUp');
  expect(await focused()).toBe('btn-access');
  expect(errors).toEqual([]);
});
