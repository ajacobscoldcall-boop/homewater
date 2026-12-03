/**
 * How much of Blink's garbage-collected heap (blink_gc, "Oilpan") a stage allocates per frame, with one part of the
 * frame switched off at a time, in the same page, A/B/A/B, so the noise between browsers is out of it. Each window:
 * force a full GC (CDP HeapProfiler.collectGarbage), take a memory-infra dump, wait, dump again; growth over frames
 * drawn is the garbage per frame (a floor: a collection inside the window makes it read low, so the max of the
 * window's dumps is used). The balance bot plays (as in scripts/memwatch.mjs). Found the overlay-memory stream's
 * cause (docs/performance.md, "Memory over minutes of play").
 *
 *   PW_PORT=4233 node scripts/memprobe.mjs [--stage=ocean] [--quality=low] [--window=12] [--reps=3]
 *     [--variants=none,noRender,noHud,noAudio] [--steps=3] [--dir=dist] [--lock]
 */
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { memoryDump, rendererOf } from './memdump.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const port = Number(process.env.PW_PORT ?? 4233);
const STAGES = ['egg', 'fry', 'smolt', 'ocean', 'return', 'spawn'];
const stage = opt('stage', 'ocean');
const quality = opt('quality', 'low');
const windowS = Number(opt('window', 12));
const reps = Number(opt('reps', 3));
const variants = opt('variants', 'none,noRender,noHud,noAudio').split(',');
const dir = opt('dir', 'dist');

const botDir = mkdtempSync(join(tmpdir(), 'hw-memprobe-'));
execFileSync('node_modules/esbuild/bin/esbuild', ['tests/smoke/freshlook-bot.ts', '--bundle', '--format=iife', `--outfile=${botDir}/bot.js`, '--log-level=warning']);
const BOT = readFileSync(`${botDir}/bot.js`, 'utf8');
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
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const cdp = await browser.newBrowserCDPSession();
const pc = await page.context().newCDPSession(page);
await page.addInitScript(BOT);
// --lock: let the game take pointer lock (off by default; headless Chromium floods a locked page with mouse moves).
if (!args.includes('--lock')) await page.addInitScript(() => (Element.prototype.requestPointerLock = function () { return Promise.resolve(); }));
await page.addInitScript(() => {
  localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0.8, muted: false, contentSeen: true }));
  window.__frames = 0;
  const raf = window.requestAnimationFrame.bind(window);
  window.__raf = raf;
  const f = () => {
    window.__frames++;
    raf(f);
  };
  raf(f);
});
await page.goto(`http://localhost:${port}/?quality=${quality}`);
await page.click('#btn-new');
await page.click('[data-preset="quick"]');
await page.click('#btn-setup-next');
await page.click('#btn-accept-name');
await page.evaluate(({ index }) => {
  const app = window.__hw.app;
  if (index > 0) app.debugJump(index);
  let bot = null;
  let key = '';
  const real = app.input.consume.bind(app.input);
  app.input.consume = () => {
    const w = app.world;
    const it = real();
    if (!w) return it;
    const k = `${w.fish.name}:${w.stageIndex}:${w.siblingsLeft}`;
    if (k !== key) {
      key = k;
      bot = window.__mkBot('skilled', 1000 + w.stageIndex * 17 + w.siblingsLeft);
      bot.begin();
    }
    return bot.act(w);
  };
  // The parts a variant can switch off, kept so they can be put back.
  window.__orig = { render: app.renderer.render, hud: app.playHud.update, audio: app.audio.update, frame: app.frame };
  const st = document.createElement('style');
  st.id = 'memprobe-css';
  document.head.append(st);
}, { index: STAGES.indexOf(stage) });
await page.click('#btn-play');
await page.waitForTimeout(15000);

