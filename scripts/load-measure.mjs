/**
 * Measures the load a player meets: the time from opening the page to a title that can be used, and from
 * New lineage / Continue to the first stage drawn, in Chromium with network and CPU throttling.
 *
 *   npm run build && node scripts/load-measure.mjs [--dir=dist] [--port=4510] [--runs=3] [--net=fast3g,10mbit] [--cpu=4] [--json=out.json]
 *   node scripts/load-measure.mjs --dir=old-dist,dist --labels=before,after   (two builds, run in turn: A, B, A, B, …)
 *
 * The build is served by a small server here, as GitHub Pages serves it: gzip for text, `Cache-Control: max-age=600`
 * and ETags (a reload revalidates nothing within ten minutes). The page's Google Fonts come from Google through the
 * session's proxy (HTTPS_PROXY), throttled like the rest. Software GL (SwiftShader) stands in for a laptop GPU.
 *
 * One run is one fresh browser context (cold cache, no save):
 *   1. open the page: bytes downloaded and seconds until the title menu is painted, first contentful paint, the
 *      title backdrop's first frame and its second (it moves), and the longest frame gap in the first seconds;
 *   2. New lineage, Next, Accept the name: until the stage card is painted and until the egg is ready behind it
 *      (drawn, or able to be drawn without a stall); Begin pressed then: until the egg's first frame in play;
 *   3. reload (warm cache): the title again, then Continue and the card's button pressed as soon as it can be (an
 *      eager player): until the card is painted and until the first frame in play.
 * Times of presses are the input events' own time stamps, so a busy page's delay in answering counts.
 * Prints medians per network profile as a Markdown table (docs/performance.md, "Load").
 */
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const dirs = opt('dir', 'dist').split(',');
const labels = opt('labels', dirs.join(',')).split(',');
const port = Number(opt('port', process.env.PW_PORT ?? 4510));
const runs = Number(opt('runs', 3));
const cpu = Number(opt('cpu', 4));
const nets = opt('net', 'fast3g,10mbit').split(',');
const jsonOut = opt('json', null);

/** Network profiles: download/upload in bits per second, latency in ms (added per request by DevTools). */
const PROFILES = {
  // Lighthouse's "slow 4G"/DevTools' Fast 3G family: 1.6 Mbit down, 750 kbit up, 562.5 ms round trip.
  fast3g: { down: 1.6e6, up: 0.75e6, latency: 562.5 },
  // A typical home line: 10 Mbit down, 5 up, 40 ms.
  '10mbit': { down: 10e6, up: 5e6, latency: 40 },
  none: { down: -1, up: -1, latency: 0 },
};

// ---------- the server ----------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.map': 'application/json', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const GZIP = new Set(['.html', '.js', '.css', '.json', '.svg', '.map']);
const cache = new Map();
function file(path) {
  if (cache.has(path)) return cache.get(path);
  const raw = readFileSync(path);
  const ext = extname(path);
  const body = GZIP.has(ext) ? gzipSync(raw, { level: 9 }) : raw;
  const entry = { body, gz: GZIP.has(ext), type: TYPES[ext] ?? 'application/octet-stream', etag: `"${createHash('sha1').update(raw).digest('hex').slice(0, 16)}"` };
  cache.set(path, entry);
  return entry;
}
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  // /b<i>/… serves build i, so builds compared in turn share the machine's load.
  const m = /^\/b(\d+)\//.exec(url.pathname);
  const dir = dirs[m ? Number(m[1]) : 0] ?? dirs[0];
  let p = normalize(decodeURIComponent(m ? url.pathname.slice(m[0].length - 1) : url.pathname)).replace(/^\/+/, '');
  if (p === '' || p.endsWith('/')) p += 'index.html';
  const full = join(dir, p);
  if (!full.startsWith(normalize(dir)) || !existsSync(full) || !statSync(full).isFile()) {
    res.writeHead(404).end('not found');
    return;
  }
  const f = file(full);
  const headers = { 'Content-Type': f.type, 'Cache-Control': 'max-age=600', ETag: f.etag };
  if (req.headers['if-none-match'] === f.etag) {
    res.writeHead(304, headers).end();
    return;
  }
  if (f.gz) headers['Content-Encoding'] = 'gzip';
  headers['Content-Length'] = f.body.length;
  res.writeHead(200, headers).end(f.body);
});
await new Promise((r) => server.listen(port, '127.0.0.1', r));
const baseFor = (i) => `http://127.0.0.1:${port}/b${i}/`;

