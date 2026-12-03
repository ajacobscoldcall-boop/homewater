// "Running dry" bug hunt playthrough (docs/dryhunt.md; not part of the smoke suite): whole tries of the
// challenge in the built game, driven by the challenge's balance bot (scripts/balance/dryBot.ts) through
// Intent while the app runs in real time. Logs every caption shown, every line spoken (speechSynthesis
// stubbed), every screen, console errors, HUD state left over after leaving, the result screen's numbers
// against the world's, the bests kept in localStorage, and renderer.info at the start of each try.
// Usage: npm run build; npx vite preview --port 4242 --strictPort; bundle the bot:
//   npx esbuild tests/smoke/dryhunt-bot.ts --bundle --format=iife --outfile=<dir>/bot.js
//   BOT=<dir>/bot.js node tests/smoke/dryhunt-play.mjs <outDir>
// Env: DIFF (fieldGuide|wild), SKILL (novice|average|skilled, or a comma list used in turn), RUNS (default 3),
// BETWEEN (again|title|alt, default alt), FORM (desktop|phone), Q (quality, default low), SPEECH=1, DOC=1,
// REDUCED=1 (reduced motion), SCEN (comma list of extras: pause, hide, quitnew, reload), SHOTS (ms between
// play shots, default 30000), MAXMIN (default 40), PW_PORT (default 4242).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/dryhunt';
const env = process.env;
const DIFF = env.DIFF ?? 'fieldGuide';
const SKILLS = (env.SKILL ?? 'average').split(',');
const RUNS = Number(env.RUNS ?? 3);
const BETWEEN = env.BETWEEN ?? 'alt';
const FORM = env.FORM ?? 'desktop';
const Q = env.Q ?? 'low';
const SCEN = new Set((env.SCEN ?? '').split(',').filter(Boolean));
const SHOTS = Number(env.SHOTS ?? 30000);
const MAXMIN = Number(env.MAXMIN ?? 40);
const BASE = `http://localhost:${env.PW_PORT ?? 4242}/?quality=${Q}`;
const BOT = readFileSync(env.BOT ?? 'bot.js', 'utf8');
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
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
    if (!/GPU stall|GL Driver Message|swiftshader|fonts\.(googleapis|gstatic)/i.test(t)) note(`CONSOLE ${m.type()} ${t.slice(0, 300)}`);
  }
});
await page.addInitScript(
  ({ speech, doc, touch, reduced }) => {
    if (!localStorage.getItem('homewater.settings')) localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0.8, muted: false, contentSeen: true }));
    if (speech) localStorage.setItem('homewater.speech', JSON.stringify({ on: true, voice: null, rate: 1 }));
    const acc = JSON.parse(localStorage.getItem('homewater.access') ?? '{}');
    if (doc) acc.documentaryView = true;
    if (touch) acc.touchControls = 'on';
    if (reduced) acc.reducedMotion = true;
    localStorage.setItem('homewater.access', JSON.stringify(acc));
    // Stub out pointer lock (headless floods a locked page with mouse moves).
    Element.prototype.requestPointerLock = function () {};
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
          window.__spoken.push({ t: now, text: u.text, overlap: cur ? cur.u.text : null, play: window.__hw?.app?.mode ?? '?', st: Math.round(window.__hw?.app?.world?.stageTime ?? 0) });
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
            window.__spoken.push({ t: performance.now(), cancelled: u.text, play: window.__hw?.app?.mode ?? '?', st: Math.round(window.__hw?.app?.world?.stageTime ?? 0) });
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
    window.__caps = [];
    const watch = () => {
      const box = document.getElementById('hud-captions');
      if (!box) return void setTimeout(watch, 200);
      new MutationObserver(() => {
        const c = box.querySelector('.caption:not(.fade)');
        if (c) window.__caps.push({ t: performance.now(), id: c.getAttribute('data-shown-id'), text: c.textContent, st: Math.round(window.__hw?.app?.world?.stageTime ?? 0), phase: window.__hw?.dry()?.phase ?? null });
      }).observe(box, { childList: true });
    };
    document.addEventListener('DOMContentLoaded', watch);
    // A hidden tab, on demand (the harness can't hide a headless page).
    window.__setHidden = (hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
      document.dispatchEvent(new Event('visibilitychange'));
    };
  },
  { speech: env.SPEECH === '1', doc: env.DOC === '1', touch: FORM === 'phone', reduced: env.REDUCED === '1' },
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
const screenText = () => page.evaluate(() => document.getElementById('screen')?.innerText ?? '');
const keyWords = /\b(Shift|Space(bar)?|Ctrl|Enter|Esc|WASD|arrow keys?|press [A-Z]\b|hold [A-Z]\b|\[[A-Z]\]|key)\b/;

