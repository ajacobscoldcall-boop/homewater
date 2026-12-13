// Before-and-after shots for the sixth phone playtest's fixes (docs/aiplay/fixes-phone6.md): marks and their words on a
// phone held sideways (863x360, touch) and on a computer: a Dolly Varden and a merganser at once, things behind the
// camera, the egg's flow arrow in the flood, the smolt run's split, seals and an orca with the way to turn. Each scene
// is played in the build before the fixes and the build after, and saved side by side (before left, after right), with
// a log of every mark's words, its arrow's direction and whether any part of it lies on a control or HUD box.
// Not part of the smoke suite. Usage: build both, start `npx vite preview` for each, then
//   BEFORE=4381 AFTER=4382 node tests/smoke/aifix-ph6-shots.mjs [outDir] [prefix]
// ONLY=egg,lake2,lakeopen,behind,split,seal,oceanseal,orca,desktop   Q=low|medium|high (default low)
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-ph6';
const PREFIX = process.argv[3] ?? 'aifix-ph6';
const Q = process.env.Q ?? 'low';
const PORTS = { before: process.env.BEFORE ?? 4381, after: process.env.AFTER ?? 4382 };
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const want = (k) => !ONLY || ONLY.includes(k);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const log = [];
const PHONE = { width: 863, height: 360 };
const DESK = { width: 1280, height: 720 };

/** A new Field guide first life (the defaults), jumped to a stage. */
async function life(port, viewport, stage, touch = true) {
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
    let s = 4242;
    Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  });
  await page.goto(`http://localhost:${port}/?quality=${Q}`);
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
  // Play through the DOM (touch, or a click that pointer lock would swallow).
  await page.evaluate(() => document.getElementById('btn-play').click());
  await page.waitForTimeout(300);
  return { ctx, page };
}

const step = async (page, n) => {
  for (let i = 0; i < n; i += 10) {
    await page.evaluate((k) => window.__hw.step(k), Math.min(10, n - i));
    await page.waitForTimeout(16);
  }
};

/** Run a function on the world every few ms (the scene keeps drawing; the fish and hunters stay where they are put). */
async function hold(page, fnSrc) {
  await page.evaluate((fnSrc) => {
    clearInterval(window.__hold);
    const fn = new Function('w', fnSrc);
    window.__hold = setInterval(() => fn(window.__hw.app.world), 4);
  }, fnSrc);
}

/** Every mark's words, the way its arrow points, how many lines its label takes and what it lies on. */
async function marks(page) {
  return page.evaluate(() => {
    const rect = (e) => {
      const b = e.getBoundingClientRect();
      return b.width > 0.5 && b.height > 0.5 ? b : null;
    };
    const shown = (e) => e && !e.closest('[hidden]') && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none';
    const boxes = [];
    for (const [name, sel] of [['stick', '#touch .t-stick'], ['rise', '#touch .t-rise'], ['dive', '#touch .t-dive'], ['burst', '#touch .t-burst'], ['act', '#touch .t-act'], ['pass', '#touch .t-pass'], ['details', '#touch .t-details'], ['pause', '#touch .t-pause'], ['guide', '#guide'], ['caption', '#hud-captions .caption'], ['rings', '#hud-vitals-wrap'], ['objective', '#hud-objective'], ['map', '#hud-oceanmap']]) {
      for (const e of document.querySelectorAll(sel)) if (shown(e) && rect(e)) boxes.push([name, rect(e)]);
    }
    const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    return [...document.querySelectorAll('#threats .threat')]
      .filter((e) => shown(e))
      .map((e) => {
        const parts = [...e.children].filter((c) => shown(c)).map(rect).filter(Boolean);
        const span = e.querySelector('span');
        const lh = span ? parseFloat(getComputedStyle(span).lineHeight) || 15 : 15;
        const lines = span && span.textContent ? Math.round(span.getBoundingClientRect().height / lh) : 0;
        const arrow = e.querySelector('.arrow');
        const m = arrow && getComputedStyle(arrow).transform;
        let deg = null;
        if (m && m !== 'none') {
          const v = m.match(/matrix\(([^)]+)\)/)[1].split(',').map(Number);
          // The arrow is drawn pointing up (rotate(angle + 90deg)): its direction is atan2(b, a) - 90deg.
          deg = Math.round((Math.atan2(v[1], v[0]) * 180) / Math.PI - 90);
        }
        const on = boxes.filter(([, b]) => parts.some((p) => hit(p, b))).map(([n]) => n);
        return { text: span?.textContent ?? '', lines, arrowDeg: deg, on };
      });
  });
}

