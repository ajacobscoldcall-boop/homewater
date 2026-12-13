// Before-and-after shots for the fourth phone playtest's fixes (docs/aiplay/fixes-phone4.md): a phone held sideways
// (863x360 and 844x390, touch), where the fish sits on a short screen, the falls' mark, the plunge pool's camera, the
// egg's pocket and sculpin chips, a char at the lens, the Details panel, a stage card, and one desktop scene with many
// markers. Not part of the smoke suite. Usage: build, start `npx vite preview --port 4340`, then
//   PW_PORT=4340 node tests/smoke/aifix-ph4-shots.mjs [outDir] [prefix]
// ONLY=night,estuary,char,pool,falls,egg,details,card,turn,desktop   Q=low|medium|high (default low)
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-ph4';
const PREFIX = process.argv[3] ?? 'aifix-ph4';
const Q = process.env.Q ?? 'low';
const BASE = `http://localhost:${process.env.PW_PORT ?? 4340}/?quality=${Q}`;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const want = (k) => !ONLY || ONLY.includes(k);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const log = [];
const NONE = { forward: 0, hold: false, turn: 0, mouseX: 0, mouseY: 0, rise: false, dive: false, burst: false, action: false, actionPressed: false, risePressed: false };
const PHONE = { width: 863, height: 360 };
const PHONE2 = { width: 844, height: 390 };

/** A new Field guide first life (the defaults), jumped to a stage, played by touch (or not, for the desktop scene). */
async function life(viewport, stage, { touch = true, extra = {} } = {}) {
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript((extra) => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, ...extra }));
    let s = 4242;
    Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  }, extra);
  await page.goto(BASE);
  await page.locator('#btn-new').waitFor();
  const tap = (sel) => (touch ? page.locator(sel).first().tap() : page.locator(sel).first().click());
  await tap('#btn-new');
  await tap('#btn-setup-next');
  await tap('#btn-accept-name');
  await page.locator('#btn-play').waitFor();
  if (stage) {
    await page.evaluate((s) => window.__hw.app.debugJump(s), stage);
    await page.locator('#btn-play').waitFor();
  }
  return { ctx, page, tap };
}

const play = async (page, tap) => {
  await tap('#btn-play');
  await page.waitForTimeout(300);
};

const step = async (page, n) => {
  for (let i = 0; i < n; i += 10) {
    await page.evaluate((k) => window.__hw.step(k), Math.min(10, n - i));
    await page.waitForTimeout(16);
  }
};

/** Where the fish is drawn and where the HUD boxes are (px), and whether the fish's ring is clear of them. */
async function where(page, name) {
  const r = await page.evaluate(() => {
    const app = window.__hw.app;
    const w = app.world;
    const p = app.renderer.project(w.body.pos.x, w.body.pos.y, w.body.pos.z);
    const W = innerWidth;
    const H = innerHeight;
    const box = (sel) => {
      const e = document.querySelector(sel);
      if (!e || e.closest('[hidden]') || getComputedStyle(e).visibility === 'hidden') return null;
      const b = e.getBoundingClientRect();
      return b.width > 1 ? [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] : null;
    };
    const fish = [Math.round(p.x * W), Math.round(p.y * H)];
    const r = 0.13 * H;
    const hit = (b) => b && fish[0] + r > b[0] && fish[0] - r < b[2] && fish[1] + r > b[1] && fish[1] - r < b[3];
    const boxes = { guide: box('#guide'), who: box('#hud-who'), bars: box('#hud-bars'), objective: box('#hud-objective'), stick: box('#touch .t-stick'), burst: box('#touch .t-burst'), rise: box('#touch .t-rise'), dive: box('#touch .t-dive'), caption: box('#hud-captions .caption') };
    const under = Object.entries(boxes).filter(([, b]) => hit(b)).map(([k]) => k);
    const marks = [...document.querySelectorAll('#threats .threat')].map((e) => `${e.textContent}@${Math.round(parseFloat(e.style.left) * W / 100)},${Math.round(parseFloat(e.style.top) * H / 100)}`);
    return { fish, shift: [+app.renderer.frameShift?.x?.toFixed(3), +app.renderer.frameShift?.y?.toFixed(3)], under, flow: document.getElementById('hud-flow')?.innerText ?? '', marks, boxes };
  });
  log.push(`${name} ${JSON.stringify(r)}`);
  console.log(name, JSON.stringify(r));
}

