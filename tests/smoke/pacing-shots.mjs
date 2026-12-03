// Screenshots for the pacing stream: the ocean between encounters (a hunter's pass at the edge of sight, a passing
// school of other sockeye, seabirds on the surface overhead, nearer far schools), the lake wait on the return (fellow
// sockeye milling and colouring up, an evening, resting deep), and the fry's lake night (moonlit rim, rising plankton).
// Not part of the smoke suite. Usage: start `npx vite preview --port 4228` after a build, then
//   node tests/smoke/pacing-shots.mjs [outDir]
// Q=low|medium|high (default high).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/pacing';
const BASE = process.env.SHOTS_URL ?? `http://localhost:${process.env.PW_PORT ?? 4228}/?quality=${process.env.Q ?? 'high'}`;
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function start() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, guidance: false }));
  });
  await page.goto(BASE);
  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.waitForFunction(() => window.__hw.app.world, null, { timeout: 60000 });
  return page;
}

async function snap(page, name, info) {
  await page.waitForTimeout(250);
  writeFileSync(`${OUT}/${name}.png`, await page.screenshot());
  console.log('shot', name, JSON.stringify(await page.evaluate(info ?? (() => ({})))));
}

// ---------- the ocean ----------
{
  const page = await start();
  /** A season with the hunt held off (its pass still comes): fish held at a depth, facing +z. */
  async function season(marker, y, until) {
    await page.evaluate(
      ([marker, y]) => {
        const w = window.__hw.app.world;
        clearInterval(window.__hold);
        w.debugJumpTo(3);
        if (marker >= 2) {
          w.progress.isJack = false;
          w.progress.oceanYears = 2;
          w.progress.adultSize = 0.9;
          w.startStage(3, marker);
        }
        window.__hold = setInterval(() => {
          const s = w.stage;
          if (s.phase !== 'season') return;
          s.predatorSpawned = true;
          s.goneAt = 0;
          if (s.phaseTime > 20) s.phaseTime = 12;
          w.body.pos.x = 0;
          w.body.pos.y = y;
          w.body.pos.z = 0;
          w.body.vel = { x: 0, y: 0, z: 0 };
          w.body.yaw = Math.PI / 2;
          w.body.pitch = 0;
          w.body.energy = 1;
        }, 4);
      },
      [marker, y],
    );
    await page.waitForFunction(() => window.__hw.app.world.stage.phase === 'season', null, { timeout: 30000 });
    await page.waitForFunction(until, null, { timeout: 30000 });
  }
  const info = () => {
    const w = window.__hw.app.world;
    const pass = w.entities.find((e) => e.alive && e.state === 'pass');
    const f = w.body.pos;
    return { season: w.stage.plan[w.stage.index]?.season, pass: pass ? `${pass.kind} ${Math.hypot(pass.pos.x - f.x, pass.pos.z - f.z).toFixed(1)}u` : null, sockeye: w.live('sockeye').length };
  };
  // A seal's pass, high in the water, first summer along the coast.
  await season(0, -4, () => window.__hw.app.world.stage.phaseTime > 4.2);
  await snap(page, 'pacing-ocean-seal-pass', info);
  // A salmon shark's pass, deep, first winter.
  await season(2, -16, () => window.__hw.app.world.stage.phaseTime > 4.5);
  await snap(page, 'pacing-ocean-shark-pass', info);
  // Orcas passing by the rich food, a later spring.
  await season(3, -8, () => window.__hw.app.world.stage.phaseTime > 4.5);
  await snap(page, 'pacing-ocean-orca-pass', info);
  // A school of other sockeye crossing, and the far schools.
  await season(3, -8, () => {
    const w = window.__hw.app.world;
    const m = w.live('sockeye');
    if (!m.length) return false;
    const cx = m.reduce((a, e) => a + e.pos.x, 0) / m.length;
    return Math.abs(cx) < 6;
  });
  await snap(page, 'pacing-ocean-sockeye-school', info);
  // Near the surface: seabirds resting overhead.
  await season(3, -1.6, () => window.__hw.app.world.stage.phaseTime > 9);
  await page.evaluate(() => (window.__hw.app.world.body.pitch = 0.5));
  await snap(page, 'pacing-ocean-seabirds', info);
  await page.close();
}

