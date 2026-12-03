import { expect, test, type Page } from '@playwright/test';

/**
 * Boots the built game in a real browser, plays a whole life through the
 * debug handle, picks an offspring, and checks generation 2 starts.
 * Fails on any console error. Saves a screenshot of every stage.
 */

const SHOTS = 'tests/smoke/screenshots';

async function state(page: Page): Promise<Record<string, unknown> | null> {
  return page.evaluate(() => window.__hw?.state() ?? null);
}

test('a whole life, then the next generation', async ({ page }) => {
  // A whole life in real time: on a busy machine (or a slow CI runner) it can pass 2 minutes; Firefox and WebKit get 5.
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('./');
  await expect(page.locator('#btn-new')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/00-title.png` });

  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  await page.click('#btn-setup-next');
  await expect(page.locator('#suggested-name')).toBeVisible();
  await page.click('#btn-reroll');
  await page.click('#btn-accept-name');

  const stages = ['egg', 'fry', 'smolt', 'ocean', 'return', 'spawn'];
  for (const [i, stage] of stages.entries()) {
    await expect(page.locator('#btn-play')).toBeVisible();
    await page.click('#btn-play');
    // Let the world run for a moment so the scene renders with movement.
    await page.evaluate(() => window.__hw?.step(90));
    await page.waitForTimeout(400);
    const s = await state(page);
    expect(s?.stage).toBe(stage);
    await page.screenshot({ path: `${SHOTS}/${String(i + 1).padStart(2, '0')}-${stage}.png` });
    await page.evaluate(() => window.__hw?.completeStage());
  }

  // End-of-life sequence, recap and offspring choice.
  // The recap opens on Your life (the route map), in pages; the choice is the last page.
  await expect(page.locator('#recap-map')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#recap-map')).toHaveAttribute('data-state', 'spawned');
  await expect(page.locator('#family-tree')).toContainText('spawned');
  await page.screenshot({ path: `${SHOTS}/07-recap-life.png` });
  // Keyboard: the arrow keys move between the pages.
  await page.focus('#recap-tab-life');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#recap-tab-river')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#recap-bet-hedging')).toBeVisible();
  await page.keyboard.press('End');
  await expect(page.locator('[data-offspring="0"]')).toBeVisible();
  await expect(page.locator('.kid-card .trait-bars').first()).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/07-offspring.png` });
  await page.click('[data-offspring="0"]');
  await page.click('#btn-accept-name');
  await expect(page.locator('#btn-play')).toBeVisible();
  const s2 = await state(page);
  expect((s2?.fish as { generation: number }).generation).toBe(2);

  expect(errors).toEqual([]);
});

test('a death hands over to a sibling, and the save survives a reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.click('#btn-new');
  await page.click('[data-preset="jack"]');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.click('#btn-play');
  // An alevin that never reacts dies (washed out, smothered, or exhausted if the flow stayed kind). A first
  // life's egg stage runs about two minutes and its threats come in turn, so give it all of them; the death
  // beat before the sibling screen runs in real time.
  await page.evaluate(() => {
    for (let i = 0; i < 60 * 240 && window.__hw?.state()?.status === 'playing'; i += 600) window.__hw?.step(600);
  });
  await expect(page.locator('#screen')).toContainText('A sibling carries on', { timeout: 30_000 });
  await page.click('#btn-accept-name');
  await expect(page.locator('#btn-play')).toBeVisible();
  const s = await state(page);
  expect(s?.siblingsLeft).toBe(4);
  expect((s?.fish as { lockedJack: boolean }).lockedJack).toBe(true);

  // Make sure the save has finished writing before reloading.
  await page.evaluate(async () => {
    await window.__hw?.app.save();
  });
  await page.reload();
  await expect(page.locator('#btn-continue')).toBeVisible();
  await page.click('#btn-continue');
  await expect(page.locator('#btn-play')).toBeVisible();
  const r = await state(page);
  expect(r?.siblingsLeft).toBe(4);
  expect(errors).toEqual([]);
});

test('sound settings: mute with M and the pause menu, and they persist', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  const mute = page.locator('[data-sound-mute]');
  await page.click('#btn-settings');
  await page.click('#tab-audio');
  await expect(mute).toHaveAttribute('aria-pressed', 'false');
  await page.click('#btn-settings-back');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.click('#btn-play');
  // Play a few seconds of the egg stage with sound running (if this browser has any).
  await page.evaluate(() => window.__hw?.step(120));
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await expect(page.locator('#screen')).toContainText('Paused');
  await page.click('#btn-pause-settings');
  await page.click('#tab-audio');
  await page.keyboard.press('KeyM');
  await expect(mute).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await page.click('#btn-settings');
  await page.click('#tab-audio');
  await expect(page.locator('[data-sound-mute]')).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('a reload at the offspring choice reopens the choice, not the parent', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  for (let i = 0; i < 6; i++) {
    await page.click('#btn-play');
    await page.evaluate(() => window.__hw?.completeStage());
  }
  await expect(page.locator('#recap')).toBeVisible({ timeout: 15_000 });
  await page.evaluate(async () => {
    await window.__hw?.app.save();
  });
  await page.reload();
  await expect(page.locator('#btn-continue')).toContainText('offspring');
  await page.click('#btn-continue');
  await expect(page.locator('[data-offspring="0"]')).toBeVisible();
  await page.click('[data-offspring="0"]');
  await page.click('#btn-accept-name');
  await expect(page.locator('#btn-play')).toBeVisible();
  const s = await state(page);
  expect((s?.fish as { generation: number }).generation).toBe(2);
  expect(errors).toEqual([]);
});

test('a reload on the death screen keeps the death: the same screen comes back', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.click('#btn-new');
  await page.click('[data-preset="jack"]');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.click('#btn-play');
  // An alevin that never reacts dies; reload on the death screen, before naming a sibling.
  // (A first life's egg stage is about two minutes now: the flood comes after the pocket and the sculpin.)
  await page.evaluate(() => window.__hw?.step(60 * 200));
  await expect(page.locator('#screen')).toContainText('A sibling carries on');
  await page.evaluate(async () => {
    await window.__hw?.app.save();
  });
  await page.reload();
  await page.click('#btn-continue');
  await expect(page.locator('#screen')).toContainText('A sibling carries on');
  await page.click('#btn-accept-name');
  await expect(page.locator('#btn-play')).toBeVisible();
  const s = await state(page);
  expect(s?.siblingsLeft).toBe(4);
  expect(errors).toEqual([]);
});