async function snap(page, name) {
  await page.waitForTimeout(200);
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  await where(page, name);
}

/** Hold the fish where a function puts it every few ms (the scene keeps playing, the fish stays put). */
async function hold(page, fnSrc, arg) {
  await page.evaluate(
    ([fnSrc, arg]) => {
      clearInterval(window.__hold);
      const fn = new Function('w', 'arg', fnSrc);
      window.__hold = setInterval(() => fn(window.__hw.app.world, arg), 4);
    },
    [fnSrc, arg],
  );
}
const unhold = (page) => page.evaluate(() => clearInterval(window.__hold));

if (want('night')) {
  // The night smolt run, a char warning close beside the fish on its right: the camera's look toward it puts the
  // fish low, its ring on the caption (the playtest's T605 had it under the guide's box instead).
  for (const vp of [PHONE, PHONE2]) {
    const tag = `${vp.width}x${vp.height}`;
    const { ctx, page, tap } = await life(vp, 2);
    await play(page, tap);
    await step(page, 30);
    await page.evaluate(() => {
      const w = window.__hw.app.world;
      for (const e of w.entities) if (['birdShadow', 'merganser', 'trout', 'seal'].includes(e.kind)) e.alive = false;
      window.__char = w.spawn('trout', { x: 40, y: -2.4, z: 5 }, { radius: 0.5, state: 'warn' });
    });
    await hold(page, `const s = w.stage; s.birdTimer = s.mergTimer = s.sealTimer = 1e9; w.body.pos = { x: 40, y: -2.4, z: 1 }; w.body.vel = { x: 0, y: 0, z: 0 }; w.body.yaw = 0; w.body.pitch = 0; w.body.energy = 1; const t = window.__char; t.pos = { x: 40, y: -2.4, z: 5 }; t.vel = { x: 0, y: 0, z: 0 }; t.state = 'warn'; t.timer = 99; t.alive = true;`);
    await page.waitForTimeout(2600);
    await snap(page, `night-char-${tag}`);
    await unhold(page);
    await ctx.close();
  }
}

if (want('estuary')) {
  // The estuary near the surface with a seal warning ahead and below: the camera looks toward it (the playtest's T687
  // and T755 had the fish at the very top edge, under the name line).
  for (const vp of [PHONE, PHONE2]) {
    const tag = `${vp.width}x${vp.height}`;
    const { ctx, page, tap } = await life(vp, 2);
    await play(page, tap);
    await step(page, 20);
    const x = await page.evaluate(() => window.__hw.app.world.p.get('smolt.estuaryStart') + 20);
    await page.evaluate(() => (window.__hw.app.world.stage.sealTimer = 0));
    await hold(page, `const s = w.stage; s.birdTimer = s.mergTimer = 1e9; for (const e of w.entities) if (['birdShadow','merganser','trout','gull'].includes(e.kind)) e.alive = false; for (const e of w.live('seal')) if (e.state === 'warn') e.timer = 99; w.body.pos.x = arg; w.body.pos.z = 1.5; w.body.pos.y = -0.35; w.body.vel = { x: 0, y: 0, z: 0 }; w.body.yaw = 0.3; w.body.pitch = 0.2; s.salt.ready = 0.6; w.body.energy = 1;`, x);
    for (let i = 0; i < 30; i++) {
      await step(page, 30);
      if (await page.evaluate(() => window.__hw.app.world.live('seal').some((t) => t.state === 'warn'))) break;
    }
    await page.waitForTimeout(2600);
    await snap(page, `estuary-top-${tag}`);
    // Details open (i) with the guide's step up.
    await tap('#touch .t-details');
    await page.waitForTimeout(800);
    await snap(page, `details-${tag}`);
    await unhold(page);
    await ctx.close();
  }
}

