/**
 * Plays a whole life in a stock browser engine through W3C WebDriver, for engines Playwright's own builds
 * can't be used for here (see docs/browsers.md). It boots the build, starts a lineage, plays the first
 * seconds of every stage, opens photo mode, saves, reloads and continues, and checks every compiled shader.
 * It fails on a page error, a shader that did not compile, a stage that does not start or a save that is lost.
 *
 *   npm run build && node scripts/browser-check.mjs [--engine=webkitgtk] [--port=4221] [--shots=dir] [--quality=low]
 *
 * webkitgtk drives MiniBrowser with WebKitWebDriver (Ubuntu: apt install webkit2gtk-driver xvfb); it runs
 * under xvfb-run when no display is set. firefox drives a stock Firefox with geckodriver (both on PATH).
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const engine = opt('engine', 'webkitgtk');
const port = Number(opt('port', process.env.PW_PORT ?? 4221));
const shots = opt('shots', '');
const quality = opt('quality', 'low');
const driverPort = port + 1000;
const base = `http://localhost:${port}/`;

const MINIBROWSER = ['/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', '/usr/libexec/webkit2gtk-4.1/MiniBrowser', '/usr/lib/webkit2gtk-4.0/MiniBrowser'].find((p) => existsSync(p));

const children = [];
const kill = () => children.forEach((c) => c.kill('SIGTERM'));
process.on('exit', kill);

function start(cmd, argv) {
  const c = spawn(cmd, argv, { stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(c);
  return c;
}

async function waitFor(url) {
  for (let i = 0; i < 150; i++) {
    try {
      const r = await fetch(url);
      if (r.status < 500) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`not up: ${url}`);
}

start(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort']);
await waitFor(base);

let caps;
if (engine === 'webkitgtk') {
  if (!MINIBROWSER) throw new Error('MiniBrowser not found (apt install webkit2gtk-driver)');
  const headless = !process.env.DISPLAY;
  if (headless && spawnSync('which', ['xvfb-run']).status !== 0) throw new Error('no display and no xvfb-run');
  const cmd = headless ? 'xvfb-run' : 'WebKitWebDriver';
  start(cmd, [...(headless ? ['-a', '-s', '-screen 0 1400x900x24', 'WebKitWebDriver'] : []), `--port=${driverPort}`]);
  caps = { browserName: 'MiniBrowser', 'webkitgtk:browserOptions': { binary: MINIBROWSER, args: ['--automation', '--enable-webgl=true'] } };
} else if (engine === 'firefox') {
  start('geckodriver', [`--port=${driverPort}`]);
  caps = { browserName: 'firefox', 'moz:firefoxOptions': { args: ['-headless'] } };
} else throw new Error(`unknown engine ${engine}`);
const wd = `http://localhost:${driverPort}`;
await waitFor(`${wd}/status`);

async function call(method, path, body) {
  const r = await fetch(`${wd}${path}`, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json();
  if (!r.ok) throw new Error(`${method} ${path}: ${JSON.stringify(j.value).slice(0, 400)}`);
  return j.value;
}
const session = await call('POST', '/session', { capabilities: { alwaysMatch: caps } });
const sid = session.sessionId;
const S = (p) => `/session/${sid}${p}`;
const run = (fn, ...a) => call('POST', S('/execute/sync'), { script: `return (${fn}).apply(null, arguments)`, args: a });
const runAsync = (fn, ...a) =>
  call('POST', S('/execute/async'), { script: `const done = arguments[arguments.length - 1]; Promise.resolve((${fn}).apply(null, Array.from(arguments).slice(0, -1))).then((v) => done({ ok: v }), (e) => done({ err: String(e && e.stack || e) }));`, args: a }).then((v) => {
    if (v?.err) throw new Error(v.err);
    return v?.ok;
  });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
const notes = [];
const say = (m) => {
  notes.push(m);
  console.log(m);
};

/** Catches errors the page raises from here on (classic WebDriver can't hook before load, so the boot is checked by its result). */
const HOOK = () => {
  if (window.__errs) return;
  window.__errs = [];
  addEventListener('error', (e) => window.__errs.push(`error: ${e.message} @${e.filename}:${e.lineno}`));
  addEventListener('unhandledrejection', (e) => window.__errs.push(`rejection: ${e.reason && (e.reason.stack || e.reason)}`));
  const ce = console.error.bind(console);
  console.error = (...a) => {
    window.__errs.push(`console.error: ${a.map((x) => (x && x.stack) || String(x)).join(' ').slice(0, 600)}`);
    ce(...a);
  };
  const cw = console.warn.bind(console);
  console.warn = (...a) => {
    window.__errs.push(`console.warn: ${a.map(String).join(' ').slice(0, 300)}`);
    cw(...a);
  };
};
async function drain(where) {
  const errs = (await run(() => {
    const e = window.__errs ?? [];
    window.__errs = [];
    return e;
  })) ?? [];
  for (const e of errs) {
    const bad = !e.startsWith('console.warn');
    (bad ? problems : notes).push(`${where}: ${e}`);
    console.log(`${bad ? '  ERROR' : '  warn'} ${where}: ${e}`);
  }
}
/** Every program three.js compiled: one that failed to link or compile is a problem. */
async function checkPrograms(where) {
  const bad = await run(() => {
    const r = window.__hw?.app?.renderer?.renderer;
    if (!r) return ['no renderer'];
    const out = [];
    for (const p of r.info.programs ?? []) {
      const d = p.diagnostics;
      if (d && d.runnable === false) out.push(`${p.name}: ${(d.programLog || '').slice(0, 200)} ${(d.fragmentShader?.log || '').slice(0, 300)} ${(d.vertexShader?.log || '').slice(0, 300)}`);
    }
    const gl = r.getContext();
    if (gl.isContextLost()) out.push('context lost');
    return out;
  });
  for (const b of bad) problems.push(`${where}: shader ${b}`);
}
async function snap(name) {
  if (!shots) return;
  mkdirSync(shots, { recursive: true });
  const b64 = await call('GET', S('/screenshot'));
  writeFileSync(`${shots}/${engine}-${name}.png`, Buffer.from(b64, 'base64'));
}
async function click(sel) {
  await run((s) => {
    const el = document.querySelector(s);
    if (!el) throw new Error(`no ${s}`);
    el.click();
  }, sel);
}
async function until(fn, ms = 30000, what = 'condition') {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await run(fn).catch(() => false)) return true;
    await sleep(250);
  }
  throw new Error(`timed out waiting for ${what}`);
}