const shots = {};
async function snap(page, which, name) {
  await page.waitForTimeout(400);
  const png = await page.screenshot();
  shots[`${name}|${which}`] = png;
  const ms = await marks(page);
  const chip = await page.evaluate(() => [document.getElementById('hud-flow')?.innerText, document.getElementById('hud-water')?.innerText, document.getElementById('flow-arrow-label')?.hidden === false ? document.getElementById('flow-arrow-label').innerText : ''].filter(Boolean).join(' | '));
  const line = `${name} ${which}: ${JSON.stringify(ms)} chips: ${chip}`;
  log.push(line);
  console.log(line);
}

async function sideBySide(name) {
  const a = shots[`${name}|before`];
  const b = shots[`${name}|after`];
  if (!a || !b) return;
  const ctx = await browser.newContext({ viewport: { width: 100, height: 100 } });
  const page = await ctx.newPage();
  await page.setContent(`<body style="margin:0;background:#000;display:flex;gap:6px"><figure style="margin:0"><img src="data:image/png;base64,${a.toString('base64')}"><figcaption style="color:#fff;font:14px sans-serif;padding:4px">before</figcaption></figure><figure style="margin:0"><img src="data:image/png;base64,${b.toString('base64')}"><figcaption style="color:#fff;font:14px sans-serif;padding:4px">after</figcaption></figure></body>`);
  await page.waitForTimeout(100);
  const size = await page.evaluate(() => ({ w: document.body.scrollWidth, h: document.body.scrollHeight }));
  await page.setViewportSize({ width: size.w, height: size.h });
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  await ctx.close();
}

/** One scene in both builds. */
async function scene(name, fn) {
  if (!want(name.split('-')[0])) return;
  for (const which of ['before', 'after']) {
    try {
      await fn(PORTS[which], which, name);
    } catch (e) {
      console.error(name, which, e.message);
    }
  }
  await sideBySide(name);
}

// 1. The flood in the nest, the alevin facing downstream: the arrow beside it shows where upstream is.
await scene('egg-flood', async (port, which, name) => {
  const { ctx, page } = await life(port, PHONE, 0);
  await hold(page, `const s = w.stage; if (s.phase === 'alevin') { s.drift = 0; } w.body.energy = Math.max(w.body.energy, 0.6); w.progress.yolk = Math.max(w.progress.yolk, 0.2);`);
  for (let i = 0; i < 200; i++) {
    await step(page, 30);
    if (await page.evaluate(() => window.__hw.app.world.stage.threats?.active === 'flood' && window.__hw.app.world.stage.threats?.flood?.phase !== 'warn')) break;
  }
  await hold(page, `const s = w.stage; s.drift = 0; w.body.yaw = s.currentAngle + 1.3; w.body.energy = Math.max(w.body.energy, 0.6); w.progress.yolk = Math.max(w.progress.yolk, 0.2);`);
  await page.waitForTimeout(800);
  await snap(page, which, name);
  await ctx.close();
});

