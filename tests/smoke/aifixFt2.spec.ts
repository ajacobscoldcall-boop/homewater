import { expect, test } from '@playwright/test';

/**
 * AI first-timer round 2 (docs/aiplay/fixes-firsttimer2.md): the naming screen after choosing an offspring offers the
 * name on its card (a daughter chosen as "Riffle" had been offered as "Shale"), and Accept keeps it.
 */
test('choosing an offspring keeps the name on its card', async ({ page }) => {
  await page.goto('./');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  for (let i = 0; i < 6; i++) {
    await page.click('#btn-play');
    await page.evaluate(() => window.__hw?.completeStage());
  }
  await expect(page.locator('#recap')).toBeVisible({ timeout: 45_000 });
  await page.click('#recap-tab-next');
  const card = page.locator('[data-offspring="1"]');
  await expect(card).toBeVisible();
  const name = (await card.locator('.kid-head b').innerText()).trim();
  expect(name.length).toBeGreaterThan(0);
  await card.click();
  await expect(page.locator('#suggested-name')).toHaveText(name);
  await page.click('#btn-accept-name');
  await expect(page.locator('#btn-play')).toBeVisible();
  expect(await page.evaluate(() => window.__hw?.app.world?.fish.name)).toBe(name);
});
