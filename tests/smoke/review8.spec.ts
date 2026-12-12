import { expect, test } from '@playwright/test';

/**
 * Review 8: "let the season pass" is on R, and R is a swim key, so the game took Ctrl+R and Cmd+R too: the browser's
 * reload was blocked, and on the grounds the shortcut ended the season, which can't be undone. A letter with Ctrl,
 * Cmd or Alt is now left to the browser; R alone is still the game's.
 */
test('Ctrl+R and Cmd+R are left to the browser; R alone is the game\'s', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#btn-new')).toBeVisible();
  const prevented = await page.evaluate(() => {
    const press = (init: KeyboardEventInit) => {
      const e = new KeyboardEvent('keydown', { code: 'KeyR', key: 'r', bubbles: true, cancelable: true, ...init });
      document.body.dispatchEvent(e);
      document.body.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyR', key: 'r', bubbles: true }));
      return e.defaultPrevented;
    };
    return { plain: press({}), ctrl: press({ ctrlKey: true }), meta: press({ metaKey: true }) };
  });
  expect(prevented).toEqual({ plain: true, ctrl: false, meta: false });
});