if (want('char')) {
  // A Dolly Varden between the camera and the fry.
  const { ctx, page, tap } = await life(PHONE, 1);
  await play(page, tap);
  await step(page, 60);
  await hold(page, `for (const e of w.entities) if (e.kind === 'merganser') e.alive = false; w.body.pos.x = 0; w.body.pos.y = -3; w.body.pos.z = 0; w.body.yaw = 0; w.body.pitch = 0;`);
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const app = window.__hw.app;
    const w = app.world;
    const c = app.renderer.camera.position;
    const f = w.body.pos;
    const t = w.live('trout')[0];
    clearInterval(window.__hold2);
    window.__hold2 = setInterval(() => {
      // Just in front of the fry, its head off to one side, so its flank lies across the line to the fry.
      const k = 0.9;
      const a = Math.atan2(f.z - c.z, f.x - c.x) + Math.PI / 2;
      t.pos = { x: c.x + (f.x - c.x) * k - Math.cos(a) * 1.2, y: c.y + (f.y - c.y) * k, z: c.z + (f.z - c.z) * k - Math.sin(a) * 1.2 };
      t.yaw = a;
      t.vel = { x: 0, y: 0, z: 0 };
      t.state = 'patrol';
      t.timer = 99;
    }, 4);
  });
  await page.waitForTimeout(900);
  await snap(page, 'char-lens');
  await page.evaluate(() => clearInterval(window.__hold2));
  await unhold(page);
  await ctx.close();
}

if (want('pool') || want('falls')) {
  const { ctx, page, tap } = await life(PHONE, 4);
  await play(page, tap);
  await step(page, 5);
  const place = (x, dz, yaw) =>
    hold(page, `for (const b of w.live('bear')) b.alive = false; for (const l of w.live('lure')) l.alive = false; for (const m of w.live('migrant')) m.alive = false; w.body.pos = { x: arg.x, y: -1.5, z: w.stage.homeMouth + arg.dz }; w.body.vel = { x: 0, y: 0, z: 0 }; w.body.yaw = arg.yaw; w.body.pitch = 0; w.progress.fat = 0.8;`, { x, dz, yaw });
  if (want('pool')) {
    // The foot of the rapids by the plunge pool, where the camera had come to rest inside a boulder.
    await place(149.5, 0, 0);
    await page.waitForTimeout(1500);
    await snap(page, 'pool-camera');
  }
  if (want('falls')) {
    // In the plunge pool facing back down the river: the falls behind.
    await place(152, 0, Math.PI * 0.9);
    await page.waitForTimeout(1500);
    await snap(page, 'falls-behind');
    // Facing across the pool, the falls off to the side, by the buttons.
    await place(152, -2, -1.2);
    await page.waitForTimeout(1500);
    await snap(page, 'falls-side');
  }
  await unhold(page);
  await ctx.close();
}

if (want('egg')) {
  // A first life's nest: the low-oxygen pocket, then the sculpin (in the open, then against a stone).
  const { ctx, page, tap } = await life(PHONE, 0);
  await play(page, tap);
  // Kept facing upstream and in the gravel, so no surge washes it out while the events come.
  await hold(page, `const s = w.stage; if (s.phase === 'alevin') { w.body.yaw = s.currentAngle + Math.PI; s.drift = 0; } w.body.energy = Math.max(w.body.energy, 0.6); w.progress.yolk = Math.max(w.progress.yolk, 0.2);`);
  for (let i = 0; i < 80; i++) {
    await step(page, 30);
    const t = await page.evaluate(() => {
      const th = window.__hw.app.world.stage.threats;
      return th ? `${th.active}|${th.pocket.phase}|${th.pocket.level.toFixed(2)}` : '';
    });
    if (t.startsWith('pocket|still')) break;
  }
  await page.waitForTimeout(500);
  await snap(page, 'egg-pocket');
  for (let i = 0; i < 120; i++) {
    await step(page, 30);
    const t = await page.evaluate(() => window.__hw.app.world.stage.threats?.active ?? '');
    if (t === 'sculpin') break;
  }
  await step(page, 60);
  // Out in the open, between stones.
  const st = await page.evaluate(() => {
    const th = window.__hw.app.world.stage.threats;
    const s = th.stones.slice().sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
    return s;
  });
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.body.pos.x = 0;
    w.body.pos.z = 0;
  });
  await page.waitForTimeout(600);
  await snap(page, 'egg-sculpin-open');
  await page.evaluate((s) => {
    const w = window.__hw.app.world;
    const d = Math.hypot(s.x, s.z) || 1;
    w.body.pos.x = s.x - (s.x / d) * (s.r + 0.1);
    w.body.pos.z = s.z - (s.z / d) * (s.r + 0.1);
  }, st);
  await page.waitForTimeout(600);
  await snap(page, 'egg-sculpin-stone');
  await unhold(page);
  await ctx.close();
}

