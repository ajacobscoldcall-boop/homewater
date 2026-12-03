// Fresh-look playthrough: a whole life in the built game, screenshotted as a new player would meet it
// (not part of the smoke suite). The balance bot (scripts/balance/bots.ts, bundled to an IIFE with esbuild)
// drives the fish through Intent only, reading what a player can see; the app runs in real time, so the
// caption queue, cards, cinematics and the HUD behave as in play.
// Usage: build, start `npx vite preview --port 4226`, bundle the bot:
//   npx esbuild tests/smoke/freshlook-bot.ts --bundle --format=iife --outfile=<dir>/bot.js
//   BOT=<dir>/bot.js node tests/smoke/freshlook-play.mjs <outDir> [fieldGuide|wild] [skill] [desktop|phone]
// Env: Q (quality, default high), EVERY (ms between play shots, default 3000), STAGES (stop after n stages),
// LATER=1 (start a second generation: play one life quickly first), MAXMIN (minutes cap, default 90).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/freshlook';
const DIFF = process.argv[3] ?? 'fieldGuide';
const SKILL = process.argv[4] ?? 'average';
const FORM = process.argv[5] ?? 'desktop';
const Q = process.env.Q ?? 'high';
const EVERY = Number(process.env.EVERY ?? 3000);
const STAGES = Number(process.env.STAGES ?? 99);
const MAXMIN = Number(process.env.MAXMIN ?? 90);
const BASE = `http://localhost:${process.env.PW_PORT ?? 4226}/?quality=${Q}`;
const BOT = readFileSync(process.env.BOT ?? 'bot.js', 'utf8');
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx =
  FORM === 'phone'
    ? await browser.newContext({ ...devices['Pixel 7 landscape'] })
    : await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
const log = [];
const note = (s) => {
  const line = `${((Date.now() - t0) / 1000).toFixed(0).padStart(5)}s ${s}`;
  log.push(line);
  console.log(line);
};
const t0 = Date.now();
page.on('pageerror', (e) => note(`PAGEERROR ${e.message}`));
page.on('console', (m) => m.type() === 'error' && note(`CONSOLE ${m.text()}`));
await page.addInitScript(() => {
  localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true }));
});
await page.addInitScript(BOT);
await page.goto(BASE);
await page.waitForSelector('#btn-new');

let n = 0;
const shot = async (name) => {
  n++;
  const file = `${OUT}/${String(n).padStart(4, '0')}-${name}.png`;
  try {
    writeFileSync(file, await page.screenshot({ timeout: 60_000 }));
  } catch (e) {
    note(`shot failed ${name}: ${e.message.split('\n')[0]}`);
  }
  return file;
};
const tap = (sel) => page.evaluate((s) => window.__hw.click(s), sel);

await shot('title');
await tap('#btn-new');
await page.waitForTimeout(300);
await shot('setup');
if (DIFF === 'wild') {
  await page.locator('[aria-labelledby="setup-difficulty"] button.choice').nth(1).click();
}
await shot('setup-chosen');
await tap('#btn-setup-next');
await page.waitForTimeout(300);
await shot('naming');
await tap('#btn-accept-name');
await page.waitForTimeout(400);

// Hook the bot into the app's input: it reads the world and answers with an Intent each step.
await page.evaluate(
  ({ skill }) => {
    const app = window.__hw.app;
    let bot = null;
    let key = '';
    const real = app.input.consume.bind(app.input);
    app.input.consume = () => {
      const w = app.world;
      const k = `${w.fish.name}:${w.stageIndex}:${w.siblingsLeft}`;
      if (k !== key) {
        key = k;
        bot = window.__mkBot(skill, 1000 + w.stageIndex * 17 + w.siblingsLeft);
        bot.begin();
      }
      real(); // keep the real input's edges consumed
      return bot.act(w);
    };
  },
  { skill: SKILL },
);

let lastScreen = '';
let lastPlayShot = 0;
let stagesDone = 0;
let prevStage = -1;
let ended = false;
// LATER=1: the first life is skipped through (each stage completed at once, no shots) so the second is a later life.
let quick = process.env.LATER === '1';
while (Date.now() - t0 < MAXMIN * 60_000) {
  const s = await page.evaluate(() => {
    const app = window.__hw.app;
    const scr = document.getElementById('screen');
    const visible = scr && !scr.classList.contains('hidden') && scr.offsetParent !== null && scr.innerText.trim().length > 0;
    return {
      mode: app.mode,
      stage: app.world?.stageId ?? null,
      stageIndex: app.world?.stageIndex ?? -1,
      status: app.world?.status ?? null,
      t: app.world ? Math.round(app.world.stageTime) : 0,
      screen: visible ? scr.innerText.slice(0, 400) : '',
      fps: Math.round(app.fps),
      ending: !!app.ending,
    };
  });
  if (s.stageIndex !== prevStage) {
    if (prevStage >= 0) stagesDone++;
    prevStage = s.stageIndex;
    if (stagesDone >= STAGES) break;
  }
  if (quick && s.mode === 'playing') {
    await page.evaluate(() => window.__hw.completeStage());
    await page.waitForTimeout(300);
    continue;
  }
  if (s.screen && s.mode !== 'playing') {
    if (s.screen !== lastScreen && !quick) {
      lastScreen = s.screen;
      const head = s.screen.split('\n')[0].slice(0, 40).replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.waitForTimeout(500);
      await shot(`screen-${s.stage}-${head}`);
      note(`screen ${s.stage}: ${s.screen.replace(/\n+/g, ' | ').slice(0, 300)}`);
    }
    // Choose what a new player would press next.
    const done = await page.evaluate(async () => {
      const q = (sel) => document.querySelector(sel);
      const vis = (el) => el && el.offsetParent !== null && !el.disabled;
      // Recap pages: step through each page, then pick the first offspring.
      const next = [...document.querySelectorAll('[id^="recap-next-"], [id^="extinction-next-"]')].find(vis);
      if (next) return next.click(), 'next';
      const kid = q('[data-offspring="0"]');
      if (vis(kid)) return kid.click(), 'kid';
      for (const sel of ['#btn-accept-name', '#btn-play', '#btn-stray', '#btn-stray-line']) {
        if (vis(q(sel))) return q(sel).click(), sel;
      }
      return null;
    });
    if (done === 'kid') {
      note('chose offspring 0');
      if (quick) quick = false;
      else ended = true;
    }
    if (done === 'next' && !quick) {
      await page.waitForTimeout(600);
      await shot(`screen-${s.stage}-recap-page`);
    }
    if (done) await page.waitForTimeout(700);
    else await page.waitForTimeout(600);
    if (ended && done === '#btn-play') break;
    continue;
  }
  if (Date.now() - lastPlayShot > EVERY) {
    lastPlayShot = Date.now();
    await shot(`play-${s.stage}-${String(s.t).padStart(3, '0')}s${s.ending ? '-end' : ''}`);
    if (n % 10 === 0) note(`play ${s.stage} t=${s.t} fps=${s.fps} status=${s.status} mode=${s.mode}`);
  }
  await page.waitForTimeout(200);
}
await shot('final');
writeFileSync(`${OUT}/log.txt`, log.join('\n'));
await browser.close();
