// The long-lived half of the AI play harness (README.md): a Vite preview of dist/, one Chromium page with
// Playwright's fake clock (time moves only when a turn advances it), and a small HTTP control server on
// localhost that session.mjs talks to. Started by `session.mjs start`; not meant to be run by hand.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync, existsSync, readdirSync, appendFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from '@playwright/test';
import { readScreen, formatScreen, parseKeys, parsePoint } from './screenText.mjs';
import { installSpeechStub, drainSpeech, formatSpeech } from './speechStub.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : 'true']);
    return acc;
  }, []),
);
const PORT = Number(args.port ?? 4300);
const CTL = Number(args.ctl ?? PORT + 1);
const QUALITY = args.quality ?? 'low';
const VIEWPORT = args.viewport ?? '1280x720';
const EXTRA = args['url-params'] ?? '';
const OUT = args.out ?? join(HERE, 'out');
const SPEECH = args.speech === 'true' || args.speech === '1'; // --speech: log Read captions aloud (speechStub.mjs)
const FRAME_MS = 16; // Playwright's fake requestAnimationFrame fires every 16 ms
mkdirSync(OUT, { recursive: true });

const log = (s) => console.log(`[aiplay ${new Date().toISOString().slice(11, 19)}] ${s}`);

// ---------- Preview server ----------
if (!existsSync(join(ROOT, 'dist', 'index.html'))) {
  console.error('dist/ is missing: run `npx vite build` (or `npm run build`) first.');
  process.exit(1);
}
const preview = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
preview.stdout.on('data', (d) => process.stdout.write(`[preview] ${d}`));
preview.stderr.on('data', (d) => process.stdout.write(`[preview] ${d}`));
const killPreview = () => {
  try {
    process.kill(-preview.pid, 'SIGTERM');
  } catch {
    // already gone
  }
};
process.on('exit', killPreview);
process.on('uncaughtException', (e) => {
  console.error(e);
  killPreview();
  process.exit(1);
});
process.on('unhandledRejection', (e) => {
  console.error(e);
  killPreview();
  process.exit(1);
});
preview.on('exit', (code) => {
  console.error(`vite preview exited (${code}); is port ${PORT} in use?`);
  process.exit(1);
});
const base = `http://localhost:${PORT}/`;
for (let i = 0; ; i++) {
  try {
    const r = await fetch(base);
    if (r.ok) break;
  } catch {
    // not up yet
  }
  if (i > 120) throw new Error('vite preview did not start');
  await new Promise((r) => setTimeout(r, 500));
}

// ---------- Browser ----------
let ctxOpts;
if (VIEWPORT === 'phone') ctxOpts = { ...devices['Pixel 7 landscape'] };
else {
  const [w, h] = VIEWPORT.split('x').map(Number);
  ctxOpts = { viewport: { width: w || 1280, height: h || 720 } };
}
// A browser profile kept in the output folder, so the game's save (IndexedDB, localStorage) survives a restart of
// the session: stop, start again with the same --out, and Continue from the title.
const { defaultBrowserType: _ignored, ...persistOpts } = ctxOpts;
const ctx = await chromium.launchPersistentContext(join(OUT, 'profile'), {
  ...persistOpts,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const browser = ctx;
const page = ctx.pages()[0] ?? (await ctx.newPage());
const errors = [];
page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error' && !/GPU stall|GL Driver|swiftshader/i.test(m.text())) errors.push(`console error: ${m.text().slice(0, 200)}`);
});
await page.addInitScript(() => {
  // No pointer lock in a headless page: steering stays on the keys, and a lost lock never pauses the game.
  Element.prototype.requestPointerLock = function () {
    return Promise.resolve();
  };
  // Play as a person sees it: no test-automation shortcuts (the post-spawn sequence ran in a second; src/app/screens/endOfLife.ts).
  window.__hwRealTime = true;
});
if (SPEECH) await page.addInitScript(installSpeechStub);
await page.clock.install();
const url = `${base}?quality=${QUALITY}${EXTRA ? `&${EXTRA.replace(/^[?&]/, '')}` : ''}`;
await page.goto(url);
// Stop the clock flowing with real time: only turns move it from here on.
for (let pad = 1000; ; pad *= 2) {
  try {
    await page.clock.pauseAt(Math.max(Date.now(), await page.evaluate(() => Date.now())) + pad);
    break;
  } catch (e) {
    if (pad > 64000) throw e;
  }
}
let gameMs = 0;
const pageT0 = await page.evaluate(() => Date.now());
const advance = async (ms) => {
  const step = 500; // in slices, so long turns don't block the event loop for one huge call
  for (let left = ms; left > 0; left -= step) await page.clock.runFor(Math.min(step, left));
  gameMs += ms;
};
// Let the title come up.
for (let i = 0; i < 40; i++) {
  await advance(250);
  if (await page.locator('#screen button').first().isVisible().catch(() => false)) break;
}
const cdp = ctxOpts.hasTouch ? await ctx.newCDPSession(page) : null;

