import { expect, test } from '@playwright/test';

/**
 * AI Wild playtest 7 (docs/aiplay/fixes-wild7.md), in the real build: a Wild female who laid and covered her eggs and
 * is then taken by a bear ends her life as a spawned life. The post-spawn sequence opens on the bear, the recap says
 * she spawned, the life is recorded, and no sibling is spent; the death screen never shows.
 */
test('a female taken by a bear after spawning: the bear card, then the recap, not the death screen', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.resolve();
    // Every end card as it appears: in tests the post-spawn cards run in fast mode, so on a slow browser a card can come
    // and go between two looks at the page.
    const w = window as unknown as { __cards: string[] };
    w.__cards = [];
    new MutationObserver((records) => {
      for (const r of records) for (const n of r.addedNodes) {
        if (!(n instanceof Element)) continue;
        for (const p of [n, ...n.querySelectorAll('[data-caption-id]')]) {
          if (p.closest('.end-card') && p.getAttribute('data-caption-id')) w.__cards.push(p.getAttribute('data-caption-id')!);
        }
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  await page.click('text=Wild');
  await page.locator('[aria-labelledby="setup-sex"] button.choice').nth(0).click();
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.evaluate(() => window.__hw!.app.debugJump(5));
  await page.click('#btn-play');
  const before = await page.evaluate(() => {
    const w = window.__hw!.app.world!;
    const s = w.stage as { spawned: boolean; dig: number; quality: number; burial: number; buriedAt?: number; bearTimer: number };
    s.spawned = true;
    s.dig = 1;
    s.quality = 0.8;
    s.burial = 1;
    s.buriedAt = w.stageTime;
    s.bearTimer = 1e9;
    const bear = w.live('bear')[0]!;
    bear.state = 'stalk';
    bear.value = 0;
    bear.timer = 0.2;
    return { siblings: w.siblingsLeft, records: window.__hw!.app.lineage!.records.length };
  });
  // She keeps still; the bear takes her.
  await expect.poll(() => page.evaluate(() => window.__hw!.app.world!.status), { timeout: 20_000 }).toBe('lifeComplete');
  const after = await page.evaluate(() => {
    const app = window.__hw!.app;
    return { cause: app.world!.afterSpawnDeath, siblings: app.world!.siblingsLeft, records: app.lineage!.records.length, spawned: app.lineage!.records.at(-1)!.spawned, detail: app.lineage!.records.at(-1)!.result?.detail };
  });
  expect(after.cause).toBe('bear');
  expect(after.siblings).toBe(before.siblings);
  expect(after.records).toBe(before.records + 1);
  expect(after.spawned).toBe(true);
  expect(after.detail).toContain('taken by a bear after spawning');
  // The post-spawn sequence's first card names the bear, over her eggs.
  await expect.poll(() => page.evaluate(() => (window as unknown as { __cards: string[] }).__cards), { timeout: 45_000 }).toContain('end.bearFemale');
  // Then the recap, which says she spawned; no death screen at any point.
  await expect(page.locator('#recap-outcome')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#recap-outcome')).toContainText('eggs laid');
  await expect(page.locator('#screen')).not.toContainText('A sibling carries on');
  await page.screenshot({ path: 'tests/smoke/screenshots/aifixWild7-recap.png' });
  expect(errors).toEqual([]);
});
