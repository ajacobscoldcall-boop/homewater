// Before-and-after shots for the seventh AI playtests' fixes (docs/aiplay/fixes-firsttimer7.md): the egg's guide box
// between dangers, swim-up without "sink deeper", the river bear's line, and edge arrows with their words (each
// arrow's drawn direction logged beside its words). Each scene is played in the build before the fixes and the build
// after, and saved side by side (before left, after right). Not part of the smoke suite. Usage: build both, start
// `npx vite preview` for each, then
//   BEFORE=4382 AFTER=4381 node tests/smoke/aifix-ft7-shots.mjs [outDir] [prefix]
// ONLY=eggwait,swimup,bear,marks   Q=low|medium|high (default low)
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-ft7';
const PREFIX = process.argv[3] ?? 'aifix-ft7';
const Q = process.env.Q ?? 'low';
const PORTS = { before: process.env.BEFORE ?? 4382, after: process.env.AFTER ?? 4381 };
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const want = (k) => !ONLY || ONLY.includes(k);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const log = [];
const DESK = { width: 1280, height: 720 };

/** A new Field guide first life (the defaults), optionally jumped to a stage. */
async function life(port, stage) {
  const ctx = await browser.newContext({ viewport: DESK, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
    Element.prototype.requestPointerLock = function () {
      return Promise.resolve();
    };
    let s = 4242;
    Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  });
  await page.goto(`http://localhost:${port}/?quality=${Q}`);
  await page.locator('#btn-new').click();
  await page.locator('#btn-setup-next').click();
  await page.locator('#btn-accept-name').click();
  await page.locator('#btn-play').waitFor();
  if (stage !== undefined) {
    await page.evaluate((s) => window.__hw.app.debugJump(s), stage);
    await page.locator('#btn-play').waitFor();
  }
  await page.evaluate(() => document.getElementById('btn-play').click());
  await page.waitForTimeout(300);
  return { ctx, page };
}

/** Every mark's words and the way its arrow points (degrees, 0 = right, -90 = up). */
async function marks(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('#threats .threat')]
      .filter((e) => e.isConnected && getComputedStyle(e).display !== 'none')
      .map((e) => {
        const r = Number(((e.querySelector('.arrow')?.style.transform ?? '').match(/rotate\(([-\d.e]+)rad\)/) ?? [])[1]);
        return { text: e.querySelector('span')?.textContent ?? '', arrowDeg: Number.isFinite(r) ? Math.round(((r - Math.PI / 2) * 180) / Math.PI) : null };
      }),
  );
}

const shots = {};
async function snap(page, which, name) {
  await page.waitForTimeout(300);
  shots[`${name}|${which}`] = await page.screenshot();
  const text = await page.evaluate(() => ({
    guide: document.getElementById('guide')?.hidden === false ? document.getElementById('guide').innerText.replace(/\s+/g, ' ') : '(no guide box)',
    caption: document.getElementById('hud-captions')?.innerText.replace(/\s+/g, ' ') ?? '',
    chip: [document.getElementById('hud-flow')?.innerText, document.getElementById('hud-water')?.innerText].filter(Boolean).join(' | '),
  }));
  const line = `${name} ${which}: guide: ${text.guide} | caption: ${text.caption} | chip: ${text.chip} | marks: ${JSON.stringify(await marks(page))}`;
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

async function scene(name, fn) {
  if (!want(name)) return;
  for (const which of ['before', 'after']) {
    try {
      await fn(PORTS[which], which, name);
    } catch (e) {
      console.error(name, which, e.message);
    }
  }
  await sideBySide(name);
}

/**
 * The egg played in the page a frame at a time: facing upstream, crawling out of the pocket, hiding low for the
 * sculpin, until `stop` (a function source over the egg's scratch `s` and the world `w`) holds.
 */
async function eggUntil(page, stopSrc, maxSteps = 60 * 200) {
  return page.evaluate(
    ({ stopSrc, maxSteps }) => {
      const stop = new Function('s', 'w', stopSrc);
      const app = window.__hw.app;
      for (let i = 0; i < maxSteps; i++) {
        const w = app.world;
        if (!w || w.stageId !== 'egg' || w.status !== 'playing') return 'left';
        const s = w.stage;
        if (stop(s, w)) return 'ok';
        w.body.yaw = s.currentAngle + Math.PI;
        if (s.threats?.active === 'pocket' && s.threats.pocket) {
          const p = s.threats.pocket;
          const dx = w.body.pos.x - p.x;
          const dz = w.body.pos.z - p.z;
          const d = Math.hypot(dx, dz) || 1;
          w.body.pos.x += (dx / d) * 0.02;
          w.body.pos.z += (dz / d) * 0.02;
        }
        window.__hw.step(1);
      }
      return 'timeout';
    },
    { stopSrc, maxSteps },
  );
}

// 1. Between the sculpin and the flood: the guide box says what to do meanwhile (before: no box).
await scene('eggwait', async (port, which, name) => {
  const { ctx, page } = await life(port);
  // Between the sculpin leaving and the flood coming: the box waits for the flood's step.
  await eggUntil(page, 'if (s.threats.active === "sculpin") window.__sawSculpin = true; return !!window.__sawSculpin && s.threats.active === null;');
  await page.evaluate(() => window.__hw.step(60 * 2));
  await snap(page, which, name);
  await ctx.close();
});

// 2. Swim-up with the current working the alevin loose: the guide's "swim straight up" alone (before: "sink deeper" too).
await scene('swimup', async (port, which, name) => {
  const { ctx, page } = await life(port);
  await eggUntil(page, 'return !!s.ready;');
  // Turned side-on to the flow for a moment, as the playtester waited: the drift builds and the loosening line comes.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (let i = 0; i < 150 && w.status === 'playing' && w.stageId === 'egg'; i++) {
      w.body.yaw = w.stage.currentAngle + Math.PI / 2;
      window.__hw.step(1);
    }
  });
  await snap(page, which, name);
  await ctx.close();
});