// ---------- Turns ----------
let turn = 0;
for (const f of existsSync(OUT) ? readdirSync(OUT) : []) {
  const m = /^(\d+)\.png$/.exec(f);
  if (m) turn = Math.max(turn, Number(m[1]));
}
const held = new Set();

async function clickTarget(target) {
  const t = String(target).trim();
  const css = /^[#.[]/.test(t) || /^[a-z]+[#.[]/.test(t);
  if (css) {
    await page.locator(t).first().click({ timeout: 3000 });
    return `clicked ${t}`;
  }
  const tries = [
    page.getByRole('button', { name: t, exact: true }),
    page.getByRole('tab', { name: t, exact: true }),
    page.getByRole('button', { name: t }),
    page.getByRole('tab', { name: t }),
    page.getByRole('link', { name: t }),
    page.getByLabel(t),
    page.getByText(t, { exact: true }),
    page.getByText(t),
  ];
  for (const loc of tries) {
    const all = await loc.all().catch(() => []);
    for (const el of all) {
      if (await el.isVisible().catch(() => false)) {
        await el.click({ timeout: 3000 });
        return `clicked "${t}"`;
      }
    }
  }
  throw new Error(`nothing visible to click matching "${t}"`);
}

async function touch(type, points) {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], i) => ({ x, y, id: i + 1 })) });
}

async function report(note) {
  // CSS fades run in real time: give them a moment so the screenshot shows what a player would see.
  await new Promise((r) => setTimeout(r, 350));
  turn++;
  const shot = join(OUT, `${turn}.png`);
  // On a phone the shot is in CSS pixels, so a point read off it is the point to --tap or --drag.
  await page.screenshot({ path: shot, scale: ctxOpts.hasTouch ? 'css' : 'device' });
  const s = await page.evaluate(readScreen);
  const mode = await page.evaluate(() => window.__hw?.app?.mode ?? '?');
  const head = `turn ${turn} · clock ${(gameMs / 1000).toFixed(1)}s · ${shot}${note ? ` · ${note}` : ''}`;
  let text = formatScreen(head, s, mode);
  // Where keyboard focus is (a keyboard-only player needs to know), whatever the element.
  const focus = await page.evaluate(() => {
    const a = document.activeElement;
    if (!a || a === document.body) return 'none (body)';
    const name = (a.getAttribute('aria-label') || a.innerText || a.value || a.id || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    const r = a.getBoundingClientRect();
    const cs = getComputedStyle(a);
    const ring = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 ? `outline ${cs.outlineWidth} ${cs.outlineColor}` : cs.boxShadow !== 'none' ? 'box-shadow' : 'NO VISIBLE RING';
    const off = r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth ? ' OFF-SCREEN' : '';
    return `${a.tagName.toLowerCase()}${a.id ? '#' + a.id : ''}${a.getAttribute('role') ? '[' + a.getAttribute('role') + ']' : ''} "${name}" (${ring})${off}`;
  });
  text += `\nFOCUS: ${focus}`;
  // Where each on-screen marker sits (what a player sees of it: its label and place on screen, as a share of the
  // window from the left and the top; an edge arrow sits at the edge).
  const marks = await page.evaluate(() =>
    [...document.querySelectorAll('#threats > *')]
      .filter((el) => el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }))
      .map((el) => {
        const r = el.getBoundingClientRect();
        return `${(el.textContent || '?').trim()}@${Math.round(((r.left + r.width / 2) / innerWidth) * 100)},${Math.round(((r.top + r.height / 2) / innerHeight) * 100)}`;
      }),
  );
  if (marks.length) text += `\nMARKS AT (% from left,top): ${marks.join(' ')}`;
  if (SPEECH) {
    const heard = await page.evaluate(drainSpeech);
    const lines = heard.filter((e) => e.ev !== 'end').map((e) => formatSpeech(e, pageT0));
    if (lines.length) {
      text += `\nHEARD:\n  ${lines.join('\n  ')}`;
      appendFileSync(join(OUT, 'speech.log'), `turn ${turn + 0}:\n  ${lines.join('\n  ')}\n`);
    }
  }
  if (errors.length) text += `\nERRORS: ${errors.splice(0).join(' | ')}`;
  appendFileSync(join(OUT, 'turns.log'), `${text}\n\n`); // every turn, for writing up the session afterwards
  return text;
}