// A variant is parts joined by '+': noRender, noHud (HudView's update), noAudio (its update), noFrame (App's whole
// frame), mute (audio context suspended), noPads (no gamepad polling), noAnim (CSS animations and transitions off),
// noOverlay (every HTML layer over the canvas hidden), noCanvas (the canvas hidden), or 'none'.
const CSS = {
  noAnim: '*,*::before,*::after{animation:none!important;transition:none!important}',
  noOverlay: '#app > :not(#view):not(#screen){display:none!important}',
  noCanvas: '#view{visibility:hidden!important}',
};
const set = (v) =>
  page.evaluate(({ v, CSS }) => {
    const parts = new Set(v.split('+'));
    const app = window.__hw.app;
    const o = window.__orig;
    app.renderer.render = parts.has('noRender') ? () => {} : o.render;
    app.playHud.update = parts.has('noHud') ? () => {} : o.hud;
    app.audio.update = parts.has('noAudio') ? () => {} : o.audio;
    app.frame = parts.has('noFrame') ? function () { requestAnimationFrame((t) => this.frame(t)); } : o.frame;
    const ctx = app.audio.g?.ctx;
    if (ctx) void (parts.has('mute') ? ctx.suspend() : ctx.resume()).catch(() => undefined);
    if (!o.pads) o.pads = navigator.getGamepads.bind(navigator);
    navigator.getGamepads = parts.has('noPads') ? () => [] : o.pads;
    // noRaf: no page callback runs per frame but this script's frame counter (the loops stop for good).
    if (parts.has('noRaf')) window.requestAnimationFrame = () => 0;
    // noTimers: no page timers fire from now on.
    if (parts.has('noTimers')) {
      window.setTimeout = () => 0;
      window.setInterval = () => 0;
    }
    document.getElementById('memprobe-css').textContent = Object.entries(CSS).filter(([k]) => parts.has(k)).map(([, c]) => c).join('\n');
    // Keep the stage going: a dead fish goes on as a sibling, a finished stage starts again.
    const w = app.world;
    if (w && w.status === 'dead') {
      if (w.canContinueWithSibling()) w.continueWithSibling('Sib');
      app.debugJump(w.stageIndex);
      document.getElementById('btn-play')?.click();
    }
  }, { v, CSS });
const blink = async () => {
  const r = rendererOf(await memoryDump(cdp));
  let rss = 0;
  try {
    rss = Number(readFileSync(`/proc/${r.pid}/status`, 'utf8').match(/VmRSS:\s+(\d+)/)?.[1] ?? 0) / 1024;
  } catch {
    // no /proc (not Linux)
  }
  return { gc: r?.allocators.blink_gc ?? 0, live: r?.allocators['blink_gc/main/allocated_objects'] ?? 0, rss };
};

const results = Object.fromEntries(variants.map((v) => [v, []]));
for (let r = 0; r < reps; r++) {
  for (const v of variants) {
    await set(v);
    await page.waitForTimeout(1500);
    await pc.send('HeapProfiler.collectGarbage');
    const d0 = await blink();
    const b0 = d0.gc;
    const f0 = await page.evaluate(() => window.__frames);
    let peak = b0;
    let last = d0;
    const steps = Number(opt('steps', 3));
    for (let i = 0; i < steps; i++) {
      await page.waitForTimeout((windowS * 1000) / steps);
      last = await blink();
      peak = Math.max(peak, last.gc);
    }
    const frames = (await page.evaluate(() => window.__frames)) - f0;
    const kb = ((peak - b0) * 1024) / Math.max(frames, 1);
    const rss = ((last.rss - d0.rss) * 60) / windowS;
    results[v].push({ kb, frames, mbPerMin: ((peak - b0) * 60) / windowS, rss, live: last.live - d0.live });
    process.stderr.write(`rep ${r} ${v}: ${kb.toFixed(1)} KB/frame (${frames} frames, ${(((peak - b0) * 60) / windowS).toFixed(0)} MB/min); resident ${d0.rss.toFixed(0)} → ${last.rss.toFixed(0)} MB (${rss.toFixed(0)}/min), live objects ${d0.live.toFixed(1)} → ${last.live.toFixed(1)} MB\n`);
  }
}
await set('none');
await browser.close();
server.kill();
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log(`\n| ${stage} (${quality}), blink_gc per frame | median KB/frame | runs (KB/frame) | median MB/min | resident MB/min (median, runs) |`);
console.log('|---|---|---|---|---|');
for (const v of variants) {
  const xs = results[v];
  console.log(`| ${v} | ${med(xs.map((x) => x.kb)).toFixed(1)} | ${xs.map((x) => x.kb.toFixed(0)).join(', ')} | ${med(xs.map((x) => x.mbPerMin)).toFixed(0)} | ${med(xs.map((x) => x.rss)).toFixed(0)} (${xs.map((x) => x.rss.toFixed(0)).join(', ')}) |`);
}
