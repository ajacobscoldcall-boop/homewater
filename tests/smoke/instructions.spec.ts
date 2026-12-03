import { expect, test, type Page } from '@playwright/test';

/**
 * Instructions that depend on the screen (docs/instructions.md): what a new
 * player sees when they do what a line says, in the real build and the
 * default chase camera. The sim side of each instruction is tested in
 * tests/unit/instructions/.
 */

const SHOTS = 'tests/smoke/screenshots';

type Hw = NonNullable<Window['__hw']>;
type AnyApp = Hw['app'] & { debugJump(i: number): void; world: any; renderer: any; mode: string };

async function start(page: Page, stage: number | null, opts: { difficulty?: 'wild' } = {}): Promise<string[]> {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  // No cinematic shots: they move the camera away from the play view these checks are about.
  await page.addInitScript(() => localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false })));
  await page.goto('./?debug=1');
  await page.click('#btn-new');
  if (opts.difficulty === 'wild') await page.click('[data-opt="difficulty:wild"]').catch(() => undefined);
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  if (stage !== null && stage > 0) await page.evaluate((i) => (window.__hw!.app as AnyApp).debugJump(i), stage);
  await page.click('#btn-play');
  await expect.poll(() => page.evaluate(() => (window.__hw!.app as AnyApp).mode)).toBe('playing');
  return errors;
}

/** Where the fish is on screen, and where a point a few lengths ahead of it is (0..1 screen coordinates). */
const fishOnScreen = (page: Page, ahead = 4) =>
  page.evaluate((ahead) => {
    const app = window.__hw!.app as AnyApp;
    const b = app.world.body;
    const r = app.renderer;
    const at = r.project(b.pos.x, b.pos.y, b.pos.z);
    const front = r.project(b.pos.x + Math.cos(b.yaw) * ahead, b.pos.y, b.pos.z + Math.sin(b.yaw) * ahead);
    return { x: at.x, y: at.y, ax: front.x, ay: front.y, yaw: b.yaw as number, behind: front.behind as boolean };
  }, ahead);

/** Mean brightness (0..255) of the top and bottom thirds of the screen. */
async function topAndBottom(page: Page): Promise<{ top: number; bottom: number }> {
  const png = (await page.screenshot()).toString('base64');
  return page.evaluate(async (data) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 36;
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0, 64, 36);
    const px = g.getImageData(0, 0, 64, 36).data;
    const band = (y0: number, y1: number) => {
      let s = 0;
      let n = 0;
      for (let y = y0; y < y1; y++)
        for (let x = 0; x < 64; x++) {
          const i = (y * 64 + x) * 4;
          s += (px[i]! + px[i + 1]! + px[i + 2]!) / 3;
          n++;
        }
      return s / n;
    };
    return { top: band(0, 12), bottom: band(24, 36) };
  }, png);
}

test('the steer keys turn the fish toward the side of the screen they name', async ({ page }) => {
  const errors = await start(page, 1);
  // Let the stage settle with the fish swimming straight.
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(800);
  for (const [key, sign] of [
    ['KeyD', 1],
    ['KeyA', -1],
  ] as const) {
    const before = await fishOnScreen(page);
    await page.keyboard.down(key);
    // Wait until the fish has turned a little, not a fixed time: under software GL a frame can take most of a second
    // (headed Firefox in CI), so a fixed wait may see no turn at all.
    await expect
      .poll(async () => Math.abs((await fishOnScreen(page)).yaw - before.yaw), { timeout: 10_000 })
      .toBeGreaterThan(0.12);
    const during = await fishOnScreen(page);
    await page.keyboard.up(key);
    // "Steer right" (D) swings where the fish is heading to the right of the screen, "left" (A) to the left.
    expect(Math.sign(during.ax - during.x - (before.ax - before.x))).toBe(sign);
    await page.waitForTimeout(900);
  }
  await page.keyboard.up('KeyW');
  expect(errors).toEqual([]);
});

