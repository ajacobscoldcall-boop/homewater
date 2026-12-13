// Shots for the owner decisions of 13 Dec (docs/owner13b.md). Not part of the smoke suite.
// Usage: after a build, `PW_PORT=4391 node tests/smoke/owner13b-shots.mjs [outDir]` (starts its own preview).
// ONLY=side,doc,phone runs some; Q=low|medium|high sets the graphics (default medium).
//   side:  the falls' side channel open: its "side channel · swim up" mark at the way in, then up the channel.
//   doc:   the same in Documentary view: a soft blue light, no mark.
//   phone: a phone held sideways (863 x 360): the picture's shift, frame by frame, with Reduced motion off and on, and
//          at a death beat (the shift dropped at once).
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'docs/gallery';
const PORT = Number(process.env.PW_PORT ?? 4391);
const ONLY = process.env.ONLY?.split(',');
const PREFIX = process.env.PREFIX ?? 'owner13b';
const Q = process.env.Q ?? 'medium';
mkdirSync(OUT, { recursive: true });
const preview = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const want = (n) => !ONLY || ONLY.includes(n);
const log = [];
const say = (...a) => {
  console.log(...a);
  log.push(a.join(' '));
};

async function life({ viewport = { width: 1280, height: 720 }, touch = false, access = {}, wild = true } = {}) {
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript((access) => {
    let seed = 20261213;
    Math.random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, guidance: false, ...access }));
    HTMLElement.prototype.requestPointerLock = function () {};
  }, access);
  await page.goto(`http://localhost:${PORT}/?quality=${Q}`);
  const tap = (sel) => (touch ? page.locator(sel).first().tap() : page.locator(sel).first().click());
  await page.locator('#btn-new').waitFor();
  await tap('#btn-new');
  if (wild) await page.getByRole('button', { name: /^Wild/ }).first().click();
  await tap('#btn-setup-next');
  await tap('#btn-accept-name');
  await page.locator('#btn-play').waitFor();
  return { ctx, page, tap };
}

const shot = async (page, name) => {
  await page.screenshot({ path: `${OUT}/${PREFIX}-${name}.png` });
  const r = await page.evaluate(() => ({
    marks: [...document.querySelectorAll('#threats .threat span')].map((s) => s.textContent).join(' | '),
    cap: document.querySelector('#hud-captions .caption')?.textContent ?? '',
    pull: document.getElementById('edge-pull')?.classList.contains('shown') ? `edge light (${document.getElementById('edge-pull').dataset.kind})` : '',
    glow: document.getElementById('way-glow')?.classList.contains('shown') ? `glow (${document.getElementById('way-glow').dataset.kind})` : '',
  }));
  say('shot', name, '| marks:', r.marks, '| caption:', r.cap, '|', r.pull, r.glow);
};

/** The plunge pool with the side channel open (as after the misses), no bears or lures; the fish held at `at`. */
async function sidePool(page, tap) {
  await page.evaluate(() => window.__hw.app.debugJump(4));
  await tap('#btn-play');
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const k of ['bear', 'lure', 'migrant']) for (const e of w.live(k)) e.alive = false;
    w.stage.falls.failures = 3;
    w.stage.falls.sideOpen = true;
    w.emit('caption', 'return.sideChannel');
    const step = w.step.bind(w);
    w.step = (i) => {
      const h = window.__held;
      if (h) ((w.body.pos.x = h.x), (w.body.pos.z = h.z), (w.body.pos.y = h.y), (w.body.vel = { x: 0, y: 0, z: 0 }), (w.body.yaw = h.yaw));
      step(i);
    };
  });
}
const hold = (page, where) =>
  page.evaluate((where) => {
    const w = window.__hw.app.world;
    const f = w.stage.falls;
    const hm = w.stage.homeMouth;
    const chuteZ = hm + f.chuteSide * (w.stage.riverHalf - 0.9);
    const laneZ = hm + f.chuteSide * (w.stage.riverHalf - 1.3);
    const z = where === 'pool' ? hm + f.notchZ * 0.3 : laneZ;
    const x = where === 'pool' ? 150.5 : 154.5;
    // Turned toward the side channel's way in from the pool, as a player following the mark would be; up it in the lane.
    window.__held = { x, y: -1.3, z, yaw: where === 'pool' ? Math.atan2(chuteZ - z, 153 - x) : 0 };
  }, where);

