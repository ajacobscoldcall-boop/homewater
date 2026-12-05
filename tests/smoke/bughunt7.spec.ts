import { expect, test } from '@playwright/test';

/**
 * Bug hunt 7 (docs/bughunt7.md), in the real build: a Wild male's recap. The life map says his eggs were
 * fertilized (it said "Spawned: 2,100 eggs", as if he had laid them), the label fits inside the map, and the
 * lineage score says each spawn is measured against an average fish of its sex, as the headline does.
 */

const SHOTS = 'tests/smoke/screenshots';

test("a Wild male's recap: eggs fertilized on the map, the score against an average fish of its sex", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text());
  });
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  await page.click('text=Wild');
  await page.locator('[aria-labelledby="setup-sex"] button.choice').nth(1).click();
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  for (let i = 0; i < 6; i++) {
    await page.click('#btn-play');
    await page.evaluate(() => window.__hw?.completeStage());
  }
  await expect(page.locator('#recap')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#recap-outcome')).toContainText('an average male');
  const map = page.locator('#recap-map');
  await expect(map).toContainText('eggs fertilized');
  // The longer label stays inside the map's drawing.
  const fits = await page.evaluate(() => {
    const svg = document.querySelector('#recap-map svg') ?? document.querySelector('svg#recap-map');
    const label = [...(svg?.querySelectorAll('text') ?? [])].find((t) => /eggs fertilized/.test(t.textContent ?? ''));
    if (!svg || !label) return null;
    const a = svg.getBoundingClientRect();
    const b = label.getBoundingClientRect();
    return b.left >= a.left - 1 && b.right <= a.right + 1 && b.top >= a.top - 1 && b.bottom <= a.bottom + 1;
  });
  expect(fits).toBe(true);
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.screenshot({ path: `${SHOTS}/bughunt7-recap-male.png` });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.click('#recap-tab-line');
  await expect(page.locator('#lineage-score')).toContainText('against an average fish of its sex');
  await expect(page.locator('#lineage-score')).not.toContainText('average spawner');
  expect(errors).toEqual([]);
});
