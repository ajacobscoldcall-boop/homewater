// Fresh look 2: before and after shots of the fixes (docs/freshlook2.md; not part of the smoke suite).
// Usage: build, start `npx vite preview --port 4271 --outDir <build>`, bundle the bot (see freshlook-play.mjs), then
//   BOT=<dir>/bot.js PW_PORT=4271 node tests/smoke/freshlook2-shots.mjs [outDir] [prefix]
// Run once against a build without the fixes (prefix "before") and once with them ("after"). Seeded Math.random,
// so both builds found the same lineage; the balance bot (skilled) drives the fish through Intent only.
// ONLY=<scene,...> runs some scenes; Q sets the graphics preset (default high).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/freshlook2';
const PREFIX = process.argv[3] ?? 'after';
const Q = process.env.Q ?? 'high';
const BASE = `http://localhost:${process.env.PW_PORT ?? 4271}/?quality=${Q}`;
const BOT = readFileSync(process.env.BOT ?? 'bot.js', 'utf8');
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function boot({ phone = false, guided = true } = {}) {
  const ctx = phone ? await browser.newContext({ ...devices['Pixel 7 landscape'] }) : await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(
    ({ guided }) => {
      localStorage.setItem('homewater.settings', JSON.stringify({ gore: 'documentary', volume: 0, muted: true, contentSeen: true }));
      localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, guidance: guided }));
      let seed = 20261205;
      Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      window.__seedRandom = (n) => (seed = n);
    },
    { guided },
  );
  await page.addInitScript(BOT);
  await page.goto(BASE);
  return page;
}

async function newLine(page) {
  await page.waitForSelector('#btn-new', { timeout: 30_000 });
  await page.evaluate(() => window.__hw.click('#btn-new'));
  await page.waitForSelector('#btn-setup-next', { timeout: 30_000 });
  await page.evaluate(() => document.querySelector('[data-preset="quick"]')?.click());
  await page.evaluate(() => window.__seedRandom(4242));
  await page.evaluate(() => window.__hw.click('#btn-setup-next'));
  await page.waitForSelector('#btn-accept-name', { timeout: 30_000 });
  await page.evaluate(() => window.__hw.click('#btn-accept-name'));
  await page.waitForSelector('#btn-play', { timeout: 30_000 });
  await page.evaluate(() => {
    const app = window.__hw.app;
    let bot = null;
    let key = '';
    const real = app.input.consume.bind(app.input);
    app.input.consume = () => {
      const w = app.world;
      const it = real();
      if (!w || window.__botOff) return it;
      const k = `${w.fish.name}:${w.stageIndex}:${w.siblingsLeft}`;
      if (k !== key) {
        key = k;
        bot = window.__mkBot('skilled', 7 + w.stageIndex);
        bot.begin();
      }
      return bot.act(w);
    };
  });
}

const shot = async (page, name) => {
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  console.log('shot', name);
};
const play = async (page, stage) => {
  await page.waitForFunction(() => !!window.__hw.app.world && !!document.querySelector('#btn-play'), null, { timeout: 30_000 });
  if (stage > 0) await page.evaluate((n) => window.__hw.app.debugJump(n), stage);
  await page.waitForTimeout(200);
  // Press the card's button until play starts (a jump redraws the card a moment later).
  await page.waitForFunction(
    () => {
      if (window.__hw.app.mode === 'playing') return true;
      window.__hw.click('#btn-play');
      return false;
    },
    null,
    { timeout: 30_000, polling: 500 },
  );
  console.log('mode', await page.evaluate(() => [window.__hw.app.mode, window.__hw.app.world?.stageId]));
};
/** Step the sim (with the bot) until `cond` holds or `max` steps pass; returns whether it held. */
const stepUntil = (page, cond, max) =>
  page.evaluate(
    ({ cond, max }) => {
      const f = new Function('w', `return (${cond})(w)`);
      const app = window.__hw.app;
      for (let i = 0; i < max; i += 30) {
        app.stepSim(30);
        if (app.world.status !== 'playing') return false;
        if (f(app.world)) return true;
      }
      return false;
    },
    { cond: cond.toString(), max },
  );
/** Hold the sim still (the renderer and HUD keep going), so both builds show the same moment. */
/** Note every sim event key the world emits, in window.__keys. */
const hookEmit = (page) =>
  page.evaluate(() => {
    const w = window.__hw.app.world;
    window.__keys = new Set();
    const orig = w.emit.bind(w);
    w.emit = (type, key, ...rest) => {
      if (key) window.__keys.add(`${type}.${key}`);
      return orig(type, key, ...rest);
    };
  });
