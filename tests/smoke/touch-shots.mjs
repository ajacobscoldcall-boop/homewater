// Touch and tablets: play and every menu at 1024x768 (tablet) and 844x390 (phone held sideways), with touch
// emulation, plus photo mode and the portrait overlay. Review shots, not part of the smoke suite.
// Usage: start `npx vite preview --port 4222` after a build, then node tests/smoke/touch-shots.mjs [outDir]
// ONLY=tablet|phone runs one size; Q=low|medium|high sets the graphics (default high).
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/touch';
const BASE = `http://localhost:${process.env.PW_PORT ?? 4222}/?quality=${process.env.Q ?? 'high'}`;
mkdirSync(OUT, { recursive: true });
const SIZES = { tablet: { width: 1024, height: 768 }, phone: { width: 844, height: 390 } };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];

/** Touch on the stick with CDP: put a finger down at (x, y), drag it by (dx, dy), and optionally a second finger. */
async function fingers(page, cdp, points, type) {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
}

async function run(name, viewport) {
  const ctx = await browser.newContext({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  await page.addInitScript(() => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
  });
  const cdp = await ctx.newCDPSession(page);
  const shot = (n) => page.screenshot({ path: `${OUT}/touch-${name}-${n}.png` });
  const tap = (sel) => page.locator(sel).first().tap();
  await page.goto(BASE);
  await page.locator('#btn-new').waitFor();
  await shot('title');
  await tap('#btn-howto');
  await shot('howto');
  await page.evaluate(() => document.querySelector('#panel-howto')?.scrollIntoView({ block: 'end' }));
  await tap('#btn-info-back');
  await tap('#btn-new');
  await shot('setup');
  await tap('#btn-setup-next');
  await shot('naming');
  await tap('#btn-accept-name');
  await page.locator('#btn-play').waitFor();
  await shot('card-egg');
  // Fry: a stage with the stick in use.
  await page.evaluate(() => window.__hw.app.debugJump(1));
  await page.locator('#btn-play').waitFor();
  await shot('card-fry');
  await tap('#btn-play');
  await page.evaluate(() => window.__hw.step(120));
  await page.waitForTimeout(500);
  await shot('play-fry');
  // Thumb on the stick, pushed up and right, and a second finger on Burst.
  const W = viewport.width;
  const H = viewport.height;
  const burst = await page.locator('#touch .t-burst').boundingBox();
  await fingers(page, cdp, [[110, H - 110]], 'touchStart');
  await fingers(page, cdp, [[150, H - 160]], 'touchMove');
  await fingers(page, cdp, [[150, H - 160], [burst.x + burst.width / 2, burst.y + burst.height / 2]], 'touchStart');
  await page.waitForTimeout(150);
  await shot('play-fry-touching');
  await fingers(page, cdp, [], 'touchEnd');
  await tap('#touch .t-details');
  await page.waitForTimeout(200);
  await shot('play-fry-details');
  await tap('#touch .t-details');
  await tap('#touch .t-pause');
  await page.waitForTimeout(200);
  await shot('pause');
  await tap('#btn-pause-settings');
  for (const tab of ['tab-gameplay', 'btn-controls', 'btn-access', 'tab-graphics', 'tab-audio', 'tab-content', 'btn-playlog']) {
    await tap(`#${tab}`);
    await page.waitForTimeout(100);
    await shot(`settings-${tab.replace(/^(tab|btn)-/, '')}`);
  }
  // Back to the pause menu, then the journal and photo mode.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  if (await page.locator('#btn-resume').count()) {
    const j = page.locator('#btn-pause-journal');
    if (await j.count()) {
      await j.tap();
      await page.waitForTimeout(150);
      await shot('journal');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(150);
    }
    const p = page.locator('#btn-photo');
    if (await p.count()) {
      await p.tap();
      await page.waitForTimeout(300);
      await shot('photo');
      await tap('#photo-touch-options');
      await page.waitForTimeout(150);
      await shot('photo-options');
      await tap('#photo-touch-leave');
    }
  }
  // Spawning grounds with the Act button.
  await page.evaluate(() => window.__hw.app.debugJump(5));
  await page.locator('#btn-play').waitFor();
  await tap('#btn-play');
  await page.evaluate(() => window.__hw.step(200));
  await page.waitForTimeout(500);
  await shot('play-spawn');
  // A life's end: the recap pages and offspring cards.
  await page.evaluate(() => window.__hw.completeStage());
  await page.locator('#recap').waitFor({ timeout: 30000 });
  for (const tab of ['life', 'river', 'line', 'next']) {
    await tap(`#recap-tab-${tab}`);
    await page.waitForTimeout(200);
    await shot(`recap-${tab}`);
  }
  await page.evaluate(() => document.querySelector('.kid-cards')?.scrollIntoView({ block: 'center' }));
  await shot('offspring');
  await page.goto(BASE);
  await page.locator('#btn-lineages').waitFor();
  await tap('#btn-lineages');
  await shot('lineages');
  await page.goto(BASE);
  await tap('#btn-journal');
  await page.waitForTimeout(150);
  await shot('journal-title');
  if (name === 'phone') {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    await shot('portrait');
  }
  await ctx.close();
}

for (const [name, size] of Object.entries(SIZES)) if (!process.env.ONLY || process.env.ONLY === name) await run(name, size);
await browser.close();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('touch shots done');
