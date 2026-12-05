// Screenshots of the set nets by the home mouth on the return (env/setNets.ts; design audit item C).
// Not part of the smoke suite. Usage: start `npx vite preview --port 4281` after a build, then
//   PORT=4281 node tests/smoke/setnets-shots.mjs [outDir]
// Q=low|medium|high (default high) sets the graphics preset; shots are named setnets-<shot>-<q>.png.
// ONLY=along,shore,below,wide runs just those. SEED=<n> picks the lineage seed (the home mouth and track follow it).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/setnets';
const Q = process.env.Q ?? 'high';
const BASE = process.env.SHOTS_URL ?? `http://localhost:${process.env.PORT ?? 4281}/?quality=${Q}`;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const want = (k) => !ONLY || ONLY.includes(k);
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.addInitScript(() => {
  localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
  localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
  Element.prototype.requestPointerLock = function () { return Promise.resolve(); };
});
await page.goto(BASE);
await page.click('#btn-new');
await page.click('[data-preset="quick"]');
await page.click('[data-habitat="creek"]');
await page.click('#btn-setup-next');
await page.click('#btn-accept-name');
await page.evaluate(() => window.__hw.app.debugJump(4));
await page.click('#btn-play');
await page.evaluate(() => window.__hw.step(10));
await page.waitForTimeout(1500);

// The drawn nets: each outer buoy (an instance scaled up) gives a net's z and seaward end.
const nets = await page.evaluate(() => {
  const g = window.__hw.app.renderer.env.group.getObjectByName('setNets');
  if (!g) return [];
  const floats = g.getObjectByName('setNetFloats');
  const m = new floats.matrixWorld.constructor();
  const out = [];
  for (let i = 0; i < floats.count; i++) {
    floats.getMatrixAt(i, m);
    const e = m.elements;
    if (e[0] > 1.5) out.push({ x0: e[12] + 0.5, z: e[14] });
  }
  return out.sort((a, b) => Math.abs(a.z - window.__hw.app.world.stage.homeMouth) - Math.abs(b.z - window.__hw.app.world.stage.homeMouth));
});
console.log('nets', JSON.stringify(nets), 'home', await page.evaluate(() => window.__hw.app.world.stage.homeMouth));

async function place(o) {
  await page.evaluate((o) => {
    const w = window.__hw.app.world;
    for (const m of w.live('migrant')) m.alive = false;
    w.body.pos = { x: o.x, y: o.y, z: o.z };
    w.body.vel = { x: 0, y: 0, z: 0 };
    w.body.yaw = o.yaw ?? 0;
    w.body.pitch = o.pitch ?? 0;
    w.stage.prevX = o.x; // placed, not swum across the gillnet lines
    w.progress.fat = 0.9;
  }, o);
  await page.evaluate((n) => window.__hw.step(n), o.steps ?? 45);
  await page.waitForTimeout(800);
}

async function snap(name) {
  // Only the scene: every overlay in #app but the canvas hidden (HUD, journal chip, captions).
  await page.evaluate(() => document.querySelectorAll('#app > *:not(#view), body > *:not(#app)').forEach((e) => e.style.setProperty('visibility', 'hidden', 'important')));
  await page.evaluate(() => (window.__hw.app.mode = 'menu'));
  await page.waitForTimeout(700);
  writeFileSync(`${OUT}/setnets-${name}-${Q}.png`, await page.screenshot());
  await page.evaluate(() => (window.__hw.app.mode = 'play'));
  await page.evaluate(() => document.querySelectorAll('#app > *, body > *').forEach((e) => e.style.removeProperty('visibility')));
  const s = await page.evaluate(() => {
    const w = window.__hw.app.world;
    return { x: w.body.pos.x.toFixed(1), y: w.body.pos.y.toFixed(1), z: w.body.pos.z.toFixed(1), status: w.status };
  });
  console.log('shot', name, JSON.stringify(s));
}

const n = nets[0];
if (n) {
  const side = Math.sign(n.z - (await page.evaluate(() => window.__hw.app.world.stage.homeMouth))) || 1;
  if (want('along')) {
    // Beside the net, heading in toward the shore: the float line and mesh run ahead to the bank.
    await place({ x: n.x0 - 2, y: -1.6, z: n.z - side * 2.2, yaw: 0.12 * side });
    await snap('along');
  }
  if (want('shore')) {
    // Near the inshore end: the running line goes up the bank to its stake at the water's edge.
    await place({ x: 85.5, y: -1.8, z: n.z - side * 2.5, yaw: 0.35 * side, steps: 20 });
    await snap('shore');
  }
  if (want('below')) {
    // Deep by the net's outer end, looking along the shore and up: the cork line, the red buoy and its anchor line.
    // (Kept clear of the gillnet line seaward, whose own mesh would fill the view from behind.)
    await place({ x: n.x0 - 1, y: -4.6, z: n.z - side * 5, yaw: 1.25 * side, pitch: 0.4, steps: 10 });
    await snap('below');
  }
  if (want('wide')) {
    // Off the coast toward the home mouth: the nets beside it, the mouth itself open.
    await place({ x: 77, y: -2.4, z: n.z - side * 7, yaw: 0.45 * side, steps: 30 });
    await snap('wide');
  }
}
await browser.close();
