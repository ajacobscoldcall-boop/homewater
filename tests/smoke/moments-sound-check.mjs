/**
 * The new moments' sounds in the real build (12 Dec): plays the return's nets and the sea's food marks through the
 * game's own loop (App -> audio.onEvents, audio.update, screens/play.ts -> audio.marks) and lists the cues the engine
 * played. Run against a preview server: `npx vite preview --port 4502 --strictPort`, then
 * `PW_PORT=4502 node tests/smoke/moments-sound-check.mjs`. Exits non-zero if a cue did not play.
 */
import { chromium } from '@playwright/test';

const BASE = `http://localhost:${process.env.PW_PORT ?? 4502}/`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 480, height: 300 } });
await page.addInitScript(() => localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false })));
await page.goto(`${BASE}?quality=low`);
await page.click('#btn-new');
await page.click('[data-preset="quick"]');
await page.click('#btn-setup-next');
await page.click('#btn-accept-name');
// Record every cue the engine plays (its private play(), wrapped).
await page.evaluate(() => {
  const a = window.__hw.app.audio;
  a.unlock();
  const play = a.play.bind(a);
  window.__cues = [];
  a.play = (g, cue, gain, arg) => {
    window.__cues.push(cue);
    return play(g, cue, gain, arg);
  };
});
const cues = () => page.evaluate(() => window.__cues.slice());
const failures = [];

async function stage(i) {
  await page.evaluate((n) => window.__hw.app.debugJump(n), i);
  await page.click('#btn-play');
}

// The return: line up with a gap in the first net line, a little out of "Nets ahead" range, and swim through.
await stage(4);
await page.evaluate(() => {
  const w = window.__hw.app.world;
  const x0 = Math.min(...w.live('netLine').map((n) => n.pos.x));
  const gap = w.live('netGap').find((g) => Math.abs(g.pos.x - x0) < 0.5);
  w.body.yaw = 0;
  w.body.pos = { x: x0 - w.p.get('return.netWarnDistance') + 1, y: -3, z: gap.pos.z };
  w.body.vel = { x: 0, y: 0, z: 0 };
  w.stage.prevX = w.body.pos.x;
  window.__gapZ = gap.pos.z;
  window.__x0 = x0;
});
// Swim it through, a little each frame, the game's own loop running (the sim stepped, the sound updated per frame).
await page.evaluate(async () => {
  const app = window.__hw.app;
  for (let i = 0; i < 400; i++) {
    const w = app.world;
    if (w.body.pos.x > window.__x0 + 2) break;
    w.body.pos.x += 0.4;
    w.body.pos.z = window.__gapZ;
    w.body.yaw = 0;
    app.stepSim(1);
    await new Promise((r) => requestAnimationFrame(() => r()));
  }
});
await page.waitForTimeout(300);
let got = await cues();
console.log('return:', got.filter((c) => !c.startsWith('warn')).join(' '));
for (const c of ['netsAhead', 'gapThrough']) if (!got.includes(c)) failures.push(c);

// The sea: a season's food marks appear at its start (screens/play.ts hands them to audio.marks).
await page.evaluate(() => (window.__cues.length = 0));
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
await page.evaluate(() => window.__hw.app.resume?.());
await stage(3);
for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(150);
  if ((await cues()).includes('foodMark')) break;
}
got = await cues();
console.log('ocean:', got.join(' '));
if (!got.includes('foodMark')) failures.push('foodMark');

await browser.close();
if (failures.length) {
  console.error('Did not play:', failures.join(', '));
  process.exit(1);
}
console.log('All played.');