// ---------- in the page ----------
/** Installed before the page's own scripts: frames, draw calls and when the title and cards are painted. */
function probe() {
  const L = (window.__load = { drawFrames: [], frameTimes: [], ticks: [], marks: { down: {} } });
  let frameNo = 0;
  let drawnIn = -1;
  const tick = (t) => {
    frameNo++;
    L.frameTimes.push(t);
    const app = window.__hw?.app;
    // The title backdrop's real frames (its shader warm-up draws into one pixel and is not counted there), and
    // whether a stage is still being made behind its card.
    if (app) L.ticks.push({ t: performance.now(), backdrop: app.titleView?.backdrop?.draws ?? 0, holding: !!app.stagePrep?.holding, world: !!app.world, title: !!app.atTitle, mode: app.mode });
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  const proto = window.WebGL2RenderingContext?.prototype;
  if (proto) {
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const orig = proto[name];
      proto[name] = function (...a) {
        // Only the game's own canvas (the offspring portraits draw on an offscreen one).
        if (this.canvas && this.canvas.id === 'view' && drawnIn !== frameNo) {
          drawnIn = frameNo;
          L.drawFrames.push({ t: performance.now(), mode: window.__hw?.app?.mode ?? null, world: !!window.__hw?.app?.world, title: !!window.__hw?.app?.atTitle });
        }
        return orig.apply(this, a);
      };
    }
  }
  /** Time an element appears, and when the frame that shows it has been painted (a task posted from its rAF). */
  const watch = (sel, key) => {
    const check = () => {
      if (L.marks[key] || !document.querySelector(sel)) return;
      L.marks[key] = { inserted: performance.now() };
      requestAnimationFrame(() => {
        const ch = new MessageChannel();
        ch.port1.onmessage = () => (L.marks[key].painted = performance.now());
        ch.port2.postMessage(0);
      });
    };
    new MutationObserver(check).observe(document, { childList: true, subtree: true });
  };
  watch('#btn-new', 'title');
  watch('#btn-play', 'card');
  watch('#btn-setup-next', 'setup');
  // When the press happened (the event's own time stamp), so time spent waiting for a busy page counts.
  addEventListener('pointerdown', (e) => {
    L.marks.lastPointer = e.timeStamp;
    const id = e.target?.closest?.('button')?.id;
    if (id) L.marks.down[id] = e.timeStamp;
  }, true);
}

const median = (xs) => {
  const s = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!s.length) return NaN;
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

async function waitFor(page, fn, arg, timeout = 180_000) {
  return page.waitForFunction(fn, arg, { timeout, polling: 50 });
}

/** Bytes received over the network so far (CDP: encoded lengths, headers included). */
function byteCounter(cdp) {
  const s = { bytes: 0, requests: 0, byType: {} };
  const types = new Map();
  cdp.on('Network.responseReceived', (e) => types.set(e.requestId, e.type));
  cdp.on('Network.loadingFinished', (e) => {
    s.bytes += e.encodedDataLength;
    s.requests++;
    const t = types.get(e.requestId) ?? 'Other';
    s.byType[t] = (s.byType[t] ?? 0) + e.encodedDataLength;
  });
  return s;
}

