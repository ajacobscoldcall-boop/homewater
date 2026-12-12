// Bug hunt 5 playthrough (docs/bughunt5.md; not part of the smoke suite): whole lives in the built game,
// driven by the balance bot through Intent while the app runs in real time, logging every caption shown,
// every line spoken (speechSynthesis stubbed), every screen, console errors and HUD state that should not be there.
// Usage: build, `npx vite preview --port 4227`, bundle the bot:
//   npx esbuild tests/smoke/freshlook-bot.ts --bundle --format=iife --outfile=<dir>/bot.js
//   BOT=<dir>/bot.js node tests/smoke/bughunt5-play.mjs <outDir>
// Env: DIFF (fieldGuide|wild), SKILL (novice|average|skilled), FORM (desktop|phone), Q (quality, default low),
// LIVES (lives to play, default 1), SPEECH=1, DOC=1 (Documentary view), RIVER=changing, HABITAT=0|1|2,
// SEX=0|1, FRESH=1 (no seeded settings: a first visit, with the content box on setup), QUICKFIRST=1 (complete the first life's stages at once, so the played lives are later lives),
// PRESET=jack|custom, QUICKALL=1 (every life quick, for many generations), SHOTS (ms between play shots, default 20000), MAXMIN (default 120), RELOAD=1 (save, reload and Continue at each stage start),
// QUICKTO=<stage index> (complete earlier stages at once in every played life).
// KILLP=<0..1> (bug hunt 7: in quick mode each stage ends in a death with this chance instead, so siblings, extinction
// and strays come up over many generations; KSEED seeds it; causes cycle through KCAUSES, default bear,char,orca,exhaustion).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/bughunt5';
const env = process.env;
const DIFF = env.DIFF ?? 'fieldGuide';
const SKILL = env.SKILL ?? 'average';
const FORM = env.FORM ?? 'desktop';
const Q = env.Q ?? 'low';
const LIVES = Number(env.LIVES ?? 1);
const SHOTS = Number(env.SHOTS ?? 20000);
const MAXMIN = Number(env.MAXMIN ?? 120);
const BASE = `http://localhost:${env.PW_PORT ?? 4227}/?quality=${Q}`;
const BOT = readFileSync(env.BOT ?? 'bot.js', 'utf8');
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = FORM === 'phone' ? await browser.newContext({ ...devices['Pixel 7 landscape'] }) : await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
const t0 = Date.now();
const log = [];
const note = (s) => {
  const line = `${((Date.now() - t0) / 1000).toFixed(0).padStart(5)}s ${s}`;
  log.push(line);
  console.log(line);
  if (log.length % 20 === 0) writeFileSync(`${OUT}/log.txt`, log.join('\n'));
};
page.on('pageerror', (e) => note(`PAGEERROR ${e.message} ${e.stack?.split('\n').slice(1, 4).join(' ')}`));
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') {
    const t = m.text();
    if (!/GPU stall|GL Driver Message|swiftshader/i.test(t)) note(`CONSOLE ${m.type()} ${t.slice(0, 300)}`);
  }
});
await page.addInitScript(
  ({ speech, doc, touch, fresh }) => {
    if (!fresh && !localStorage.getItem('homewater.settings')) localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0.8, muted: false, contentSeen: true }));
    if (speech) localStorage.setItem('homewater.speech', JSON.stringify({ on: true, voice: null, rate: 1 }));
    const acc = JSON.parse(localStorage.getItem('homewater.access') ?? '{}');
    if (doc) acc.documentaryView = true;
    if (touch) acc.touchControls = 'on';
    localStorage.setItem('homewater.access', JSON.stringify(acc));
    // A stub speech engine: records every line, notes overlaps, ends each line after a time like real speech.
    window.__spoken = [];
    if (speech) {
      let cur = null;
      const voices = [{ voiceURI: 'stub-en', name: 'Stub', lang: 'en-GB', localService: true, default: true }];
      class U {
        constructor(text) {
          this.text = text;
          this.onend = null;
          this.onerror = null;
        }
      }
      const synth = {
        speaking: false,
        pending: false,
        getVoices: () => voices,
        addEventListener() {},
        removeEventListener() {},
        onvoiceschanged: null,
        speak(u) {
          const now = performance.now();
          window.__spoken.push({ t: now, text: u.text, overlap: cur ? cur.u.text : null, play: window.__hw?.app?.mode ?? '?', caption: document.querySelector('#hud-captions .caption')?.getAttribute('data-shown-id') ?? null });
          if (cur) window.clearTimeout(cur.timer);
          const ms = 400 + u.text.length * 55;
          const me = { u, timer: window.setTimeout(() => { if (cur === me) cur = null; synth.speaking = !!cur; u.onend?.({}); }, ms) };
          cur = me;
          synth.speaking = true;
        },
        cancel() {
          if (cur) {
            const u = cur.u;
            window.clearTimeout(cur.timer);
            cur = null;
            synth.speaking = false;
            u.onerror?.({ error: 'interrupted' });
          }
        },
        pause() {},
        resume() {},
      };
      Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
      window.SpeechSynthesisUtterance = U;
    }
    // Every caption that shows: id, text, mode.
    window.__caps = [];
    const watch = () => {
      const box = document.getElementById('hud-captions');
      if (!box) return void setTimeout(watch, 200);
      new MutationObserver(() => {
        const c = box.querySelector('.caption:not(.fade)');
        if (c) window.__caps.push({ t: performance.now(), id: c.getAttribute('data-shown-id'), text: c.textContent, stage: window.__hw?.app?.world?.stageId ?? null, st: Math.round(window.__hw?.app?.world?.stageTime ?? 0) });
      }).observe(box, { childList: true });
    };
    document.addEventListener('DOMContentLoaded', watch);
  },
  { speech: env.SPEECH === '1', doc: env.DOC === '1', touch: FORM === 'phone', fresh: env.FRESH === '1' },
);
await page.addInitScript(BOT);
await page.goto(BASE);
await page.waitForSelector('#btn-new');