// ---------- the lake wait ----------
{
  const page = await start();
  await page.evaluate(() => window.__hw.app.debugJump(4));
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  async function wait(ripe, rest, y) {
    await page.evaluate(
      ([ripe, rest, y]) => {
        const w = window.__hw.app.world;
        clearInterval(window.__hold);
        const lake = w.stage.lake;
        const lay = lake.layout;
        for (const b of w.live('bear')) b.alive = false;
        for (const l of w.live('lure')) l.alive = false;
        for (const m of w.live('migrant')) m.alive = false;
        w.stage.falls.passed = true;
        w.stage.falls.above = true;
        w.stage.upstream = 1;
        lake.entered = true;
        const x = lay.start + 34;
        // Fellow sockeye waiting near the home site's water.
        const home = lay.sites[lay.home];
        for (let i = 0; i < 10; i++) w.spawn('migrant', { x: x + 6 + (i % 5) * 2, y: -5.5 - (i % 3), z: (i - 5) * 1.4 }, { radius: 0.45, state: 'swim', value: 0.9 + (i % 3) * 0.08 });
        void home;
        window.__hold = setInterval(() => {
          lake.ripe = ripe;
          if (rest !== null) lake.rest = rest;
          w.body.pos = { x, y, z: 0 };
          w.body.vel = { x: 0, y: 0, z: 0 };
          w.body.yaw = 0;
          w.body.pitch = 0;
          w.progress.fat = 0.6;
        }, 4);
      },
      [ripe, rest, y],
    );
    await page.waitForTimeout(3500);
  }
  const info = () => {
    const w = window.__hw.app.world;
    const l = w.stage.lake;
    return { ripe: l.ripe.toFixed(2), rest: (l.rest ?? 0).toFixed(2), migrants: w.live('migrant').filter((m) => m.pos.x > l.layout.start).length };
  };
  await wait(0.08, null, -6.5);
  await snap(page, 'pacing-lake-wait-arrive', info);
  await wait(0.5, 1, -6.5);
  await snap(page, 'pacing-lake-wait-evening-resting', info);
  await wait(0.8, null, -6.5);
  await snap(page, 'pacing-lake-wait-colours', info);
  await page.close();
}

// ---------- the fry's lake night ----------
{
  const page = await start();
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.debugJumpTo(1);
    w.restore({ stageIndex: 1, marker: 2, progress: { ...w.progress, fryBites: 12, fryRichBites: 5 } });
  });
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.waitForTimeout(500);
  await page.keyboard.press('g');
  async function at(clock, pos) {
    await page.evaluate(
      ([clock, pos]) => {
        const w = window.__hw.app.world;
        clearInterval(window.__hold);
        window.__hold = setInterval(() => {
          const s = w.stage;
          s.clock = Math.floor(s.clock) + clock;
          s.clockEnd = 99;
          s.mergTimer = 99;
          for (const e of w.entities) if (e.kind === 'trout' && Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < 9) e.pos.x += 12;
          Object.assign(w.body.pos, pos);
          w.body.yaw = 0.3;
          w.body.pitch = 0;
          w.body.energy = 1;
        }, 4);
      },
      [clock, pos],
    );
    await page.waitForTimeout(2500);
  }
  await at(0.9, { x: 2, y: -2.5, z: 2 });
  await snap(page, 'pacing-fry-night', () => ({ tod: window.__hw.app.world.stage.clock % 1 }));
  await at(0.74, { x: 2, y: -2.5, z: 2 });
  await snap(page, 'pacing-fry-dusk', () => ({ tod: window.__hw.app.world.stage.clock % 1 }));
  await page.close();
}
await browser.close();
