/**
 * What the fish shadows on the bed cost (src/render/fishShadows.ts), per place and preset, in the scenes of
 * tests/smoke/shadow-shots.mjs (same seed, same moment, same camera, the picture held still): the CPU time of laying
 * them each frame, and the same frame drawn with the shadow mesh shown and hidden in alternate frames (see measure).
 *
 *   npm run build && PW_PORT=4602 node scripts/shadow-cost.mjs [--presets=low,medium,high] [--looks=natural,photographic]
 *     [--frames=15] [--only=grounds,river] [--dir=dist]
 *
 * Headless Chromium draws with software GL (SwiftShader, on the CPU): read the differences against the frame, not as
 * a GPU's milliseconds.
 */
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';
import { SCENES, bootLineage, setScene } from '../tests/smoke/shadowScenes.mjs';

const port = Number(process.env.PW_PORT ?? 4602);
const args = process.argv.slice(2);
const arg = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const frames = Number(arg('frames', 15));
const only = arg('only', null)?.split(',');
const dir = arg('dir', 'dist');
const presets = arg('presets', 'low,medium,high').split(',');
const looks = arg('looks', 'natural').split(',');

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

/**
 * In the page, with the shadows laid as the preset has them: the CPU time of laying them (Renderer.layShadows: reading
 * the fish, the bed look-ups, writing the instances), median of many calls; and the drawing with the shadow mesh shown
 * and hidden in alternate frames (Renderer.redraw, a one-pixel read to wait for it), `frames` of each, medians and the
 * fastest. Only the shadow mesh differs between the two halves, so other work on the machine falls on both alike.
 */
async function measure(page, frames) {
  await page.evaluate(() => window.__hw.fishShadows(null));
  await page.waitForTimeout(300);
  return page.evaluate((n) => {
    const app = window.__hw.app;
    const r = app.renderer;
    const mesh = r.scene.getObjectByName('fishShadows');
    const gl = r.renderer.getContext();
    const px = new Uint8Array(4);
    // Timed over 100 calls at a time: the browser's clock is coarse (0.1 ms).
    const lay = [];
    for (let k = 0; k < 5; k++) {
      const s = performance.now();
      for (let i = 0; i < 100; i++) r.layShadows(app.world);
      lay.push((performance.now() - s) / 100);
    }
    const on = [];
    const off = [];
    for (let i = 0; i < 2 * n + 2; i++) {
      const show = i % 2 === 0;
      mesh.visible = show;
      const s = performance.now();
      r.redraw();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (i >= 2) (show ? on : off).push(performance.now() - s);
    }
    mesh.visible = true;
    const med = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
    return { drawn: mesh.count, lay: med(lay), on: med(on), off: med(off), onMin: Math.min(...on), offMin: Math.min(...off) };
  }, frames);
}

const rows = [];
try {
  for (const look of looks) {
    for (const preset of presets) {
      if (look === 'photographic' && preset !== 'high') continue;
      for (const sc of SCENES) {
        if (only && !only.includes(sc.name)) continue;
        const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
        page.on('pageerror', (e) => console.error('pageerror', e.message));
        await bootLineage(page, `http://localhost:${port}/?quality=${preset}&look=${look === 'photographic' ? 'real' : 'plain'}`, { photo: look === 'photographic' });
        await setScene(page, sc);
        await page.waitForFunction(() => !window.__hw.app.stagePrep.holding && !window.__hw.app.renderer.needsBuild(window.__hw.app.world), null, { timeout: 60000 });
        await page.waitForTimeout(2500);
        const m = await measure(page, frames);
        const row = { name: sc.name, look, preset, ...m };
        rows.push(row);
        process.stderr.write(`${look} ${preset} ${sc.name}: ${m.drawn} shadows, lay ${m.lay.toFixed(3)} ms; draw median off ${m.off.toFixed(1)} on ${m.on.toFixed(1)} (+${(m.on - m.off).toFixed(2)}), fastest off ${m.offMin.toFixed(1)} on ${m.onMin.toFixed(1)} (+${(m.onMin - m.offMin).toFixed(2)})\n`);
        await page.close();
      }
    }
  }
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill();
}
console.log('| Look | Preset | Place | shadows | laying (ms, CPU) | frame drawn without (ms, median) | with (ms) | + ms (median) | + ms (fastest) |');
console.log('|---|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.look} | ${r.preset} | ${r.name} | ${r.drawn} | ${r.lay.toFixed(3)} | ${r.off.toFixed(1)} | ${r.on.toFixed(1)} | ${(r.on - r.off).toFixed(2)} | ${(r.onMin - r.offMin).toFixed(2)} |`);