async function act(o) {
  const notes = [];
  if (o['debug-panel']) {
    // The ?debug=1 panel is a developer overlay over the touch buttons: hide it after a jump so taps reach the game.
    const show = o['debug-panel'] === 'show';
    await page.evaluate((v) => {
      const d = document.getElementById('debug');
      if (d) d.style.display = v ? '' : 'none';
    }, show);
    notes.push(`debug panel ${show ? 'shown' : 'hidden'}`);
  }
  if (o.orient) {
    // Turn the phone: portrait swaps the landscape viewport's sides (and fires the page's resize and
    // orientation media queries as a real turn would).
    const vp = page.viewportSize();
    const long = Math.max(vp.width, vp.height);
    const short = Math.min(vp.width, vp.height);
    const portrait = o.orient === 'portrait';
    await page.setViewportSize(portrait ? { width: short, height: long } : { width: long, height: short });
    await advance(FRAME_MS * 4);
    notes.push(`turned to ${portrait ? 'portrait' : 'landscape'}`);
  }
  if (o.scroll !== undefined) {
    // A mouse wheel over the middle of the window (menus taller than the window scroll).
    const vp = page.viewportSize() ?? { width: 1280, height: 720 };
    await page.mouse.move(vp.width / 2, vp.height / 2);
    await page.mouse.wheel(0, Number(o.scroll));
    await new Promise((r) => setTimeout(r, 300));
    notes.push(`scrolled ${o.scroll}`);
  }
  if (o.type !== undefined) {
    const field = page.locator('input[type="text"]:visible, input:not([type]):visible, textarea:visible').first();
    await field.fill(String(o.type), { timeout: 3000 });
    notes.push(`typed "${o.type}"`);
  }
  if (o.click || o.type !== undefined || o.press) {
    for (const k of held) await page.keyboard.up(k);
    held.clear();
  }
  // Clicks come after typing, so --type "Name" --click Accept works in one turn.
  if (o.click) for (const c of [].concat(o.click)) notes.push(await clickTarget(c));
  if (o.tap) {
    if (!ctxOpts.hasTouch) throw new Error('--tap needs --viewport phone');
    for (const p of [].concat(o.tap)) {
      const [x, y] = parsePoint(p);
      // A finger's tap lasts a few frames (about 50 ms), as on a real screen: Playwright's own tap sends down and
      // up before a frame runs, so a game that reads its buttons once a frame could miss it.
      await touch('touchStart', [[x, y]]);
      await advance(FRAME_MS * 3);
      await touch('touchEnd', []);
      notes.push(`tapped ${x},${y}`);
    }
  }
  for (const k of parseKeys(o.press)) {
    await page.keyboard.down(k);
    await advance(FRAME_MS * 2);
    await page.keyboard.up(k);
    notes.push(`pressed ${k}`);
  }
  // Keys held at the end of the last turn stay down if this turn holds them too (no key-up, no fresh press, and
  // the game's steering ramp carries on as it would under a player's finger); the others go up now.
  const keys = parseKeys(o.keys);
  for (const k of [...held]) {
    if (!keys.includes(k)) {
      await page.keyboard.up(k);
      held.delete(k);
    }
  }
  for (const k of keys) {
    if (held.has(k)) continue;
    await page.keyboard.down(k);
    held.add(k);
  }
  // Fingers held through the turn: a drag (the stick) ending at its last point, plus extra held points.
  const fingers = [];
  if (o.drag || o['hold-touch']) {
    if (!cdp) throw new Error('--drag/--hold-touch need --viewport phone');
    if (o.drag) {
      const p = String(o.drag).split(',').map(Number);
      if (p.length !== 4 || p.some((v) => !Number.isFinite(v))) throw new Error('--drag wants x1,y1,x2,y2');
      await touch('touchStart', [[p[0], p[1]]]);
      for (let i = 1; i <= 6; i++) {
        await touch('touchMove', [[p[0] + ((p[2] - p[0]) * i) / 6, p[1] + ((p[3] - p[1]) * i) / 6]]);
        await advance(FRAME_MS);
      }
      fingers.push([p[2], p[3]]);
      notes.push(`stick ${p.join(',')}`);
    }
    for (const h of [].concat(o['hold-touch'] ?? [])) {
      const pt = parsePoint(h);
      fingers.push(pt);
      await touch(fingers.length === 1 ? 'touchStart' : 'touchStart', [...fingers]);
      notes.push(`finger on ${pt.join(',')}`);
    }
  }
  const seconds = o.seconds !== undefined ? Number(o.seconds) : keys.length || fingers.length ? 1 : 0.25;
  if (!(seconds >= 0 && seconds <= 120)) throw new Error('--seconds must be 0..120');
  // Extra screenshots spread through the turn (--shots k), so motion a player would see shows up: k-1 shots
  // inside the turn as <n+1>-1.png ... plus the usual one at its end.
  const shots = Math.max(1, Math.min(8, Number(o.shots ?? 1)));
  const total = Math.round(seconds * 1000);
  const extra = [];
  for (let i = 1; i < shots; i++) {
    await advance(Math.round(total / shots));
    const f = join(OUT, `${turn + 1}-${i}.png`);
    await page.screenshot({ path: f, scale: ctxOpts.hasTouch ? 'css' : 'device' });
    extra.push(f);
  }
  await advance(total - Math.round(total / shots) * (shots - 1));
  if (extra.length) notes.push(`shots ${extra.map((f) => f.split('/').pop()).join(' ')}`);
  // Released at the start of the next turn unless it holds them too (--release-now lets go at once). Nothing moves
  // between turns: the clock is stopped.
  if (o['release-now']) {
    for (const k of held) await page.keyboard.up(k);
    held.clear();
  }
  if (fingers.length) await touch('touchEnd', []);
  if (keys.length) notes.push(`held ${keys.join('+')}`);
  notes.push(`${seconds}s`);
  return report(notes.join(', '));
}

