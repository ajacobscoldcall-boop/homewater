// Bug hunt 7 (docs/bughunt7.md; not part of the smoke suite): a lineage and "Running dry" in the same browser
// session. A Wild lineage is started and played a little, saved and quit; the challenge is played (a loss, Try
// again, a win, Title); then the lineage is continued. At each step the save, the journal's unlocks, the params'
// difficulty, the HUD left behind and the captions shown are logged, and anything the challenge leaked into the
// lineage is flagged with "!!". Then the same with the offspring choice pending (reload, challenge, Continue) and
// with a Wild line gone extinct (challenge, then "A stray from this river" from the title).
// Usage: npm run build; npx vite preview --port 4241 --strictPort; PW_PORT=4241 node tests/smoke/bughunt7-mixed.mjs <outDir>
// Env: Q (quality, default low), SPEECH=1 (stubbed speech, every line logged), DRYDIFF (fieldGuide|wild, default fieldGuide).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/bughunt7-mixed';
const env = process.env;
const Q = env.Q ?? 'low';
const DRYDIFF = env.DRYDIFF ?? 'fieldGuide';
const BASE = `http://localhost:${env.PW_PORT ?? 4241}/?quality=${Q}`;
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
const t0 = Date.now();
const log = [];
const note = (s) => {
  const line = `${((Date.now() - t0) / 1000).toFixed(0).padStart(5)}s ${s}`;
  log.push(line);
  console.log(line);
  writeFileSync(`${OUT}/log.txt`, log.join('\n'));
};
page.on('pageerror', (e) => note(`PAGEERROR ${e.message} ${e.stack?.split('\n').slice(1, 4).join(' ')}`));
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') {
    const t = m.text();
    if (!/GPU stall|GL Driver Message|swiftshader/i.test(t)) note(`CONSOLE ${m.type()} ${t.slice(0, 300)}`);
  }
});
await page.addInitScript(
  ({ speech }) => {
    if (!localStorage.getItem('homewater.settings')) localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0.8, muted: false, contentSeen: true }));
    if (speech) localStorage.setItem('homewater.speech', JSON.stringify({ on: true, voice: null, rate: 1 }));
    window.__spoken = [];
    if (speech) {
      let cur = null;
      const voices = [{ voiceURI: 'stub-en', name: 'Stub', lang: 'en-GB', localService: true, default: true }];
      class U {
        constructor(text) {
          this.text = text;
        }
      }
      const synth = {
        speaking: false,
        pending: false,
        getVoices: () => voices,
        addEventListener() {},
        removeEventListener() {},
        speak(u) {
          window.__spoken.push({ t: performance.now(), text: u.text, mode: window.__hw?.app?.mode ?? '?' });
          if (cur) window.clearTimeout(cur.timer);
          const me = { u, timer: window.setTimeout(() => { if (cur === me) cur = null; synth.speaking = !!cur; u.onend?.({}); }, 400 + u.text.length * 55) };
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
    window.__caps = [];
    const watch = () => {
      const box = document.getElementById('hud-captions');
      if (!box) return void setTimeout(watch, 200);
      new MutationObserver(() => {
        const c = box.querySelector('.caption:not(.fade)');
        if (c) window.__caps.push({ id: c.getAttribute('data-shown-id'), text: c.textContent, challenge: !!window.__hw?.app?.world?.challenge, fish: window.__hw?.app?.world?.fish?.name ?? null });
      }).observe(box, { childList: true });
    };
    document.addEventListener('DOMContentLoaded', watch);
  },
  { speech: env.SPEECH === '1' },
);

let n = 0;
const shot = async (name) => {
  n++;
  try {
    writeFileSync(`${OUT}/${String(n).padStart(3, '0')}-${name}.png`, await page.screenshot({ timeout: 60_000 }));
  } catch (e) {
    note(`shot failed ${name}: ${e.message.split('\n')[0]}`);
  }
};
const tap = async (sel) => {
  const ok = await page.evaluate((s) => window.__hw.click(s), sel);
  if (!ok) note(`!! could not click ${sel}`);
  await page.waitForTimeout(500);
  return ok;
};
const waitFor = (sel, ms = 20_000) => page.waitForSelector(sel, { state: 'visible', timeout: ms }).catch(() => note(`!! ${sel} never showed`));
const screenText = () => page.evaluate(() => document.getElementById('screen').innerText.replace(/\n+/g, ' | ').slice(0, 900));
let capAt = 0;
let sayAt = 0;
const drain = async (label) => {
  const { caps, said } = await page.evaluate(({ a, b }) => ({ caps: window.__caps.slice(a), said: window.__spoken.slice(b) }), { a: capAt, b: sayAt });
  capAt += caps.length;
  sayAt += said.length;
  for (const c of caps) {
    note(`CAP (${label}${c.challenge ? ', challenge' : ''}) [${c.id}] ${c.text.slice(0, 160)}`);
    // Judged by the world the caption showed in (c.challenge), not by when it was drained: lines shown while the
    // extinct line's siblings died were drained after the challenge began, a false alarm (bug hunt 8).
    if (!c.challenge && /^dry\./.test(c.id ?? '')) note(`!! a Running dry caption in the lineage: ${c.id}`);
    if (c.challenge && !/^dry\.|^death\./.test(c.id ?? '')) note(`!! a lineage caption in the challenge: ${c.id}`);
  }
  for (const s of said) note(`SAY (${label}, ${s.mode}) ${s.text.slice(0, 160)}`);
};
const afterReload = async () => {
  capAt = 0;
  sayAt = 0;
  await page.waitForSelector('#btn-new');
  await page.waitForTimeout(800);
};
const snapshot = () =>
  page.evaluate(() => {
    const app = window.__hw.app;
    const ls = (k) => localStorage.getItem(k);
    const save = ls('homewater.save');
    let saved = null;
    try {
      const s = JSON.parse(save);
      saved = { gen: s?.lineage?.generation, name: s?.lineage?.current?.name, difficulty: s?.lineage?.difficulty, extinct: !!s?.lineage?.extinct, records: s?.lineage?.records?.length, life: s?.life ? { stage: s.life.checkpoint?.stageIndex, marker: s.life.checkpoint?.marker, sibs: s.life.siblingsLeft, deaths: s.life.deaths?.length } : null, pending: s?.pendingOffspring?.length ?? 0 };
    } catch {}
    const vis = (id) => {
      const el = document.getElementById(id);
      if (!el) return null;
      const cs = getComputedStyle(el);
      return !el.hidden && cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.01;
    };
    return {
      saveText: save,
      saved,
      journal: JSON.parse(ls('homewater.journal') ?? 'null'),
      playlog: ls('homewater.playlog'),
      challenges: ls('homewater.challenges'),
      difficulty: app.params?.difficulty ?? app.params?.d ?? null,
      siblingsParam: app.params.get(`lineage.siblings.${app.lineage?.difficulty ?? 'wild'}`),
      mode: app.mode,
      world: app.world ? { challenge: app.world.challenge ?? null, stage: app.world.stageId, fish: app.world.fish.name, sibs: app.world.siblingsLeft } : null,
      lineage: app.lineage ? { name: app.lineage.current.name, gen: app.lineage.generation, difficulty: app.lineage.difficulty } : null,
      hud: { hud: vis('hud'), vignette: vis('vignette'), flash: vis('flash'), edge: vis('edge-shadow'), vitals: document.getElementById('hud-vitals')?.innerText.replace(/\n+/g, ' ') ?? '', water: vis('hud-water'), waterText: document.getElementById('hud-water')?.innerText ?? '', captions: document.getElementById('hud-captions')?.innerText ?? '', threats: document.getElementById('threats')?.children.length ?? 0, oceanmap: vis('hud-oceanmap'), bodyClasses: document.body.className },
      log: app.messages?.log?.map?.((e) => e.id ?? e) ?? null,
    };
  });
const show = (label, s) => note(`SNAP ${label}: mode=${s.mode} difficulty=${s.difficulty} sibsParam=${s.siblingsParam} world=${JSON.stringify(s.world)} lineage=${JSON.stringify(s.lineage)} saved=${JSON.stringify(s.saved)} hud=${JSON.stringify(s.hud)} log=${JSON.stringify(s.log)?.slice(0, 400)}`);
const journalDiff = (a, b) => {
  const ja = new Set(JSON.stringify(a ?? {}).match(/"[a-zA-Z.]+"/g) ?? []);
  return (JSON.stringify(b ?? {}).match(/"[a-zA-Z.]+"/g) ?? []).filter((k) => !ja.has(k));
};

/** Play the challenge: run in real time a few seconds, lose once, Try again, win, Title. */
const playChallenge = async (how = 'full') => {
  await tap('#btn-challenge');
  await waitFor('#dry-intro');
  note(`DRY INTRO: ${await screenText()}`);
  await tap(`#dry-${DRYDIFF}`);
  await tap('#btn-dry-begin');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(6000);
  await page.keyboard.up('KeyW');
  await drain('challenge');
  let s = await snapshot();
  show('in challenge', s);
  await shot('challenge-play');
  if (how === 'quit') {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    note(`PAUSE (challenge): ${await screenText()}`);
    await tap('#btn-quit');
    await waitFor('#btn-new');
    await drain('challenge');
    return;
  }
  await page.evaluate(() => {
    const app = window.__hw.app;
    app.world.die('stranded');
    app.afterStatus(app.world);
  });
  await waitFor('#btn-dry-again', 30_000);
  note(`DRY RESULT (loss): ${await screenText()}`);
  await tap('#btn-dry-again');
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.__hw.completeStage());
  await waitFor('#btn-dry-title', 30_000);
  note(`DRY RESULT (win): ${await screenText()}`);
  await drain('challenge');
  await shot('challenge-result');
  await tap('#btn-dry-title');
  await waitFor('#btn-new');
  await page.waitForTimeout(1500);
};

