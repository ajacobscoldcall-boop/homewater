import { expect, test } from '@playwright/test';

/** A browser that can't start WebGL 2 gets a plain explanation instead of a blank page (src/ui/noWebGL.ts). */
test('without WebGL 2 the page says why the game cannot run', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl') return null;
      return (get as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof get;
  });
  await page.goto('./');
  await expect(page.locator('#no-webgl')).toBeVisible();
  await expect(page.locator('#no-webgl')).toContainText('WebGL 2');
  await expect(page.locator('#btn-new')).toHaveCount(0);
});