/** The fry in summer, by day, near the weed edge or out in open water, with a Dolly Varden and a merganser warning. */
async function lakeTwo(port, which, name, open, viewport = PHONE, touch = true) {
  const { ctx, page } = await life(port, viewport, 1, touch);
  await hold(page, `for (const e of w.entities) if (e.kind === 'trout' && e.state !== 'patrol') { e.state = 'patrol'; e.timer = 0; } for (const e of w.live('merganser')) e.alive = false; w.body.energy = 1;`);
  for (let i = 0; i < 200; i++) {
    await step(page, 30);
    if (await page.evaluate(() => window.__hw.app.world.stage.phase === 'summer')) break;
  }
  await page.evaluate((open) => {
    const w = window.__hw.app.world;
    for (const e of w.entities) if (e.kind === 'trout' || e.kind === 'merganser') e.alive = false;
    const x = open ? 4 : -15;
    window.__m = w.spawn('merganser', { x: x + 4, y: 0, z: 3 }, { radius: 0.6, state: 'warn', timer: 99 });
    window.__c = w.spawn('trout', { x: x + 7, y: -3, z: -4 }, { radius: 0.5, state: 'warn', timer: 99 });
    window.__c.home = { ...window.__c.pos };
  }, open);
  await hold(page, `const x = ${open ? 4 : -15}; w.body.pos = { x, y: -2.2, z: 0 }; w.body.vel = { x: 0, y: 0, z: 0 }; w.body.yaw = 3.4; w.body.pitch = 0; w.body.energy = 1; if (!w.entities.includes(window.__m)) window.__m = w.spawn('merganser', { x: x + 4, y: 0, z: 3 }, { radius: 0.6, state: 'warn', timer: 99 }); if (!w.entities.includes(window.__c)) { window.__c = w.spawn('trout', { x: x + 7, y: -3, z: -4 }, { radius: 0.5, state: 'warn', timer: 99 }); window.__c.home = { ...window.__c.pos }; } const m = window.__m; m.pos = { x: x + 4, y: 0, z: 3 }; m.vel = { x: 0, y: 0, z: 0 }; m.state = 'warn'; m.timer = 1.6; m.alive = true; const c = window.__c; c.pos = { x: x + 7, y: -3, z: -4 }; c.vel = { x: 0, y: 0, z: 0 }; c.state = 'warn'; c.timer = 1.1; c.alive = true; const s = w.stage; s.mergTimer = 1e9;`);
  await page.waitForTimeout(1500);
  await snap(page, which, name);
  await ctx.close();
}
await scene('lake2-weeds', (port, which, name) => lakeTwo(port, which, name, false));
await scene('lakeopen-deep', (port, which, name) => lakeTwo(port, which, name, true));

// 3. Hunters behind the camera: a Dolly Varden behind the fry, a little off to one side.
await scene('behind-char', async (port, which, name) => {
  const { ctx, page } = await life(port, PHONE, 1);
  await hold(page, `for (const e of w.entities) if (e.kind === 'trout' && e.state !== 'patrol') { e.state = 'patrol'; e.timer = 0; } for (const e of w.live('merganser')) e.alive = false; w.body.energy = 1;`);
  for (let i = 0; i < 200; i++) {
    await step(page, 30);
    if (await page.evaluate(() => window.__hw.app.world.stage.phase === 'summer')) break;
  }
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const e of w.entities) if (e.kind === 'trout' || e.kind === 'merganser') e.alive = false;
    window.__c = w.spawn('trout', { x: -14, y: -4, z: -1 }, { radius: 0.5, state: 'warn', timer: 99 });
    window.__c.home = { ...window.__c.pos };
  });
  // The fish faces +x; the char is behind it, below and a little to its right.
  await hold(page, `w.body.pos = { x: 6, y: -3, z: 0 }; w.body.vel = { x: 0, y: 0, z: 0 }; w.body.yaw = 0; w.body.pitch = 0; w.body.energy = 1; const c = window.__c; c.pos = { x: -14, y: -4, z: -1 }; c.vel = { x: 0, y: 0, z: 0 }; c.state = 'warn'; c.timer = 1.4; c.alive = true; w.stage.mergTimer = 1e9;`);
  await page.waitForTimeout(1500);
  await snap(page, which, name);
  await ctx.close();
});

// 3b. A merganser to the fry's right, level with it: its edge arrow lands at the right edge, over Rise.
await scene('rightedge-merganser', async (port, which, name) => {
  const { ctx, page } = await life(port, PHONE, 1);
  await hold(page, `for (const e of w.entities) if (e.kind === 'trout' && e.state !== 'patrol') { e.state = 'patrol'; e.timer = 0; } for (const e of w.live('merganser')) e.alive = false; w.body.energy = 1;`);
  for (let i = 0; i < 200; i++) {
    await step(page, 30);
    if (await page.evaluate(() => window.__hw.app.world.stage.phase === 'summer')) break;
  }
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const e of w.entities) if (e.kind === 'trout' || e.kind === 'merganser') e.alive = false;
    window.__m = w.spawn('merganser', { x: 3, y: 0, z: 9 }, { radius: 0.6, state: 'warn', timer: 99 });
  });
  await hold(page, `w.body.pos = { x: 6, y: -2.5, z: 0 }; w.body.vel = { x: 0, y: 0, z: 0 }; w.body.yaw = 0; w.body.pitch = 0; w.body.energy = 1; const m = window.__m; m.pos = { x: 3, y: 0, z: 9 }; m.vel = { x: 0, y: 0, z: 0 }; m.state = 'warn'; m.timer = 1.6; m.alive = true; w.stage.mergTimer = 1e9;`);
  await page.waitForTimeout(1500);
  await snap(page, which, name);
  await ctx.close();
});

