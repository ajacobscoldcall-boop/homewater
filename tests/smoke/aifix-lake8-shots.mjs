// Before-and-after screenshots for the lake and smolt-run merganser cues and the lake's feeding (docs/aiplay/fixes-lake8.md):
// a merganser diving at a fry over the weed shelf (its mark's words, the chip and the deep water ring), a fry on the bed by
// day under a swarm (the food mark's words), a fry over the warm weeds that has not fed (the warm-water chip), a Dolly
// Varden patrolling by a fry hidden in the weeds, and a merganser coming at a smolt that faces across the river (the
// downstream mark). Not part of the smoke suite. Usage: after a build, start `npx vite preview --port 4382` (and the
// build before the fixes on 4381), then
//   PW_PORT=4382 PREFIX=after node tests/smoke/aifix-lake8-shots.mjs [outDir]
// ONLY=<comma list of scene names> runs some. Q=low|medium|high (default low, the AI playtests' setting).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-lake8';
const Q = process.env.Q ?? 'low';
const PREFIX = process.env.PREFIX ?? 'after';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const BASE = `http://localhost:${process.env.PW_PORT ?? 4382}/?quality=${Q}`;
mkdirSync(OUT, { recursive: true });
const want = (name) => !ONLY || ONLY.has(name);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.addInitScript(() => {
  localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
  localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
  Element.prototype.requestPointerLock = function () {};
  let s = 12345;
  Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
});
await page.goto(BASE);
await page.click('#btn-new');
await page.click('[data-preset="quick"]');
await page.click('#btn-setup-next');
await page.click('#btn-accept-name');
if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
await page.waitForFunction(() => window.__hw.app.world, null, { timeout: 60000 });

async function snap(name, info = '') {
  await page.waitForTimeout(300);
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  const hud = await page.evaluate(() =>
    ['hud-water', 'guide', 'threats', 'hud-captions']
      .map((id) => {
        const el = document.getElementById(id);
        return el && !el.hidden && el.innerText ? `${id}: ${el.innerText.replace(/\s+/g, ' ').slice(0, 240)}` : '';
      })
      .filter(Boolean)
      .join(' | '),
  );
  console.log('shot', `${PREFIX}-${name}`, info, '|', hud);
}

async function jump(i) {
  await page.evaluate((i) => {
    clearInterval(window.__hold);
    window.__hw.app.debugJump(i);
  }, i);
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.waitForTimeout(500);
}

/** The fry stage, past the lesson into the first summer's day, the char held off; the guide on the lake-days step. */
async function summer() {
  await jump(1);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage;
    for (const t of w.live('trout')) t.state = 'patrol';
    s.lessonDone = true;
    s.phaseTime = 999;
    let n = 0;
    while (s.phase !== 'summer' && n++ < 4000) window.__hw.step(1);
    s.mergTimer = 1e6;
    const g = window.__hw.app.messages.guide;
    if (g?.state) g.state.index = 5;
  });
  await page.waitForTimeout(300);
}

// ---------- The lake ----------
if (want('merganser')) {
  await summer();
  // A merganser diving at a fry just under the surface over the weed shelf, the fry facing the shore.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const t of w.live('trout')) t.alive = false;
    for (const m of w.live('merganser')) m.alive = false;
    const at = { x: -22.5, y: -2.4, z: -5 };
    const m = w.spawn('merganser', { x: -21, y: -1, z: -4.5 }, { radius: 0.6, state: 'chase', timer: 99 });
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      Object.assign(w.body.pos, at);
      w.body.yaw = Math.PI * 0.85;
      m.state = 'chase';
      m.timer = 99;
      m.pos = { x: -21, y: -1, z: -4.5 };
    }, 20);
  });
  await page.waitForTimeout(2200);
  await snap('merganser-shelf', 'a merganser diving at a fry over the weed shelf');
}

if (want('food')) {
  await summer();
  // By day, a fry low in the cold deep water, under the nearest swarm.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const t of w.live('trout')) t.alive = false;
    const f = w.live('plankton').filter((e) => e.pos.y < -3.5 && e.pos.x > -5).sort((a, b) => b.pos.y - a.pos.y)[0];
    const at = { x: f.pos.x - 5, y: f.pos.y - 3, z: f.pos.z };
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      Object.assign(w.body.pos, at);
      w.body.yaw = 0;
    }, 20);
  });
  await page.waitForTimeout(2500);
  await snap('food-above', 'by day, the fry below the nearest swarm');
}

if (want('warm')) {
  await summer();
  // Over the warm weeds by day, not feeding.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const t of w.live('trout')) t.alive = false;
    w.stage.growth = 0.4;
    const at = { x: -22, y: -2, z: 4 };
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      Object.assign(w.body.pos, at);
      w.body.yaw = 0.3;
      for (const t of w.live('trout')) t.alive = false;
    }, 20);
  });
  // Nine seconds of game time without a bite (the build before the fixes shows no chip at all).
  await page.waitForFunction(() => window.__hw.app.world.stageTime > (window.__warmFrom ??= window.__hw.app.world.stageTime) + 9, null, { timeout: 60000 });
  await snap('warm-weeds', 'over the weeds by day, nothing eaten for 9 s');
}

if (want('char')) {
  await summer();
  // A Dolly Varden patrolling just off the weed edge, the fry hidden in the weeds.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const [c, ...rest] = w.live('trout');
    for (const t of rest) t.alive = false;
    const at = { x: -21, y: -2.6, z: 0 };
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      Object.assign(w.body.pos, at);
      w.body.yaw = 0;
      c.state = 'patrol';
      c.pos = { x: -16.5, y: -3, z: 1.5 };
    }, 20);
  });
  await page.waitForTimeout(2200);
  await snap('char-near', 'a Dolly Varden patrolling by a fry in the weeds');
}

// ---------- The smolt run ----------
if (want('smolt')) {
  await jump(2);
  // A merganser diving ahead of a smolt that faces across the river.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage;
    s.birdTimer = 1e6;
    s.mergTimer = 1e6;
    for (const e of w.live('trout')) e.alive = false;
    const at = { x: 60, y: -1.4, z: 0 };
    w.body.pos = { ...at };
    w.body.yaw = Math.PI / 2;
    const m = w.spawn('merganser', { x: 66, y: 0, z: 1 }, { radius: 0.6, state: 'warn', timer: 99 });
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      Object.assign(w.body.pos, at);
      w.body.yaw = Math.PI / 2;
      m.timer = 99;
    }, 20);
  });
  await page.waitForTimeout(2200);
  await snap('smolt-merganser', 'a merganser ahead, the smolt facing across the river');
}

await browser.close();
