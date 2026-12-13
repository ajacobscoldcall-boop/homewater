import { expect, test, type Page } from '@playwright/test';

/**
 * Owner decisions of 13 Dec (docs/owner13.md), in the real build:
 * 1. After a Wild line dies out, the player chooses the stray's sex (female first, then the last choice made).
 * 2. The new-lineage setup page starts on the last choices made on this browser (a first visit: Field guide).
 * 3. The spawning grounds bear warns for about 2 s on Wild.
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

const pressed = (page: Page, sel: string) => page.locator(sel).getAttribute('aria-pressed');

test('setup remembers the last choices on this browser; a first visit is Field guide', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  const diff = page.locator('[aria-labelledby="setup-difficulty"] button.choice');
  await expect(diff.nth(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#setup-summary')).toContainText('Field guide');
  await diff.nth(1).click();
  await page.click('[data-habitat="beach"]');
  await page.click('#btn-river-changing');
  await page.click('#btn-setup-back');
  await page.reload();
  await page.click('#btn-new');
  await expect(diff.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-habitat="beach"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#btn-river-changing')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#setup-summary')).toHaveText('Wild · quick start · female · lake beach · changing river');
  await page.screenshot({ path: `${SHOTS}/owner13-setup-remembered.png` });
  expect(errors).toEqual([]);
});

test('a Wild line dies out: the player chooses the stray’s sex, on the extinction screen and from the title', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = watchErrors(page);
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  await page.click('text=Wild');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  const siblings = await page.evaluate(() => (window.__hw!.app as unknown as { params: { get(id: string): number } }).params.get('lineage.siblings.wild'));
  for (let i = 0; i <= siblings; i++) {
    await page.evaluate(() => {
      (document.getElementById('btn-play') as HTMLButtonElement).click();
      window.__hw?.app.world?.die('bear');
      window.__hw?.step(0);
    });
    if (i < siblings) {
      await expect(page.locator('#screen')).toContainText('A sibling carries on', { timeout: 30_000 });
      await page.click('#btn-accept-name', { timeout: 30_000 });
    }
  }
  await expect(page.locator('#extinction')).toBeVisible({ timeout: 30_000 });
  await page.click('#btn-stray-line');
  // The naming screen offers the stray's sex, female the first time, named for screen readers.
  const group = page.locator('#stray-sex');
  await expect(group).toBeVisible();
  await expect(group).toHaveAttribute('role', 'group');
  await expect(page.locator('#stray-sex-label')).toHaveText("The stray's sex");
  await expect(page.getByRole('button', { name: 'Female stray', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Male stray', exact: true }).click();
  expect(await pressed(page, '#btn-stray-sex-male')).toBe('true');
  expect(await pressed(page, '#btn-stray-sex-female')).toBe('false');
  await page.screenshot({ path: `${SHOTS}/owner13-stray-sex.png` });

  // Leave without taking it: the extinct line is saved, and the title offers the stray, with the last choice kept.
  await page.reload();
  // Clicked through the DOM: a click right after a reload can wait on a navigation that never comes on a slow runner.
  await expect(page.locator('#btn-stray-title')).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => (document.getElementById('btn-stray-title') as HTMLButtonElement).click());
  await expect(page.locator('#btn-stray-sex-male')).toHaveAttribute('aria-pressed', 'true');
  // Keys alone: from Accept, Up reaches the choice and Enter picks it.
  await page.focus('#btn-accept-name');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  const picked = await page.evaluate(() => document.activeElement?.id);
  expect(['btn-stray-sex-male', 'btn-stray-sex-female']).toContain(picked);
  await page.click('#btn-stray-sex-male');
  await page.click('#btn-accept-name');
  await expect(page.locator('#btn-play')).toBeVisible();
  const fish = await page.evaluate(() => {
    const l = window.__hw!.app.lineage!;
    return { sex: l.current.sex, isStray: l.current.isStray, strayAdult: l.strayAdult, generation: l.generation };
  });
  expect(fish).toEqual({ sex: 'M', isStray: true, strayAdult: true, generation: 1 });
  await expect(page.locator('.stage-card #card-stray')).toContainText('born in another river');
  await page.screenshot({ path: `${SHOTS}/owner13-stray-male-card.png` });
  expect(errors).toEqual([]);
});

test('the Wild grounds bear warns for about 2 s, its mark saying burst now', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.resolve();
  });
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  await page.click('text=Wild');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.evaluate(() => window.__hw!.app.debugJump(5));
  await page.click('#btn-play');
  await expect.poll(() => page.evaluate(() => window.__hw!.state()?.mode), { timeout: 30_000 }).toBe('playing');
  // The bear is sent at her and the sim stepped from the test until it warns (a slow runner draws few frames).
  const start = await page.evaluate(() => {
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
    bear.timer = 0.05;
    for (let i = 0; i < 600 && bear.state !== 'warn'; i++) window.__hw!.step(1);
    const warned = bear.state === 'warn' ? bear.timer : null;
    // About 1.2 s in (0.8 s left), held there for the picture.
    const hold = () => {
      const b = w.live('bear')[0];
      if (b && b.state === 'warn') b.timer = 0.8;
    };
    hold();
    window.setInterval(hold, 5);
    return { warned, full: w.p.get('spawn.bearWarning') };
  });
  // The warning starts at 2.0 s (it was 1.6 s on Wild).
  expect(start.full).toBeCloseTo(2.0, 2);
  expect(start.warned).not.toBeNull();
  expect(start.warned!).toBeGreaterThan(1.9);
  // Its mark says burst now, its clock part run down.
  await expect(page.locator('.threat', { hasText: 'bear · burst now' }).first()).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/owner13-bear-warning.png` });
  expect(errors).toEqual([]);
});
