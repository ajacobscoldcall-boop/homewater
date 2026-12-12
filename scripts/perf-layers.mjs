/**
 * Which part of the scene costs what: in one stage, with the game paused on one frame, the GPU time
 * of a frame (render, then a one-pixel read; fastest of a few) with everything drawn, then with each
 * part hidden in turn. Parts are the scene's top-level objects and their children (the stage group's
 * scenery, the entity meshes, shafts, particles, the surface...), named by their three.js name, type
 * and draw calls. Same frame, same lineage, so it is a fair A/B even on a busy machine.
 * Software GL (SwiftShader) at 1280×720, like scripts/perf.mjs.
 *
 *   PW_PORT=4230 node scripts/perf-layers.mjs [--dir=dist] [--quality=low] [--stage=ocean] [--top=20]
 *     [--setup=<js run in the page before measuring, with w = the world>] [--repeat=5] [--only=gull] [--seed=N]
 * --via=complete reaches the stage as scripts/perf.mjs does (Play, then completeStage through the stages before it)
 *   instead of a playtest jump, so the frame matches a perf.mjs run with the same --seed.
 * --deep also times each part of the scenery group (env-*) on its own.
 * --seed=N seeds Math.random before the lineage is founded (as perf.mjs --seed), so two builds measure one lineage.
 *
 * Prints the parts by how much hiding them saves, largest first.
 */
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const lock = args.includes('--lock');
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const port = Number(process.env.PW_PORT ?? 4230);
const dir = opt('dir', 'dist');
const quality = opt('quality', 'low');
const STAGES = ['egg', 'fry', 'smolt', 'ocean', 'return', 'spawn'];
const stage = opt('stage', 'ocean');
const top = Number(opt('top', 20));
const setup = opt('setup', '');
// --repeat=N: each part is timed shown and hidden N times in turn, and the median saving kept (busy machines).
const repeat = Number(opt('repeat', 1));
// --only=<substring>: measure only parts whose label contains it (e.g. gull).
const onlyPart = opt('only', '');
const seedArg = Number(opt('seed', NaN));
const via = opt('via', 'jump');
// --deep: also time each part of the scenery group (env-*) on its own.
const deep = args.includes('--deep');

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort', '--outDir', dir], { stdio: 'pipe' });
for (let i = 0; i < 100; i++) {
  try {
    if ((await fetch(`http://localhost:${port}/`)).ok) break;
  } catch {
    // not up yet
  }
  await new Promise((r) => setTimeout(r, 200));
}
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  // Headless Chromium floods a page holding pointer lock with synthetic mouse moves, which halves the frame rate
  // (docs/performance.md, "Overlay memory"). Stubbed unless --lock, which matches tables measured before Sat 28 Nov.
  if (!lock) await page.addInitScript(() => (Element.prototype.requestPointerLock = function () { return Promise.resolve(); }));
  await page.addInitScript(() => {
    if (!localStorage.getItem('homewater.settings')) localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0.8, muted: false, contentSeen: true }));
  });
  await page.goto(`http://localhost:${port}/?quality=${quality}`);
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
  const index = STAGES.indexOf(stage);
  if (via === 'complete') {
    for (let i = 0; i < index; i++) {
      await page.click('#btn-play');
      await page.evaluate(() => window.__hw?.completeStage());
    }
  } else if (index > 0) await page.evaluate((i) => window.__hw.app.debugJump(i), index);
  await page.click('#btn-play');
  if (setup) await page.evaluate((code) => new Function('w', 'app', code)(window.__hw.app.world, window.__hw.app), setup);
  await page.evaluate(() => window.__hw.step(90));
  await page.waitForTimeout(4000); // shader compiles
  const res = await page.evaluate(async ({ top, repeat, onlyPart, deep }) => {
    const app = window.__hw.app;
    app.mode = 'paused'; // hold the frame: nothing moves between measurements
    const r = app.renderer;
    const gl = r.renderer.getContext();
    const px = new Uint8Array(4);
    const time = () => {
      let best = Infinity;
      for (let i = 0; i < 7; i++) {
        const s = performance.now();
        r.renderer.render(r.scene, r.camera);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (i > 1) best = Math.min(best, performance.now() - s);
      }
      return best;
    };
    const calls = () => {
      r.renderer.render(r.scene, r.camera);
      return r.renderer.info.render.calls;
    };
    const name = (o, path) => `${path}${o.name ? `"${o.name}"` : ''}${o.type}${o.isMesh || o.isPoints || o.isLine || o.isSprite ? `(${o.material?.type ?? ''}${o.isInstancedMesh ? ` ×${o.count}` : ''})` : `[${o.children.length}]`}`;
    const parts = [];
    const visit = (o, path, depth) => {
      o.children.forEach((c, i) => {
        if (!c.visible) return;
        parts.push({ obj: c, label: name(c, `${path}${i}.`) });
        if ((depth < 1 || (deep && /^env-/.test(c.name))) && c.children.length > 1) visit(c, `${path}${i}.`, depth + 1);
      });
    };
    visit(r.scene, '', 0);
    const all = time();
    const allCalls = calls();
    const out = [];
    const med = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
    for (const p of parts) {
      if (onlyPart && !p.label.includes(onlyPart)) continue;
      const d = [];
      let c = allCalls;
      for (let k = 0; k < repeat; k++) {
        const shown = time();
        p.obj.visible = false;
        const hidden = time();
        // Let the browser breathe (garbage collection, the GPU process's queues): back-to-back renders for minutes crashed the page.
        await new Promise((done) => setTimeout(done, 20));
        c = calls();
        p.obj.visible = true;
        d.push(shown - hidden);
      }
      out.push({ label: p.label, saves: med(d), calls: allCalls - c });
    }
    out.sort((a, b) => b.saves - a.saves);
    // The surface and other layers that draw on their own (onBeforeRender passes) show up as scene children too.
    return { all, allCalls, parts: out.slice(0, top), stage: app.world.stageId, level: app.graphics?.describe() };
  }, { top, repeat, onlyPart, deep });
  console.log(`\n${res.stage} at ${res.level}: ${res.all.toFixed(1)} ms GPU, ${res.allCalls} draw calls\n`);
  console.log('| Part hidden | saves ms | draw calls |');
  console.log('|---|---|---|');
  for (const p of res.parts) console.log(`| ${p.label} | ${p.saves.toFixed(1)} | ${p.calls} |`);
} finally {
  await browser.close();
  server.kill();
}
