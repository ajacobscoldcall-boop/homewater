import { expect, test } from '@playwright/test';

/**
 * Review 17 (docs/review17.md), in the real build: a Wild line's last fish (no siblings left) lays and covers her eggs
 * and is then taken by the grounds bear. Her line must not read as extinct and no stray is offered: the post-spawn
 * sequence opens on the bear, and a reload in the middle of it brings back Continue (the offspring), which opens the
 * choice with her life recorded once, and the next generation begins.
 */
test("a Wild line's last fish taken by a bear after spawning: not extinct, and a reload mid-sequence keeps her young", async ({ page }) => {
  test.setTimeout(150_000);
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
  await page.evaluate(() => {
    const w = window.__hw!.app.world!;
    // The last of the brood.
    w.siblingsLeft = 0;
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
  });
  await expect.poll(() => page.evaluate(() => window.__hw!.app.world!.status), { timeout: 20_000 }).toBe('lifeComplete');
  // The bear's card, not the extinction screen or a stray's offer.
  await expect.poll(() => page.evaluate(() => (window as unknown as { __cards: string[] }).__cards), { timeout: 45_000 }).toContain('end.bearFemale');
  await expect(page.locator('#screen')).not.toContainText('died out');
  await expect(page.locator('#screen')).not.toContainText('stray');
  const saved = await page.evaluate(() => ({ records: window.__hw!.app.lineage!.records.length, spawned: window.__hw!.app.lineage!.records.at(-1)!.spawned }));
  expect(saved).toEqual({ records: 1, spawned: true });

  // A reload in the middle of the post-spawn sequence.
  await page.reload();
  await expect(page.locator('#btn-continue')).toContainText('offspring', { timeout: 15_000 });
  await expect(page.locator('#screen')).not.toContainText('A stray from this river');
  await page.click('#btn-continue');
  await expect(page.locator('#recap')).toBeVisible({ timeout: 45_000 });
  expect(await page.evaluate(() => window.__hw!.app.lineage!.records.length)).toBe(1);
  await page.click('#recap-tab-next');
  await page.click('[data-offspring="0"]');
  await page.click('#btn-accept-name');
  await expect(page.locator('#btn-play')).toBeVisible();
  const after = await page.evaluate(() => ({
    records: window.__hw!.app.lineage!.records.length,
    generation: window.__hw!.app.lineage!.generation,
    stage: window.__hw!.state()?.stage,
    taken: window.__hw!.app.world!.afterSpawnDeath,
    extinct: window.__hw!.app.lineage!.extinct ?? false,
  }));
  expect(after).toEqual({ records: 1, generation: 2, stage: 'egg', taken: null, extinct: false });
  await page.screenshot({ path: 'tests/smoke/screenshots/review17-next-generation.png' });
  expect(errors).toEqual([]);
});

/**
 * The bear line on screen: it comes up with the warning at her (its short line, "Bear! Burst … now"), and once she is
 * out of the swipe's reach it leaves after its least time, instead of saying "burst now" while the bear eats.
 */
test('the grounds bear line shows with its warning at her and goes once she is out of reach', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.resolve();
  });
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  await page.click('text=Wild');
  await page.locator('[aria-labelledby="setup-sex"] button.choice').nth(0).click();
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.evaluate(() => window.__hw!.app.debugJump(5));
  await page.click('#btn-play');
  // Let the grounds' opening lines go by first (with lines waiting, a line on screen gives way early anyway).
  await page.evaluate(() => {
    const w = window.__hw!.app.world!;
    (w.stage as { bearTimer: number }).bearTimer = 1e9;
    const b = w.live('bear')[0]!;
    b.state = 'patrol';
  });
  type Q = { queue: { waiting: unknown[]; current: unknown } };
  await expect
    .poll(() => page.evaluate(() => { const q = (window.__hw!.app.messages as unknown as Q).queue; (window.__hw!.app.world!.stage as { bearTimer: number }).bearTimer = 1e9; return q.waiting.length + (q.current ? 1 : 0); }), { timeout: 60_000 })
    .toBe(0);
  await page.evaluate(() => {
    const w = window.__hw!.app.world!;
    const s = w.stage as { bearTimer: number };
    s.bearTimer = 1e9;
    const bear = w.live('bear')[0]!;
    bear.state = 'stalk';
    bear.value = 0;
    bear.timer = 0.2;
  });
  const line = page.locator('#hud-captions .caption[data-caption-id="spawn.bearAtYou"]:not(.fade)');
  await expect(line).toBeVisible({ timeout: 10_000 });
  // Measured in game time: a slow runner draws few frames a second, so wall time says nothing about the caption clock.
  const gameTime = () => page.evaluate(() => window.__hw!.app.world!.time);
  const shownAt = await gameTime();
  await expect(line).toContainText('Burst');
  // She is carried well out of its reach (as a burst away would take her).
  await page.evaluate(() => {
    const w = window.__hw!.app.world!;
    const bear = w.live('bear')[0]!;
    const home = bear.home ?? bear.pos;
    w.body.pos.x = home.x + (w.body.pos.x >= home.x ? 12 : -12);
  });
  await expect(line).toHaveCount(0, { timeout: 30_000 });
  // Left alone it would stay its full time (about 5.3 s for its length); withdrawn, it goes after its least 2.2 s.
  expect((await gameTime()) - shownAt).toBeLessThan(4.3);
  expect(await page.evaluate(() => window.__hw!.app.world!.status)).toBe('playing');
  expect(errors).toEqual([]);
});

/**
 * The new-lineage setup page now loads with its own file (to keep the title's file within its budget): from the title
 * and from the extinction screen's "New lineage" it still opens and starts a line.
 */
test("the setup page, loaded when wanted, opens from the extinction screen's New lineage", async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.click('#btn-new');
  await page.click('text=Wild');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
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
  await page.click('#btn-new-lineage');
  await expect(page.locator('#btn-setup-next')).toBeVisible({ timeout: 15_000 });
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await expect(page.locator('#btn-play')).toBeVisible();
  expect(await page.evaluate(() => window.__hw!.app.lineage!.generation)).toBe(1);
  expect(errors).toEqual([]);
});
