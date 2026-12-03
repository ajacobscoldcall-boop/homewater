import { expect, test, type Page } from '@playwright/test';

/**
 * "Running dry": started from the title, won through `window.__hw`, lost once (stranded), the result screen
 * and Try again; the best result is kept in localStorage (not the save), the lineage's save is untouched, and
 * the pause menu quits to the title without saving.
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

test('Running dry: win, lose, result screen, try again, quit', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await page.click('#btn-challenge');
  await expect(page.locator('#dry-intro')).toBeVisible();
  await expect(page.locator('#dry-intro h2')).toHaveText('Running dry');
  // Choose Wild, then Field guide again: the choice is a pressed button.
  await page.click('#dry-wild');
  await expect(page.locator('#dry-wild')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#dry-fieldGuide');
  await page.click('#btn-dry-begin');
  await page.waitForFunction(() => window.__hw?.app.world?.challenge === 'dryRun' && window.__hw.app.mode === 'playing');

  // The water ring and a few seconds of play: the level moves with the sim and the surface follows it.
  await expect(page.locator('#hud-vitals')).toContainText('water');
  await page.evaluate(() => window.__hw?.step(60 * 40));
  const lvl = await page.evaluate(() => ({ dry: window.__hw!.dry()!.level, surface: window.__hw!.app.world!.arena.surfaceY }));
  expect(lvl.surface).toBeCloseTo(lvl.dry, 5);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/40-dryrun-play.png` });

  // Win.
  await page.evaluate(() => window.__hw?.completeStage());
  await expect(page.locator('#dry-result')).toBeVisible();
  await expect(page.locator('#dry-result-title')).toHaveText('Up the creek');
  await expect(page.locator('#dry-stats')).toContainText('Close calls');
  await expect(page.locator('#dry-stats')).toContainText('Times stranded');
  await expect(page.locator('#dry-best')).toContainText('new best');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('homewater.challenges') ?? '{}'));
  expect(stored.dryRun.fieldGuide.won).toBe(true);
  await page.screenshot({ path: `${SHOTS}/41-dryrun-result.png` });

  // Try again, then lose: stranded on a riffle while the pumps draw.
  await page.click('#btn-dry-again');
  await page.waitForFunction(() => window.__hw?.app.world?.challenge === 'dryRun' && window.__hw.app.world.status === 'playing' && window.__hw.app.mode === 'playing');
  await page.evaluate(() => {
    const w = window.__hw!.app.world!;
    // Into the first draw's hold, on the first riffle's shallow shoulder.
    for (let t = 0; t < 300; t += 0.1) {
      w.stageTime = t;
      window.__hw!.step(1);
      if (window.__hw!.dry()!.phase === 'hold') break;
    }
    w.body.pos = { x: 30, y: -0.3, z: 3.5 };
    window.__hw!.step(60 * 40);
  });
  await expect(page.locator('#dry-result')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('#dry-result-title')).toHaveText('Stranded');
  await expect(page.locator('#dry-stats')).toContainText('How far up');
  // The win stays the best.
  await expect(page.locator('#dry-best')).toContainText('Best: up the creek');

  // Two tries that end on the same tick both reach their result screen (review: the second was never handled).
  for (let i = 0; i < 2; i++) {
    await page.click('#btn-dry-again');
    await page.waitForFunction(() => window.__hw?.app.world?.status === 'playing' && window.__hw.app.mode === 'playing');
    await page.evaluate(() => window.__hw?.completeStage());
    await expect(page.locator('#dry-result-title')).toHaveText('Up the creek', { timeout: 10_000 });
  }

  // Try again, pause, quit to the title: no lineage save is written by the challenge.
  await page.click('#btn-dry-again');
  await page.waitForFunction(() => window.__hw?.app.mode === 'playing');
  await page.keyboard.press('Escape');
  await expect(page.locator('#btn-quit')).toHaveText('Quit to title');
  await page.click('#btn-quit');
  // The pause menu goes at once, before the title has read the save (Resume must not be clickable meanwhile).
  await expect(page.locator('#btn-quit')).toHaveCount(0, { timeout: 500 });
  await expect(page.locator('#title')).toBeVisible();
  const save = await page.evaluate(() => localStorage.getItem('homewater.save'));
  expect(save).toBeNull();
  expect(errors).toEqual([]);
});

test('Running dry: lines a player follows reach the screen, with the keys pressed (instruction audit)', async ({ page }) => {
  const errors = watchErrors(page);
  // Pointer lock swallows Playwright's mouse; not needed here.
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = async () => {};
  });
  await page.goto('./');
  await page.click('#btn-challenge');
  await page.click('#dry-fieldGuide');
  await page.click('#btn-dry-begin');
  await page.waitForFunction(() => window.__hw?.app.world?.challenge === 'dryRun' && window.__hw.app.mode === 'playing');

  // Approaching the intake pool on Field guide: the guide line names the sides the way the steer keys do. Checked
  // first, at full water: after the hold below, a slow browser's real-time frames can leave the fish stranded and dead.
  await page.evaluate(() => {
    const w = window.__hw!.app.world!;
    const start = { ...w.body.pos };
    w.body.pos = { x: 164, y: -1, z: -1.5 };
    window.__hw!.step(10);
    // Back to the start for the next check.
    w.body.pos = start;
    w.body.vel = { x: 0, y: 0, z: 0 };
  });
  // On screen or past (the log), or still waiting its turn in the caption queue: a slow browser's caption clock runs
  // behind the wall clock, so the line can still be queued behind the opening line when this looks.
  const intakeLine = () =>
    page.evaluate(() => {
      const m = window.__hw!.app.messages as unknown as {
        log: { id: string; text: string }[];
        queue: { current: { id: string; text: string } | null; waiting: { id: string; text: string }[] };
      };
      const all = [...m.log, ...(m.queue.current ? [m.queue.current] : []), ...m.queue.waiting];
      return all.find((l) => l.id === 'dry.guide.intake')?.text ?? '';
    });
  await expect.poll(intakeLine, { timeout: 15_000 }).not.toBe('');
  const guide = await intakeLine();
  expect(guide).toContain('on your right as you swim up');
  expect(guide).toContain('keep to the left of the pool');

  // Into a hold low enough to close the first riffle, at the head of the first pool: holding W, the fish is stopped
  // there and told why ("dry.closed").
  const found = await page.evaluate(() => {
    const w = window.__hw!.app.world!;
    for (let t = 0; t < 900; t += 0.1) {
      w.stageTime = t;
      window.__hw!.step(1);
      const d = window.__hw!.dry()!;
      if (d.phase === 'hold' && d.phaseT < 0.2 && d.level < -0.6) {
        w.body.pos = { x: 16, y: -1.5, z: 0 };
        w.body.vel = { x: 0, y: 0, z: 0 };
        w.body.yaw = 0;
        return true;
      }
    }
    return false;
  });
  expect(found).toBe(true);
  // The jump through time queued every line on the way; clear them, as a stage card would.
  await page.evaluate(() => window.__hw!.app.messages.clearCaptions());
  await page.keyboard.down('KeyW');
  for (let i = 0; i < 6; i++) await page.evaluate(() => window.__hw?.step(30));
  await expect(page.locator('#hud-captions')).toContainText('Too shallow to pass');
  await page.keyboard.up('KeyW');
  const x = await page.evaluate(() => window.__hw!.app.world!.body.pos.x);
  expect(x).toBeLessThan(30);
  await page.screenshot({ path: `${SHOTS}/42-dryrun-closed.png` });

  expect(errors).toEqual([]);
});
