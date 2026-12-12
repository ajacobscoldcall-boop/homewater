// Before-and-after screenshots for the AI first-timer fixes in the lake, the smolt run and at sea
// (docs/aiplay/fixes-lake-sea.md): plankton against the home-water plume, deep food by day, the dive camera, the
// merganser's depth chip and its look at the lens, spring's drifting specks, the smolt outlet's char line, the
// estuary's letterbox shot, and at sea the two food patches, a hunter's pass and the map.
// Not part of the smoke suite. Usage: start `npx vite preview --port 4341` after a build (or `--outDir` a saved
// build for the "before" shots), then
//   PW_PORT=4341 PREFIX=after node tests/smoke/aifix-lake-sea-shots.mjs [outDir]
// Q=low|medium|high (default low, the AI playtest's setting). ONLY=<comma list of scene names> runs some; the
// estuary's letterbox shot needs cinematics on, so run it alone (ONLY=estuary).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix';
const Q = process.env.Q ?? 'low';
const PREFIX = process.env.PREFIX ?? 'after';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const BASE = `http://localhost:${process.env.PW_PORT ?? 4341}/?quality=${Q}`;
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.addInitScript((cine) => {
  localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
  localStorage.setItem('homewater.access', JSON.stringify({ cinematics: cine }));
  // Keyboard steering, as the harness plays: no pointer lock.
  Element.prototype.requestPointerLock = function () {};
}, !!ONLY?.has('estuary'));
await page.goto(BASE);
await page.click('#btn-new');
await page.click('[data-preset="quick"]');
await page.click('#btn-setup-next');
await page.click('#btn-accept-name');
if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
await page.waitForFunction(() => window.__hw.app.world, null, { timeout: 60000 });

async function snap(name, info = '') {
  await page.waitForTimeout(250);
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  const hud = await page.evaluate(() => ['hud-water', 'hud-objective', 'guide', 'threats', 'hud-oceanmap', 'hud-captions'].map((id) => {
    const el = document.getElementById(id);
    return el && !el.hidden && el.innerText ? `${id}: ${el.innerText.replace(/\s+/g, ' ').slice(0, 140)}` : '';
  }).filter(Boolean).join(' | '));
  console.log('shot', `${PREFIX}-${name}`, info, '|', hud);
}

const want = (name) => !ONLY || ONLY.has(name);

/** Into the fry stage at a moment: `lesson` (the first life's weed edge) or `summer`, `decide`. */
async function lake(moment) {
  await page.evaluate((moment) => {
    clearInterval(window.__hold);
    const w = window.__hw.app.world;
    if (w.stageId !== 'fry') w.debugJumpTo(1);
    const s = w.stage;
    if (moment === 'summer' && s.phase !== 'summer') {
      s.phase = 'skip';
      s.next = 'summer';
      s.skipLeft = 0.01;
    }
    if (moment === 'decide' && s.phase !== 'decide') {
      s.phase = 'skip';
      s.next = 'decide';
      s.skipLeft = 0.01;
    }
  }, moment);
  await page.waitForFunction((m) => window.__hw.app.world.stage.phase === m, moment, { timeout: 20000 });
}

/** Pin the fry: place, heading, pitch, time of day (summer), and an optional merganser state relative to it. */
async function hold({ pos, yaw = 0, pitch = 0, clock = null, bird = null, guideStep = null, noChar = true }) {
  await page.evaluate(
    ([pos, yaw, pitch, clock, bird, guideStep, noChar]) => {
      const app = window.__hw.app;
      const w = app.world;
      clearInterval(window.__hold);
      for (const e of w.entities) if (e.kind === 'merganser') e.alive = false;
      let m = null;
      if (bird) m = w.spawn('merganser', { x: pos.x + bird.dx, y: 0, z: pos.z + bird.dz }, { radius: 0.6, state: bird.state, timer: 99 });
      if (guideStep !== null) {
        const g = app.messages.guide;
        g.state.index = guideStep;
      }
      window.__hold = setInterval(() => {
        const s = w.stage;
        if (clock !== null) {
          s.clock = Math.floor(s.clock) + clock;
          s.clockEnd = 99;
        }
        s.mergTimer = 99;
        if (noChar) for (const e of w.entities) if (e.kind === 'trout') e.pos.x = 28;
        Object.assign(w.body.pos, pos);
        w.body.yaw = yaw;
        w.body.pitch = pitch;
        // Moving the way it is pointed, as a fish swimming on would (the camera follows the way it travels).
        const sp = pitch === 0 ? 0 : 1.6;
        w.body.vel = { x: Math.cos(yaw) * Math.cos(pitch) * sp, y: Math.sin(pitch) * sp, z: Math.sin(yaw) * Math.cos(pitch) * sp };
        w.body.energy = 1;
        if (m) {
          m.alive = true;
          m.timer = 99;
          m.pos.x = pos.x + bird.dx;
          m.pos.z = pos.z + bird.dz;
          m.pos.y = bird.state === 'warn' ? 0 : pos.y + 1.2;
          m.vel = { x: -1, y: 0, z: 0.2 };
        }
      }, 4);
    },
    [pos, yaw, pitch, clock, bird, guideStep, noChar],
  );
  await page.waitForTimeout(2400);
}