let lastCaps = 0;
let lastSpoken = 0;
const drain = async () => {
  const { caps, spoken } = await page.evaluate(({ a, b }) => ({ caps: (window.__caps ?? []).slice(a), spoken: (window.__spoken ?? []).slice(b) }), { a: lastCaps, b: lastSpoken });
  lastCaps += caps.length;
  lastSpoken += spoken.length;
  for (const c of caps) {
    note(`CAP @${c.st}s ${c.phase} [${c.id}] ${c.text}`);
    if (FORM === 'phone' && keyWords.test(c.text ?? '')) note(`!! KEYWORD ON TOUCH: ${c.text}`);
  }
  for (const sp of spoken) {
    if (sp.cancelled) note(`CUT (${sp.play} @${sp.st}s) ${sp.cancelled.slice(0, 80)}`);
    else note(`SAY (${sp.play} @${sp.st}s${sp.overlap ? ', OVER: ' + sp.overlap.slice(0, 40) : ''}) ${sp.text}`);
  }
};

// What is left on screen outside play (the title or a menu).
const leftovers = async (where) => {
  const s = await page.evaluate(() => {
    const vis = (id) => {
      const el = document.getElementById(id);
      if (!el || el.hidden) return false;
      const cs = getComputedStyle(el);
      return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.01 && el.getClientRects().length > 0;
    };
    const app = window.__hw.app;
    const g = app.audio?.g;
    return {
      hud: vis('hud'),
      touch: vis('touch'),
      vignette: vis('vignette'),
      flash: vis('flash'),
      edge: vis('edge-shadow'),
      captions: document.getElementById('hud-captions')?.innerText.trim() ?? '',
      guide: vis('guide'),
      photo: document.body.classList.contains('photo-mode'),
      paused: document.body.classList.contains('paused'),
      mode: app.mode,
      world: app.world?.challenge ?? (app.world ? 'life' : null),
      drone: g ? Number(g.drone.gain.gain.value.toFixed(4)) : null,
      amb: g ? Number(g.ambBus.gain.value.toFixed(4)) : null,
      ctx: g ? g.ctx.state : null,
      difficulty: app.params?.difficulty ?? null,
      backdrop: app.titleView?.backdrop?.place ?? null,
    };
  });
  note(`LEFTOVERS ${where}: ${JSON.stringify(s)}`);
  return s;
};

const info = () =>
  page.evaluate(() => {
    const r = window.__hw.app.renderer.renderer ?? window.__hw.app.renderer.gl;
    const i = r?.info;
    return i ? { geo: i.memory.geometries, tex: i.memory.textures, calls: i.render.calls, progs: i.programs?.length ?? null, dom: document.getElementsByTagName('*').length } : null;
  });

const hookBot = () =>
  page.evaluate(() => {
    const app = window.__hw.app;
    if (app.__botHooked) return;
    app.__botHooked = true;
    let bot = null;
    let key = null;
    const real = app.input.consume.bind(app.input);
    app.input.consume = () => {
      const w = app.world;
      const it = real();
      if (!w || !w.challenge || window.__botOff) return it;
      if (w !== key) {
        key = w;
        bot = window.__mkDryBot(window.__skill ?? 'average', 1000 + Math.floor(Math.random() * 1e6));
      }
      return bot.act(w);
    };
  });

const openIntro = async () => {
  await tap('#btn-challenge');
  await page.waitForSelector('#dry-intro');
  await page.waitForTimeout(300);
  if (DIFF === 'wild') await tap('#dry-wild');
  await page.waitForTimeout(200);
};

// ---------- Optional: a lineage save to keep intact ----------
let saveBefore = null;
if (SCEN.has('reload') || SCEN.has('quitnew')) {
  await tap('#btn-new');
  await page.waitForTimeout(300);
  await tap('#btn-setup-next');
  await page.waitForTimeout(300);
  await tap('#btn-accept-name');
  await page.waitForTimeout(500);
  await tap('#btn-play');
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__hw.completeStage());
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__hw.app.save());
  await page.waitForTimeout(500);
  saveBefore = await page.evaluate(() => localStorage.getItem('homewater.save'));
  note(`LINEAGE SAVE made: ${saveBefore ? saveBefore.length + ' chars' : 'none in localStorage'}`);
  // Back to the title through the card's world: Save and quit is on the pause menu only, so reload.
  await page.reload();
  await page.waitForSelector('#btn-continue');
  await page.waitForTimeout(600);
  lastCaps = 0;
  lastSpoken = 0;
}
const store0 = await page.evaluate(() => ({ journal: localStorage.getItem('homewater.journal'), playlog: localStorage.getItem('homewater.playlog'), save: localStorage.getItem('homewater.save') }));