// 4. The smolt run's split coming into view, with the Field guide's step about it.
await scene('split', async (port, which, name) => {
  const { ctx, page } = await life(port, PHONE, 2);
  await step(page, 30);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const e of w.entities) if (['birdShadow', 'merganser', 'trout', 'seal'].includes(e.kind)) e.alive = false;
  });
  await hold(page, `const s = w.stage; s.birdTimer = s.mergTimer = s.sealTimer = 1e9; if (w.body.pos.x < 88) w.body.pos = { x: 88, y: -2, z: 3.5 }; w.body.energy = 1;`);
  // Turned a little toward the far (left) bank, as a fish drifting about does.
  await hold(page, `const s = w.stage; s.birdTimer = s.mergTimer = s.sealTimer = 1e9; w.body.pos = { x: 92, y: -2, z: 3.5 }; w.body.vel = { x: 0, y: 0, z: 0 }; w.body.yaw = -0.9; w.body.energy = 1;`);
  await page.waitForTimeout(2500);
  await snap(page, which, name);
  await ctx.close();
});

// 5. A seal ahead in the estuary, the fish facing downstream.
await scene('seal-estuary', async (port, which, name) => {
  const { ctx, page } = await life(port, PHONE, 2);
  await step(page, 30);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const e of w.entities) if (['birdShadow', 'merganser', 'trout', 'seal', 'gull'].includes(e.kind)) e.alive = false;
    window.__s = w.spawn('seal', { x: 312, y: -5.5, z: 4 }, { radius: 1.2, state: 'warn', timer: 99 });
  });
  await hold(page, `const s = w.stage; s.birdTimer = s.mergTimer = s.sealTimer = 1e9; if (s.gullTimer !== undefined) s.gullTimer = 1e9; w.body.pos = { x: 292, y: -2.5, z: 2 }; w.body.vel = { x: 0, y: 0, z: 0 }; w.body.yaw = 0.15; w.body.energy = 1; const e = window.__s; e.pos = { x: 312, y: -5.5, z: 4 }; e.vel = { x: 0, y: 0, z: 0 }; e.state = 'warn'; e.timer = 1.5; e.alive = true;`);
  await page.waitForTimeout(1500);
  await snap(page, which, name);
  await ctx.close();
});

/** At sea, a hunter off to one side ahead of the fish, warning. */
async function seaHunter(port, which, name, kind) {
  const { ctx, page } = await life(port, PHONE, 3);
  await step(page, 120);
  await page.evaluate((kind) => {
    const w = window.__hw.app.world;
    for (const e of w.entities) if (['orca', 'shark', 'seal'].includes(e.kind)) e.alive = false;
    const f = w.body.pos;
    window.__h = w.spawn(kind, { x: f.x + 7, y: f.y - 2, z: f.z + 7 }, { radius: 1.2, state: 'warn', timer: 99 });
    window.__f = { ...f };
  }, kind);
  await hold(page, `const f = window.__f; w.body.pos = { ...f }; w.body.vel = { x: 0, y: 0, z: 0 }; w.body.yaw = 0; w.body.pitch = 0; w.body.energy = 1; const e = window.__h; e.pos = { x: f.x + 7, y: f.y - 2, z: f.z + 7 }; e.vel = { x: 0, y: 0, z: 0 }; e.state = 'warn'; e.timer = 1.5; e.alive = true;`);
  await page.waitForTimeout(1500);
  await snap(page, which, name);
  await ctx.close();
}
await scene('oceanseal', (port, which, name) => seaHunter(port, which, name, 'seal'));
await scene('orca', (port, which, name) => seaHunter(port, which, name, 'orca'));

// 6. A computer: the two lake hunters near the weeds.
await scene('desktop-lake2', (port, which, name) => lakeTwo(port, which, name, false, DESK, false));

await browser.close();
writeFileSync(`${OUT}/${PREFIX}-log.txt`, log.join('\n') + '\n');