let n = 0;
const shot = async (name) => {
  n++;
  try {
    writeFileSync(`${OUT}/${String(n).padStart(4, '0')}-${name}.png`, await page.screenshot({ timeout: 60_000 }));
  } catch (e) {
    note(`shot failed ${name}: ${e.message.split('\n')[0]}`);
  }
};
const tap = (sel) => page.evaluate((s) => window.__hw.click(s), sel);

await shot('title');
await tap('#btn-new');
await page.waitForTimeout(300);
const pick = async (group, i) => {
  const ok = await page.evaluate(({ group, i }) => {
    const g = document.querySelector(`[aria-labelledby="${group}"]`);
    const b = g?.querySelectorAll('button.choice')[i];
    if (!b) return false;
    b.click();
    return true;
  }, { group, i });
  if (!ok) note(`no choice ${group}[${i}]`);
};
if (env.PRESET) await page.evaluate((p) => document.querySelector(`[data-preset="${p}"]`)?.click(), env.PRESET);
if (DIFF === 'wild') await pick('setup-difficulty', 1);
if (env.HABITAT) await pick('setup-home', Number(env.HABITAT));
if (env.SEX) await pick('setup-sex', Number(env.SEX));
if (env.RIVER === 'changing') await pick('setup-river', 1);
await page.waitForTimeout(200);
await shot('setup');
note(`setup: ${(await page.evaluate(() => document.getElementById('screen').innerText)).replace(/\n+/g, ' | ').slice(0, 600)}`);
await tap('#btn-setup-next');
await page.waitForTimeout(300);
await tap('#btn-accept-name');
await page.waitForTimeout(400);

const hookBot = () =>
  page.evaluate(
    ({ skill }) => {
      const app = window.__hw.app;
      if (app.__botHooked) return;
      app.__botHooked = true;
      let bot = null;
      let key = '';
      const real = app.input.consume.bind(app.input);
      app.input.consume = () => {
        const w = app.world;
        const it = real();
        if (!w || window.__botOff) return it;
        const k = `${w.fish.name}:${w.stageIndex}:${w.siblingsLeft}:${w.generation ?? ''}`;
        if (k !== key) {
          key = k;
          bot = window.__mkBot(skill, 1000 + w.stageIndex * 17 + w.siblingsLeft);
          bot.begin();
        }
        return bot.act(w);
      };
    },
    { skill: SKILL },
  );
