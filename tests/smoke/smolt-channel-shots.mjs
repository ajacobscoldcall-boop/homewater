// Screenshots of the smolt run's choice of channel (src/sim/stages/smoltChannels.ts): the split in view ahead, the
// open main channel, the side channel under the roots (with a char waiting), the island's nose, and the Field guide's
// step with the caption. Not part of the smoke suite. Usage: start `npx vite preview --port 4315` after a build, then
//   node tests/smoke/smolt-channel-shots.mjs [outDir]
// Q=low|medium|high (default high). OFF=1 switches the choice off (smolt.channelChoice.enabled 0) for a before shot.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/smolt-channel';
const PORT = process.env.PW_PORT ?? '4315';
const BASE = process.env.SHOTS_URL ?? `http://localhost:${PORT}/?quality=${process.env.Q ?? 'high'}`;
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.addInitScript(() => {
  localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
  localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
});
await page.goto(BASE);
await page.click('#btn-new');
await page.click('[data-preset="quick"]');
await page.click('#btn-setup-next');
await page.click('#btn-accept-name');
if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
await page.waitForFunction(() => window.__hw.app.world, null, { timeout: 60000 });
await page.evaluate((off) => {
  const w = window.__hw.app.world;
  if (off) w.p.set('smolt.channelChoice.enabled', 0);
  w.debugJumpTo(2);
}, !!process.env.OFF);

/** Hold the fish at (x, z), depth and heading; predators cleared except the side channel's char when `char`. */
async function place(x, z, depth, yaw = 0, opts = {}) {
  await page.evaluate(
    ([x, z, depth, yaw, opts]) => {
      const w = window.__hw.app.world;
      clearInterval(window.__hold);
      window.__hold = setInterval(() => {
        const s = w.stage;
        s.birdTimer = s.mergTimer = s.sealTimer = 1e9;
        const keep = new Set(opts.char ? s.channel?.sideChars ?? [] : []);
        for (const e of w.entities) if (['birdShadow', 'seal', 'merganser', 'trout'].includes(e.kind) && !keep.has(e.id)) e.alive = false;
        w.body.pos.x = x;
        w.body.pos.z = z;
        w.body.pos.y = -depth;
        w.body.yaw = yaw;
        w.body.pitch = opts.pitch ?? 0;
        w.body.energy = 1;
      }, 4);
    },
    [x, z, depth, yaw, opts],
  );
  await page.waitForTimeout(opts.wait ?? 2600);
}

async function snap(name) {
  await page.waitForTimeout(200);
  writeFileSync(`${OUT}/${name}.png`, await page.screenshot());
  const info = await page.evaluate(() => {
    const w = window.__hw.app.world;
    return `x ${w.body.pos.x.toFixed(0)} z ${w.body.pos.z.toFixed(1)} | ${document.getElementById('hud-captions')?.innerText.replace(/\n/g, ' ') ?? ''}`;
  });
  console.log('shot', name, info);
}

const g = await page.evaluate(() => {
  const p = window.__hw.app.world.p;
  return { x0: p.get('smolt.channel.start'), x1: p.get('smolt.channel.end') };
});
const mid = (g.x0 + g.x1) / 2;
await place(g.x0 - 16, 1.5, 2.2, 0.12);
await snap('smolt-channel-split-ahead');
// The island's nose from the main channel, looking right and up through the surface at the island's trees.
const nose = await page.evaluate(([x0, x1]) => {
  const w = window.__hw.app.world;
  // The island's nose: the first x with land just past the main bank and the side channel's water beyond it.
  const sideWater = (x) => { for (let z = 9; z < 25; z += 0.2) if (w.arena.floor(x, z) < -0.5) return true; return false; };
  for (let x = x0 + 1; x < x1; x += 0.5) if (w.arena.floor(x, 8.3) > 0 && sideWater(x)) return x;
  return x0;
}, [g.x0, g.x1]);
await place(nose - 7, 5, 1.0, 0.55, { pitch: 0.35 });
await snap('smolt-channel-island-nose');
await place(nose - 5, 2.5, 2.2, 0.35);
await snap('smolt-channel-fork');
await place(mid, 0, 2.4, 0);
await snap('smolt-channel-main');
const side = await page.evaluate((x) => {
  const w = window.__hw.app.world;
  return w.arena.floor ? x : x;
}, mid);
const sideZ = await page.evaluate((x) => {
  const w = window.__hw.app.world;
  // The side channel's centre at x (the deepest point across, from the floor).
  let best = 8;
  let low = 0;
  for (let z = 8; z < 30; z += 0.1) {
    const f = w.arena.floor(x, z);
    if (f < low) {
      low = f;
      best = z;
    }
  }
  return best;
}, side);
await place(mid, sideZ, 1.6, 0.1);
await snap('smolt-channel-side');
const charAt = await page.evaluate(() => {
  const w = window.__hw.app.world;
  const id = w.stage.channel?.sideChars?.[0];
  const c = w.entities.find((e) => e.id === id);
  return c ? { x: c.pos.x, z: c.pos.z } : null;
});
if (charAt) {
  await place(charAt.x - 7, charAt.z - 1.2, 1.4, 0.15, { char: true });
  await snap('smolt-channel-side-char');
}
// The next stage card's life map draws the way the fish went (the side channel round the island).
await page.evaluate(() => clearInterval(window.__hold));
const noted = await page.evaluate(() => window.__hw.app.smoltChannel);
console.log('channel noted by the app:', noted);
await page.evaluate(() => window.__hw.completeStage());
await page.waitForSelector('#stage-map', { timeout: 20000 });
await page.waitForTimeout(800);
writeFileSync(`${OUT}/smolt-channel-map.png`, await page.locator('#stage-map').screenshot());
console.log('shot smolt-channel-map', await page.locator('#stage-map .lm-river.branch').count(), 'branch path(s)');
await browser.close();
