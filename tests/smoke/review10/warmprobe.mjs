// Review 10: does the stage card's shader warm-up (stagePrep.ts, shaderWarm.ts) compile the programs the first drawn
// frame uses? Counts three.js programs when the card's warm-up is done and again after the first frames of play, and
// times the longest frame. LOOK=photographic|natural, Q=high (default).
import { chromium } from '@playwright/test';
const PORT = process.env.PW_PORT ?? 4530;
const LOOK = process.env.LOOK ?? 'photographic';
const Q = process.env.Q ?? 'high';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.addInitScript((look) => {
  localStorage.setItem('homewater.settings', JSON.stringify({ gore: 'documentary', volume: 0, muted: true, contentSeen: true, look }));
  localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
  Element.prototype.requestPointerLock = function () {};
}, LOOK);
await page.goto(`http://localhost:${PORT}/?quality=${Q}`);
await page.waitForFunction(() => window.__hw?.app?.renderer);
await page.click('#btn-new');
await page.click('#btn-setup-next');
await page.waitForSelector('#btn-accept-name');
await page.evaluate(() => document.getElementById('btn-accept-name').click());
await page.waitForFunction(() => window.__hw.app.world && !window.__hw.app.stagePrep.holding, null, { timeout: 120000 });
const before = await page.evaluate(() => window.__hw.app.renderer.renderer.info.programs.length);
await page.evaluate(() => {
  window.__frames = [];
  let last = performance.now();
  const tick = (t) => { window.__frames.push(t - last); last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  document.getElementById('btn-play').click();
});
await page.waitForTimeout(4000);
const after = await page.evaluate(() => ({ programs: window.__hw.app.renderer.renderer.info.programs.length, longest: Math.max(...window.__frames), real: window.__hw.app.renderer.realOn }));
console.log(JSON.stringify({ look: LOOK, q: Q, programsAtCard: before, programsInPlay: after.programs, longestFrameMs: Math.round(after.longest), real: after.real }));
await browser.close();
