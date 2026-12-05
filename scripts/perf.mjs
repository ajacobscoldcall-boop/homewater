/**
 * Measures frames per second and draw calls per stage at each graphics preset,
 * in Chromium with software GL (SwiftShader), a stand-in for a weak laptop GPU.
 *
 *   npm run build && PW_PORT=4182 npm run perf -- [presets...] [--seconds=3] [--stages=fry,ocean] [--aa=on|off] [--shots=dir] [--dir=dist] [--lake]
 * --lake measures the return in the lake at its end instead of at sea.
 * --coast measures the return near the coastline beside the home mouth, looking along the shore (where the set nets stand, env/setNets.ts).
 * --weather=rain|clear fixes the weather (weather.ts): rain is the costliest look (heavy cloud, rain rings, wind); clear has none.
 * --run=x sets the year's run size (1 = typical) before the spawning grounds are filled, so the crowd there is a known size.
 * --egg=silt measures the egg stage with the silt settled round the nest (eggThreats.ts), its heaviest look.
 * --fry=night measures the fry stage at night in the lake's summer (fryDay in fry.ts; fryNight.ts lights the fry), past the lesson if there is one.
 * --ocean=<marker> measures the ocean at a season (oceanRoute.ts): 0 the first summer on the coast (the default start),
 *   2 the first winter far out, 3 a later spring, 4 a later summer, 5 a later autumn; a fish 3 years at sea resumes there.
 *
 * --dir serves another build folder (e.g. a build of an older commit, to compare).
 *
 * Presets default to: low medium high auto. Prints a Markdown table.
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const port = Number(process.env.PW_PORT ?? 4182);
const args = process.argv.slice(2);
const lock = args.includes('--lock');
const seconds = Number(args.find((a) => a.startsWith('--seconds='))?.split('=')[1] ?? 3);
const shots = args.find((a) => a.startsWith('--shots='))?.split('=')[1];
// --aa=on|off forces the WebGL context's antialiasing, to measure its cost apart from the preset.
const forceAA = args.find((a) => a.startsWith('--aa='))?.split('=')[1];
const only = args.find((a) => a.startsWith('--stages='))?.split('=')[1]?.split(',');
const lake = args.includes('--lake');
const coastView = args.includes('--coast');
const weather = args.find((a) => a.startsWith('--weather='))?.split('=')[1];
const runSize = Number(args.find((a) => a.startsWith('--run='))?.split('=')[1] ?? NaN);
const eggLook = args.find((a) => a.startsWith('--egg='))?.split('=')[1];
const fryLook = args.find((a) => a.startsWith('--fry='))?.split('=')[1];
const oceanMarker = Number(args.find((a) => a.startsWith('--ocean='))?.split('=')[1] ?? NaN);
const dir = args.find((a) => a.startsWith('--dir='))?.split('=')[1] ?? 'dist';
const presets = args.filter((a) => !a.startsWith('--'));
if (presets.length === 0) presets.push('low', 'medium', 'high', 'auto');
const STAGES = ['egg', 'fry', 'smolt', 'ocean', 'return', 'spawn'];

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort', '--outDir', dir], { stdio: 'pipe' });
const base = `http://localhost:${port}/`;
for (let i = 0; i < 100; i++) {
  try {
    if ((await fetch(base)).ok) break;
  } catch {
    // not up yet
  }
  await new Promise((r) => setTimeout(r, 200));
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const rows = [];
try {
  for (const preset of presets) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    // Headless Chromium floods a page holding pointer lock with synthetic mouse moves, which halves the frame rate
    // (docs/performance.md, "Overlay memory"). Stubbed unless --lock, which matches tables measured before Sat 28 Nov.
    if (!lock) await page.addInitScript(() => (Element.prototype.requestPointerLock = function () { return Promise.resolve(); }));
    if (forceAA) {
      await page.addInitScript((aa) => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, opts) {
          return get.call(this, type, opts ? { ...opts, antialias: aa } : opts);
        };
      }, forceAA === 'on');
    }
    await page.goto(base);
    await page.evaluate((q) => {
      const s = JSON.parse(localStorage.getItem('homewater.settings') ?? '{}');
      if (q !== 'baseline') s.quality = q;
      localStorage.setItem('homewater.settings', JSON.stringify(s));
      localStorage.removeItem('homewater.quality.auto');
    }, preset);
    await page.reload();
    await page.click('#btn-new');
    await page.click('[data-preset="quick"]');
    await page.click('#btn-setup-next');
    await page.click('#btn-accept-name');
    const row = { preset, cells: {} };
    for (const stage of STAGES) {
      if (stage === 'spawn' && Number.isFinite(runSize)) {
        // Refill the grounds for this run size.
        await page.evaluate((r) => {
          const app = window.__hw.app;
          app.world.conditions.runSize = r;
          delete app.world.conditions.harvestRate;
          app.debugJump(5);
        }, runSize);
      }
      await page.click('#btn-play');
      if (only && !only.includes(stage)) {
        // Not measured: pass straight through.
        await page.evaluate(() => window.__hw?.completeStage());
        continue;
      }
      // --lake: measure the return in the lake at its end (returnLake.ts), looking across it, rather than at sea.
      if (lake && stage === 'return') {
        await page.evaluate(() => {
          const w = window.__hw.app.world;
          const lay = w.stage.lake.layout;
          w.body.pos = { x: lay.start + 40, y: -3, z: 0 };
          w.body.yaw = 0.2;
        });
      }
      // --coast: near the coastline beside the home mouth, looking along the shore at the set nets (env/setNets.ts).
      if (coastView && stage === 'return') {
        await page.evaluate(() => {
          const w = window.__hw.app.world;
          const hm = w.stage.homeMouth;
          const side = hm > 0 ? -1 : 1;
          w.body.pos = { x: 82, y: -2, z: hm + side * 6 };
          w.body.yaw = side * 0.9;
          w.stage.prevX = 82; // placed past the gillnet lines (the current drifts it back a few units), not across them
        });
      }
      if (eggLook === 'silt' && stage === 'egg') {
        // Silt settled round the nest, held there; the fish is kept from smothering.
        await page.evaluate(() => {
          const w = window.__hw.app.world;
          const t = w.stage.threats;
          t.queue = ['silt'];
          t.active = 'silt';
          t.silt = { phase: 'settled', left: 1e4, level: 1 };
          setInterval(() => (w.body.energy = 1), 50);
        });
      }
      if (fryLook === 'night' && stage === 'fry') {
        // Into the summer's lake days (past a first life's lesson), then hold the clock in the night.
        await page.waitForFunction(() => {
          const w = window.__hw.app.world;
          if (w.status === 'dead' && w.canContinueWithSibling()) w.continueWithSibling('Sib');
          w.body.energy = 1;
          if (w.stage.phase === 'summer') return true;
          window.__hw.step(120); // fast-forward the lesson and its time skip (slow presets play them at a few fps)
          return false;
        }, null, { timeout: 120000, polling: 100 });
        await page.evaluate(() => {
          const w = window.__hw.app.world;
          setInterval(() => {
            w.stage.clock = Math.floor(w.stage.clock) + 0.9;
            w.stage.clockEnd = w.stage.clock + 5;
            w.body.energy = 1;
          }, 50);
        });
      }
      if (Number.isFinite(oceanMarker) && oceanMarker > 0 && stage === 'ocean') {
        // Resume the ocean at a later season, as a sibling would, and wait for its time skip to end.
        await page.evaluate((marker) => {
          const w = window.__hw.app.world;
          w.progress.isJack = false;
          w.progress.oceanYears = 3;
          w.progress.adultSize = 1;
          w.startStage(3, marker);
        }, oceanMarker);
        await page.waitForFunction(() => window.__hw.app.world.stage.phase === 'season', null, { timeout: 60000 });
      }
      if (weather) {
        await page.evaluate((wx) => {
          window.__hw.app.renderer.weatherOverride = wx === 'rain' ? { overcast: 1, rain: 1, wind: 0.6 } : { overcast: 0, rain: 0, wind: 0 };
        }, weather);
      }
      await page.evaluate(() => window.__hw?.step(90));
      // Shader compiles are slow in software GL (seconds each): let them finish
      // before measuring, by waiting and then for a few more frames to be drawn.
      await page.waitForTimeout(3000);
      await page.evaluate(() => new Promise((done) => {
        let n = 0;
        const f = () => (++n >= 4 ? done() : requestAnimationFrame(f));
        requestAnimationFrame(f);
      }));
      const m = await page.evaluate(async (ms) => {
        const r = window.__hw.app.renderer;
        let frames = 0;
        let calls = 0;
        let tris = 0;
        const t0 = performance.now();
        await new Promise((done) => {
          const tick = () => {
            frames++;
            calls = Math.max(calls, r.renderer.info.render.calls);
            tris = Math.max(tris, r.renderer.info.render.triangles);
            if (performance.now() - t0 < ms) requestAnimationFrame(tick);
            else done();
          };
          requestAnimationFrame(tick);
        });
        const fps = frames / ((performance.now() - t0) / 1000);
        // GPU time for one frame, without the browser's frame pacing: render, then wait
        // for it with a one-pixel read. The fastest of a few, as the machine may be busy.
        const app = window.__hw.app;
        const mode = app.mode;
        app.mode = 'paused';
        const gl = r.renderer.getContext();
        const px = new Uint8Array(4);
        let gpu = Infinity;
        for (let i = 0; i < 6; i++) {
          const s = performance.now();
          r.renderer.render(r.scene, r.camera);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          if (i > 0) gpu = Math.min(gpu, performance.now() - s);
        }
        app.mode = mode;
        return { fps, ms: gpu, calls, tris, level: app.graphics?.describe() ?? '-', stage: window.__hw.state()?.stage, status: window.__hw.state()?.status };
      }, seconds * 1000);
      if (shots) {
        mkdirSync(shots, { recursive: true });
        await page.screenshot({ path: `${shots}/quality-${preset}-${stage}.png`, timeout: 90_000 });
      }
      row.cells[stage] = m;
      process.stderr.write(`${preset} ${stage} (${m.stage}, ${m.status}): ${m.fps.toFixed(1)} fps, ${m.ms.toFixed(0)} ms/frame GPU, ${m.calls} calls, ${m.tris} tris, ${m.level}\n`);
      // A fish killed while measuring cannot complete the stage: carry on with a sibling.
      await page.evaluate(() => {
        const w = window.__hw?.app.world;
        if (w && w.status === 'dead' && w.canContinueWithSibling()) w.continueWithSibling('Sib');
        window.__hw?.completeStage();
      });
    }
    rows.push(row);
    await page.close();
  }
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill();
}

console.log(`| Preset | ${STAGES.join(' | ')} |`);
console.log(`|---|${STAGES.map(() => '---').join('|')}|`);
for (const r of rows) {
  const cells = STAGES.map((s) => {
    const c = r.cells[s];
    if (!c) return '-';
    return `${c.status === 'playing' ? '' : `(${c.status}) `}${c.fps.toFixed(1)} fps · ${c.ms.toFixed(0)} ms · ${c.calls} dc · ${(c.tris / 1000).toFixed(0)}k tri${r.preset === 'auto' ? ` (${c.level})` : ''}`;
  });
  console.log(`| ${r.preset} | ${cells.join(' | ')} |`);
}
