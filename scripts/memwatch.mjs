/**
 * Watches memory and frame spikes while a stage is played for minutes, the way docs/bughunt5.md found
 * the idle flash growing the renderer: the balance bot plays through Intent in real time (predators come
 * and go, the HUD moves), and every few seconds this samples the renderer and GPU processes' resident
 * memory (from /proc), the JS heap, three.js's geometry, texture and program counts, the DOM's size,
 * and the frames drawn since the last sample (fps, frames over 100 ms, the worst frame).
 * A new browser per stage, so one stage's growth does not carry into the next. Linux only (/proc).
 *
 *   PW_PORT=4230 node scripts/memwatch.mjs [--dir=dist] [--quality=low] [--stages=egg,fry,smolt,ocean,return,spawn]
 *     [--seconds=180] [--every=15] [--skill=skilled] [--out=file.json] [--css=<rules to inject, e.g. "#hud{display:none}">]
 *     [--dumps] [--gc-end] [--lock]
 *
 * --dumps splits the renderer's memory by allocator each sample (scripts/memdump.mjs); --gc-end forces a full garbage
 * collection at the end and dumps again; --lock lets the game take pointer lock (off by default, see below).
 *
 * A dead fish carries on as a sibling; a finished stage is started again (debugJump), so the stage is
 * played for the whole time. Prints one table per stage and a summary of growth per minute.
 */
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { memoryDump, rendererOf } from './memdump.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const port = Number(process.env.PW_PORT ?? 4230);
const dir = opt('dir', 'dist');
const quality = opt('quality', 'low');
const STAGES = ['egg', 'fry', 'smolt', 'ocean', 'return', 'spawn'];
const stages = opt('stages', STAGES.join(',')).split(',');
const seconds = Number(opt('seconds', 180));
const every = Number(opt('every', 15));
const skill = opt('skill', 'skilled');
const out = opt('out', '');
// --css=<rules>: injected into the page, to switch parts off one at a time (e.g. "#hud{display:none}").
const css = opt('css', '');
// --dumps: a Chromium memory-infra dump with every sample, so the renderer's growth is split by allocator
// (malloc, partition_alloc, cc tiles, skia, gpu, v8, …; scripts/memdump.mjs). Prints the change per allocator at the end.
const dumps = args.includes('--dumps');
// --gc-end: at the end, force a full garbage collection (CDP HeapProfiler.collectGarbage) and dump again, to tell
// garbage not yet collected from memory still held.
const gcEnd = args.includes('--gc-end');
// --lock: let the game take pointer lock as it does after Play. Off by default: in headless Chromium a locked pointer
// floods the page with synthetic mouse moves (hundreds of thousands of coalesced pointer events a second, each a Blink
// garbage-collected object), which grew the renderer by hundreds of MB and was the "overlay" creep (overlay-memory
// stream, docs/performance.md). A real mouse sends a few hundred a second, so the default measures what a player gets.
const lock = args.includes('--lock');

// The balance bot, bundled for the page (as tests/smoke/bughunt5-play.mjs uses it).
const botDir = mkdtempSync(join(tmpdir(), 'hw-memwatch-'));
execFileSync('node_modules/esbuild/bin/esbuild', ['tests/smoke/freshlook-bot.ts', '--bundle', '--format=iife', `--outfile=${botDir}/bot.js`, '--log-level=warning']);
const BOT = readFileSync(`${botDir}/bot.js`, 'utf8');

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort', '--outDir', dir], { stdio: 'pipe' });
const base = `http://localhost:${port}/?quality=${quality}`;
for (let i = 0; i < 100; i++) {
  try {
    if ((await fetch(`http://localhost:${port}/`)).ok) break;
  } catch {
    // not up yet
  }
  await new Promise((r) => setTimeout(r, 200));
}

/** Resident memory (MB) of this browser's renderer and GPU processes, by walking /proc for the browser's descendants. */
function processMemory(rootPid) {
  const kids = new Map();
  for (const d of readdirSync('/proc')) {
    if (!/^\d+$/.test(d)) continue;
    try {
      const stat = readFileSync(`/proc/${d}/stat`, 'utf8');
      const ppid = Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1]);
      (kids.get(ppid) ?? kids.set(ppid, []).get(ppid)).push(Number(d));
    } catch {
      // gone
    }
  }
  const mem = { renderer: 0, gpu: 0 };
  const walk = (pid) => {
    for (const k of kids.get(pid) ?? []) {
      try {
        const cmd = readFileSync(`/proc/${k}/cmdline`, 'utf8');
        const rss = Number(readFileSync(`/proc/${k}/status`, 'utf8').match(/VmRSS:\s+(\d+)/)?.[1] ?? 0) / 1024;
        if (cmd.includes('--type=renderer')) mem.renderer += rss;
        else if (cmd.includes('--type=gpu-process')) mem.gpu += rss;
      } catch {
        // gone
      }
      walk(k);
    }
  };
  walk(rootPid);
  return mem;
}

