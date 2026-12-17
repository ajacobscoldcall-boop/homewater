// Screenshots for finding the way on the return and the play camera after the AI playtests of round 9
// (docs/aiplay/fixes-nav9.md). Each scene sets the fish where the playtest had it, plays it through the real keys for a
// moment and takes the picture with the key still held, then prints what the HUD shows and where the camera stands.
// Not part of the smoke suite.
// Usage: after a build, `npx vite preview --port 4720` (and the build before on 4721), then
//   PW_PORT=4720 PREFIX=aifix-nav9 node tests/smoke/aifix-nav9-shots.mjs docs/gallery
//   PW_PORT=4721 PREFIX=aifix-nav9-before node tests/smoke/aifix-nav9-shots.mjs docs/gallery
// ONLY=<comma list of scene names> runs some (bank, coast, current, bear, sea). Q=low|medium|high (default medium,
// the playtests' setting).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-nav9';
const Q = process.env.Q ?? 'medium';
const PREFIX = process.env.PREFIX ?? 'aifix-nav9';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const BASE = `http://localhost:${process.env.PW_PORT ?? 4720}/?quality=${Q}`;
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

/** What the screen shows: the chip, the marks' words, and the camera's bearing from the fish off its nose (degrees). */
async function screen() {
  return page.evaluate(() => {
    const w = window.__hw.app.world;
    const r = window.__hw.app.renderer.rig;
    const b = w.body;
    const cx = r.pos.x - b.pos.x;
    const cz = r.pos.z - b.pos.z;
    const ang = (Math.acos(Math.max(-1, Math.min(1, (cx * Math.cos(b.yaw) + cz * Math.sin(b.yaw)) / Math.max(1e-6, Math.hypot(cx, cz))))) * 180) / Math.PI;
    const marks = [...document.querySelectorAll('#threats .threat')].filter((e) => e.offsetParent && e.innerText.trim()).map((e) => e.innerText.replace(/\n/g, ' ').toLowerCase());
    const chip = document.getElementById('hud-water');
    const sw = window.__hw.app.playHud?.vitals?.stuck;
    const fish = `x ${b.pos.x.toFixed(1)} dz ${(b.pos.z - (w.stage.homeMouth ?? 0)).toFixed(1)} yaw ${b.yaw.toFixed(2)}`;
    return { chip: chip && !chip.hidden ? chip.innerText : '', marks, cameraOffNose: Math.round(ang), fish, bank: sw?.bank, stuck: sw?.stuck };
  });
}

async function snap(name, info = '') {
  await page.waitForTimeout(150);
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  console.log('shot', `${PREFIX}-${name}`, info, '|', JSON.stringify(await screen()));
}

async function jump(i) {
  await page.evaluate((i) => window.__hw.app.debugJump(i), i);
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.waitForTimeout(600);
}

/** Put the fish somewhere (relative to the home mouth's middle) and let the camera start afresh there. */
async function place(x, y, dz, yaw, clear = ['bear', 'lure', 'netLine', 'netGap', 'migrant'], extra = {}) {
  await page.evaluate(
    ({ x, y, dz, yaw, clear, extra }) => {
      const w = window.__hw.app.world;
      for (const e of w.entities) if (e.alive && clear.includes(e.kind)) e.alive = false;
      const b = w.body;
      const z = w.stage.homeMouth + dz;
      b.pos.x = x;
      b.pos.y = Math.max(w.arena.floor(x, z) + 0.7, y);
      b.pos.z = z;
      b.yaw = yaw;
      b.pitch = 0;
      b.vel.x = b.vel.y = b.vel.z = 0;
      w.progress.fat = extra.fat ?? 0.6;
      if (extra.imprint !== undefined) w.progress.imprint = extra.imprint;
      if (extra.passed && w.stage.falls) w.stage.falls.passed = true;
      window.__hw.app.renderer.rig.reset();
    },
    { x, y, dz, yaw, clear, extra },
  );
}

/** Keep doing `fn` in the page every frame until `stop()` (held conditions: a weak fish, a bear's warning). */
async function every(fn, arg) {
  await page.evaluate(
    ({ src, arg }) => {
      const f = new Function('w', 'arg', src);
      window.__nav9 = true;
      const loop = () => {
        if (!window.__nav9) return;
        const w = window.__hw.app.world;
        if (w) f(w, arg);
        requestAnimationFrame(loop);
      };
      loop();
    },
    { src: fn, arg },
  );
}
const stop = () => page.evaluate(() => (window.__nav9 = false));

