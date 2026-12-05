// Hunters at the lens (fresh look 2, item 2): before-and-after shots of a hunter passing right by the play camera,
// and of the death beats of big hunters. Not part of the smoke suite. "Before" is the same build with
// `renderer.lensCare = false` (no camera press, no fade, no wider beat), so both shots are the same moment.
// Usage: `npm run build`, start `npx vite preview --port 4290`, then
//   node tests/smoke/hunterlens-shots.mjs [outDir]
// SHOTS_URL overrides the address; Q=low|medium|high (default high); ONLY=pass,beat runs one part; CASES=a,b picks cases.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/hunterlens';
const Q = process.env.Q ?? 'high';
const BASE = process.env.SHOTS_URL ?? `http://localhost:${process.env.PW_PORT ?? 4290}/?quality=${Q}`;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const CASES = process.env.CASES ? process.env.CASES.split(',') : null;
const want = (k) => !ONLY || ONLY.includes(k);
const pick = (k) => !CASES || CASES.includes(k);
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function boot(sex = 'F', reduced = false) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  // The same lineage, fish and river in every page, so a before and an after page play the same moment.
  await page.addInitScript(() => {
    let a = 0x2f6b1d;
    Math.random = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  });
  await page.addInitScript((r) => {
    localStorage.setItem('homewater.settings', JSON.stringify({ gore: 'unflinching', volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, reducedMotion: r }));
  }, reduced);
  await page.clock.install();
  await page.goto(BASE);
  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  await page.locator('.grid3 button.choice', { hasText: sex === 'F' ? '♀' : '♂' }).first().click().catch(() => {});
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  // Captions and the guide would cover the moment; the HUD rings stay.
  await page.addStyleTag({ content: '#hud-captions, #guide, #journal-chip, #hud-hint { display: none !important; }' });
  return page;
}

/** Jump to a stage, play a moment, then hold the sim still (menu mode) while the renderer keeps drawing. */
async function jump(page, stage, setup = '') {
  await page.evaluate(
    ([i, s]) => {
      const app = window.__hw.app;
      app.debugJump(i);
      if (s) new Function('app', 'w', s)(app, app.world);
    },
    [stage, setup],
  );
  await page.click('#btn-play');
  await page.evaluate(() => window.__hw.step(30));
  await page.clock.runFor(600);
  await page.evaluate(() => {
    const app = window.__hw.app;
    app.mode = 'menu';
    // Nothing else hunting: only the hunter placed below.
    for (const e of app.world.entities) if (['trout', 'merganser', 'seal', 'orca', 'shark', 'birdShadow', 'gull', 'bear'].includes(e.kind)) e.alive = false;
  });
  await page.clock.runFor(1500);
}

/** Stop the page's clock a moment ahead (retrying if it has moved on), so only runFor moves time. */
async function freeze(page) {
  for (let tries = 0; ; tries++) {
    const now = await page.evaluate(() => Date.now());
    try {
      await page.clock.pauseAt(now + 250 * (tries + 1));
      return;
    } catch (e) {
      if (tries > 6) throw e;
    }
  }
}

const sessions = new WeakMap();
async function shot(page, name) {
  if (!sessions.has(page)) sessions.set(page, await page.context().newCDPSession(page));
  const cdp = sessions.get(page);
  for (let tries = 0; ; tries++) {
    try {
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
      writeFileSync(`${OUT}/${name}.png`, Buffer.from(data, 'base64'));
      return;
    } catch (e) {
      if (tries > 10) throw e;
      await page.clock.runFor(16).catch(() => {});
      await new Promise((r) => setTimeout(r, 500));
    }
  }
}

/**
 * A hunter passing right by the lens: its middle `share` of the way from the camera to the fish and `side` units to
 * one side, heading at the fish, so its body lies beside the camera. It is held in a state the camera's soft look
 * toward a threat ignores, so only the care for the lens moves the view; then 0.3 s pass. Two pages play the same
 * moment, with the care off (before) and on (after).
 */