// One command at a time.
let chain = Promise.resolve();
const server = createServer((req, res) => {
  let body = '';
  req.on('data', (d) => (body += d));
  req.on('end', () => {
    chain = chain.then(async () => {
      let out;
      let code = 200;
      try {
        const o = body ? JSON.parse(body) : {};
        if (req.url === '/ping') out = 'ok';
        else if (req.url === '/look') out = await report('look');
        else if (req.url === '/act') out = await act(o);
        else if (req.url === '/release') {
          for (const k of held) await page.keyboard.up(k);
          held.clear();
          out = 'released';
        } else if (req.url === '/stop') {
          out = 'stopped';
          setTimeout(shutdown, 100);
        } else {
          code = 404;
          out = 'unknown command';
        }
      } catch (e) {
        code = 500;
        out = `error: ${e.message}\n${await report('after error').catch(() => '')}`;
      }
      res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8' });
      res.end(out);
    });
  });
});
server.listen(CTL, '127.0.0.1', () => {
  writeFileSync(join(OUT, 'session.json'), JSON.stringify({ port: PORT, ctl: CTL, pid: process.pid, url }));
  log(`ready: game ${url}, control http://127.0.0.1:${CTL}`);
});

async function shutdown() {
  try {
    await browser.close();
  } catch {
    // already gone
  }
  preview.removeAllListeners('exit');
  killPreview();
  server.close();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