async function hold(keys, ms) {
  for (const k of keys) await page.keyboard.down(k);
  await page.waitForTimeout(ms);
}
async function release(keys) {
  for (const k of keys) await page.keyboard.up(k);
}

// 1. Above the falls, up the home branch past the fork, swimming on into the bank of the narrow branch (AI first-timer
// 9, turns 663-700: "a wall of bank on three sides, no mark, no chip"). The fish slides up along the bank: before,
// nothing on screen; now the bank chip and the upstream mark.
if (want('bank')) {
  await jump(4);
  const side = await page.evaluate(() => window.__hw.app.world.stage.homeSide);
  await place(190, -1.6, side * 3.5, side * 0.75, undefined, { passed: true });
  await hold(['KeyW'], 200);
  // At the bank, then on along it a moment (as the playtest's fish did).
  await page.waitForFunction(() => {
    const w = window.__hw.app.world;
    return Math.abs(w.body.pos.z - w.stage.homeMouth) > 6.3;
  }, null, { timeout: 15000 });
  await page.waitForTimeout(1400);
  await snap('bank', 'W held into the home branch\'s outer bank above the fork');
  await release(['KeyW']);
}

// 2. At the coast, nosed into the coastline's bank beside the home mouth (AI first-timer 9, turn 610).
if (want('coast')) {
  await jump(4);
  await place(88.6, -2.2, 8.5, 0);
  await hold(['KeyW'], 2600);
  await snap('coast', 'W held into the coastline beside the home mouth');
  await release(['KeyW']);
}

// 3. A weak, heat-stressed fish mid-river below the rapids (AI Wild playtest 9, turns 2105-2135: "stuck: turn right
// (D), away from the bank" with no bank in sight).
if (want('current')) {
  await jump(4);
  await place(120, -1.5, 0, 0);
  await every('w.progress.fat = 0.1; w.stage.heatStress = 1; for (const e of w.entities) if (e.alive && (e.kind === "bear" || e.kind === "lure")) e.alive = false;');
  await hold(['KeyW'], 4500);
  await snap('current', 'W held mid-river, fat 10%, heat stress full');
  await release(['KeyW']);
  await stop();
}

// 4. A river bear warning behind the fish while it holds its place (AI Wild playtest 9 item 6, T1352: the fish seen
// head-on while the camera swung toward the bear behind it).
if (want('bear')) {
  await jump(4);
  const bx = await page.evaluate(() => {
    const w = window.__hw.app.world;
    const hm = w.stage.homeMouth;
    const bear = w.live('bear').filter((e) => e.pos.x > 100 && e.pos.x < 135 && Math.abs(e.pos.z - hm) < 12).sort((a, b) => a.pos.x - b.pos.x)[0];
    for (const e of w.entities) if (e.alive && ['bear', 'lure', 'migrant'].includes(e.kind) && e !== bear) e.alive = false;
    window.__nav9bear = bear.id;
    return { x: bear.pos.x, dz: bear.pos.z - hm };
  });
  await place(bx.x + 5, -1.6, -Math.sign(bx.dz) * 1.5, 0, ['lure', 'migrant']);
  await every('const b = w.entities.find((e) => e.id === window.__nav9bear); if (b) { b.state = "warn"; b.timer = 5; }');
  await hold(['KeyS'], 2600);
  await snap('bear', 'S held, a river bear warning behind the fish');
  await release(['KeyS']);
  await stop();
}

// 5. At sea, diving from the food near the surface (AI Wild playtest 9, T632-638: "the camera looked straight down"):
// how far down the view looks while the fish dives.
if (want('sea')) {
  await jump(3);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.body.pos.y = -6;
    window.__hw.app.renderer.rig.reset();
  });
  await hold(['KeyW', 'KeyC'], 2200);
  const pitch = await page.evaluate(() => {
    const r = window.__hw.app.renderer.rig;
    return Math.round((Math.atan2(r.look.y - r.pos.y, Math.hypot(r.look.x - r.pos.x, r.look.z - r.pos.z)) * 180) / Math.PI);
  });
  await snap('sea', `W+C held 2.2 s; the view looks ${-pitch} degrees down`);
  await release(['KeyW', 'KeyC']);
}

await browser.close();