// ---------- 1. A Wild life in progress, saved and quit; the challenge; Continue ----------
await page.goto(BASE);
await page.waitForSelector('#btn-new');
await tap('#btn-new');
await page.evaluate(() => document.querySelector('[aria-labelledby="setup-difficulty"]').querySelectorAll('button.choice')[1].click());
await page.waitForTimeout(300);
note(`SETUP: ${await screenText()}`);
await tap('#btn-setup-next');
await tap('#btn-accept-name');
await waitFor('#btn-play');
await tap('#btn-play');
await page.waitForTimeout(4000);
await page.evaluate(() => window.__hw.completeStage());
await waitFor('#btn-play');
await tap('#btn-play');
await page.waitForTimeout(5000);
await drain('lineage');
await page.keyboard.press('Escape');
await page.waitForTimeout(600);
await tap('#btn-quit');
await waitFor('#btn-continue');
await page.waitForTimeout(1500);
const before = await snapshot();
show('title before challenge', before);
await shot('title-before');

await playChallenge();
const after = await snapshot();
show('title after challenge', after);
await shot('title-after');
if (after.saveText !== before.saveText) note('!! the save changed during the challenge');
if (after.playlog !== before.playlog) note('!! the play log changed during the challenge');
const newEntries = journalDiff(before.journal, after.journal);
note(`journal entries added by the challenge: ${JSON.stringify(newEntries)}`);
for (const e of newEntries) if (e !== '"dry.runningDry"') note(`!! the challenge unlocked ${e}`);
for (const [k, v] of Object.entries(after.hud)) if (v === true && k !== 'hud') note(`!! ${k} still shown at the title`);
if (after.hud.hud) note('!! #hud shown at the title');
await tap('#btn-journal');
await page.waitForTimeout(800);
note(`JOURNAL from title after challenge: ${await screenText()}`);
await page.evaluate(() => [...document.querySelectorAll('#screen button, #screen [role=tab]')].find((b) => /this life/i.test(b.textContent))?.click());
await page.waitForTimeout(500);
note(`JOURNAL this life: ${await screenText()}`);
await shot('journal-this-life');
await page.keyboard.press('Escape');
await page.waitForTimeout(800);
await waitFor('#btn-continue');
await tap('#btn-continue');
await waitFor('#btn-play');
note(`CARD after Continue: ${await screenText()}`);
await shot('card-after-continue');
await drain('lineage');
await tap('#btn-play');
await page.waitForTimeout(6000);
await drain('lineage');
let s = await snapshot();
show('lineage after Continue', s);
if (s.difficulty && s.difficulty !== 'wild') note(`!! params difficulty ${s.difficulty} in a Wild lineage`);
if (/water|pumps|stranded/i.test(s.hud.vitals)) note(`!! challenge rings in the lineage: ${s.hud.vitals}`);
await shot('lineage-after-continue');