const PASS = [
  // name, stage, kind, state, share, side, extra
  ['smolt-merganser', 2, 'merganser', 'surface', 0.1, 0.55, '{ radius: 0.6, timer: 3 }'],
  ['smolt-seal', 2, 'seal', 'away', 0.1, 1.1, '{ radius: 1.2, timer: 3 }'],
  ['fry-char', 1, 'trout', 'patrol', 0.1, 0.5, '{ radius: 0.5, timer: 3 }'],
  ['ocean-orca', 3, 'orca', 'pass', 0.1, 1.4, '{ radius: 3, timer: 3 }'],
];
const FRY_SETUP = 'w.body.pos.x = 20; w.body.pos.y = -2;';

if (want('pass')) {
  for (const [name, stage, kind, state, share, side, extra] of PASS) {
    if (!pick(name)) continue;
    for (const care of [false, true]) {
      const page = await boot('F');
      await jump(page, stage, stage === 1 ? FRY_SETUP : '');
      await freeze(page);
      const info = await page.evaluate(
        ([k, st, sh, sd, ex, c]) => {
          const app = window.__hw.app;
          const w = app.world;
          app.renderer.lensCare = c;
          const cam = app.renderer.camera.position;
          const f = w.body.pos;
          const dx = f.x - cam.x;
          const dz = f.z - cam.z;
          const l = Math.hypot(dx, dz) || 1;
          const at = { x: cam.x + dx * sh + (-dz / l) * sd, y: cam.y + (f.y - cam.y) * sh, z: cam.z + dz * sh + (dx / l) * sd };
          const e = w.spawn(k, at, { state: st, vel: { x: (dx / l) * 6, y: 0, z: (dz / l) * 6 }, ...new Function(`return ${ex}`)() });
          e.yaw = Math.atan2(dz, dx);
          return { cam: { ...cam }, fish: { ...f }, at };
        },
        [kind, state, share, side, extra, care],
      );
      await page.clock.runFor(300);
      const lens = await page.evaluate(() => {
        const R = window.__hw.app.renderer;
        return { ...R.rig.lensShare, bodies: R.aim.hunters?.length ?? 0, cam: { ...R.camera.position } };
      });
      await shot(page, `pass-${name}-${care ? 'after' : 'before'}`);
      console.log(name, care ? 'after' : 'before', JSON.stringify({ ...info, lens }));
      await page.close();
    }
  }
}

/** Death beats of big hunters: the orca and the seal at sea, the seal on the smolt run. */
const BEATS = [
  ['orca', 3, `w.__kill = (w) => { const f = w.body.pos; const o = w.spawn('orca', {x: f.x + 2.2, y: f.y - 0.4, z: f.z + 0.6}, { radius: 2, state: 'charge', vel: {x: -8, y: 0, z: -1} }); o.yaw = Math.PI; w.die('orca'); };`],
  ['seal-sea', 3, `w.__kill = (w) => { const f = w.body.pos; const o = w.spawn('seal', {x: f.x + 1.2, y: f.y + 0.2, z: f.z + 0.4}, { radius: 1.2, state: 'lunge', vel: {x: -6, y: 0, z: -1} }); o.yaw = Math.PI; w.die('seal'); };`],
  ['seal-smolt', 2, `w.__kill = (w) => { const f = w.body.pos; const o = w.spawn('seal', {x: f.x + 3, y: f.y, z: f.z + 0.8}, { radius: 1.2, state: 'lunge', vel: {x: -6, y: 0, z: -1} }); o.yaw = Math.PI; w.die('seal'); };`],
];
if (want('beat')) {
  for (const [name, stage, setup] of BEATS) {
    if (!pick(`beat-${name}`)) continue;
    for (const care of [false, true]) {
      const page = await boot('M');
      await jump(page, stage, setup);
      await freeze(page);
      await page.evaluate((c) => {
        const app = window.__hw.app;
        app.renderer.lensCare = c;
        const w = app.world;
        w.__kill(w);
        app.stepSim(0);
      }, care);
      let at = 0;
      for (const ms of [150, 500, 900, 1400]) {
        await page.clock.runFor(ms - at);
        at = ms;
        await shot(page, `beat-${name}-${care ? 'after' : 'before'}-${ms}`);
      }
      await page.close();
    }
  }
}

await browser.close();
console.log('done');