async function titleMetrics(page, counter) {
  await waitFor(page, () => window.__load?.marks.title?.painted && (window.__hw?.app?.titleView?.backdrop?.draws ?? 0) >= 2);
  const bytesAtTitle = counter.bytes;
  const typesAtTitle = { ...counter.byType };
  // A few seconds of the title: frame gaps once it shows.
  await page.waitForTimeout(3000);
  return page.evaluate(
    ({ bytesAtTitle, typesAtTitle }) => {
      const L = window.__load;
      const nav = performance.getEntriesByType('navigation')[0];
      const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? NaN;
      // Frames where the backdrop's own draw count went up (first: it shows; second: it moves).
      const titleDraws = [];
      let last = 0;
      for (const k of L.ticks) {
        if (k.backdrop > last) titleDraws.push(k);
        last = k.backdrop;
      }
      const gaps = [];
      for (let i = 1; i < L.frameTimes.length; i++) gaps.push(L.frameTimes[i] - L.frameTimes[i - 1]);
      return {
        fcp,
        domContentLoaded: nav?.domContentLoadedEventEnd ?? NaN,
        titleInserted: L.marks.title.inserted,
        titlePainted: L.marks.title.painted,
        backdropFirst: titleDraws[0]?.t ?? NaN,
        backdropMoves: titleDraws[1]?.t ?? NaN,
        longestFrameUntilMoving: Math.max(0, ...gaps.slice(0, L.frameTimes.findIndex((t) => t >= (titleDraws[1]?.t ?? Infinity)) + 1)),
        bytesAtTitle,
        typesAtTitle,
        scripts: performance.getEntriesByType('resource').filter((r) => r.initiatorType === 'script' || r.name.endsWith('.js')).length,
      };
    },
    { bytesAtTitle, typesAtTitle },
  );
}

/**
 * Click a button as a person would once it shows: a mouse click at its place, without Playwright's checks that it
 * holds still over two frames (those wait for frames, which a busy page draws slowly). A busy page takes the click
 * when its main thread is free; the event's time stamp is when it was made.
 */
async function press(page, sel) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 180_000 });
  const box = await page.evaluate((s) => {
    const r = document.querySelector(s).getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, sel);
  await page.mouse.click(box.x, box.y);
  // The click reached the button (nothing lay over it); else a plain click.
  const id = sel.replace(/^#/, '');
  const got = await page.waitForFunction((i) => window.__load.marks.down[i] !== undefined, id, { timeout: 60_000, polling: 50 }).then(() => true, () => false);
  if (!got) await page.click(sel);
}

async function firstPlayFrameAfter(page, since) {
  await waitFor(page, (s) => window.__load.drawFrames.some((d) => d.t > s && d.mode === 'playing'), since);
  return page.evaluate((s) => window.__load.drawFrames.find((d) => d.t > s && d.mode === 'playing').t, since);
}

async function oneRun(browser, profile, base) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(probe);
  // Headless Chromium floods a page holding pointer lock with synthetic mouse moves (docs/performance.md).
  await ctx.addInitScript(() => (Element.prototype.requestPointerLock = function () { return Promise.resolve(); }));
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  const p = PROFILES[profile];
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: p.latency, downloadThroughput: p.down / 8, uploadThroughput: p.up / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // 1. Cold load.
  let counter = byteCounter(cdp);
  await page.goto(base, { waitUntil: 'commit' });
  const cold = await titleMetrics(page, counter);

  // 2. New lineage -> Begin -> the egg's first frame.
  await press(page, '#btn-new');
  await press(page, '#btn-setup-next');
  await press(page, '#btn-accept-name');
  await waitFor(page, () => window.__load.marks.card?.painted);
  // A reader: Begin pressed once the stage behind the card is ready (or after 15 s).
  await waitFor(page, () => window.__load.ticks.some((k) => k.t > window.__load.marks.card.painted && k.world && !k.title && !k.holding), undefined, 15_000).catch(() => null);
  const ready = await page.evaluate(() => window.__load.ticks.find((k) => k.t > window.__load.marks.card.painted && k.world && !k.title && !k.holding)?.t ?? NaN);
  await press(page, '#btn-play');
  const tAccept = await page.evaluate(() => window.__load.marks.down['btn-accept-name']);
  const tBegin = await page.evaluate(() => window.__load.marks.down['btn-play']);
  const eggFrame = await firstPlayFrameAfter(page, tBegin);
  const newLife = await page.evaluate(
    ({ tAccept, tBegin, eggFrame, ready }) => ({
      acceptToCard: window.__load.marks.card.painted - tAccept,
      acceptToReady: ready - tAccept,
      beginToFrame: eggFrame - tBegin,
    }),
    { tAccept, tBegin, eggFrame, ready },
  );
  // Let the save land.
  await page.evaluate(async () => window.__hw?.app.save());

  // 3. Warm reload, then Continue.
  counter = byteCounter(cdp);
  await page.reload({ waitUntil: 'commit' });
  const warm = await titleMetrics(page, counter);
  await press(page, '#btn-continue');
  await waitFor(page, () => window.__load.marks.card?.painted);
  // An eager player: the card's button pressed as soon as it can be.
  await press(page, '#btn-play');
  const tCont = await page.evaluate(() => window.__load.marks.down['btn-continue']);
  const tPlay = await page.evaluate(() => window.__load.marks.down['btn-play']);
  const contFrame = await firstPlayFrameAfter(page, tPlay);
  const cont = await page.evaluate(({ tCont, tPlay, contFrame }) => ({ continueToCard: window.__load.marks.card.painted - tCont, playToFrame: contFrame - tPlay, continueToFrame: contFrame - tCont }), { tCont, tPlay, contFrame });
  await ctx.close();
  return { cold, newLife, warm, cont, errors };
}

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  // Google Fonts through the session's proxy, when there is one; the game itself is served locally.
  proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined,
});
const all = {};
const key = (net, i) => `${net} ${labels[i]}`;
try {
  for (const net of nets) {
    dirs.forEach((_, i) => (all[key(net, i)] = []));
    for (let r = 0; r < runs; r++) {
      for (let i = 0; i < dirs.length; i++) {
        const res = await oneRun(browser, net, baseFor(i));
        all[key(net, i)].push(res);
        console.error(`${key(net, i)} run ${r + 1}: title ${(res.cold.titlePainted / 1000).toFixed(2)} s, backdrop moves ${(res.cold.backdropMoves / 1000).toFixed(2)} s, ${(res.cold.bytesAtTitle / 1024).toFixed(0)} KB; accept->card ${(res.newLife.acceptToCard / 1000).toFixed(2)} s, ready ${(res.newLife.acceptToReady / 1000).toFixed(2)} s; continue->frame ${(res.cont.continueToFrame / 1000).toFixed(2)} s${res.errors.length ? ` errors: ${res.errors.join(' | ')}` : ''}`);
      }
    }
  }
} finally {
  await browser.close();
  server.close();
}