// The challenge quit from its pause menu, with the lineage at the title.
await page.keyboard.press('Escape');
await page.waitForTimeout(600);
await tap('#btn-quit');
await waitFor('#btn-continue');
await playChallenge('quit');
s = await snapshot();
show('title after quitting the challenge', s);
for (const [k, v] of Object.entries(s.hud)) if (v === true && k !== 'hud') note(`!! ${k} still shown at the title`);
await tap('#btn-continue');
await waitFor('#btn-play');
note(`CARD after Continue (2): ${await screenText()}`);

// ---------- 2. The offspring choice pending: reload, challenge, Continue ----------
await tap('#btn-play');
for (let i = 0; i < 12; i++) {
  const st = await page.evaluate(() => ({ mode: window.__hw.app.mode, stage: window.__hw.app.world?.stageId, status: window.__hw.app.world?.status }));
  if (st.mode === 'playing' && st.status === 'playing') await page.evaluate(() => window.__hw.completeStage());
  const done = await page.evaluate(() => {
    const vis = (el) => el && el.offsetParent !== null && !el.disabled;
    for (const sel of ['#btn-play', '#btn-accept-name']) if (vis(document.querySelector(sel))) return document.querySelector(sel).click(), sel;
    const next = [...document.querySelectorAll('[id^="recap-next-"]')].find(vis);
    if (next) return next.click(), 'next';
    if (vis(document.querySelector('[data-offspring="0"]'))) return 'kids';
    return null;
  });
  if (done === 'kids') break;
  // Skip the post-spawn sequence.
  await page.keyboard.press('Space');
  await page.waitForTimeout(900);
}
note(`OFFSPRING: ${await screenText()}`);
await shot('offspring');
await page.reload();
await afterReload();
s = await snapshot();
show('title with offspring pending', s);
await playChallenge();
await tap('#btn-continue');
await page.waitForTimeout(1200);
note(`AFTER Continue with offspring pending: ${await screenText()}`);
await shot('offspring-after-challenge');
if (!(await page.evaluate(() => !!document.querySelector('[data-offspring="0"]')))) note('!! the offspring choice did not come back after the challenge');
await page.evaluate(() => document.querySelector('[data-offspring="0"]')?.click());
await page.waitForTimeout(800);
await tap('#btn-accept-name');
await waitFor('#btn-play');
note(`CARD next generation: ${await screenText()}`);