// 3. A river bear warns at a fish just below it: the line says what drops it back.
await scene('bear', async (port, which, name) => {
  const { ctx, page } = await life(port, 4);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const l of w.live('lure')) l.alive = false;
    const bears = w.live('bear').filter((b) => b.pos.x > 90 && b.pos.x < 150).sort((a, b) => a.pos.x - b.pos.x);
    const bear = bears[0];
    for (const b of w.live('bear')) if (b !== bear) b.alive = false;
    w.body.pos = { x: bear.pos.x - 4, y: -1, z: bear.pos.z * 0.4 };
    w.body.vel = { x: 0, y: 0, z: 0 };
    w.body.yaw = 0;
    w.progress.fat = 0.35;
    for (let i = 0; i < 60 * 12 && bear.state !== 'warn'; i++) {
      w.body.vel = { x: 0, y: 0, z: 0 };
      window.__hw.step(1);
    }
    window.__hw.step(20);
  });
  await snap(page, which, name);
  await ctx.close();
});

// 4. Edge arrows: the coast's TRACK mark (MARK_STAGE=5: the grounds' sites) while the fish turns slowly, until a site's arrow leans well up (between 40 and 75
// degrees from level), where the old near-equilateral triangle read as pointing a third of the way round.
await scene('marks', async (port, which, name) => {
  const { ctx, page } = await life(port, Number(process.env.MARK_STAGE ?? 4));
  for (let i = 0; i < 160; i++) {
    await page.evaluate((pitch) => {
      const w = window.__hw.app.world;
      w.body.yaw += 0.03;
      w.body.pitch = pitch;
      if (w.stageId === 'return') w.progress.fat = 1;
      w.body.vel = { x: 0, y: 0, z: 0 };
      window.__hw.step(1);
    }, Number(process.env.PITCH ?? 0.5));
    await page.waitForTimeout(40);
    const ms = await marks(page);
    if (ms.some((m) => /turn (left|right)/.test(m.text) && m.arrowDeg !== null && Math.abs(m.arrowDeg) > 40 && Math.abs(m.arrowDeg) < 140 && Math.abs(Math.abs(m.arrowDeg) - 90) > 15)) break;
  }
  await snap(page, which, name);
  await ctx.close();
});

// 5. The arrow glyph at a lean "turn right" arrow's angle (up and right, 60 degrees from level, as MarkWords leans one
// that the camera puts near the top edge's middle): the game's own marker, its arrow held at that angle while the
// HUD is paused from redrawing it, in each build. The old near-equilateral triangle reads as pointing left.
await scene('glyph', async (port, which, name) => {
  const { ctx, page } = await life(port, 5);
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    // A marker as hudView.ts draws an edge arrow (div.threat.off > div.arrow + span), with the game's own CSS, held
    // still: the HUD does not redraw it. rotate(angle + 90deg) with angle -60deg (up and to the right).
    const el = document.createElement('div');
    el.className = 'threat opening off';
    el.id = 'frozen-mark';
    el.style.left = '62%';
    el.style.top = '16%';
    const arrow = document.createElement('div');
    arrow.className = 'arrow';
    arrow.style.transform = 'rotate(30deg)';
    const label = document.createElement('span');
    label.textContent = 'best gravel · busy · turn right (D)';
    el.append(arrow, document.createElement('i'), label);
    document.getElementById('threats').append(el);
    // The HUD rewrites its own markers each frame; this one is left alone. Hide the HUD's so only this one shows.
    const st = document.createElement('style');
    st.textContent = '#threats .threat:not(#frozen-mark) { visibility: hidden; }';
    document.head.append(st);
  });
  await snap(page, which, name);
  await ctx.close();
});

writeFileSync(`${OUT}/${PREFIX}-log.txt`, log.join('\n') + '\n');
await browser.close();