test('"swim up" out of the gravel: rising moves the alevin up the screen', async ({ page }) => {
  const errors = await start(page, 0);
  // Skip to the end of the egg stage: hatched, the events over, the yolk nearly gone (the guide's last step).
  await page.evaluate(() => {
    const app = window.__hw!.app as AnyApp;
    const w = app.world;
    const s = w.stage;
    s.phase = 'alevin';
    s.flood = 'over';
    s.threats.queue = [];
    s.threats.active = null;
    w.progress.yolk = 0.1;
    app.stepSim(5);
  });
  await page.waitForTimeout(500);
  // The egg stage has a day and night cycle, so the top of the frame is only sometimes lighter: noted, not required.
  const light = await topAndBottom(page);
  test.info().annotations.push({ type: 'light', description: `top ${light.top.toFixed(0)}, bottom ${light.bottom.toFixed(0)}` });
  const before = await fishOnScreen(page, 0);
  await page.keyboard.down('Space');
  const now = () =>
    page.evaluate(() => {
      const app = window.__hw!.app as AnyApp;
      const w = app.world;
      if (w.stageId !== 'egg') return { left: true, y: 0 };
      const b = w.body;
      return { left: false, y: app.renderer.project(b.pos.x, b.pos.y, b.pos.z).y as number };
    });
  // Hold until it has gone (polled, up to 10 s: a slow runner draws few frames in a fixed 1.2 s).
  await expect.poll(async () => { const a = await now(); return a.left || a.y < before.y; }, { timeout: 10_000 }).toBe(true).catch(() => undefined);
  const after = await now();
  await page.keyboard.up('Space');
  await page.screenshot({ path: `${SHOTS}/60-instructions-egg-light.png` });
  // Either the alevin has already swum up out of the gravel, or it is higher on screen than before.
  if (!after.left) expect(after.y).toBeLessThan(before.y);
  expect(errors).toEqual([]);
});

test('a rebound key shows in the Field guide step and its controls picture', async ({ page }) => {
  // Plays the onboarding steps in real time; on a busy machine it can pass 2 minutes.
  test.setTimeout(240_000);
  await page.addInitScript(() => localStorage.setItem('homewater.controls', JSON.stringify({ v: 1, keys: { burst: ['KeyB'] } })));
  const errors = await start(page, 1);
  // The fry's onboarding: the burst step names the player's own key.
  await page.evaluate(() => {
    const app = window.__hw!.app as AnyApp;
    app.stepSim(10);
  });
  await expect(page.locator('#guide')).toBeVisible();
  // Do the first two steps by holding the keys they name until the fish is plainly turning, sinking or climbing, again
  // until the guide moves on, as a person would (fixed hold times failed on a loaded machine and in headed Firefox in
  // CI, where fewer frames run in the same wall time).
  const guideSays = async (re: RegExp) => re.test((await page.locator('#guide p').first().textContent()) ?? '');
  const body = () => page.evaluate(() => {
    const b = (window.__hw!.app as AnyApp).world.body;
    return { y: b.pos.y as number, yaw: b.yaw as number };
  });
  const holdUntil = async (key: string, moved: (from: { y: number; yaw: number }, now: { y: number; yaw: number }) => boolean) => {
    const from = await body();
    await page.keyboard.down(key);
    await expect.poll(async () => moved(from, await body()), { timeout: 15_000 }).toBe(true).catch(() => undefined);
    await page.keyboard.up(key);
  };
  const turned = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
  await page.keyboard.down('KeyW');
  for (let i = 0; i < 6 && !(await guideSays(/dive/i)); i++) {
    await holdUntil('KeyD', (f, n) => turned(f.yaw, n.yaw) > 0.9);
    await holdUntil('KeyA', (f, n) => turned(f.yaw, n.yaw) > 0.9);
  }
  await expect(page.locator('#guide p').first()).toContainText(/dive/i, { timeout: 5000 });
  for (let i = 0; i < 6 && !(await guideSays(/burst/i)); i++) {
    await holdUntil('KeyC', (f, n) => f.y - n.y > 1);
    await holdUntil('Space', (f, n) => n.y - f.y > 1);
  }
  await expect(page.locator('#guide p').first()).toContainText(/burst/i, { timeout: 5000 });
  await expect(page.locator('#guide p').first()).toContainText('(B)');
  await expect(page.locator('#guide .keycap[data-action="burst"]')).toHaveText('B');
  // The burst step is done once the guide moves on: to feeding, or (on a slow machine, where the fish swimming
  // through the earlier steps has already eaten enough) straight past it to keeping cover close.
  const pastBurst = /plankton|cover close/i;
  // Held until the guide moves on (a short tap can fall between two frames of a slow browser and never be seen).
  for (let i = 0; i < 4 && !(await guideSays(pastBurst)); i++) {
    await page.keyboard.down('KeyB');
    await expect.poll(() => guideSays(pastBurst), { timeout: 10_000 }).toBe(true).catch(() => undefined);
    await page.keyboard.up('KeyB');
  }
  await expect(page.locator('#guide p').first()).toContainText(pastBurst, { timeout: 5000 });
  await page.keyboard.up('KeyW');
  await page.screenshot({ path: `${SHOTS}/61-instructions-guide-keys.png` });
  expect(errors).toEqual([]);
});

