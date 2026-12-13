import { expect, test } from '@playwright/test';

/**
 * Bug hunt 4 (docs/bughunt4.md): in the real build, the ocean map stays clear of the
 * Field guide box, and a sibling resumed in the lake gets a stage card that says so.
 */
test('the ocean map clears the guide, and a sibling in the lake is told where it is', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  // A guided Field guide first life: on to the ocean.
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => document.getElementById('btn-play')?.click());
    await page.evaluate(() => window.__hw?.completeStage());
  }
  await page.evaluate(() => document.getElementById('btn-play')?.click());
  await page.evaluate(() => window.__hw?.step(60));
  await expect(page.locator('#guide')).toBeVisible();
  // A season's time skip shows the map.
  await page.evaluate(() => {
    const s = window.__hw!.app.world!.stage as Record<string, unknown>;
    Object.assign(s, { phase: 'skip', skipLeft: 3, revealNext: false });
    window.__hw!.step(10);
  });
  await expect(page.locator('#hud-oceanmap')).not.toHaveAttribute('hidden', '');
  // Both boxes are laid out a frame or two after the skip begins; on a slow machine wait for them rather than read once.
  const boxes = () => Promise.all([page.locator('#hud-oceanmap').boundingBox(), page.locator('#guide').boundingBox()]);
  await expect.poll(async () => (await boxes()).every((b) => b && b.width > 0)).toBe(true);
  const [map, guide] = await boxes();
  expect(map && guide).toBeTruthy();
  const overlap = map!.x < guide!.x + guide!.width && guide!.x < map!.x + map!.width && map!.y < guide!.y + guide!.height && guide!.y < map!.y + map!.height;
  expect(overlap).toBe(false);

  // On to the return; the fish dies after reaching the lake, and a sibling takes over there.
  await page.evaluate(() => window.__hw?.completeStage());
  await page.evaluate(() => document.getElementById('btn-play')?.click());
  await page.evaluate(() => {
    const w = window.__hw!.app.world!;
    w.checkpoint = { stageIndex: 4, marker: 3, progress: { ...w.progress } };
    w.die('exhaustion');
    window.__hw!.step(0);
  });
  // The death beat plays in wall time and the screens fade over each other: wait for the sibling screen first, with
  // the time the other tests allow on a slow runner (life.spec, playlog.spec).
  await expect(page.locator('#screen')).toContainText('A sibling carries on', { timeout: 30_000 });
  // Past the egg the game may hold pointer lock, which takes Playwright's mouse clicks (CLAUDE.md: click through the
  // DOM there); the button must be there and enabled first.
  await expect(page.locator('#btn-accept-name')).toBeEnabled();
  await page.evaluate(() => document.getElementById('btn-accept-name')?.click());
  await expect(page.locator('#card-place')).toContainText('into the lake');
  await page.evaluate(() => document.getElementById('btn-play')?.click());
  await page.evaluate(() => window.__hw?.step(60 * 4));
  const s = await page.evaluate(() => ({ x: window.__hw!.app.world!.body.pos.x, status: window.__hw!.app.world!.status }));
  expect(s.status).toBe('playing');
  expect(s.x).toBeGreaterThan(251);
  expect(errors).toEqual([]);
});
