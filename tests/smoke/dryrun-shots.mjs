// Review screenshots of the "Running dry" challenge: the intro card, the creek at full and low water (the
// waterline, wet stone and exposed cobble), a stranded fish, the intake and its screen, the data center seen
// from below through Snell's window, the result screen, and a phone layout. Not part of the smoke suite.
// Usage: start `npx vite preview --port 4235 --strictPort` after a build, then
//   node tests/smoke/dryrun-shots.mjs [outDir]
// Q=low|medium|high (default high). PW_PORT overrides the port. ONLY=name,name takes just those shots.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/dryrun';
const PORT = process.env.PW_PORT ?? 4235;
const BASE = `http://localhost:${PORT}/?quality=${process.env.Q ?? 'high'}`;
const ONLY = process.env.ONLY?.split(',');
const want = (n) => !ONLY || ONLY.includes(n);
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function open(ctxOpts) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console', m.text()));
  await page.addInitScript(() => {
    localStorage.setItem('homewater.settings', JSON.stringify({ gore: 'documentary', volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
    Element.prototype.requestPointerLock = function () {};
  });
  await page.goto(BASE);
  await page.waitForSelector('#btn-challenge', { timeout: 60000 });
  return page;
}

async function snap(page, name) {
  await page.waitForTimeout(400);
  writeFileSync(`${OUT}/${name}.png`, await page.screenshot());
  const info = await page.evaluate(() => {
    const d = window.__hw.dry();
    const cap = [...document.querySelectorAll('.caption')].map((c) => c.textContent).join(' / ');
    return d ? `level ${d.level.toFixed(2)} ${d.phase} stranded ${d.stranded} | ${cap}` : cap;
  });
  console.log('shot', name, '|', info);
}

/** Put the fish somewhere at a level, facing a way, with the camera settled. */
async function place(page, { x, y, z, yaw, level, t, hold = true, pitch = 0 }) {
  await page.evaluate(({ x, y, z, yaw, level, t, hold, pitch }) => {
    const w = window.__hw.app.world;
    if (t !== undefined) w.stageTime = t;
    const s = w.stage.dry;
    if (level !== undefined) {
      // Hold the level by planning one long hold at it.
      s.cycles = s.cycles.map((c) => ({ ...c }));
      window.__level = level;
    }
    w.body.pos = { x, y, z };
    w.body.vel = { x: 0, y: 0, z: 0 };
    w.body.yaw = yaw;
    clearInterval(window.__hold);
    if (hold)
      window.__hold = setInterval(() => {
        w.body.pos = { x, y: Math.max(y, w.arena.floor(x, z) + 0.3), z };
        w.body.vel = { x: 0, y: 0, z: 0 };
        w.body.yaw = yaw;
        w.body.pitch = pitch;
        w.body.energy = 1;
        w.progress.fat = Math.max(0.6, w.progress.fat);
        if (window.__level !== undefined) {
          w.arena.surfaceY = window.__level;
          s.level = window.__level;
        }
      }, 16);
  }, { x, y, z, yaw, level, t, hold, pitch });
  await page.waitForTimeout(2500);
}

const page = await open({ viewport: { width: 1280, height: 720 } });
await page.click('#btn-challenge');
await page.waitForSelector('#dry-intro');
if (want('intro')) await snap(page, 'intro');
await page.click('#btn-dry-begin');
await page.waitForFunction(() => window.__hw.app.world?.challenge === 'dryRun');
await page.waitForTimeout(1500);
if (want('start')) await snap(page, 'start');

// Freeze the sim's own level and set it by hand (the sim step overwrites surfaceY: stop stepping by pausing time).
await page.evaluate(() => {
  const w = window.__hw.app.world;
  const step = w.stageDef.step;
  window.__origStep = step;
  // Keep the sim running but pin the level when asked.
  w.step = ((orig) => function (intent) {
    orig.call(this, intent);
    if (window.__level !== undefined) {
      this.arena.surfaceY = window.__level;
      this.stage.dry.level = window.__level;
    }
  })(w.step);
});

// The first riffle at full water, then low: waterline, wet band, exposed cobble.
const R1 = await page.evaluate(() => window.__dryReaches ?? null);
if (want('riffle-full')) {
  await place(page, { x: 49, y: -1.3, z: -0.6, yaw: 0, level: 0 });
  await snap(page, 'riffle-full');
}
if (want('riffle-low')) {
  await place(page, { x: 49, y: -1.6, z: -0.6, yaw: 0, level: 0 });
  await page.evaluate(() => (window.__level = -0.75));
  await page.waitForTimeout(1500);
  await snap(page, 'riffle-low');
}
if (want('stranded')) {
  // The schedule's first hold (the level pinned by hand would not reach the sim's step).
  await page.evaluate(() => (window.__level = undefined));
  await place(page, { x: 30, y: -0.3, z: 2.8, yaw: 0.3, t: 30 });
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.stage.dry.wetLine = 0;
    w.stage.dry.dryFor = 4;
  });
  await page.waitForTimeout(1800);
  await snap(page, 'stranded');
}
if (want('intake')) {
  await place(page, { x: 186, y: -1.8, z: -1.5, yaw: 1.2, level: -0.4 });
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const e = w.live('intake')[0];
    window.__intake = setInterval(() => (e.state = 'pump'), 16);
  });
  await page.waitForTimeout(800);
  await snap(page, 'intake');
}
if (want('datacenter')) {
  await page.evaluate(() => window.__hw.app.renderer.cycleView());
  await page.evaluate(() => window.__hw.app.renderer.cycleView());
  await place(page, { x: 187, y: -2.3, z: -3.2, yaw: 1.57, level: -0.2, pitch: 0.75 });
  await page.waitForTimeout(1500);
  await snap(page, 'datacenter');
  await page.evaluate(() => window.__hw.app.renderer.cycleView());
}
if (want('result')) {
  await page.evaluate(() => {
    clearInterval(window.__hold);
    clearInterval(window.__intake);
    window.__hw.completeStage();
  });
  await page.waitForSelector('#dry-result');
  await snap(page, 'result');
}
await page.context().close();

if (want('phone')) {
  const ph = await open({ ...devices['Pixel 7 landscape'] });
  await ph.click('#btn-challenge');
  await ph.waitForSelector('#dry-intro');
  await snap(ph, 'phone-intro');
  await ph.click('#btn-dry-begin');
  await ph.waitForTimeout(2500);
  await snap(ph, 'phone-play');
  await ph.evaluate(() => {
    const w = window.__hw.app.world;
    w.die('stranded');
    window.__hw.step(0);
  });
  await ph.waitForSelector('#dry-result');
  await snap(ph, 'phone-result');
  await ph.context().close();
}
await browser.close();