// ---------- 3. A Wild line extinct: challenge, then a stray from the title ----------
await tap('#btn-play');
for (let i = 0; i < 6; i++) {
  await page.waitForTimeout(800);
  const st = await page.evaluate(() => ({ mode: window.__hw.app.mode, status: window.__hw.app.world?.status, sibs: window.__hw.app.world?.siblingsLeft }));
  if (st.mode === 'playing' && st.status === 'playing') {
    await page.evaluate(() => {
      const app = window.__hw.app;
      app.world.die('char');
      app.afterStatus(app.world);
    });
    await page.waitForTimeout(800);
    await page.keyboard.press('Space');
    await page.waitForTimeout(1500);
  }
  const done = await page.evaluate(() => {
    const vis = (el) => el && el.offsetParent !== null && !el.disabled;
    if (vis(document.querySelector('#extinction'))) return 'extinct';
    for (const sel of ['#btn-accept-name', '#btn-play']) if (vis(document.querySelector(sel))) return document.querySelector(sel).click(), sel;
    return null;
  });
  if (done === 'extinct') break;
}
note(`EXTINCTION: ${await screenText()}`);
await shot('extinction');
await page.evaluate(() => [...document.querySelectorAll('#extinction button')].find((b) => /back to title/i.test(b.textContent))?.click());
await waitFor('#btn-new');
await page.waitForTimeout(1200);
note(`TITLE after extinction: ${await screenText()}`);
await playChallenge();
note(`TITLE after challenge (extinct line): ${await screenText()}`);
await tap('#btn-stray-title');
await page.waitForTimeout(800);
await tap('#btn-accept-name');
await waitFor('#btn-play');
note(`CARD stray: ${await screenText()}`);
s = await snapshot();
show('stray line', s);
await tap('#btn-play');
await page.waitForTimeout(4000);
await drain('lineage');
await shot('stray-play');
await drain('lineage');
writeFileSync(`${OUT}/log.txt`, log.join('\n'));
await browser.close();
