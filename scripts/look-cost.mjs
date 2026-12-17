/**
 * What the photographic look costs, per place, at the High preset: the same frame (same seed, same moment, same
 * camera; the scenes of tests/smoke/lookScenes.mjs) drawn with the look natural and photographic in turn in one page,
 * switched through window.__hw.look (as Settings, Graphics, Look does), round after round, so a busy machine slows
 * both alike. Each timing is one whole frame's drawing (Renderer.redraw: shadows, the scene, the finish) waited for
 * with a one-pixel read; the fastest of each look's timings is kept (other work on a busy machine only ever slows a frame) and the
 * ratio printed.
 *
 *   npm run build && PW_PORT=4492 node scripts/look-cost.mjs [--rounds=3] [--frames=5] [--only=egg,fry] [--looktune=<JSON>] [--variants=<JSON list>] [--dir=dist]
 *
 * --warm draws one untimed photographic frame after each natural one, before the variants (the first is slower).
 * --set=look3 times the third round's fish and hunter scenes (docs/look3.md) instead of the places.
 * --variants='[{}, {"shadow":0}, {"post":false}]' times each set of overrides of the photographic look (finish fields
 * and `shading`, look.ts LOOK_TUNE) in the same page, interleaved with the natural look, round after round.
 *
 * Headless Chromium draws with software GL (SwiftShader, on the CPU): read the ratios, not the milliseconds.
 * --looktune passes finish and shading overrides to the photographic look (look/look.ts, LOOK_TUNE).
 */
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';
import { LOOK3_SCENES, SCENES as PLACES, dryScene, stageScene } from '../tests/smoke/lookScenes.mjs';

const port = Number(process.env.PW_PORT ?? 4492);
const args = process.argv.slice(2);
const arg = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const rounds = Number(arg('rounds', 3));
const frames = Number(arg('frames', 5));
const only = arg('only', null)?.split(',');
const tune = arg('looktune', null);
const dir = arg('dir', 'dist');
const variants = JSON.parse(arg('variants', '[{}]'));
const warm = args.includes('--warm');
// --set=look3: the third round's fish and hunter scenes (docs/look3.md) instead of one per place.
const SCENES = arg('set', 'places') === 'look3' ? LOOK3_SCENES : PLACES;

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort', '--outDir', dir], { stdio: 'pipe' });
const base = `http://localhost:${port}/?quality=high${tune ? `&looktune=${encodeURIComponent(tune)}` : ''}`;
for (let i = 0; i < 100; i++) {
  try {
    if ((await fetch(base)).ok) break;
  } catch {
    // not up yet
  }
  await new Promise((r) => setTimeout(r, 200));
}
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function boot(title) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(() => {
    let seed = 20261211;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    window.__seedRandom = (n) => (seed = n);
    localStorage.setItem('homewater.settings', JSON.stringify({ gore: 'documentary', volume: 0, muted: true, contentSeen: true, look: 'natural' }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
    Element.prototype.requestPointerLock = function () {};
  });
  await page.goto(base);
  await page.waitForFunction(() => window.__hw?.app?.renderer);
  await page.evaluate(() => {
    const r = window.__hw.app.renderer;
    const draw = r.render.bind(r);
    r.render = (w) => draw(w, 0);
  });
  if (title) return page;
  await page.evaluate(() => window.__seedRandom(4242));
  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  await page.locator('.grid3 button.choice', { hasText: '♀' }).first().click().catch(() => {});
  await page.evaluate(() => document.getElementById('btn-setup-next').click());
  await page.waitForSelector('#btn-accept-name');
  await page.evaluate(() => document.getElementById('btn-accept-name').click());
  return page;
}

/** Switch the look, let the stage rebuild and its shaders compile, then time `frames` redraws; the median in ms. */
async function time(page, look, tuned) {
  await page.evaluate(([l, t]) => {
    if (t) window.__hw.lookTune(t);
    window.__hw.look(l);
  }, [look, tuned ?? null]);
  // A few real frames: the rebuild, the finish's targets, shader compiles, textures arriving.
  await page.waitForTimeout(2500);
  return page.evaluate((n) => {
    const r = window.__hw.app.renderer;
    const gl = r.renderer.getContext();
    const px = new Uint8Array(4);
    const ms = [];
    for (let i = 0; i < n + 1; i++) {
      const s = performance.now();
      r.redraw();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (i > 0) ms.push(performance.now() - s);
    }
    return Math.min(...ms);
  }, frames);
}

// The fastest timing of each look: on a shared machine the slow ones are other work getting in the way.
const median = (xs) => Math.min(...xs);
const rows = [];
const names = [...SCENES.map((s) => s.name), ...(SCENES === PLACES ? ['dry'] : [])].filter((n) => !only || only.includes(n));
try {
  let page = null;
  for (const name of names) {
    if (name === 'dry') {
      await page?.close();
      page = await boot(true);
      await dryScene(page);
    } else {
      page ??= await boot(false);
      await stageScene(page, SCENES.find((s) => s.name === name));
    }
    const off = [];
    const on = variants.map(() => []);
    for (let k = 0; k < rounds; k++) {
      off.push(await time(page, 'natural'));
      // The first photographic frame after the natural one is slower whatever it draws (look3: about +40 ms on the
      // grounds under SwiftShader), which favoured every variant but the first; --warm draws one untimed first.
      if (warm) await time(page, 'photographic', variants[0]);
      for (const [i, v] of variants.entries()) on[i].push(await time(page, 'photographic', v));
    }
    for (const [i, v] of variants.entries()) {
      const row = { name, variant: JSON.stringify(v), off: median(off), on: median(on[i]) };
      row.ratio = row.on / row.off;
      rows.push(row);
      process.stderr.write(`${name} ${row.variant}: natural ${row.off.toFixed(0)} ms, photographic ${row.on.toFixed(0)} ms, ×${row.ratio.toFixed(2)}  (natural ${off.map((x) => x.toFixed(0)).join('/')}, photographic ${on[i].map((x) => x.toFixed(0)).join('/')})\n`);
    }
    await page.evaluate(() => (window.__hw.app.mode = 'menu'));
  }
  await page?.close();
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill();
}
console.log(`| Place | variant | natural (ms) | photographic (ms) | × |${tune ? ` (looktune ${tune})` : ''}`);
console.log('|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.name} | \`${r.variant}\` | ${r.off.toFixed(0)} | ${r.on.toFixed(0)} | ${r.ratio.toFixed(2)} |`);