const hold = (page) => page.evaluate(() => (window.__hw.app.mode = 'menu'));
const resume = (page) => page.evaluate(() => (window.__hw.app.mode = 'playing'));

/** The same held frame without and with the shade ring under the "this is you" glow (one build). */
async function shadeCompare(page, name) {
  await hold(page);
  await page.waitForTimeout(2500);
  const swap = (off) =>
    page.evaluate((off) => {
      const g = window.__hw.app.renderer.youGlow;
      g.__real ??= g.shade.material;
      g.shade.material = off ? (g.__none ??= new g.shade.material.constructor({ transparent: true, opacity: 0 })) : g.__real;
    }, off);
  await swap(true);
  await page.waitForTimeout(800);
  writeFileSync(`${OUT}/shade-off-${name}.png`, await page.screenshot());
  await swap(false);
  await page.waitForTimeout(800);
  writeFileSync(`${OUT}/shade-on-${name}.png`, await page.screenshot());
  console.log('shade compare', name);
}

const scenes = {
  // The glow's shade ring, on and off in one build: the egg in lit water and the spawning crowd.
  async shadeEgg(page) {
    await newLine(page);
    await play(page, 0);
    await stepUntil(page, (w) => w.live('sculpin').some((s) => s.state === 'probe'), 60 * 90);
    await shadeCompare(page, 'egg');
  },
  async shadeSpawn(page) {
    await newLine(page);
    await play(page, 5);
    await stepUntil(page, (w) => w.stageTime > 8, 60 * 10);
    await shadeCompare(page, 'spawn');
  },
  // The egg guide's facing line, early in the gravel.
  async eggFacing(page) {
    await newLine(page);
    await play(page, 0);
    await stepUntil(page, (w) => w.stageTime > 9, 60 * 10);
    await page.waitForTimeout(1200);
    await shot(page, 'egg-facing');
  },
  // The player's alevin among its brood in lit water, as the sculpin probes (the glow and its shade ring).
  async eggGlow(page) {
    await newLine(page);
    await play(page, 0);
    await stepUntil(page, (w) => w.live('sculpin').some((s) => s.state === 'probe'), 60 * 90);
    await hold(page);
    await page.waitForTimeout(3500);
    await shot(page, 'egg-glow');
  },
  // Just after the flood: the silt step used to show before any silt came.
  async eggAfterFlood(page) {
    await newLine(page);
    await play(page, 0);
    await hookEmit(page);
    await stepUntil(page, () => window.__keys.has('caption.egg.floodOver'), 60 * 150);
    await stepUntil(page, () => false, 60 * 3);
    // Not held: the guide box shows only in play.
    await page.waitForTimeout(1200);
    await shot(page, 'egg-after-flood');
    // The silt itself, settled, with specks drifting.
    await stepUntil(page, () => window.__keys.has('warning.silt'), 60 * 60);
    await stepUntil(page, () => false, 60 * 12);
    await hold(page);
    await page.waitForTimeout(2000);
    await shot(page, 'egg-silt');
  },
  // The fry's stage card: where the fish is on the map.
  async fryCard(page) {
    await newLine(page);
    await play(page, 0);
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__hw.completeStage());
    await page.waitForSelector('#btn-play', { state: 'visible', timeout: 30_000 }).catch(() => {});
    await page.waitForTimeout(1500);
    await shot(page, 'fry-card');
  },
  // A stage card without the Field guide (a Wild or later life, or guidance off): where the objective sits.
  async cardUnguided(page) {
    await newLine(page);
    await page.waitForTimeout(1500);
    await shot(page, 'card-unguided');
  },
  // A death with siblings left: the line under it.
  async deathSibling(page) {
    await newLine(page);
    await play(page, 1);
    await stepUntil(page, (w) => w.stageTime > 2, 60 * 3);
    await page.evaluate(() => {
      const app = window.__hw.app;
      app.world.die('trout');
      app.afterStatus(app.world);
    });
    await page.waitForSelector('#btn-accept-name', { state: 'visible', timeout: 30_000 });
    await page.waitForTimeout(1000);
    await shot(page, 'death-sibling');
  },
  // The spawning grounds in a crowd: which red fish is you.
  async spawnGlow(page) {
    await newLine(page);
    await play(page, 5);
    await stepUntil(page, (w) => w.stageTime > 14, 60 * 16);
    await hold(page);
    await page.waitForTimeout(2500);
    await shot(page, 'spawn-glow');
  },
};

for (const [name, run] of Object.entries(scenes)) {
  if (ONLY && !ONLY.includes(name)) continue;
  const page = await boot({ guided: !name.includes('Unguided') });
  try {
    await run(page);
  } catch (e) {
    console.error(name, e.message);
  }
  await page.context().close();
}
await browser.close();
