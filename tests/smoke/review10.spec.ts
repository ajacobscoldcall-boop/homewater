import { expect, test } from '@playwright/test';

/**
 * Review 10 (docs/review10.md), browser-only findings.
 * 1. The end of a life waited for the end-of-life screens' file (src/app/lazyScreens.ts) before recording and saving
 *    the life: with that file unreachable, a finished life was neither recorded nor saved and the game sat on the
 *    grounds with no screen. Now the life is saved at once (src/app/lifeEnd.ts) and a screen says what happened.
 * 2. The photographic look's scans drew black until they had arrived (and for good when they never did).
 */

test('a life that ends while its end screens cannot be fetched is saved, and a screen offers a reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // The end-of-life file never arrives (offline after the title, or the site updated since the page opened).
  await page.route('**/assets/endOfLife-*.js', (route) => route.abort());
  await page.goto('./');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await expect(page.locator('#btn-play')).toBeVisible();
  for (let i = 0; i < 6; i++) {
    await page.click('#btn-play');
    await page.evaluate(() => window.__hw?.completeStage());
  }
  // At once: the life is recorded and the offspring saved (a reload reopens the choice).
  await expect.poll(() => page.evaluate(() => window.__hw?.app.lineage?.records.length ?? 0)).toBe(1);
  await expect.poll(() => page.evaluate(() => window.__hw?.app.pendingKids?.length ?? 0)).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => window.__hw?.app.mode)).toBe('menu');
  // After the fetch's tries: a screen that says so, not a silent game.
  await expect(page.locator('#screen-unavailable')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#btn-reload')).toBeVisible();
  expect(errors).toEqual([]);
});

test('with the photographic look on High, the grounds draw in colour while the scans have not arrived', async ({ page }) => {
  test.setTimeout(180_000);
  await page.route('**/textures/*.jpg', (route) => route.abort());
  await page.addInitScript(() => {
    localStorage.setItem('homewater.settings', JSON.stringify({ gore: 'documentary', volume: 0, muted: true, contentSeen: true, look: 'photographic' }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, documentaryView: true }));
  });
  await page.goto('./?quality=high');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.evaluate(() => {
    const app = window.__hw!.app;
    app.world!.fish.habitat = 'creek';
    app.debugJump(5);
  });
  await page.evaluate(() => document.getElementById('btn-play')!.click());
  await expect.poll(() => page.evaluate(() => window.__hw?.state()?.stage), { timeout: 60_000 }).toBe('spawn');
  await expect.poll(() => page.evaluate(() => !window.__hw!.app.stagePrep.holding), { timeout: 90_000 }).toBe(true);
  await page.evaluate(() => {
    window.__hw!.app.mode = 'paused';
    document.body.classList.remove('paused');
    document.getElementById('hud')!.style.visibility = 'hidden';
    document.getElementById('screen')!.style.visibility = 'hidden';
  });
  await page.waitForTimeout(800);
  const png = await page.screenshot();
  // The lower part of the picture is the bed: black there (luminance under 12 of 255) was the finding.
  const dark = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, Math.floor(img.height * 0.6), img.width, Math.floor(img.height * 0.4)).data;
    let n = 0;
    let black = 0;
    for (let i = 0; i < d.length; i += 4) {
      n++;
      if (0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]! < 12) black++;
    }
    return black / n;
  }, png.toString('base64'));
  expect(dark).toBeLessThan(0.2);
});
