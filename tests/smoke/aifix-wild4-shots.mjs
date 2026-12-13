// Shots for the fourth Wild playtest's fixes (docs/aiplay/fixes-wild4.md). Not part of the smoke suite.
// Usage: after a build, `PW_PORT=4350 node tests/smoke/aifix-wild4-shots.mjs [outDir]` (starts its own preview).
// Each scene sets its moment up through window.__hw under Playwright's fake clock, as the aiplay harness plays.
// ONLY=fork,upstream,... runs some; Q=low|medium|high sets the graphics (default medium); PREFIX names the files.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'docs/gallery';
const PORT = Number(process.env.PW_PORT ?? 4350);
const ONLY = process.env.ONLY?.split(',');
const PREFIX = process.env.PREFIX ?? 'aifix-wild4';
mkdirSync(OUT, { recursive: true });
const preview = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function page0(wild = true, sex = 'F', habitat = 'creek') {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(() => {
    // Seeded, so the build before and after found the same lineage and year (before-and-after shots).
    let seed = 20261213;
    Math.random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, guidance: false }));
    HTMLElement.prototype.requestPointerLock = function () {};
  });
  await page.clock.install();
  await page.goto(`http://localhost:${PORT}/?quality=${process.env.Q ?? 'medium'}`);
  await page.clock.runFor(2000);
  await page.click('#btn-new');
  await page.clock.runFor(300);
  if (wild) await page.getByRole('button', { name: /^Wild/ }).click();
  await page.click('[data-preset="quick"]');
  await page.click(`[data-habitat="${habitat}"]`);
  await page.click(`[aria-labelledby="setup-sex"] button:nth-child(${sex === 'F' ? 1 : 2})`);
  await page.click('#btn-setup-next');
  await page.clock.runFor(300);
  await page.click('#btn-accept-name');
  await page.clock.runFor(500);
  return page;
}
async function play(page) {
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.clock.runFor(800);
}
const shot = async (page, name) => {
  await page.screenshot({ path: `${OUT}/${PREFIX}-${name}.png` });
  const marks = await page.evaluate(() => [...document.querySelectorAll('#threats .threat span')].map((s) => s.textContent).join(' | '));
  const chip = await page.evaluate(() => [document.getElementById('hud-water')?.textContent ?? '', document.getElementById('hud-flow')?.textContent ?? ''].filter(Boolean).join(' / '));
  const cap = await page.evaluate(() => document.querySelector('#hud-captions .caption')?.textContent ?? '');
  console.log('shot', name, '| marks:', marks, '| chip:', chip, '| caption:', cap);
};
const want = (n) => !ONLY || ONLY.includes(n);

/** The return with no bears, lures or migrants. */
async function quietReturn(page) {
  await page.evaluate(() => window.__hw.app.debugJump(4));
  await play(page);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const b of w.live('bear')) b.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    for (const m of w.live('migrant')) m.alive = false;
  });
}

// 1. The fork with a clear scent: arriving on the wrong side, HOME round the near end of the divider; up the wrong
//    branch, "back out" below it and the tried branch marked "wrong branch · tried".
if (want('fork')) {
  const page = await page0(true, 'F');
  await quietReturn(page);
  const place = (x, side, yaw) =>
    page.evaluate(
      ([x, side, yaw]) => {
        const w = window.__hw.app.world;
        const s = w.stage;
        s.falls.passed = true;
        w.progress.imprint = 1;
        w.fish.z.homing = 1.5;
        for (const b of w.live('bear')) b.alive = false;
        w.body.pos = { x, y: -1.4, z: s.homeMouth + s.homeSide * side };
        w.body.vel = { x: 0, y: 0, z: 0 };
        w.body.yaw = yaw;
      },
      [x, side, yaw],
    );
  await place(164, -3, 0);
  for (let i = 0; i < 6; i++) {
    await place(164 + i * 0.4, -3, 0);
    await page.clock.runFor(250);
  }
  await shot(page, 'fork-round');
  // Up the wrong branch (tried), turned to come back down.
  await place(184, -3.5, 0);
  await page.clock.runFor(400);
  for (let i = 0; i < 6; i++) {
    await place(183 - i * 0.3, -3.5, Math.PI - 0.25);
    await page.clock.runFor(250);
  }
  await shot(page, 'fork-back');
  // Out again below the divider on the wrong side, turning toward home.
  for (let i = 0; i < 6; i++) {
    await place(171, -2.5, 0.3);
    await page.clock.runFor(250);
  }
  await shot(page, 'fork-tried');
  await page.close();
}

// 2. Turned round in the home river, and heading back out of its mouth.
if (want('upstream')) {
  const page = await page0(true, 'M');
  await quietReturn(page);
  for (let i = 0; i < 9; i++) {
    await page.evaluate(() => {
      const w = window.__hw.app.world;
      w.body.pos = { x: 128, y: -1.5, z: w.stage.homeMouth + 1 };
      w.body.yaw = Math.PI - 0.2;
    });
    await page.clock.runFor(250);
  }
  await shot(page, 'upstream-turned');
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.body.pos = { x: 106, y: -1.5, z: w.stage.homeMouth };
    w.body.yaw = Math.PI;
  });
  await page.keyboard.down('w');
  for (let i = 0; i < 20; i++) {
    await page.clock.runFor(200);
    if (await page.evaluate(() => (document.querySelector('#hud-captions .caption')?.textContent ?? '').includes('back down the home river'))) break;
  }
  await page.clock.runFor(400);
  await page.keyboard.up('w');
  await shot(page, 'leaving');
  await page.close();
}

