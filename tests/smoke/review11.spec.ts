import { expect, test } from '@playwright/test';

/**
 * Review 11 (docs/review11.md), browser-only checks of what a player's save does across a reload.
 * 1. Review 10's life-end save: a life that ends while the end screens cannot be fetched is recorded once; after a
 *    reload, Continue opens the offspring choice without recording it again, and the next life begins.
 * 2. The Wild stray adult: saved mid-return (above the falls), reloaded, Continue brings back the same stray adult
 *    there, with its card's stray line and nothing recorded.
 */

test("a life ended while its screens could not be fetched is recorded once, and Continue after a reload opens its choice", async ({ page: blocked, context }) => {
  let page = blocked;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let block = true;
  await context.route('**/assets/endOfLife-*.js', (route) => (block ? route.abort() : route.continue()));
  await page.goto('./');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await expect(page.locator('#btn-play')).toBeVisible();
  for (let i = 0; i < 6; i++) {
    await page.click('#btn-play');
    await page.evaluate(() => window.__hw?.completeStage());
  }
  await expect(page.locator('#screen-unavailable')).toBeVisible({ timeout: 15_000 });
  expect(await page.evaluate(() => window.__hw?.app.lineage?.records.length)).toBe(1);
  // The connection is back. A reload in the same tab keeps Playwright's aborted route in WebKit, so the reload is a
  // fresh tab on the same browser profile (same save), as a real reload fetches afresh.
  block = false;
  page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await blocked.close();
  await page.goto('./');
  await expect(page.locator('#btn-continue')).toContainText('offspring');
  await page.click('#btn-continue');
  await expect(page.locator('#recap')).toBeVisible({ timeout: 45_000 });
  expect(await page.evaluate(() => window.__hw?.app.lineage?.records.length)).toBe(1);
  await page.click('#recap-tab-next');
  await page.click('[data-offspring="0"]');
  await page.click('#btn-accept-name');
  await expect(page.locator('#btn-play')).toBeVisible();
  const after = await page.evaluate(() => ({ records: window.__hw?.app.lineage?.records.length, generation: window.__hw?.app.lineage?.generation, stage: window.__hw?.state()?.stage }));
  expect(after).toEqual({ records: 1, generation: 2, stage: 'egg' });
  expect(errors).toEqual([]);
});

test('a Wild stray adult saved above the falls comes back there after a reload, still a stray adult', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.click('#btn-new');
  await page.click('text=Wild');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  // The whole brood dies in the nest (the fish and its Wild siblings), each in the tick of its Play.
  const siblings = await page.evaluate(() => (window.__hw!.app as unknown as { params: { get(id: string): number } }).params.get('lineage.siblings.wild'));
  for (let i = 0; i <= siblings; i++) {
    await page.evaluate(() => {
      (document.getElementById('btn-play') as HTMLButtonElement).click();
      window.__hw?.app.world?.die('silt');
      window.__hw?.step(0);
    });
    if (i < siblings) {
      await expect(page.locator('#screen')).toContainText('A sibling carries on', { timeout: 30_000 });
      await page.click('#btn-accept-name', { timeout: 30_000 });
    }
  }
  await expect(page.locator('#extinction')).toBeVisible({ timeout: 30_000 });
  await page.click('#btn-stray-line');
  await page.click('#btn-accept-name');
  await expect(page.locator('#card-stray')).toBeVisible();
  // Past the falls (the return's checkpoint 2), saved as the game saves at a checkpoint.
  const name = await page.evaluate(async () => {
    const app = window.__hw!.app;
    (document.getElementById('btn-play') as HTMLButtonElement).click();
    app.world!.setCheckpoint(2);
    await app.save();
    return app.world!.fish.name;
  });
  await page.reload();
  await page.click('#btn-continue');
  await expect(page.locator('#card-place')).toContainText('Above the falls');
  await expect(page.locator('#card-stray')).toContainText('born in another river');
  await expect(page.locator('#stage-map')).toHaveAttribute('data-joined', 'return');
  const back = await page.evaluate(() => {
    const app = window.__hw!.app;
    return { name: app.world?.fish.name, stage: app.world?.stageId, marker: app.world?.checkpoint.marker, stray: app.world?.strayAdult, records: app.lineage?.records.length, lineStray: app.lineage?.strayAdult };
  });
  expect(back).toEqual({ name, stage: 'return', marker: 2, stray: true, records: 0, lineStray: true });
  expect(errors).toEqual([]);
});
