import { expect, test, type Page } from '@playwright/test';

/**
 * Lineage depth: the drawn family tree, records and score after two
 * generations, the Lineages page, and the extinction screen of a Wild line.
 */

const SHOTS = 'tests/smoke/screenshots';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** Play the current life to the spawn through the debug handle and wait for the offspring choice. */
async function playLife(page: Page): Promise<void> {
  for (let i = 0; i < 6; i++) {
    await page.click('#btn-play');
    await page.evaluate(() => window.__hw?.completeStage());
  }
  await expect(page.locator('#recap')).toBeVisible({ timeout: 45_000 });
  await page.click('#recap-tab-next');
  await expect(page.locator('[data-offspring="0"]')).toBeVisible();
}

test('two generations: the family tree, records and score render', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await playLife(page);
  await page.click('[data-offspring="1"]');
  await page.click('#btn-accept-name');
  await playLife(page);

  const tree = page.locator('#family-tree');
  await expect(tree.locator('li.gen')).toHaveCount(2);
  await expect(tree.locator('li.gen.spawned')).toHaveCount(2);
  // The first generation shows its unchosen offspring faintly, and the chosen one.
  await expect(tree.locator('li[data-gen="1"] .kid')).toHaveCount(3);
  await expect(page.locator('#lineage-score')).toContainText('Lineage score');
  await expect(page.locator('#records')).toContainText('2 generations');
  // The river's run: warm-up runs before the line, then one bar per generation.
  await expect(page.locator('#run-chart .run-bar')).toHaveCount(5);
  await expect(page.locator('#run-chart .run-bar.now')).toHaveCount(1);
  await page.click('#recap-tab-line');
  await page.setViewportSize({ width: 1280, height: 1600 });
  await page.screenshot({ path: `${SHOTS}/20-recap-lineage.png` });
  await page.setViewportSize({ width: 1280, height: 720 });

  // The Lineages page from the title screen.
  await page.evaluate(async () => {
    await window.__hw?.app.save();
  });
  await page.reload();
  await page.click('#btn-lineages');
  await expect(page.locator('#lineages')).toContainText('Hall of records');
  await expect(page.locator('#lineages [data-lineage]')).toHaveCount(1);
  await page.screenshot({ path: `${SHOTS}/21-lineages.png` });
  await page.click('[data-lineage="0"]');
  await expect(page.locator('#trait-chart svg')).toHaveCount(7);
  await expect(page.locator('#family-tree li.gen')).toHaveCount(2);
  // Nothing on the page is wider than the window.
  expect(await page.evaluate(() => document.getElementById('lineages')!.getBoundingClientRect().right <= window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1280, height: 1800 });
  await page.screenshot({ path: `${SHOTS}/23-lineage-detail.png` });
  await page.setViewportSize({ width: 1280, height: 720 });
  // Esc goes back one level: detail -> list -> title.
  await page.keyboard.press('Escape');
  await expect(page.locator('#lineages [data-lineage]')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('#btn-continue')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a Wild line dies out: the extinction screen, then a stray from this river', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await page.click('#btn-new');
  await page.click('text=Wild');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  // One generation spawns, so the line has a history to show.
  await playLife(page);
  await page.click('[data-offspring="0"]');
  await page.click('#btn-accept-name');
  // Then the whole brood dies: the fish and its siblings on Wild (lineage.siblings.wild; 2 since 2 Dec).
  // Each death lands in the same tick as Play, before a frame runs, so every sibling dies at the same
  // checkpoint time: each death must still be handled (it once was not, and the test hung in CI).
  const siblings = await page.evaluate(() => (window.__hw!.app as unknown as { params: { get(id: string): number } }).params.get('lineage.siblings.wild'));
  for (let i = 0; i <= siblings; i++) {
    await page.evaluate(() => {
      (document.getElementById('btn-play') as HTMLButtonElement).click();
      window.__hw?.app.world?.die('bear');
      window.__hw?.step(0);
    });
    // The death beat plays in wall time: wait for the sibling screen with the time a slow runner needs.
    if (i < siblings) {
      await expect(page.locator('#screen')).toContainText('A sibling carries on', { timeout: 30_000 });
      await page.click('#btn-accept-name', { timeout: 30_000 });
    }
  }
  const end = page.locator('#extinction');
  await expect(end).toBeVisible();
  await expect(end).toContainText('line ends');
  await expect(end.locator('#trait-chart svg')).toHaveCount(7);
  await expect(end.locator('#family-tree li.gen')).toHaveCount(2);
  await expect(end.locator('#family-tree li.gen.died')).toHaveCount(1);
  await expect(end.locator('#family-tree li[data-gen="2"] .mark')).toHaveCount(siblings);
  await expect(end.locator('#years li')).toHaveCount(2);
  await page.setViewportSize({ width: 1280, height: 2200 });
  await page.screenshot({ path: `${SHOTS}/22-extinction.png` });
  await page.setViewportSize({ width: 1280, height: 720 });

  // On Wild the stray is an adult in from the sea (lineage.strayAdult.wild), and the offer says so.
  await expect(end.locator('#stray-adult-offer')).toContainText('adult');
  await page.click('#btn-stray-line');
  await page.click('#btn-accept-name');
  await expect(page.locator('#btn-play')).toBeVisible();
  // Its first card is the return: nearing the coast, a stray new to this river, and a map that starts at sea.
  const card = page.locator('.stage-card');
  await expect(card).toContainText('Stage 5 of 6');
  await expect(card.locator('#card-place')).toContainText('nearing the coast');
  await expect(card.locator('#card-stray')).toContainText('born in another river');
  await expect(card.locator('#stage-map')).toHaveAttribute('data-joined', 'return');
  await expect(card.locator('.lm-total')).toContainText('Born in another river');
  await page.screenshot({ path: `${SHOTS}/23-stray-adult-card.png` });
  const fish = await page.evaluate(() => {
    const l = window.__hw?.app.lineage;
    return l ? { generation: l.current.generation, isStray: l.current.isStray, ancestor: l.ancestor?.name ?? null } : null;
  });
  expect(fish?.generation).toBe(1);
  expect(fish?.isStray).toBe(true);
  expect(fish?.ancestor).toBeTruthy();
  // The dead line is kept for the Lineages page.
  const archived = await page.evaluate(() => window.__hw?.app.archive.map((l) => l.extinct));
  expect(archived).toEqual([true]);

  // The stray adult plays from the coast: the return, then the grounds.
  await page.evaluate(() => (document.getElementById('btn-play') as HTMLButtonElement).click());
  await expect.poll(() => page.evaluate(() => window.__hw?.state()?.stage)).toBe('return');
  const x0 = await page.evaluate(() => window.__hw!.app.world!.body.pos.x);
  await page.evaluate(() => window.__hw?.step(120));
  expect(await page.evaluate(() => window.__hw!.app.world!.body.pos.x)).not.toBe(x0);
  await page.evaluate(() => window.__hw?.completeStage());
  // The grounds are new to it: its card does not say it hatched there.
  await expect(page.locator('#card-place')).toContainText('spawning');
  await expect(page.locator('#card-place')).not.toContainText('hatched');
  await page.click('#btn-play');
  await expect.poll(() => page.evaluate(() => window.__hw?.state()?.stage)).toBe('spawn');
  await page.evaluate(() => window.__hw?.completeStage());
  await expect(page.locator('#recap')).toBeVisible({ timeout: 45_000 });
  // The recap says it came in from the sea, its map starts at sea, and its tree node is marked as a stray adult.
  await expect(page.locator('#recap-stray')).toContainText('came in from the sea');
  await expect(page.locator('#recap-map')).toHaveAttribute('data-joined', 'return');
  await page.setViewportSize({ width: 1280, height: 1800 });
  await page.screenshot({ path: `${SHOTS}/24-stray-adult-recap.png` });
  await page.click('#recap-tab-line');
  await expect(page.locator('#family-tree .stray-adult-tag')).toHaveCount(1);
  await expect(page.locator('#family-tree .tree-note')).toContainText('stray adult');
  await page.screenshot({ path: `${SHOTS}/25-stray-adult-tree.png` });
  await page.setViewportSize({ width: 1280, height: 720 });
  expect(await page.evaluate(() => window.__hw?.app.lineage?.records[0]?.joined)).toBe('return');
  expect(errors).toEqual([]);
});