await hookBot();

let lastScreen = '';
let lastShot = 0;
let lives = 0;
let quick = env.QUICKFIRST === '1' || env.QUICKALL === '1';
let lastCaps = 0;
let lastSpoken = 0;
let prevKey = '';
let reloadedAt = '';
let lastDone = '';
const KILLP = Number(env.KILLP ?? 0);
const KCAUSES = (env.KCAUSES ?? 'bear,char,orca,exhaustion').split(',');
let kills = 0;
let seed = Number(env.KSEED ?? 7) >>> 0;
const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const keyWords = /\b(Shift|Space(bar)?|Ctrl|Enter|Esc|WASD|arrow keys?|press [A-Z]\b|hold [A-Z]\b|\[[A-Z]\]|key)\b/;
while (Date.now() - t0 < MAXMIN * 60_000) {
  const s = await page.evaluate(() => {
    const app = window.__hw.app;
    const scr = document.getElementById('screen');
    const visible = scr && !scr.classList.contains('hidden') && scr.offsetParent !== null && scr.innerText.trim().length > 0;
    const tc = document.getElementById('touch');
    const r = app.renderer;
    const glow = r?.youGlow?.sprite?.visible ?? null;
    return {
      mode: app.mode,
      stage: app.world?.stageId ?? null,
      stageIndex: app.world?.stageIndex ?? -1,
      marker: app.world?.checkpoint?.marker ?? null,
      status: app.world?.status ?? null,
      sibs: app.world?.siblingsLeft ?? null,
      fish: app.world?.fish?.name ?? null,
      t: app.world ? Math.round(app.world.stageTime) : 0,
      screen: visible ? scr.innerText.slice(0, 700) : '',
      touchShown: tc ? !tc.hidden && getComputedStyle(tc).display !== 'none' : null,
      glow,
      photo: document.body.classList.contains('photo-mode'),
      doc: document.documentElement.dataset.view === 'documentary',
      ending: !!app.ending,
      hint: document.getElementById('hud-hint')?.innerText ?? '',
      guide: document.getElementById('guide')?.offsetParent ? document.getElementById('guide').innerText.slice(0, 300) : '',
    };
  });
  // Drain captions and speech.
  const { caps, spoken } = await page.evaluate(({ a, b }) => ({ caps: window.__caps.slice(a), spoken: window.__spoken.slice(b) }), { a: lastCaps, b: lastSpoken });
  lastCaps += caps.length;
  lastSpoken += spoken.length;
  for (const c of caps) {
    note(`CAP ${c.stage}@${c.st}s [${c.id}] ${c.text}`);
    if (FORM === 'phone' && keyWords.test(c.text)) note(`!! KEYWORD ON TOUCH: ${c.text}`);
  }
  for (const sp of spoken) note(`SAY (${sp.play}${sp.overlap ? ', OVER: ' + sp.overlap.slice(0, 40) : ''}) ${sp.text}`);
  if (s.touchShown && s.mode !== 'playing') note(`!! touch controls shown in mode ${s.mode}`);
  if (s.touchShown && s.screen) note(`!! touch controls shown over a screen`);
  if (s.glow && (s.photo || s.doc)) note(`!! player glow visible photo=${s.photo} doc=${s.doc}`);
  if (FORM === 'phone' && s.guide && keyWords.test(s.guide)) note(`!! KEYWORD IN GUIDE ON TOUCH: ${s.guide}`);
  if (s.guide && s.guide !== prevKey) {
    prevKey = s.guide;
    note(`GUIDE ${s.stage}@${s.t}: ${s.guide.replace(/\n+/g, ' | ')}`);
  }
  // QUICKTO=<stage index>: stages before it are completed at once in every life played (bug hunt 6: roles on the grounds).
  if (!quick && env.QUICKTO && s.mode === 'playing' && s.stageIndex >= 0 && s.stageIndex < Number(env.QUICKTO)) {
    await page.evaluate(() => window.__hw.completeStage());
    await page.waitForTimeout(300);
    continue;
  }
  if (quick && s.mode === 'playing' && KILLP > 0 && s.status === 'playing' && rand() < KILLP) {
    const cause = KCAUSES[kills++ % KCAUSES.length];
    note(`KILL ${s.stage} ${s.fish} sibs=${s.sibs} (${cause})`);
    await page.evaluate((c) => {
      const app = window.__hw.app;
      app.world.die(c);
      app.afterStatus(app.world);
    }, cause);
    await page.waitForTimeout(300);
    continue;
  }
  if (quick && s.mode === 'playing') {
    await page.evaluate(() => window.__hw.completeStage());
    await page.waitForTimeout(300);
    continue;
  }
  if (s.screen && s.mode !== 'playing') {
    if (s.screen !== lastScreen) {
      lastScreen = s.screen;
      if (!quick) {
        const head = s.screen.split('\n')[0].slice(0, 40).replace(/[^a-z0-9]+/gi, '-').toLowerCase();
        await page.waitForTimeout(400);
        await shot(`screen-${s.stage}-${head}`);
      }
      note(`SCREEN ${s.stage} m${s.marker} sibs=${s.sibs} ${s.fish}: ${s.screen.replace(/\n+/g, ' | ').slice(0, 700)}`);
      if (FORM === 'phone' && keyWords.test(s.screen)) note(`!! KEYWORD ON TOUCH SCREEN`);
    }
    // Save, reload and Continue once at each stage card (RELOAD=1).
    const cardKey = `${s.fish}:${s.stageIndex}:${s.marker}:${s.sibs}`;
    const onCard = await page.evaluate(() => !!document.getElementById('btn-play')?.offsetParent);
    if (env.RELOAD === '1' && onCard && !quick && reloadedAt !== cardKey) {
      reloadedAt = cardKey;
      await page.reload();
      // The page's logs start again after a reload (bug hunt 6: lines after a reload went unlogged).
      lastCaps = 0;
      lastSpoken = 0;
      await page.waitForSelector('#btn-new');
      await page.waitForTimeout(800);
      const title = await page.evaluate(() => ({ text: document.getElementById('screen').innerText.slice(0, 200), place: window.__hw.app.titleView?.backdrop?.place ?? null }));
      note(`RELOADED: title place=${title.place} | ${title.text.replace(/\n+/g, ' | ')}`);
      await shot(`reload-title-${s.stage}-m${s.marker}`);
      await tap('#btn-continue');
      await page.waitForTimeout(800);
      await hookBot();
      continue;
    }
    const done = await page.evaluate(async () => {
      const q = (sel) => document.querySelector(sel);
      const vis = (el) => el && el.offsetParent !== null && !el.disabled;
      const next = [...document.querySelectorAll('[id^="recap-next-"], [id^="extinction-next-"]')].find(vis);
      if (next) return next.click(), 'next';
      const kid = q('[data-offspring="0"]');
      if (vis(kid)) return kid.click(), 'kid';
      for (const sel of ['#btn-accept-name', '#btn-play', '#btn-stray', '#btn-stray-line', '#btn-continue']) {
        if (vis(q(sel))) return q(sel).click(), sel;
      }
      return null;
    });
    if (done !== lastDone) { note(`DO ${done}`); lastDone = done; }
    if (done === 'kid') {
      note('chose offspring 0');
      if (quick && env.QUICKALL !== '1') quick = false;
      else lives++;
      if (lives >= LIVES) break;
    }
    if (done === 'next' && !quick) await shot(`screen-${s.stage}-recap-page`);
    await page.waitForTimeout(done ? 700 : 600);
    continue;
  }
  if (!quick && Date.now() - lastShot > SHOTS) {
    lastShot = Date.now();
    await shot(`play-${s.stage}-${String(s.t).padStart(3, '0')}s`);
    note(`play ${s.stage} t=${s.t} status=${s.status} mode=${s.mode} hint="${s.hint.slice(0, 80)}"`);
  }
  await page.waitForTimeout(250);
}
await shot('final');
writeFileSync(`${OUT}/log.txt`, log.join('\n'));
await browser.close();
