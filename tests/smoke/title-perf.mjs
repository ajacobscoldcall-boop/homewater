/**
 * The title backdrop's cost per place and preset, measured like scripts/perf.mjs measures the stages
 * (frames per second over a few seconds, and the GPU time of one frame without frame pacing), in
 * Chromium with software GL. Compare with `npm run perf`: the title must never be the slowest screen.
 *
 *   npm run build && npx vite preview --port 4225 --strictPort &
 *   PW_PORT=4225 node tests/smoke/title-perf.mjs [presets...] [--seconds=3] [--places=creek,sea]
 */
import { chromium } from '@playwright/test';

const port = process.env.PW_PORT ?? '4225';
const args = process.argv.slice(2);
const seconds = Number(args.find((a) => a.startsWith('--seconds='))?.split('=')[1] ?? 3);
const places = (args.find((a) => a.startsWith('--places='))?.split('=')[1] ?? 'creek,river,beach,lake,sea').split(',');
const presets = args.filter((a) => !a.startsWith('--'));
if (presets.length === 0) presets.push('low', 'medium', 'high');

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const rows = [];
for (const preset of presets) {
  const row = { preset, cells: {} };
  for (const place of places) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto(`http://localhost:${port}/?quality=${preset}&title=${place}`);
    await page.waitForFunction(() => window.__hw?.app.titleView.backdrop.active && window.__hw.app.titleView.backdrop.draws > 0, null, { timeout: 120_000 }); // drawn (its shaders are warmed first, shaderWarm.ts)
    await page.waitForTimeout(3000); // shader compiles under software GL
    const m = await page.evaluate(async (ms) => {
      const app = window.__hw.app;
      const gl3 = app.renderer.renderer;
      let frames = 0;
      let calls = 0;
      let tris = 0;
      const t0 = performance.now();
      await new Promise((done) => {
        const tick = () => {
          frames++;
          calls = Math.max(calls, gl3.info.render.calls);
          tris = Math.max(tris, gl3.info.render.triangles);
          if (performance.now() - t0 < ms) requestAnimationFrame(tick);
          else done();
        };
        requestAnimationFrame(tick);
      });
      const fps = frames / ((performance.now() - t0) / 1000);
      const b = app.titleView.backdrop.built;
      const gl = gl3.getContext();
      const px = new Uint8Array(4);
      let gpu = Infinity;
      for (let i = 0; i < 6; i++) {
        const s = performance.now();
        gl3.render(b.scene, b.camera);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (i > 0) gpu = Math.min(gpu, performance.now() - s);
      }
      return { fps, ms: gpu, calls, tris, level: app.graphics.describe() };
    }, seconds * 1000);
    row.cells[place] = m;
    process.stderr.write(`${preset} ${place}: ${m.fps.toFixed(1)} fps, ${m.ms.toFixed(0)} ms/frame GPU, ${m.calls} calls, ${m.tris} tris, ${m.level}\n`);
    await page.close();
  }
  rows.push(row);
}
await browser.close();
console.log(`| Preset | ${places.join(' | ')} |`);
console.log(`|---|${places.map(() => '---').join('|')}|`);
for (const r of rows) console.log(`| ${r.preset} | ${places.map((p) => { const c = r.cells[p]; return `${c.fps.toFixed(1)} fps · ${c.ms.toFixed(0)} ms · ${c.calls} dc · ${(c.tris / 1000).toFixed(0)}k tri`; }).join(' | ')} |`);
