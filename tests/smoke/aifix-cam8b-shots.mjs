// Screenshots for camera round 8b (docs/aiplay/fixes-camera8b.md): the moments of the AI playtests of 15 Dec where the
// play camera hid the fish or the way on. Each scene sets the fish where the playtest had it, plays it through the real
// keys for a moment and takes the picture. Not part of the smoke suite.
// Usage: after a build, `npx vite preview --port 4670` (and the build before on 4671), then
//   PW_PORT=4670 PREFIX=aifix-cam8b node tests/smoke/aifix-cam8b-shots.mjs docs/gallery
//   PW_PORT=4671 PREFIX=aifix-cam8b-before node tests/smoke/aifix-cam8b-shots.mjs docs/gallery
// ONLY=<comma list of scene names> runs some. Q=low|medium|high (default medium, the Wild playtest's setting).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-cam8b';
const Q = process.env.Q ?? 'medium';
const PREFIX = process.env.PREFIX ?? 'aifix-cam8b';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const BASE = `http://localhost:${process.env.PW_PORT ?? 4670}/?quality=${Q}`;
mkdirSync(OUT, { recursive: true });
const want = (name) => !ONLY || ONLY.has(name);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.addInitScript(() => {
  localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
  localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, guidance: false }));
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
  await page.waitForTimeout(200);
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  const view = await page.evaluate(() => {
    const R = window.__hw.app.renderer;
    const b = window.__hw.app.world.body.pos;
    const p = R.project(b.x, b.y, b.z);
    return `fish on screen ${p.x.toFixed(2)},${p.y.toFixed(2)}${p.behind ? ' behind' : ''} view ${R.cameraMode}/${window.__hw.app.acc ? '' : ''}${document.getElementById('hud-view')?.innerText ?? ''}`;
  });
  console.log('shot', `${PREFIX}-${name}`, info, '|', view);
}

async function jump(i) {
  await page.evaluate((i) => window.__hw.app.debugJump(i), i);
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.waitForTimeout(600);
}

/** Put the fish somewhere and let the camera start afresh there. */
async function place(x, y, z, yaw, clear = ['bear', 'lure', 'netLine', 'trout', 'merganser', 'gull', 'bird', 'seal']) {
  await page.evaluate(
    ({ x, y, z, yaw, clear }) => {
      const w = window.__hw.app.world;
      for (const e of w.entities) if (e.alive && clear.includes(e.kind)) e.alive = false;
      const b = w.body;
      b.pos.x = x;
      b.pos.y = y;
      b.pos.z = z;
      b.yaw = yaw;
      b.pitch = 0;
      b.vel.x = b.vel.y = b.vel.z = 0;
      w.progress.fat = Math.max(w.progress.fat, 0.8);
      window.__hw.app.renderer.rig.reset();
    },
    { x, y, z, yaw, clear },
  );
}

async function hold(keys, ms) {
  for (const k of keys) await page.keyboard.down(k);
  await page.waitForTimeout(ms);
  for (const k of keys) await page.keyboard.up(k);
}

// 1. Nosed into the coastline's bank between two river mouths (AI Wild 8, T640-644: "the whole screen is brown bank").
if (want('coast')) {
  await jump(4);
  await place(86, -2.5, -13, 0);
  await hold(['KeyW'], 3500);
  await page.keyboard.down('KeyW');
  await snap('coast-bank', 'W held into the coastline');
  await page.keyboard.up('KeyW');
}

// 2. Nosed into the bank at the fork (first-timer 8, turns 1691-1716).
if (want('fork')) {
  await jump(4);
  const at = await page.evaluate(() => {
    const s = window.__hw.app.world.stage;
    return { hm: s.homeMouth, side: s.homeSide };
  });
  await place(178, -1.4, at.hm + at.side * 4.5, at.side * 1.31);
  await hold(['KeyW'], 3500);
  await page.keyboard.down('KeyW');
  await snap('fork-bank', 'W held into the home branch bank');
  await page.keyboard.up('KeyW');
}