await shot('title');
await leftovers('first title');
await hookBot();
const results = [];
const bests = {};
const better = (a, b) => !b || (a.won !== b.won ? a.won : a.won ? a.time < b.time : a.progress > b.progress);
let run = 0;
let scenDone = new Set();

await openIntro();
await shot(`intro-${DIFF}`);
note(`INTRO: ${(await screenText()).replace(/\n+/g, ' | ')}`);
await drain();

while (run < RUNS && Date.now() - t0 < MAXMIN * 60_000) {
  const skill = SKILLS[run % SKILLS.length];
  await page.evaluate((s) => (window.__skill = s), skill);
  const before = await info();
  // Begin (from the intro) or Try again (from the result).
  if (await page.evaluate(() => !!document.getElementById('btn-dry-begin')?.offsetParent)) await tap('#btn-dry-begin');
  else await tap('#btn-dry-again');
  await page.waitForFunction(() => window.__hw.app.world?.challenge === 'dryRun' && window.__hw.app.mode === 'playing', null, { timeout: 20_000 });
  run++;
  note(`=== RUN ${run} ${DIFF} ${skill} info=${JSON.stringify(before)}`);
  let lastShot = Date.now();
  let lastPhase = '';
  let stranded = false;
  let pinned = false;
  let lastScreenShown = '';
  while (Date.now() - t0 < MAXMIN * 60_000) {
    const s = await page.evaluate(() => {
      const app = window.__hw.app;
      const w = app.world;
      const d = window.__hw.dry();
      const scr = document.getElementById('screen');
      const visible = scr && !scr.hidden && scr.offsetParent !== null && scr.innerText.trim().length > 0;
      const tc = document.getElementById('touch');
      return {
        mode: app.mode,
        status: w?.status ?? null,
        t: w ? Math.round(w.stageTime * 10) / 10 : 0,
        x: w ? Math.round(w.body.pos.x) : 0,
        d,
        fat: w?.progress.fat ?? 0,
        energy: w?.body.energy ?? 0,
        screen: visible ? scr.innerText.slice(0, 700) : '',
        result: !!document.getElementById('dry-result')?.offsetParent,
        touchShown: tc ? !tc.hidden && getComputedStyle(tc).display !== 'none' : null,
        vitals: document.getElementById('hud-vitals')?.innerText.replace(/\n+/g, ' ') ?? '',
        chip: document.getElementById('hud-water')?.innerText ?? '',
      };
    });
    await drain();
    if (s.touchShown && s.mode !== 'playing') note(`!! touch controls shown in mode ${s.mode}`);
    if (s.screen && s.mode === 'playing') note(`!! screen over play: ${s.screen.slice(0, 120)}`);
    const d = s.d;
    if (d && d.phase !== lastPhase) {
      note(`phase ${lastPhase} -> ${d.phase} @${s.t}s x=${s.x} level=${d.level.toFixed(2)} pump=${d.pump.toFixed(2)} prog=${d.progress.toFixed(2)} heat=${d.heat.toFixed(2)} vitals="${s.vitals}"`);
      if (d.phase === 'hold' && d.cycle <= 2) await shot(`run${run}-draw-hold-c${d.cycle}`);
      lastPhase = d.phase;
    }
    if (d && d.stranded !== stranded) {
      stranded = d.stranded;
      note(`${stranded ? 'STRANDED' : 'free'} @${s.t}s x=${s.x} strands=${d.strands} energy=${s.energy.toFixed(2)}`);
      if (stranded) await shot(`run${run}-stranded`);
    }
    if (d && d.atScreen !== pinned) {
      pinned = d.atScreen;
      note(`${pinned ? 'AT SCREEN' : 'off screen'} @${s.t}s energy=${s.energy.toFixed(2)}`);
      if (pinned) await shot(`run${run}-intake`);
    }
    // Extras, once each, in the first run that gets there.
    if (s.mode === 'playing' && s.status === 'playing') {
      if (SCEN.has('pause') && !scenDone.has('pause') && s.t > 25) {
        scenDone.add('pause');
        const tBefore = s.t;
        await page.keyboard.press('Escape');
        await page.waitForTimeout(500);
        await shot('pause-menu');
        note(`PAUSE: ${(await screenText()).replace(/\n+/g, ' | ')}`);
        await tap('#btn-pause-settings');
        await page.waitForTimeout(500);
        await shot('pause-settings');
        note(`SETTINGS: ${(await screenText()).replace(/\n+/g, ' | ').slice(0, 300)}`);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(500);
        note(`after settings Esc: mode=${await page.evaluate(() => window.__hw.app.mode)} ${(await screenText()).split('\n')[0]}`);
        await tap('#btn-pause-journal');
        await page.waitForTimeout(500);
        await shot('pause-journal');
        note(`JOURNAL: ${(await screenText()).replace(/\n+/g, ' | ').slice(0, 400)}`);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(500);
        note(`after journal Esc: mode=${await page.evaluate(() => window.__hw.app.mode)} ${(await screenText()).split('\n')[0]}`);
        const tPaused = await page.evaluate(() => window.__hw.app.world.stageTime);
        note(`paused stage time ${tBefore} -> ${tPaused.toFixed(1)} (should barely move)`);
        await tap('#btn-resume');
        await page.waitForTimeout(500);
        await leftovers('after resume');
        continue;
      }
      if (SCEN.has('hide') && !scenDone.has('hide') && d && (d.phase === 'fall' || d.phase === 'hold')) {
        scenDone.add('hide');
        await page.evaluate(() => window.__setHidden(true));
        await page.waitForTimeout(300);
        const a = await page.evaluate(() => ({ mode: window.__hw.app.mode, t: window.__hw.app.world.stageTime, ctx: window.__hw.app.audio?.g?.ctx.state ?? null, speaking: window.speechSynthesis?.speaking ?? null }));
        await page.waitForTimeout(3000);
        const b = await page.evaluate(() => ({ mode: window.__hw.app.mode, t: window.__hw.app.world.stageTime, ctx: window.__hw.app.audio?.g?.ctx.state ?? null }));
        note(`HIDDEN mid-${d.phase}: ${JSON.stringify(a)} after 3 s ${JSON.stringify(b)}`);
        await page.evaluate(() => window.__setHidden(false));
        await page.waitForTimeout(500);
        await shot('unhidden');
        note(`UNHIDDEN: mode=${await page.evaluate(() => window.__hw.app.mode)} ctx=${await page.evaluate(() => window.__hw.app.audio?.g?.ctx.state ?? null)} screen=${(await screenText()).split('\n')[0]}`);
        await tap('#btn-resume');
        await page.waitForTimeout(300);
        continue;
      }
      if (SCEN.has('reload') && !scenDone.has('reload') && s.t > 20) {
        scenDone.add('reload');
        await page.reload();
        await page.waitForSelector('#btn-new');
        await page.waitForTimeout(1000);
        lastCaps = 0;
        lastSpoken = 0;
        const after = await page.evaluate(() => localStorage.getItem('homewater.save'));
        note(`RELOADED mid-run: title=${(await screenText()).replace(/\n+/g, ' | ').slice(0, 200)} | save same=${after === saveBefore}`);
        await shot('reload-title');
        await leftovers('after reload');
        await hookBot();
        await openIntro();
        await tap('#btn-dry-begin');
        await page.waitForFunction(() => window.__hw.app.world?.challenge === 'dryRun' && window.__hw.app.mode === 'playing');
        note('restarted after reload');
        continue;
      }
      if (SCEN.has('quitnew') && !scenDone.has('quitnew') && s.t > 30) {
        scenDone.add('quitnew');
        await page.keyboard.press('Escape');
        await page.waitForTimeout(400);
        await tap('#btn-quit');
        await page.waitForSelector('#btn-new');
        await page.waitForTimeout(1200);
        await drain();
        await shot('quit-title');
        await leftovers('after quit');
        const st = await page.evaluate(() => ({ journal: localStorage.getItem('homewater.journal'), playlog: localStorage.getItem('homewater.playlog'), save: localStorage.getItem('homewater.save') }));
        note(`after quit: journal changed=${st.journal !== store0.journal} (${st.journal}) playlog changed=${st.playlog !== store0.playlog} save same=${st.save === store0.save}`);
        // A new lineage at the other difficulty from the challenge's.
        await tap('#btn-new');
        await page.waitForTimeout(400);
        note(`SETUP: ${(await screenText()).replace(/\n+/g, ' | ').slice(0, 400)}`);
        await tap('#btn-setup-next');
        await page.waitForTimeout(300);
        await tap('#btn-accept-name');
        await page.waitForTimeout(600);
        const life = await page.evaluate(() => ({ diff: window.__hw.app.params.difficulty, lineageDiff: window.__hw.app.lineage?.difficulty, stage: window.__hw.app.world?.stageId, chal: window.__hw.app.world?.challenge ?? null, surf: window.__hw.app.world?.arena.surfaceY }));
        note(`NEW LINEAGE: ${JSON.stringify(life)} card=${(await screenText()).replace(/\n+/g, ' | ').slice(0, 200)}`);
        await tap('#btn-play');
        await page.waitForTimeout(1500);
        await shot('new-lineage-egg');
        await leftovers('new lineage egg');
        await page.evaluate(() => window.__hw.step(60 * 5));
        await drain();
        note('quitnew done; stopping');
        run = RUNS;
        break;
      }
    }
    if (s.mode !== 'playing' && s.result) {
      await page.waitForTimeout(600);
      await drain();
      const r = await page.evaluate(() => {
        const w = window.__hw.app.world;
        const d = window.__hw.dry();
        return {
          status: w.status,
          cause: w.deathCause ?? null,
          time: w.stageTime,
          strands: d?.strands,
          closeCalls: d?.closeCalls,
          fat: w.progress.fat,
          energy: w.body.energy,
          progress: w.status === 'stageComplete' ? 1 : d?.progress,
          text: document.getElementById('dry-result').innerText,
          bests: JSON.parse(localStorage.getItem('homewater.challenges') ?? '{}'),
        };
      });
      const won = r.status === 'stageComplete';
      const res = { won, time: r.time, closeCalls: r.closeCalls, strands: r.strands, fat: r.fat, energy: r.energy, progress: r.progress };
      results.push({ skill, ...res, cause: r.cause });
      const wasBest = better(res, bests[DIFF]);
      if (wasBest) bests[DIFF] = res;
      note(`RESULT run ${run} ${skill}: ${won ? 'WON' : 'lost ' + r.cause} t=${r.time.toFixed(1)} strands=${r.strands} close=${r.closeCalls} fat=${r.fat.toFixed(3)} energy=${r.energy.toFixed(3)} prog=${r.progress?.toFixed(3)} expectBest=${wasBest}`);
      note(`RESULT SCREEN: ${r.text.replace(/\n+/g, ' | ')}`);
      note(`STORED BEST: ${JSON.stringify(r.bests.dryRun?.[DIFF] ?? null)}`);
      const sb = r.bests.dryRun?.[DIFF];
      if (!sb || Math.abs(sb.time - bests[DIFF].time) > 1e-6 || sb.won !== bests[DIFF].won) note(`!! stored best differs from expected ${JSON.stringify(bests[DIFF])}`);
      await shot(`run${run}-result`);
      if (run >= RUNS) break;
      const toTitle = BETWEEN === 'title' || (BETWEEN === 'alt' && run % 2 === 1);
      if (toTitle) {
        await tap('#btn-dry-title');
        await page.waitForSelector('#btn-new');
        await page.waitForTimeout(1200);
        await leftovers(`title after run ${run}`);
        await shot(`title-after-run${run}`);
        await openIntro();
        note(`INTRO again: ${(await screenText()).replace(/\n+/g, ' | ').slice(0, 500)}`);
      }
      break;
    }
    if (s.screen && s.mode !== 'playing' && s.screen !== lastScreenShown) {
      lastScreenShown = s.screen;
      note(`SCREEN (${s.mode}): ${s.screen.replace(/\n+/g, ' | ').slice(0, 300)}`);
    }
    if (Date.now() - lastShot > SHOTS) {
      lastShot = Date.now();
      await shot(`run${run}-play-${String(Math.round(s.t)).padStart(3, '0')}s`);
      note(`play t=${s.t} x=${s.x} fat=${s.fat.toFixed(2)} energy=${s.energy.toFixed(2)} vitals="${s.vitals}" chip="${s.chip}"`);
    }
    await page.waitForTimeout(250);
  }
}
note(`SUMMARY ${JSON.stringify(results.map((r) => `${r.skill}:${r.won ? 'won' : r.cause}:${r.time.toFixed(0)}s`))}`);
note(`final info ${JSON.stringify(await info())}`);
if (!SCEN.has('quitnew')) {
  if (await page.evaluate(() => !!document.getElementById('btn-dry-title')?.offsetParent)) {
    await tap('#btn-dry-title');
    await page.waitForSelector('#btn-new');
    await page.waitForTimeout(1500);
    await leftovers('final title');
    note(`final title info ${JSON.stringify(await info())}`);
  }
}
const st = await page.evaluate(() => ({ journal: localStorage.getItem('homewater.journal'), playlog: localStorage.getItem('homewater.playlog'), save: localStorage.getItem('homewater.save') }));
note(`END STORES: journal=${st.journal} playlogChanged=${st.playlog !== store0.playlog} saveSame=${st.save === store0.save}`);
await shot('final');
writeFileSync(`${OUT}/log.txt`, log.join('\n'));
await browser.close();