const report = {};
for (const stage of stages) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] });
  const rootPid = process.pid; // this script's own descendants: one browser at a time
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const cdp = dumps ? await browser.newBrowserCDPSession() : null;
  await page.addInitScript(BOT);
  if (!lock) await page.addInitScript(() => (Element.prototype.requestPointerLock = function () { return Promise.resolve(); }));
  await page.addInitScript(() => {
    if (!localStorage.getItem('homewater.settings')) localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0.8, muted: false, contentSeen: true }));
    // Frame gaps, for spikes.
    window.__frames = [];
    let last = performance.now();
    const f = (t) => {
      window.__frames.push(t - last);
      last = t;
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  await page.goto(base);
  if (css) await page.addStyleTag({ content: css });
  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  const index = STAGES.indexOf(stage);
  await page.evaluate(({ index, skill }) => {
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
        bot = window.__mkBot(skill, 1000 + w.stageIndex * 17 + w.siblingsLeft);
        bot.begin();
      }
      return bot.act(w);
    };
  }, { index, skill });
  await page.click('#btn-play');
  const rows = [];
  const t0 = Date.now();
  let restarts = 0;
  for (;;) {
    await page.waitForTimeout(every * 1000);
    // Keep the stage played: a dead fish goes on as a sibling (or the stage starts again), a finished stage starts again.
    const kept = await page.evaluate((index) => {
      const app = window.__hw.app;
      const w = app.world;
      let restarted = false;
      if (w && w.status === 'dead') {
        if (w.canContinueWithSibling()) w.continueWithSibling('Sib');
        app.debugJump(index);
        restarted = true;
      } else if (!w || w.stageIndex !== index || app.mode !== 'playing') {
        if (w) app.debugJump(index);
        restarted = true;
      }
      if (restarted) document.getElementById('btn-play')?.click();
      return restarted;
    }, index).catch(() => null);
    if (kept) restarts++;
    const s = await page.evaluate(() => {
      const app = window.__hw.app;
      const r = app.renderer.renderer;
      const fr = window.__frames.splice(0);
      const total = fr.reduce((a, b) => a + b, 0);
      return {
        heap: (performance.memory?.usedJSHeapSize ?? 0) / 1048576,
        geometries: r.info.memory.geometries,
        textures: r.info.memory.textures,
        programs: r.info.programs?.length ?? 0,
        dom: document.getElementsByTagName('*').length,
        fps: total > 0 ? (fr.length * 1000) / total : 0,
        over100: fr.filter((x) => x > 100).length,
        worst: fr.length ? Math.max(...fr) : 0,
        mode: app.mode,
        stage: app.world?.stageId,
      };
    }).catch((e) => ({ crashed: String(e).slice(0, 80) }));
    const mem = processMemory(rootPid);
    const row = { t: Math.round((Date.now() - t0) / 1000), ...mem, ...s };
    if (cdp) {
      const d = await memoryDump(cdp).catch((e) => ({ error: String(e) }));
      const r = rendererOf(d);
      const g = Object.values(d).find((p) => /gpu/i.test(p.name ?? ''));
      if (r) row.alloc = r.allocators;
      if (g) row.gpuAlloc = g.allocators;
    }
    rows.push(row);
    process.stderr.write(`${stage} ${row.t}s: renderer ${mem.renderer.toFixed(0)} MB, gpu ${mem.gpu.toFixed(0)} MB, heap ${row.heap?.toFixed(1)} MB, geo ${row.geometries}, tex ${row.textures}, prog ${row.programs}, dom ${row.dom}, ${row.fps?.toFixed(1)} fps, >100ms ${row.over100}, worst ${row.worst?.toFixed(0)} ms ${row.mode}/${row.stage}${row.crashed ? ` CRASHED ${row.crashed}` : ''}\n`);
    if (row.crashed || Date.now() - t0 >= seconds * 1000) break;
  }
  if (cdp && gcEnd) {
    const pc = await page.context().newCDPSession(page);
    await pc.send('HeapProfiler.collectGarbage');
    await page.waitForTimeout(3000);
    await pc.send('HeapProfiler.collectGarbage');
    await page.waitForTimeout(2000);
    const d = await memoryDump(cdp);
    const r = rendererOf(d);
    const mem = processMemory(rootPid);
    report[stage + ':afterGC'] = { mem, alloc: r?.allocators };
    process.stderr.write(`${stage} after GC: renderer ${mem.renderer.toFixed(0)} MB, blink_gc ${r?.allocators.blink_gc?.toFixed(1)} MB, v8 ${r?.allocators.v8?.toFixed(1)}, malloc ${r?.allocators.malloc?.toFixed(1)}, partition_alloc ${r?.allocators.partition_alloc?.toFixed(1)}\n`);
  }
  // Growth per minute, from the second sample (past the stage's start-up) to the last.
  const a = rows[Math.min(1, rows.length - 1)];
  const b = rows[rows.length - 1];
  const mins = Math.max((b.t - a.t) / 60, 1e-6);
  const per = (k) => ((b[k] ?? 0) - (a[k] ?? 0)) / mins;
  report[stage] = {
    rows,
    restarts,
    growthPerMin: { renderer: per('renderer'), gpu: per('gpu'), heap: per('heap'), geometries: per('geometries'), textures: per('textures'), programs: per('programs'), dom: per('dom') },
    fps: rows.reduce((x, r) => x + (r.fps ?? 0), 0) / rows.length,
    over100: rows.reduce((x, r) => x + (r.over100 ?? 0), 0),
    worst: Math.max(...rows.map((r) => r.worst ?? 0)),
  };
  await browser.close();
}
server.kill();
if (dumps) {
  // Change per renderer allocator, second sample to last (MB), largest first.
  for (const [stage, r] of Object.entries(report)) {
    if (!r.rows) continue;
    const a = r.rows[Math.min(1, r.rows.length - 1)].alloc ?? {};
    const b = r.rows[r.rows.length - 1].alloc ?? {};
    const mins = Math.max((r.rows[r.rows.length - 1].t - r.rows[Math.min(1, r.rows.length - 1)].t) / 60, 1e-6);
    const names = [...new Set([...Object.keys(a), ...Object.keys(b)])];
    names.sort((x, y) => Math.abs((b[y] ?? 0) - (a[y] ?? 0)) - Math.abs((b[x] ?? 0) - (a[x] ?? 0)));
    // Blink's garbage-collected heap rises between collections: the sum of its rises is a floor on what was allocated there.
    let rises = 0;
    for (let i = 2; i < r.rows.length; i++) rises += Math.max(0, (r.rows[i].alloc?.blink_gc ?? 0) - (r.rows[i - 1].alloc?.blink_gc ?? 0));
    const peak = Math.max(...r.rows.map((x) => x.alloc?.blink_gc ?? 0));
    console.log(`\n${stage}: blink_gc rises ${(rises / mins).toFixed(1)} MB/min, peak ${peak.toFixed(0)} MB; renderer peak ${Math.max(...r.rows.map((x) => x.renderer)).toFixed(0)} MB`);
    console.log(`${stage}: renderer allocators, MB (second sample → last, per min)`);
    for (const n of names.slice(0, 14)) console.log(`  ${n.padEnd(40)} ${(a[n] ?? 0).toFixed(1).padStart(8)} → ${(b[n] ?? 0).toFixed(1).padStart(8)}  (${(((b[n] ?? 0) - (a[n] ?? 0)) / mins).toFixed(2)})`);
  }
}
if (out) writeFileSync(out, JSON.stringify(report, null, 1));