// 3. The lake on low fat: the wait says resting deep and still costs least, and the chip by the rings.
if (want('lake')) {
  const page = await page0(true, 'M');
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.debugJumpTo(4);
    w.startStage(4, 3);
  });
  await play(page);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const L = w.stage.lake;
    L.entered = false;
    for (const b of w.live('bear')) b.alive = false;
    w.progress.fat = 0.14;
    w.body.pos = { x: L.layout.start + 40, y: -3, z: 0 };
    w.body.yaw = 0.3;
  });
  await page.keyboard.down('w');
  for (let i = 0; i < 100; i++) {
    await page.clock.runFor(200);
    if (await page.evaluate(() => /fat is low/i.test(document.querySelector('#hud-captions .caption')?.textContent ?? ''))) break;
  }
  await page.clock.runFor(600);
  await shot(page, 'lake-lowfat');
  // Resting deep and still: the chip says so.
  await page.keyboard.up('w');
  await page.keyboard.down('c');
  await page.clock.runFor(2500);
  await page.keyboard.up('c');
  await page.clock.runFor(3500);
  await shot(page, 'lake-resting');
  await page.close();
}

// 4. The plunge pool: "run from here" at its foot after a miss drops the fish up the pool; "leap here" from the foot.
if (want('falls')) {
  const page = await page0(true, 'M');
  await quietReturn(page);
  const at = (dx, yaw) =>
    page.evaluate(
      ([dx, yaw]) => {
        const w = window.__hw.app.world;
        const f = w.stage.falls;
        for (const b of w.live('bear')) b.alive = false;
        const z = w.stage.homeMouth + f.notchZ;
        w.body.pos = { x: 149 + dx, y: -1.4, z: z + (dx > 2 ? 1.5 : 0.4) };
        w.body.vel = { x: 0, y: 0, z: 0 };
        w.body.yaw = yaw;
      },
      [dx, yaw],
    );
  for (let i = 0; i < 6; i++) {
    await at(4.5, Math.PI - 0.5);
    await page.clock.runFor(250);
  }
  await shot(page, 'falls-run');
  for (let i = 0; i < 6; i++) {
    await at(0.6, 0);
    await page.clock.runFor(250);
  }
  await shot(page, 'falls-leap');
  // The high view over the pool (the playtester found it looked straight down at the bed).
  await page.keyboard.press('v');
  for (let i = 0; i < 6; i++) {
    await at(2.5, 0.15);
    await page.clock.runFor(250);
  }
  await shot(page, 'falls-high');
  await page.close();
}

// 5. The nets: at the mesh by the line, the TRACK pull goes to the gap the GAP ring shows.
if (want('nets')) {
  const page = await page0(true, 'F');
  await quietReturn(page);
  const info = await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage;
    const lines = w.live('netLine').map((n) => n.pos.x).sort((a, b) => a - b);
    const x = lines[0];
    const t = Math.min(1, Math.max(0, x / 90));
    const tz = s.trackStartZ + (s.homeMouth - s.trackStartZ) * t + s.trackBend * Math.sin(Math.PI * t);
    const gaps = w.live('netGap').filter((g) => Math.abs(g.pos.x - x) < 0.5).map((g) => g.pos.z).sort((a, b) => Math.abs(a - tz) - Math.abs(b - tz));
    return { x, tz, gaps, lines };
  });
  console.log('nets', JSON.stringify(info));
  // Beside the mesh nearer another gap than the track's.
  const other = info.gaps[1] ?? info.gaps[0];
  const z = other + (other > info.gaps[0] ? 4 : -4);
  for (let i = 0; i < 8; i++) {
    await page.evaluate(
      ([x, z]) => {
        const w = window.__hw.app.world;
        w.body.pos = { x: x - 3, y: -2, z };
        w.body.vel = { x: 0, y: 0, z: 0 };
        w.body.yaw = 0;
      },
      [info.x, z],
    );
    await page.clock.runFor(250);
  }
  await shot(page, 'nets-gap');
  await page.close();
}

// 6. The sculpin: in the open, "stone · hide" on the nearest big stone and the chip; against it, hidden.
if (want('sculpin')) {
  const page = await page0(true, 'F');
  await play(page);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.stage.threats.queue = ['sculpin'];
    w.stage.threats.active = null;
    w.progress.yolk = Math.min(w.progress.yolk, w.p.get('alevin.sculpinYolk'));
  });
  for (let i = 0; i < 400; i++) {
    await page.clock.runFor(100);
    if (await page.evaluate(() => window.__hw.app.world.live('sculpin').length > 0)) break;
  }
  await page.clock.runFor(1500);
  await shot(page, 'sculpin-open');
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const f = w.body.pos;
    const s = [...w.stage.threats.stones].sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - a.r - (Math.hypot(b.x - f.x, b.z - f.z) - b.r))[0];
    const d = Math.hypot(f.x - s.x, f.z - s.z) || 1;
    w.body.pos = { x: s.x + ((f.x - s.x) / d) * (s.r + 0.05), y: -1.55, z: s.z + ((f.z - s.z) / d) * (s.r + 0.05) };
    w.stage.height = 0;
  });
  await page.clock.runFor(1200);
  await shot(page, 'sculpin-hidden');
  await page.close();
}

await browser.close();
try {
  process.kill(-preview.pid);
} catch {}
