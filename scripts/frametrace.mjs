/**
 * What Blink does each frame while a stage is played: a short DevTools timeline trace (style recalculation, layout,
 * paint, animations, layer updates), counted per frame, with the elements whose style is recalculated. Pairs with
 * scripts/memprobe.mjs: work that runs every frame on a page that looks still is what fills Blink's garbage-collected
 * heap (docs/performance.md, "Memory over minutes of play").
 *
 *   PW_PORT=4233 node scripts/frametrace.mjs [--stage=ocean] [--quality=low] [--seconds=6] [--wait=15] [--dir=dist] [--css=<rules>]
 *     [--lock] [--headed]
 *
 * Also prints the tasks per thread (a flood of input tasks shows here) and the mouse and pointer events the page saw.
 */
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const port = Number(process.env.PW_PORT ?? 4233);
const STAGES = ['egg', 'fry', 'smolt', 'ocean', 'return', 'spawn'];
const stage = opt('stage', 'ocean');
const quality = opt('quality', 'low');
const seconds = Number(opt('seconds', 6));
const wait = Number(opt('wait', 15));
const dir = opt('dir', 'dist');
const css = opt('css', '');

const botDir = mkdtempSync(join(tmpdir(), 'hw-frametrace-'));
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
// --headed: a headed browser (run under xvfb-run on a machine without a display).
const browser = await chromium.launch({ headless: !args.includes('--headed'), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(BOT);
await page.addInitScript(() => localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0.8, muted: false, contentSeen: true })));
// --lock: let the game take pointer lock after Play. Off by default (requestPointerLock does nothing): headless Chromium
// floods a locked page with synthetic mouse moves (see scripts/memwatch.mjs); --lock shows the flood.
if (!args.includes('--lock')) await page.addInitScript(() => (Element.prototype.requestPointerLock = function () { return Promise.resolve(); }));
// Mouse events the page sees, per second.
await page.addInitScript(() => {
  window.__mm = 0;
  window.__pm = 0;
  window.__co = 0;
  addEventListener('mousemove', () => window.__mm++, true);
  addEventListener('pointermove', (e) => { window.__pm++; window.__co += e.getCoalescedEvents?.().length ?? 0; }, true);
});
await page.goto(`http://localhost:${port}/?quality=${quality}`);
if (css) await page.addStyleTag({ content: css });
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
}, { index: STAGES.indexOf(stage) });
await page.click('#btn-play');
await page.waitForTimeout(wait * 1000);
process.stderr.write('tracing\n');

const cdp = await page.context().newCDPSession(page);
const events = [];
cdp.on('Tracing.dataCollected', (e) => events.push(...e.value));
const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
await cdp.send('Tracing.start', {
  traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.invalidationTracking', 'blink.animations', 'cc', 'blink'], excludedCategories: ['*'] },
  transferMode: 'ReportEvents',
});
await page.waitForTimeout(seconds * 1000);
await cdp.send('Tracing.end');
process.stderr.write('ended\n');
await done;
const hud = await page.evaluate(() => ({
  locked: !!document.pointerLockElement,
  mousemoves: window.__mm,
  pointermoves: window.__pm,
  coalesced: window.__co,
  threats: document.querySelectorAll('#threats .threat').length,
  vitals: [...document.querySelectorAll('#hud-vitals .vital')].map((v) => `${v.dataset.vital}:${v.className}`),
  captions: document.querySelectorAll('#hud-captions .caption').length,
  map: !document.getElementById('hud-oceanmap')?.hidden,
  anims: document.getAnimations().map((a) => `${a.animationName ?? a.constructor.name} on ${a.effect?.target?.id || a.effect?.target?.className?.baseVal || a.effect?.target?.className || a.effect?.target?.tagName}`),
}));
await browser.close();
server.kill();

// Frames: one BeginMainThreadFrame/ BeginFrame per frame on the renderer main thread.
const frames = events.filter((e) => e.name === 'BeginMainThreadFrame').length || events.filter((e) => e.name === 'BeginFrame').length;
const byName = new Map();
for (const e of events) {
  if (e.ph !== 'X' && e.ph !== 'B' && e.ph !== 'I' && e.ph !== 'i' && e.ph !== 'n') continue;
  const k = e.name;
  const v = byName.get(k) ?? { n: 0, ms: 0 };
  v.n++;
  v.ms += (e.dur ?? 0) / 1000;
  byName.set(k, v);
}
console.log(`${stage} (${quality}), ${seconds} s: ${frames} main-thread frames`);
// Threads and tasks: which thread runs the most tasks, and where they were posted from.
const threadName = new Map();
for (const e of events) if (e.ph === 'M' && e.name === 'thread_name') threadName.set(`${e.pid}:${e.tid}`, e.args?.name);
const procName = new Map();
for (const e of events) if (e.ph === 'M' && e.name === 'process_name') procName.set(e.pid, e.args?.name);
const tasks = new Map();
for (const e of events) {
  if (e.name !== 'RunTask' && !e.name.startsWith('RendererCompositor')) continue;
  const where = e.args?.src_func ?? e.args?.src ?? e.args?.data?.src_func ?? JSON.stringify(e.args ?? {}).slice(0, 80);
  const k = `${e.name} [${procName.get(e.pid) ?? e.pid} / ${threadName.get(`${e.pid}:${e.tid}`) ?? e.tid}] ${where}`;
  tasks.set(k, (tasks.get(k) ?? 0) + 1);
}
for (const [k, n] of [...tasks.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20)) console.log(`  ${String(n).padStart(8)}  ${k}`);
console.log('HUD:', JSON.stringify(hud));
const rows = [...byName.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 45);
for (const [k, v] of rows) console.log(`${k.padEnd(44)} ${String(v.n).padStart(6)}  ${(v.n / Math.max(frames, 1)).toFixed(2).padStart(6)}/frame  ${v.ms.toFixed(0).padStart(6)} ms`);
// Style recalculation: how many elements each time.
const style = events.filter((e) => e.name === 'UpdateLayoutTree' && e.ph === 'X');
const counts = style.map((e) => e.args?.elementCount ?? e.args?.data?.elementCount ?? 0);
console.log(`UpdateLayoutTree: ${style.length} times, elements per recalc ${counts.length ? Math.min(...counts) : 0}..${counts.length ? Math.max(...counts) : 0}, mean ${(counts.reduce((a, b) => a + b, 0) / Math.max(counts.length, 1)).toFixed(1)}`);
const inval = new Map();
for (const e of events) {
  if (!/StyleInvalidator|StyleRecalcInvalidationTracking|ScheduleStyleInvalidationTracking|StyleInvalidatorInvalidationTracking|LayoutInvalidationTracking|PaintInvalidationTracking/.test(e.name)) continue;
  const d = e.args?.data ?? {};
  const k = `${e.name}: ${d.reason ?? ''} ${d.nodeName ?? ''} ${d.changedClass ?? d.changedAttribute ?? d.changedId ?? d.changedPseudo ?? ''}`.trim();
  inval.set(k, (inval.get(k) ?? 0) + 1);
}
for (const [k, n] of [...inval.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  ${String(n).padStart(5)}  ${k}`);