console.log(`\n| Stage (${quality}, ${seconds} s) | renderer MB start → end (per min) | GPU process MB (per min) | JS heap MB (per min) | geometries / textures / programs, end (per min) | DOM nodes | fps | frames > 100 ms | worst ms | restarts |`);
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const [stage, r] of Object.entries(report)) {
  if (!r.rows) continue;
  const a = r.rows[Math.min(1, r.rows.length - 1)];
  const b = r.rows[r.rows.length - 1];
  const g = r.growthPerMin;
  const f = (x, d = 0) => (x >= 0 ? '+' : '') + x.toFixed(d);
  console.log(
    `| ${stage} | ${a.renderer.toFixed(0)} → ${b.renderer.toFixed(0)} (${f(g.renderer)}) | ${a.gpu.toFixed(0)} → ${b.gpu.toFixed(0)} (${f(g.gpu)}) | ${a.heap?.toFixed(0)} → ${b.heap?.toFixed(0)} (${f(g.heap, 1)}) | ${b.geometries} / ${b.textures} / ${b.programs} (${f(g.geometries, 1)} / ${f(g.textures, 1)} / ${f(g.programs, 1)}) | ${a.dom} → ${b.dom} | ${r.fps.toFixed(1)} | ${r.over100} | ${r.worst.toFixed(0)} | ${r.restarts} |`,
  );
}
