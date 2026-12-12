// The depth dome drawn last (after the third weekend, docs/performance.md): the same frozen frame drawn the old way
// (drawn first with the depth test off, shading every pixel it covers) and the new way (last among the solid things,
// pushed to the far end of the depth range by a polygon offset, depth test on), in one page, so the two pictures can differ only by the dome. Prints how many pixels differ
// and the GPU time of each, and saves both pictures. Not part of the smoke suite. Usage: after a build,
//   PW_PORT=4274 node tests/smoke/perf3-shots.mjs [outDir] [--dir=dist]
// Q=low|medium|high (default low). ONLY=fry,smolt,... runs just those spots. SEED=<n> picks the lineage (default 11).
// VIA=complete reaches the stage as scripts/perf.mjs does (completeStage through the stages before it), not by a jump.
// Shots are named perf3-<spot>-<q>-before.png / -after.png.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const OUT = args.find((a) => !a.startsWith('--')) ?? 'tests/smoke/screenshots/perf3';
const dir = args.find((a) => a.startsWith('--dir='))?.split('=')[1] ?? 'dist';
const Q = process.env.Q ?? 'low';
const SEED = Number(process.env.SEED ?? 11);
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const port = Number(process.env.PW_PORT ?? 4274);
const VIA = process.env.VIA ?? 'jump';
mkdirSync(OUT, { recursive: true });

// Spots: the stage (index), then code run with w = the world before the frame is frozen.
const SPOTS = [
  { name: 'fry', stage: 1, setup: '' },
  { name: 'smolt', stage: 2, setup: '' },
  { name: 'ocean', stage: 3, setup: '' },
  { name: 'return', stage: 4, setup: '' },
  { name: 'nets', stage: 4, setup: 'const x = Math.min(...w.stage.netXs); w.body.pos = { x: x - 8, y: -3, z: 0 }; w.body.yaw = 0; w.stage.prevX = x - 8;' },
  { name: 'lake', stage: 4, setup: 'const lay = w.stage.lake.layout; w.body.pos = { x: lay.start + 40, y: -3, z: 0 }; w.body.yaw = 0.2;' },
  { name: 'spawn', stage: 5, setup: '' },
].filter((s) => !ONLY || ONLY.includes(s.name));

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort', '--outDir', dir], { stdio: 'pipe' });
const base = `http://localhost:${port}/?quality=${Q}`;
for (let i = 0; i < 100; i++) {
  try {
    if ((await fetch(base)).ok) break;
  } catch {
    // not up yet
  }
  await new Promise((r) => setTimeout(r, 200));
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  for (const spot of SPOTS) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => console.error('pageerror', e.message));
    await page.addInitScript(() => {
      localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
      localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
      Element.prototype.requestPointerLock = function () { return Promise.resolve(); };
    });
    await page.goto(base);
    await page.click('#btn-new');
    await page.click('[data-preset="quick"]');
    // The same lineage every run: Math.random seeded in the task of each click that draws a seed.
    const seeded = (sel, s0) =>
      page.evaluate(([sel, s0]) => {
        let seed = (s0 % 2147483646) + 1;
        Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        document.querySelector(sel).click();
      }, [sel, s0]);
    await page.waitForSelector('#btn-setup-next');
    await seeded('#btn-setup-next', SEED);
    await page.waitForSelector('#btn-accept-name');
    await seeded('#btn-accept-name', SEED + 7);
    if (VIA === 'complete') {
      for (let i = 0; i < spot.stage; i++) {
        await page.click('#btn-play');
        await page.evaluate(() => window.__hw.completeStage());
      }
    } else await page.evaluate((i) => window.__hw.app.debugJump(i), spot.stage);
    await page.click('#btn-play');
    if (spot.setup) await page.evaluate((code) => new Function('w', 'app', code)(window.__hw.app.world, window.__hw.app), spot.setup);
    await page.evaluate(() => window.__hw.step(90));
    await page.waitForTimeout(4000); // shader compiles
    const res = await page.evaluate(() => {
      const app = window.__hw.app;
      app.mode = 'paused'; // hold the frame
      const r = app.renderer;
      const gl = r.renderer.getContext();
      const dome = r.scene.getObjectByName('depthDome');
      if (!dome) return null;
      const W = gl.drawingBufferWidth;
      const H = gl.drawingBufferHeight;
      const draw = () => (r.redraw ? r.redraw() : r.renderer.render(r.scene, r.camera));
      const grab = () => {
        draw();
        const px = new Uint8Array(W * H * 4);
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return { px, url: r.renderer.domElement.toDataURL('image/png') };
      };
      const time = () => {
        const one = new Uint8Array(4);
        let best = Infinity;
        for (let i = 0; i < 7; i++) {
          const s = performance.now();
          draw();
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
          if (i > 1) best = Math.min(best, performance.now() - s);
        }
        return best;
      };
      const order = dome.renderOrder;
      const mat = dome.material;
      // The old dome exactly: the same shader, drawn first with the depth test off and no depth offset.
      const oldMat = mat.clone();
      oldMat.uniforms = mat.uniforms;
      oldMat.depthTest = false;
      oldMat.polygonOffset = false;
      const old = () => {
        dome.renderOrder = -100;
        dome.material = oldMat;
      };
      const now = () => {
        dome.renderOrder = order;
        dome.material = mat;
      };
      old();
      const a = grab();
      const ta = time();
      now();
      const b = grab();
      const tb = time();
      old();
      const ta2 = time();
      now();
      const tb2 = time();
      let diff = 0;
      let maxd = 0;
      for (let i = 0; i < a.px.length; i += 4) {
        const d = Math.max(Math.abs(a.px[i] - b.px[i]), Math.abs(a.px[i + 1] - b.px[i + 1]), Math.abs(a.px[i + 2] - b.px[i + 2]));
        if (d > 0) diff++;
        maxd = Math.max(maxd, d);
      }
      return { before: a.url, after: b.url, diff, maxd, pixels: W * H, msBefore: Math.min(ta, ta2), msAfter: Math.min(tb, tb2), level: app.graphics?.describe() ?? '' };
    });
    if (!res) {
      console.log(`${spot.name}: no dome`);
      await page.close();
      continue;
    }
    for (const k of ['before', 'after']) writeFileSync(`${OUT}/perf3-${spot.name}-${Q}-${k}.png`, Buffer.from(res[k].split(',')[1], 'base64'));
    console.log(`${spot.name} (${res.level}): ${res.diff} of ${res.pixels} pixels differ (max ${res.maxd}/255); GPU ${res.msBefore.toFixed(1)} -> ${res.msAfter.toFixed(1)} ms`);
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}
