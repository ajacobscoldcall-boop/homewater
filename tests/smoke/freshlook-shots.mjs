// Fresh look: before and after shots of the fixes (not part of the smoke suite).
// Usage: build, start `npx vite preview --port 4226`, bundle the bot (see freshlook-play.mjs), then
//   BOT=<dir>/bot.js node tests/smoke/freshlook-shots.mjs [outDir] [prefix]
// Run once against a build without the fixes (PW_PORT, prefix "before") and once with them ("after").
// The balance bot drives the fish (Intent only), so each scene shows the stage as it is played.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/freshlook';
const PREFIX = process.argv[3] ?? 'after';
const Q = process.env.Q ?? 'high';
const BASE = `http://localhost:${process.env.PW_PORT ?? 4226}/?quality=${Q}`;
const BOT = readFileSync(process.env.BOT ?? 'bot.js', 'utf8');
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function boot(sex = 'F') {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('homewater.settings', JSON.stringify({ gore: 'documentary', volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
  });
  // Seeded Math.random, so the before and after builds found the same lineage (name, seed, year).
  await page.addInitScript(() => {
    let seed = 20261128;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    window.__seedRandom = (n) => (seed = n);
  });
  await page.addInitScript(BOT);
  await page.goto(BASE);
  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  await page.locator('button.choice', { hasText: sex === 'F' ? '♀' : '♂' }).first().click();
  await page.evaluate(() => window.__seedRandom(4242));
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.evaluate(() => {
    const app = window.__hw.app;
    let bot = null;
    let key = '';
    const real = app.input.consume.bind(app.input);
    app.input.consume = () => {
      const w = app.world;
      const k = `${w.fish.name}:${w.stageIndex}:${w.siblingsLeft}`;
      if (k !== key) {
        key = k;
        bot = window.__mkBot('skilled', 7 + w.stageIndex);
        bot.begin();
      }
      real();
      return bot.act(w);
    };
  });
  return page;
}

const shot = async (page, name) => {
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  console.log('shot', name);
};
const play = async (page, stage) => {
  if (stage > 0) await page.evaluate((n) => window.__hw.app.debugJump(n), stage);
  await page.waitForTimeout(200);
  await page.evaluate(() => window.__hw.click('#btn-play'));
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

const scenes = {
  async egg(page) {
    await play(page, 0);
    await stepUntil(page, (w) => w.stageTime > 55, 60 * 57);
    await page.waitForTimeout(900);
    await shot(page, 'egg-brood');
    const near = await stepUntil(page, (w) => w.live('sculpin').some((s) => s.state === 'probe' && Math.hypot(s.pos.x - w.body.pos.x, s.pos.z - w.body.pos.z) < 3.5), 60 * 90);
    // Hold the sim still (the renderer and camera keep going), so both builds show the same moment.
    await page.evaluate(() => (window.__hw.app.mode = 'menu'));
    await page.waitForTimeout(4500);
    if (near) await shot(page, 'egg-sculpin');
  },
  async fry(page) {
    await play(page, 1);
    await page.waitForTimeout(1500);
    await shot(page, 'fry-start');
    // The home-water plume's specks, placed round the fish and toward the camera (a review shot of how they are
    // drawn; the sim's own plume drifts in near the weeds). Paused, so nothing moves them.
    await page.evaluate(() => {
      const app = window.__hw.app;
      const w = app.world;
      const cam = app.renderer.camera.position;
      for (let i = 0; i < 14; i++) {
        const k = i / 13;
        const t = 0.15 + 0.8 * k;
        const p = { x: cam.x + (w.body.pos.x - cam.x) * t + Math.sin(i * 2.3) * 0.5, y: cam.y + (w.body.pos.y - cam.y) * t + Math.cos(i * 1.7) * 0.35, z: cam.z + (w.body.pos.z - cam.z) * t + Math.sin(i * 1.1) * 0.5 };
        w.spawn('scent', p, { state: 'plume', value: 1, timer: 9 });
      }
      app.pause();
    });
    await page.waitForTimeout(1200);
    await shot(page, 'fry-scent');
  },
  async smolt(page) {
    await play(page, 2);
    await page.waitForTimeout(2500);
    await shot(page, 'smolt-start');
  },
  async nets(page) {
    await play(page, 4);
    await stepUntil(page, (w) => w.stageTime > 10, 60 * 12);
    await page.waitForTimeout(1500);
    await shot(page, 'return-nets');
  },
  async spawn(page) {
    await play(page, 5);
    await page.waitForTimeout(2000);
    await shot(page, 'spawn-start');
    await stepUntil(page, (w) => w.stageTime > 12, 60 * 14);
    await page.waitForTimeout(1500);
    await shot(page, 'spawn-dig');
    await page.evaluate(() => window.__hw.completeStage());
    await page.waitForSelector('#recap-outcome, #recap', { timeout: 30_000 }).catch(() => {});
    await page.waitForTimeout(800);
    await shot(page, 'recap-life');
  },
};

for (const [name, run] of Object.entries(scenes)) {
  if (ONLY && !ONLY.includes(name)) continue;
  const page = await boot(name === 'spawn' ? 'F' : 'F');
  try {
    await run(page);
  } catch (e) {
    console.error(name, e.message);
  }
  await page.close();
}
await browser.close();
