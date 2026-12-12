// Bug hunt 8 (docs/bughunt8.md; not part of the smoke suite): how long the frame that lets the season pass takes in
// the built game, plain and under CPU throttling (a slow phone). A female lineage jumps to the grounds and the balance
// bot plays until the pass is offered; then the harness presses the real R key and times every frame around it.
// Usage: build, `npx vite preview --port 4432`, bundle the bot as for bughunt5-play.mjs, then
//   BOT=<dir>/bot.js PW_PORT=4432 THROTTLE=4 RUNS=3 node tests/smoke/bughunt8-pass.mjs
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const env = process.env;
const BASE = `http://localhost:${env.PW_PORT ?? 4432}/?quality=low`;
const BOT = readFileSync(env.BOT ?? 'bot.js', 'utf8');
const THROTTLE = Number(env.THROTTLE ?? 1);
const RUNS = Number(env.RUNS ?? 3);
const RUN = env.RUN ?? 'typical';

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const results = [];
for (let r = 0; r < RUNS; r++) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
    Element.prototype.requestPointerLock = function () {};
    // Every frame's start time, to find the long one.
    window.__frames = [];
    const loop = (t) => {
      window.__frames.push(t);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  await page.addInitScript(BOT);
  await page.goto(BASE);
  await page.waitForSelector('#btn-new');
  await page.evaluate(() => window.__hw.click('#btn-new'));
  await page.waitForTimeout(300);
  // Female.
  await page.evaluate(() => document.querySelector('[aria-labelledby="setup-sex"]')?.querySelectorAll('button.choice')[0]?.click());
  await page.evaluate(() => window.__hw.click('#btn-setup-next'));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__hw.click('#btn-accept-name'));
  await page.waitForTimeout(400);
  await page.evaluate((run) => {
    const app = window.__hw.app;
    if (run !== 'typical') {
      app.world.conditions.runSize = Number(run);
      delete app.world.conditions.harvestRate;
    }
    app.debugJump(5);
  }, RUN);
  await page.evaluate(() => window.__hw.click('#btn-play'));
  await page.waitForTimeout(500);
  // The bot plays; it never takes the pass itself (the harness presses R).
  await page.evaluate((seed) => {
    const app = window.__hw.app;
    const bot = window.__mkBot('skilled', seed);
    bot.begin();
    const real = app.input.consume.bind(app.input);
    app.input.consume = () => {
      const it = real();
      if (window.__botOff || !app.world) return it;
      const b = bot.act(app.world);
      b.passPressed = it.passPressed;
      return b;
    };
  }, 100 + r);
  const sex = await page.evaluate(() => window.__hw.app.world.fish.sex);
  let ready = false;
  for (let i = 0; i < 400 && !ready; i++) {
    await page.waitForTimeout(500);
    ready = await page.evaluate((force) => {
      const w = window.__hw.app.world;
      const s = w.stage;
      // FORCE=1: once she has spawned, her eggs count as covered 21 s ago (a big run's bots seldom get to cover them).
      if (force && s.spawned && s.buriedAt === undefined && w.status === 'playing') {
        s.burial = 1;
        s.buriedAt = w.stageTime - 21;
      }
      return w.status === 'playing' && s.role === 'female' && s.buriedAt !== undefined && w.stageTime - s.buriedAt > 21 && !w.live('bear').some((b) => b.state === 'warn');
    }, env.FORCE === '1');
    const st = await page.evaluate(() => window.__hw.app.world.status);
    if (st !== 'playing') break;
  }
  if (!ready) {
    const why = await page.evaluate(() => { const w = window.__hw.app.world; return `${w.status} ${w.deathCause ?? ''} t=${Math.round(w.stageTime)} buried=${w.stage.buriedAt !== undefined}`; });
    console.log(`run ${r}: no offer (sex ${sex}): ${why}`);
    await ctx.close();
    continue;
  }
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
  await page.waitForTimeout(1500);
  const crowd = await page.evaluate(() => window.__hw.app.world.entities.filter((e) => e.alive && e.kind.startsWith('crowd')).length);
  const before = await page.evaluate((th) => {
    window.__throttle = th;
    window.__frames = [];
    return performance.now();
  }, THROTTLE);
  await page.keyboard.down('KeyR');
  await page.waitForTimeout(100);
  await page.keyboard.up('KeyR');
  await page.waitForTimeout(3000 * THROTTLE);
  const out = await page.evaluate((t0) => {
    const f = window.__frames;
    // The frame that ran the pass: the longest within the first 600 ms after the key went down (the end-of-life
    // screens come later, and have their own cost).
    let worst = 0;
    let at = 0;
    let later = 0;
    for (let i = 1; i < f.length; i++) {
      const d = f[i] - f[i - 1];
      if (f[i - 1] - t0 < 600 * window.__throttle) {
        if (d > worst) {
          worst = d;
          at = f[i - 1] - t0;
        }
      } else later = Math.max(later, d);
    }
    const w = window.__hw.app.world;
    return { worst: Math.round(worst), later: Math.round(later), at: Math.round(at), passed: w.stage.passed === true, status: w.status, mode: window.__hw.app.mode, frames: f.length };
  }, before);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`run ${r}: throttle ${THROTTLE}x crowd ${crowd}: the pass's frame ${out.worst} ms at +${out.at} ms (longest later, end screens: ${out.later} ms); passed ${out.passed}, status ${out.status}, mode ${out.mode}`);
  results.push(out.worst);
  await ctx.close();
}
console.log('longest frames', results.join(', '));
await browser.close();
