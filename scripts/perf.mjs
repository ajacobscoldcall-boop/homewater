/**
 * Measures frames per second and draw calls per stage at each graphics preset,
 * in Chromium with software GL (SwiftShader), a stand-in for a weak laptop GPU.
 *
 *   npm run build && PW_PORT=4182 npm run perf -- [presets...] [--seconds=3] [--stages=fry,ocean] [--aa=on|off] [--shots=dir] [--dir=dist] [--lake]
 * --lake measures the return in the lake at its end instead of at sea.
 * --coast measures the return near the coastline beside the home mouth, looking along the shore (where the set nets stand, env/setNets.ts).
 * --nets measures the return 8 units before the first gillnet line, facing it, the mesh filling the view (gillnet.ts).
 * --smolt=main|side measures the smolt run where the river splits round an island (smoltChannels.ts), in the open main
 *   channel or in the side channel under the roots (on a build without the split, the same spots in the straight river).
 * --weather=rain|clear fixes the weather (weather.ts): rain is the costliest look (heavy cloud, rain rings, wind); clear has none.
 * --run=x sets the year's run size (1 = typical) before the spawning grounds are filled, so the crowd there is a known size.
 * --egg=silt measures the egg stage with the silt settled round the nest (eggThreats.ts), its heaviest look.
 * --fry=night measures the fry stage at night in the lake's summer (fryDay in fry.ts; fryNight.ts lights the fry), past the lesson if there is one.
 * --ocean=<marker> measures the ocean at a season (oceanRoute.ts): 0 the first summer on the coast (the default start),
 *   2 the first winter far out, 3 a later spring, 4 a later summer, 5 a later autumn; a fish 3 years at sea resumes there.
 *
 * --look=real|plain draws the photographic or natural look (render/look/, docs/look-test.md; the photographic look only
 *   applies on High); --looktune=<JSON> overrides its finish and shading for the run (e.g. '{"shadow":0}').
 * --habitat=creek|river|beach sets the home habitat before the spawning grounds are filled (the look test is tuned on the creek).
 *
 * --dir serves another build folder (e.g. a build of an older commit, to compare).
 * --seed=N seeds Math.random just before the new lineage is founded, so two builds found the same lineage (name,
 *   habitat, year, run size, net lines), as perf-rounds.mjs --seeds does per round; the stages still differ wherever
 *   the builds' simulations differ.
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
const netsView = args.includes('--nets');
const smoltWay = args.find((a) => a.startsWith('--smolt='))?.split('=')[1];
const weather = args.find((a) => a.startsWith('--weather='))?.split('=')[1];
const runSize = Number(args.find((a) => a.startsWith('--run='))?.split('=')[1] ?? NaN);
const eggLook = args.find((a) => a.startsWith('--egg='))?.split('=')[1];
const fryLook = args.find((a) => a.startsWith('--fry='))?.split('=')[1];
const oceanMarker = Number(args.find((a) => a.startsWith('--ocean='))?.split('=')[1] ?? NaN);
const dir = args.find((a) => a.startsWith('--dir='))?.split('=')[1] ?? 'dist';
const lookArg = args.find((a) => a.startsWith('--look='))?.split('=')[1];
const habitat = args.find((a) => a.startsWith('--habitat='))?.split('=')[1];
const seedArg = Number(args.find((a) => a.startsWith('--seed='))?.split('=')[1] ?? NaN);
const presets = args.filter((a) => !a.startsWith('--'));
if (presets.length === 0) presets.push('low', 'medium', 'high', 'auto');
const STAGES = ['egg', 'fry', 'smolt', 'ocean', 'return', 'spawn'];

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort', '--outDir', dir], { stdio: 'pipe' });
// --looktune=<JSON> passes finish and shading overrides to the photographic look for this run (look/look.ts, LOOK_TUNE).
const lookTune = args.find((a) => a.startsWith('--looktune='))?.slice('--looktune='.length);
const query = [lookArg ? `look=${lookArg}` : '', lookTune ? `looktune=${encodeURIComponent(lookTune)}` : ''].filter(Boolean).join('&');
const base = `http://localhost:${port}/${query ? `?${query}` : ''}`;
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
    if (Number.isFinite(seedArg)) {
      // --seed: Math.random seeded afresh in the same task as each click that draws a seed (the lineage's, then the
      // life's), so no frame's particles draw from it in between and every build founds the same lineage and life.
      const seeded = (sel, s0) =>
        page.evaluate(([sel, s0]) => {
          let seed = (s0 % 2147483646) + 1;
          Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
          document.querySelector(sel).click();
        }, [sel, s0]);
      await page.waitForSelector('#btn-setup-next');
      await seeded('#btn-setup-next', seedArg);
      await page.waitForSelector('#btn-accept-name');
      await seeded('#btn-accept-name', seedArg + 7);
    } else {
      await page.click('#btn-setup-next');
      await page.click('#btn-accept-name');
    }
    const row = { preset, cells: {} };
    for (const stage of STAGES) {
      if (stage === 'spawn' && (Number.isFinite(runSize) || habitat)) {
        // Refill the grounds for this run size and habitat.
        await page.evaluate(([r, h]) => {
          const app = window.__hw.app;
          if (Number.isFinite(r)) {
            app.world.conditions.runSize = r;
            delete app.world.conditions.harvestRate;
          }
          if (h) app.world.fish.habitat = h;
          app.debugJump(5);
        }, [runSize, habitat]);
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
      // --nets: 8 units before the first gillnet line, facing it at mid-depth (gillnet.ts).
      if (netsView && stage === 'return') {
        await page.evaluate(() => {
          const w = window.__hw.app.world;
          const x = Math.min(...w.stage.netXs);
          w.body.pos = { x: x - 8, y: -3, z: 0 };
          w.body.yaw = 0;
          w.stage.prevX = x - 8;
        });
      }
      if (smoltWay && stage === 'smolt') {
        // Held halfway through the split, facing downstream, in the main channel or the side channel's water.
        await page.evaluate((way) => {
          const w = window.__hw.app.world;
          const x = 156;
          let z = 0;
          if (way === 'side') {
            let low = 0;
            for (let zz = 8; zz < 30; zz += 0.1) {
              const f = w.arena.floor(x, zz);
              if (f < low) {
                low = f;
                z = zz;
              }
            }
          }
          setInterval(() => {
            w.body.pos = { x, y: -2, z };
            w.body.yaw = 0;
          }, 30);
        }, smoltWay);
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
          // The photoreal look draws through its finish (shadows, the scene, bloom, the film curve): time all of it.
          if (r.redraw) r.redraw();
          else r.renderer.render(r.scene, r.camera);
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