if (want('card')) {
  // The fry's card after the egg, with the line carried from the nest and a new journal entry.
  for (const vp of [PHONE, PHONE2]) {
    const tag = `${vp.width}x${vp.height}`;
    const { ctx, page, tap } = await life(vp, 0);
    await play(page, tap);
    await step(page, 10);
    await page.evaluate(() => window.__hw.completeStage());
    await page.locator('#btn-play').waitFor();
    await page.evaluate(() => window.__hw.app.messages.toast([{ id: 'egg.emergence', title: 'Emergence' }]));
    await page.waitForTimeout(500);
    writeFileSync(`${OUT}/${PREFIX}-card-${tag}.png`, await page.screenshot());
    const r = await page.evaluate(() => {
      const b = (s) => {
        const e = document.querySelector(s);
        if (!e) return null;
        const r = e.getBoundingClientRect();
        return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)];
      };
      return { objective: b('#card-objective'), sticky: b('.sticky-actions'), chip: getComputedStyle(document.getElementById('journal-chip')).visibility, note: b('#stage-note'), more: !document.getElementById('screen-more')?.hidden };
    });
    log.push(`card ${tag} ${JSON.stringify(r)}`);
    console.log('card', tag, JSON.stringify(r));
    await ctx.close();
  }
}

if (want('turn')) {
  // The alevin turned by the stick, 60% and fully to the right, for half a second of play.
  const { ctx, page, tap } = await life(PHONE, 0);
  await play(page, tap);
  // Past hatching (the egg itself can't turn).
  for (let i = 0; i < 60; i++) {
    await step(page, 30);
    if (await page.evaluate(() => window.__hw.app.world.stage.phase === 'alevin')) break;
  }
  const cdp = await page.context().newCDPSession(page);
  for (const share of [0.6, 1]) {
    const y0 = await page.evaluate(() => window.__hw.app.world.body.yaw);
    const p0 = await page.evaluate(() => ({ ...window.__hw.app.world.body.pos }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 100, y: 270, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 100 + 58 * share, y: 270, id: 1 }] });
    await page.evaluate(() => window.__hw.step(30));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const r = await page.evaluate(([y0, p0]) => {
      const w = window.__hw.app.world;
      const d = Math.atan2(Math.sin(w.body.yaw - y0), Math.cos(w.body.yaw - y0));
      return { deg: Math.round((d * 180) / Math.PI), crawled: +Math.hypot(w.body.pos.x - p0.x, w.body.pos.z - p0.z).toFixed(3) };
    }, [y0, p0]);
    log.push(`turn ${share} half a second: ${JSON.stringify(r)}`);
    console.log('turn', share, JSON.stringify(r));
  }
  await ctx.close();
}

if (want('desktop')) {
  // A computer, 1280x720: the smolt run with several marks at once.
  const { ctx, page } = await life({ width: 1280, height: 720 }, 2, { touch: false });
  await page.locator('#btn-play').click();
  for (let i = 0; i < 14; i++) {
    await step(page, 120);
    const n = await page.evaluate(() => document.querySelectorAll('#threats .threat').length);
    if (n >= 2) break;
  }
  await snap(page, 'desktop-markers');
  await ctx.close();
}

await browser.close();
writeFileSync(`${OUT}/${PREFIX}-log.txt`, log.join('\n') + '\n');