try {
  await call('POST', S('/window/rect'), { width: 1280, height: 800 }).catch(() => undefined);
  await call('POST', S('/url'), { url: `${base}?quality=${quality}` });
  await until(() => !!document.querySelector('#btn-new') && !!window.__hw, 60000, 'title');
  await run(HOOK);
  const info = await run(() => {
    const r = window.__hw.app.renderer.renderer;
    const gl = r.getContext();
    const ext = (n) => !!gl.getExtension(n);
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      ua: navigator.userAgent,
      webgl2: typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext,
      renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      floatTarget: ext('EXT_color_buffer_float'),
      halfTarget: ext('EXT_color_buffer_half_float'),
      floatLinear: ext('OES_texture_float_linear'),
      highpFrag: gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision,
      maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE),
      audio: typeof AudioContext !== 'undefined' ? 'AudioContext' : typeof webkitAudioContext !== 'undefined' ? 'webkitAudioContext' : 'none',
      offlineAudio: typeof OfflineAudioContext !== 'undefined',
      indexedDB: typeof indexedDB !== 'undefined',
      clipboardImage: typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write,
      pointerLock: 'requestPointerLock' in HTMLCanvasElement.prototype,
      backdrop: CSS.supports('backdrop-filter', 'blur(2px)') || CSS.supports('-webkit-backdrop-filter', 'blur(2px)'),
      has: CSS.supports('selector(:has(a))'),
      graphics: window.__hw.app.graphics?.describe?.(),
    };
  });
  say(`engine ${engine}: ${JSON.stringify(info)}`);
  await snap('title');
  // Sound: the live context (a script click is not a user gesture, so it may stay suspended; that is fine)
  // and the same engine graph built on an OfflineAudioContext and rendered for a second.
  const audio = await runAsync(async () => {
    const a = window.__hw.app.audio;
    a.unlock();
    const live = { available: a.available, state: a.g?.ctx?.state };
    const Off = window.OfflineAudioContext ?? window.webkitOfflineAudioContext;
    if (!Off) return { live, offline: 'none' };
    const ctx = new Off(2, 44100, 44100);
    const E = a.constructor;
    const e = new E({ has: () => false, url: () => '' });
    e.attach(ctx);
    const buf = await ctx.startRendering();
    let peak = 0;
    for (const v of buf.getChannelData(0)) peak = Math.max(peak, Math.abs(v));
    return { live, offline: { length: buf.length, peak: Number(peak.toFixed(3)) } };
  });
  say(`audio: ${JSON.stringify(audio)}`);
  await drain('audio');

  // A new lineage, quick setup, as the smoke tests do.
  await click('#btn-new');
  await until(() => !!document.querySelector('[data-preset="quick"]'), 10000, 'setup');
  await click('[data-preset="quick"]');
  await click('#btn-setup-next');
  await until(() => !!document.querySelector('#btn-accept-name'), 10000, 'naming');
  await click('#btn-accept-name');
  const stages = ['egg', 'fry', 'smolt', 'ocean', 'return', 'spawn'];
  for (const stage of stages) {
    await until(() => !!document.querySelector('#btn-play'), 30000, `${stage} card`);
    await snap(`${stage}-card`);
    await click('#btn-play');
    await until(() => window.__hw.state()?.status === 'playing', 30000, `${stage} playing`);
    const st = await run(() => window.__hw.state().stage);
    if (st !== stage) problems.push(`expected ${stage}, in ${st}`);
    // A key press goes through the page's own listeners, as a player's would.
    await run(() => {
      for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code: 'KeyW', key: 'w', bubbles: true }));
    });
    await run(() => window.__hw.step(120));
    await sleep(2500);
    const fps = await runAsync(
      () =>
        new Promise((done) => {
          let n = 0;
          const t0 = performance.now();
          const f = () => (performance.now() - t0 < 2000 ? (n++, requestAnimationFrame(f)) : done(n / ((performance.now() - t0) / 1000)));
          requestAnimationFrame(f);
        }),
    );
    say(`${stage}: ${fps.toFixed(1)} fps, ${await run(() => window.__hw.app.renderer.renderer.info.render.calls)} draw calls`);
    await snap(stage);
    await drain(stage);
    await checkPrograms(stage);
    if (stage === 'fry') {
      // Photo mode: the half-float target (or its byte fallback), the grade and the capture.
      await run(() => window.__hw.app.openPhoto?.());
      await sleep(1500);
      const photo = await run(() => ({ mode: window.__hw.app.mode, body: document.body.classList.contains('photo-mode') }));
      say(`photo mode: ${JSON.stringify(photo)}`);
      await snap('photo');
      await drain('photo');
      await checkPrograms('photo');
      await run(() => window.__hw.app.closePhoto());
      await sleep(500);
    }
    if (stage === 'smolt') {
      // Save, reload and continue: IndexedDB in this engine.
      await runAsync(() => window.__hw.app.save());
      await call('POST', S('/refresh'), {});
      await until(() => !!document.querySelector('#btn-continue') || !!document.querySelector('#btn-new'), 60000, 'title after reload');
      await run(HOOK);
      const cont = await run(() => !!document.querySelector('#btn-continue'));
      if (!cont) problems.push('no Continue after reload: the save was lost');
      else {
        await click('#btn-continue');
        await until(() => !!document.querySelector('#btn-play') || window.__hw.state()?.status === 'playing', 30000, 'continue');
        say(`continued at ${await run(() => window.__hw.state()?.stage)}`);
        if (await run(() => !!document.querySelector('#btn-play'))) await click('#btn-play');
        await until(() => window.__hw.state()?.status === 'playing', 30000, 'playing after continue');
      }
    }
    await run(() => {
      const w = window.__hw.app.world;
      if (w.status === 'dead' && w.canContinueWithSibling()) w.continueWithSibling('Sib');
      window.__hw.completeStage();
    });
  }
  // The end of a life: the recap and the offspring choice.
  await until(() => !!document.querySelector('#recap-tab-next') || !!document.querySelector('.kid'), 90000, 'recap');
  await snap('recap');
  await drain('recap');
  say('reached the recap');
} catch (e) {
  problems.push(`stopped: ${e.message}`);
  try {
    await drain('at stop');
    await snap('stopped');
  } catch {
    // the page is gone
  }
} finally {
  await call('DELETE', S('')).catch(() => undefined);
  kill();
}

console.log(problems.length ? `\n${problems.length} problem(s):\n${problems.join('\n')}` : '\nno problems');
process.exitCode = problems.length ? 1 : 0;
setTimeout(() => process.exit(process.exitCode), 500);