test('How to play names the player\'s own keys', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('homewater.controls', JSON.stringify({ v: 1, keys: { burst: ['KeyB'], act: ['KeyF'] } })));
  await page.goto('./');
  await page.click('#btn-howto');
  const row = (action: string) => page.locator('#panel-howto tr', { hasText: action }).first().locator('kbd');
  await expect(row('Burst')).toHaveText('B');
  await expect(row('Act: dig')).toHaveText('F');
  await expect(row('Swim forward')).toHaveText('W');
  await expect(page.locator('#panel-howto')).toContainText('W crawls');
});

test('the falls: holding burst from the foot of the pool shows the leap ring and gets the fish over', async ({ page }) => {
  const errors = await start(page, 4);
  // Put the fish at the foot of the plunge pool below the low step, facing the falls, with no bears or lures about.
  await page.evaluate(() => {
    const app = window.__hw!.app as AnyApp;
    const w = app.world;
    const f = w.stage.falls;
    for (const e of w.entities) if (e.kind === 'bear' || e.kind === 'lure') e.alive = false;
    w.body.pos = { x: 149.8, y: -0.8, z: w.stage.homeMouth + f.notchZ };
    w.body.vel = { x: 0, y: 0, z: 0 };
    w.body.yaw = 0;
    w.body.pitch = 0;
    w.body.energy = 1;
    w.progress.fat = 0.8;
    app.stepSim(1);
  });
  // The guide's words: from the foot of the pool, hold burst just under the surface.
  await page.keyboard.down('ShiftLeft');
  await expect(page.locator('[data-vital="leap"]')).toBeVisible({ timeout: 3000 });
  await page.screenshot({ path: `${SHOTS}/62-instructions-leap-ring.png` });
  // Steps the sim from here with the key held, so a slow browser's frame rate (headed Firefox in CI) doesn't decide it.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const app = window.__hw!.app as AnyApp;
          if (!app.world.stage.falls.passed) app.stepSim(15);
          return app.world.stage.falls.passed as boolean;
        }),
      { timeout: 20000 },
    )
    .toBe(true);
  await page.keyboard.up('ShiftLeft');
  expect(errors).toEqual([]);
});

test('the magnetic track shows ahead of the fish on screen at the start of the return', async ({ page }) => {
  const errors = await start(page, 4);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1500);
  // Where the glows near the fish are on screen (in frame, in front of the camera, not under the guide). Under load
  // the first frames can come late, so wait for some to show.
  const inFrame = () =>
    page.evaluate(() => {
      const app = window.__hw!.app as AnyApp;
      const w = app.world;
      const b = w.body.pos;
      return w.entities
        .filter((e: any) => e.alive && e.kind === 'track' && Math.hypot(e.pos.x - b.x, e.pos.z - b.z) < 18)
        .map((m: any) => app.renderer.project(m.pos.x, m.pos.y, m.pos.z))
        .filter((s: any) => !s.behind && s.x > 0.03 && s.x < 0.97 && s.y > 0.03 && s.y < 0.97 && !(s.x < 0.33 && s.y < 0.27)) as { x: number; y: number }[];
    });
  await expect.poll(async () => (await inFrame()).length, { timeout: 8000 }).toBeGreaterThan(0);
  // Stop swimming before the picture: under load the fish (and the camera) moved on between reading where the glows
  // were and taking the screenshot, so the search missed them. The glows are read just before and just after the shot.
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(400);
  const before = await inFrame();
  // ...and that they are drawn: the brightest pixel near one of them stands out from the water (the surface used to paint over them).
  const png = (await page.screenshot({ path: `${SHOTS}/63-instructions-track.png` })).toString('base64');
  const marks = [...before, ...(await inFrame())];
  expect(marks.length).toBeGreaterThan(0);
  const glow = await page.evaluate(
    async ({ data, marks }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${data}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d')!;
      g.drawImage(img, 0, 0);
      const lum = (x: number, y: number) => {
        const p = g.getImageData(Math.round(x), Math.round(y), 1, 1).data;
        return (p[0]! + p[1]! + p[2]!) / 3;
      };
      let water = 0;
      for (let i = 0; i < 40; i++) water += lum(img.width * (0.4 + 0.5 * ((i * 7) % 40) / 40), img.height * (0.35 + 0.5 * ((i * 13) % 40) / 40));
      water /= 40;
      let best = 0;
      for (const m of marks)
        for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) best = Math.max(best, lum(m.x * img.width + dx, m.y * img.height + dy));
      return { water, best };
    },
    { data: png, marks },
  );
  expect(glow.best).toBeGreaterThan(glow.water + 20);
  expect(errors).toEqual([]);
});