// ---------- The lake ----------
if (want('lake-feed')) {
  await lake('lesson');
  // The guide's feeding step, looking out from the weeds toward the patch past the edge, with the plume beside it.
  await hold({ pos: { x: -22.5, y: -3, z: 0.5 }, yaw: 0.05, guideStep: 3 });
  await snap('lake-feed', 'lesson, feeding step');
  await hold({ pos: { x: -17.5, y: -3.6, z: -1.5 }, yaw: 0.6, guideStep: 3 });
  await snap('lake-feed-near', 'lesson, among the swarms');
}
if (want('lake-day')) {
  await lake('summer');
  await hold({ pos: { x: 0, y: -6.8, z: 0 }, yaw: 0.3, clock: 0.32, guideStep: 5 });
  await snap('lake-day-deep', 'summer day, deep');
  await hold({ pos: { x: 4, y: -2.2, z: 2 }, yaw: 0.3, clock: 0.64, guideStep: 5 });
  await snap('lake-dusk', 'dusk feeding');
}
if (want('lake-dive')) {
  await lake('summer');
  await hold({ pos: { x: -4, y: -4, z: 0 }, yaw: 0.2, pitch: -1.1, clock: 0.32 });
  await snap('lake-dive-camera', 'diving, pitch -1.1');
  await hold({ pos: { x: -4, y: -6, z: 0 }, yaw: 0.2, pitch: 1.1, clock: 0.32 });
  await snap('lake-rise-camera', 'rising, pitch 1.1');
}
if (want('lake-bird')) {
  await lake('summer');
  await hold({ pos: { x: -2, y: -2.2, z: 0 }, yaw: 0, clock: 0.32, bird: { state: 'warn', dx: 5, dz: 1 } });
  await snap('lake-bird-open', 'merganser warning, fry high over deep water');
  await hold({ pos: { x: -24, y: -2.5, z: 3 }, yaw: 0, clock: 0.32, bird: { state: 'warn', dx: 4, dz: 1 } });
  await snap('lake-bird-shelf', 'merganser warning, fry over the weed shelf');
  await hold({ pos: { x: -2, y: -7, z: 0 }, yaw: 0, clock: 0.32, bird: { state: 'warn', dx: 2, dz: 1 } });
  await snap('lake-bird-deep', 'merganser warning, fry deep');
  await hold({ pos: { x: -6, y: -0.9, z: 0 }, yaw: 0, clock: 0.32, bird: { state: 'warn', dx: -1.6, dz: 0.6 } });
  await snap('lake-bird-lens', 'merganser floating at the lens');
}
if (want('lake-spring')) {
  await lake('decide');
  await hold({ pos: { x: -14, y: -3, z: 0.4 }, yaw: 0.15 });
  await snap('lake-spring', 'spring: drifting specks to the outlet');
}

// ---------- The smolt run ----------
if (want('smolt-char')) {
  await page.evaluate(() => {
    clearInterval(window.__hold);
    const w = window.__hw.app.world;
    w.debugJumpTo(2);
    w.stageTime = w.p.get('smolt.charStartGrace');
  });
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.__hw.app.world.live('trout').some((t) => t.state === 'warn'), null, { timeout: 30000 }).catch(() => {});
  await page.keyboard.up('w');
  await page.waitForTimeout(600);
  await snap('smolt-char', 'outlet char warning');
}
if (want('estuary')) {
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.debugJumpTo(2);
    const s = w.stage;
    s.birdTimer = s.mergTimer = s.sealTimer = 1e9;
    for (const e of w.entities) if (['birdShadow', 'seal', 'merganser', 'trout'].includes(e.kind)) e.alive = false;
    const x0 = w.p.get('smolt.estuaryStart') - 3;
    const dx = x0 - w.body.pos.x;
    w.body.pos.x = x0;
    // Near the bed, as a fish holding low in the salt water would be (the shot planned below it is in the gravel).
    w.body.pos.y = w.arena.floor(x0, w.body.pos.z) + 0.5;
    for (const m of w.live('smolt')) m.pos.x += dx;
  });
  await page.keyboard.down('w');
  await page.waitForFunction(() => document.getElementById('cinema-bars')?.style.opacity > '0.9', null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(700);
  await page.keyboard.up('w');
  await snap('estuary-letterbox', 'the estuary shot');
}

// ---------- At sea ----------
async function sea(marker) {
  await page.evaluate((marker) => {
    clearInterval(window.__hold);
    const w = window.__hw.app.world;
    w.debugJumpTo(3);
    if (marker >= 2) {
      w.progress.isJack = false;
      w.progress.oceanYears = 3;
      w.progress.adultSize = 1;
      w.startStage(3, marker);
    }
  }, marker);
  await page.waitForFunction(() => window.__hw.app.world.stage.phase === 'season', null, { timeout: 30000 });
}
if (want('sea-start')) {
  await sea(0);
  await page.waitForTimeout(900);
  await snap('sea-season-start', 'first summer, the fish where the season puts it');
  await page.keyboard.down('d');
  await page.waitForTimeout(700);
  await page.keyboard.up('d');
  await page.waitForTimeout(300);
  await snap('sea-season-turned', 'turned toward a patch');
}
if (want('sea-pass')) {
  await sea(4);
  await page.waitForFunction(() => window.__hw.app.world.entities.some((e) => e.alive && e.state === 'pass'), null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1800);
  await snap('sea-pass', 'a hunter passing');
}
if (want('sea-map')) {
  await sea(0);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.stage.phaseTime = 1e4;
  });
  await page.waitForFunction(() => window.__hw.app.world.stage.phase === 'skip', null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await snap('sea-map', 'the map in a time skip');
}

await browser.close();
