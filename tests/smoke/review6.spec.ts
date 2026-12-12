import { expect, test, type Page } from '@playwright/test';

/**
 * Review 6, finding 1: a family tree node became a button named "Show <name>'s journey". A button's contents are
 * presentational, so a screen reader heard only that name and the fate: the fish's sex, kind, home and stray tag
 * (plain text before the journeys) were gone. They are now part of the node's description.
 */

async function playLife(page: Page): Promise<void> {
  for (let i = 0; i < 6; i++) {
    await page.click('#btn-play');
    await page.evaluate(() => window.__hw?.completeStage());
  }
  await expect(page.locator('#recap')).toBeVisible({ timeout: 15_000 });
  await page.click('#recap-tab-next');
  await expect(page.locator('[data-offspring="0"]')).toBeVisible();
  await page.click('[data-offspring="0"]');
  await page.click('#btn-accept-name');
  await expect(page.locator('#btn-play')).toBeVisible();
}

test('a family tree node still tells a screen reader who the fish was', async ({ page }) => {
  await page.goto('./');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await playLife(page);
  await page.evaluate(async () => {
    await window.__hw?.app.save();
  });
  await page.reload();
  await page.click('#btn-lineages');
  await page.click('[data-lineage="0"]');

  const node = page.locator('#family-tree button[data-journey="1"]');
  await expect(node).toHaveCount(1);
  const name = (await node.locator('.who b').textContent())!.trim();
  const tags = (await node.locator('.who .tag').allTextContents()).map((t) => t.trim()).filter(Boolean);
  const fate = (await node.locator('.fate').textContent())!.trim();
  expect(tags.length).toBeGreaterThanOrEqual(2);
  // The name stays the action; who the fish was and how its life ended are the description.
  await expect(node).toHaveAccessibleName(`Show ${name}${name.endsWith('s') ? "'" : "'s"} journey`);
  for (const t of [...tags, fate]) await expect(node).toHaveAccessibleDescription(new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
});