// 3. Resting at the home lake's entrance among the fellow migrants (first-timer 8, turns 1746-1761: a dark slab across
// the view; AI Wild 8 T1044: a migrant between the camera and the fish filled a third of the screen). The school is met
// at the home river's mouth, then the fish rests in the lake's inlet trough with two migrants just behind it, between
// it and the camera.
if (want('lake')) {
  await jump(4);
  const hm = await page.evaluate(() => window.__hw.app.world.stage.homeMouth);
  await place(96, -2, hm, 0, ['bear', 'lure', 'netLine']);
  await page.waitForTimeout(400);
  const pos = await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage;
    if (s.falls) s.falls.passed = true;
    const lay = s.lake.layout;
    const x = lay.start + 8;
    const inWall = (z) => w.arena.walls.some((b) => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z);
    let zc = (lay.inletZ0 + lay.inletZ1) / 2;
    for (let z = lay.inletZ0 - 8; z <= lay.inletZ1 + 8; z += 0.25) if (!inWall(z) && w.arena.floor(x, z) < w.arena.floor(x, zc)) zc = z;
    return { x, y: w.arena.floor(x, zc) + 0.9, z: zc, n: w.live('migrant').length };
  });
  // Fish and school moved together (a school left far behind is let go).
  const gather = ({ x, y, z }) => {
    const w = window.__hw.app.world;
    const b = w.body;
    b.pos.x = x;
    b.pos.y = y;
    b.pos.z = z;
    b.yaw = 0;
    b.vel.x = b.vel.y = b.vel.z = 0;
    w.live('migrant').forEach((m, i) => {
      m.pos.x = x - 2 - (i % 5);
      m.pos.y = y;
      m.pos.z = z + ((i % 3) - 1) * 1.2;
    });
    window.__hw.app.renderer.rig.reset();
  };
  await page.evaluate(gather, pos);
  await page.waitForTimeout(700);
  const hidden = await page.evaluate(({ x, y, z }) => {
    const w = window.__hw.app.world;
    const R = window.__hw.app.renderer;
    const c = R.camera.position;
    // Two just behind her, across the line to the camera; the rest about her.
    const ms = w.live('migrant');
    ms.forEach((m, i) => {
      const t = i < 2 ? 0.45 + 0.2 * i : 0;
      const off = i < 2 ? 0 : 1.5 + (i % 4);
      m.pos.x = i < 2 ? x + (c.x - x) * t : x + Math.cos(i * 2.4) * off;
      m.pos.y = i < 2 ? y + (c.y - y) * t : y + 0.2;
      m.pos.z = i < 2 ? z + (c.z - z) * t : z + Math.sin(i * 2.4) * Math.min(off, 2);
      m.vel.x = m.vel.y = m.vel.z = 0;
      m.yaw = Math.atan2(c.z - z, c.x - x) + Math.PI / 2;
    });
    return ms.length;
  }, pos);
  await page.waitForTimeout(60);
  await snap('lake-entrance', `resting in the inlet trough, ${hidden} migrants about, two across the line of sight`);
}

// 4. Climbing steeply in the fry's lake (first-timer 8, turns 182, 201, 384: the fish half off the top of the screen).
if (want('fry')) {
  await jump(1);
  await place(-8, -7.5, 0, 0.3, ['trout', 'merganser']);
  await page.keyboard.down('KeyW');
  await hold(['Space'], 900);
  await snap('fry-climb', 'W and rise held from deep water');
  await page.keyboard.up('KeyW');
}

// 5. Swimming on in open water toward the magnetic track's glows (first-timer 8 item 1: the middle of the screen was not
// ahead of the fish).
if (want('ahead')) {
  await jump(4);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const e of w.entities) if (e.alive && e.kind === 'netLine') e.alive = false;
  });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(2500);
  await snap('ahead', 'swimming on along the track');
  await page.keyboard.up('KeyW');
}

// 6. The view key: a tap goes to the high view; a hold goes to first person (AI Wild 8, T240-276). After the build only.
if (want('view')) {
  await jump(4);
  await page.keyboard.press('KeyV');
  await page.waitForTimeout(300);
  await snap('view-tap', 'V tapped once');
  await page.keyboard.press('KeyV');
  await page.waitForTimeout(300);
  await snap('view-tap2', 'V tapped twice');
  await page.keyboard.down('KeyV');
  await page.waitForTimeout(700);
  await page.keyboard.up('KeyV');
  await page.waitForTimeout(300);
  await snap('view-hold', 'V held');
  await page.keyboard.press('KeyV');
}

await browser.close();