const s = (ms) => (Number.isFinite(ms) ? (ms / 1000).toFixed(2) : '–');
const rows = [
  ['KB downloaded before the title (cold)', (r) => r.cold.bytesAtTitle / 1024, (v) => v.toFixed(0)],
  ['First contentful paint (cold)', (r) => r.cold.fcp, s],
  ['Title menu painted (cold)', (r) => r.cold.titlePainted, s],
  ['Title backdrop first frame (cold)', (r) => r.cold.backdropFirst, s],
  ['Title backdrop moves (cold)', (r) => r.cold.backdropMoves, s],
  ['Longest frame until it moves (cold)', (r) => r.cold.longestFrameUntilMoving, s],
  ['KB downloaded before the title (warm)', (r) => r.warm.bytesAtTitle / 1024, (v) => v.toFixed(0)],
  ['Title menu painted (warm)', (r) => r.warm.titlePainted, s],
  ['Title backdrop moves (warm)', (r) => r.warm.backdropMoves, s],
  ['Accept name to stage card painted', (r) => r.newLife.acceptToCard, s],
  ['Accept name to the egg ready behind the card', (r) => r.newLife.acceptToReady, s],
  ['Begin (pressed then) to the egg drawn', (r) => r.newLife.beginToFrame, s],
  ['Continue to stage card painted', (r) => r.cont.continueToCard, s],
  ['Card button to the stage drawn', (r) => r.cont.playToFrame, s],
  ['Continue to the stage drawn (button at once)', (r) => r.cont.continueToFrame, s],
];
console.log(`\nCPU ${cpu}x, ${runs} runs each, medians (seconds unless KB)\n`);
const cols = Object.keys(all);
console.log(`| Measure | ${cols.join(' | ')} |`);
console.log(`|---|${cols.map(() => '---:').join('|')}|`);
for (const [name, get, fmt] of rows) console.log(`| ${name} | ${cols.map((c) => fmt(median(all[c].map(get)))).join(' | ')} |`);
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(all, null, 1));