if (want('side')) {
  const { ctx, page, tap } = await life();
  await sidePool(page, tap);
  await hold(page, 'pool');
  await page.waitForTimeout(4500);
  await shot(page, 'side-way-in');
  await hold(page, 'lane');
  await page.waitForTimeout(4500);
  await shot(page, 'side-up');
  await ctx.close();
}

if (want('doc')) {
  const { ctx, page, tap } = await life({ access: { documentaryView: true } });
  await sidePool(page, tap);
  await hold(page, 'pool');
  await page.waitForTimeout(4500);
  await shot(page, 'side-doc');
  await ctx.close();
}

if (want('phone')) {
  for (const reducedMotion of [false, true]) {
    const { ctx, page, tap } = await life({ viewport: { width: 863, height: 360 }, touch: true, access: { touchControls: 'on', reducedMotion }, wild: false });
    await page.evaluate(() => window.__hw.app.debugJump(2));
    await tap('#btn-play');
    // The fish held high on the left, under the Field guide box, hunters away (review 13's scene).
    await page.evaluate(() => {
      const w = window.__hw.app.world;
      const hold = () => {
        w.body.pos = { x: 40, y: -0.4, z: 0 };
        w.body.vel = { x: 0, y: 0, z: 0 };
        w.body.yaw = 0.9;
        w.body.pitch = 0.5;
        for (const k of ['birdShadow', 'merganser', 'seal', 'trout', 'gull']) for (const e of w.live(k)) e.alive = false;
      };
      const step = w.step.bind(w);
      w.step = (i) => (hold(), step(i), hold());
      hold();
    });
    // From the stage's first frames: the shift asked for (the fish held high on the left, under the HUD's boxes, as the
    // camera swings in) and the shift drawn, frame by frame, for 4 s.
    const frames = await page.evaluate(
      () =>
        new Promise((done) => {
          const r = window.__hw.app.renderer;
          const out = [];
          const t0 = performance.now();
          const tick = () => {
            const t = r.frameTarget;
            const s = r.frameShift;
            out.push({ ms: Math.round(performance.now() - t0), tx: +t.x.toFixed(3), ty: +t.y.toFixed(3), x: +s.x.toFixed(3), y: +s.y.toFixed(3) });
            if (performance.now() - t0 > 4000) return done(out);
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }),
    );
    const asked = frames.find((f) => Math.hypot(f.tx, f.ty) > 0.02);
    const moved = frames.find((f) => Math.hypot(f.x, f.y) > 0.002);
    const last = frames.at(-1);
    const there = frames.find((f, i) => Math.hypot(f.x - last.tx, f.y - last.ty) < 0.003 && frames.slice(i).every((g) => Math.hypot(g.x - last.tx, g.y - last.ty) < 0.003));
    const steps = new Set(frames.map((f) => `${f.x},${f.y}`)).size - 1;
    say(`phone, reduced motion ${reducedMotion ? 'on' : 'off'}: shift asked for at ${asked?.ms} ms (${asked?.tx}, ${asked?.ty}); first moved at ${moved?.ms} ms; settled at (${last.tx}, ${last.ty}) from ${there?.ms} ms; ${steps} different shifts drawn on the way`);
    await page.waitForTimeout(1500);
    await shot(page, `phone-rm-${reducedMotion ? 'on' : 'off'}`);
    if (!reducedMotion) {
      // A death beat: the shift should be gone on the first frame after it.
      const after = await page.evaluate(
        () =>
          new Promise((done) => {
            const app = window.__hw.app;
            const before = { ...app.renderer.frameShift };
            app.world.die('exhaustion');
            const out = [];
            const tick = () => {
              out.push({ status: app.world?.status, x: +app.renderer.frameShift.x.toFixed(3), y: +app.renderer.frameShift.y.toFixed(3) });
              if (out.length >= 3) return done({ before, out });
              requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          }),
      );
      say(`phone, death beat: shift before (${after.before.x.toFixed(3)}, ${after.before.y.toFixed(3)}); first frames after ${after.out.map((f) => `${f.status} (${f.x}, ${f.y})`).join(' ')}`);
      await shot(page, 'phone-death');
    }
    await ctx.close();
  }
}

writeFileSync(`${OUT}/${PREFIX}-log.txt`, log.join('\n') + '\n');
await browser.close();
try {
  process.kill(-preview.pid);
} catch {}
