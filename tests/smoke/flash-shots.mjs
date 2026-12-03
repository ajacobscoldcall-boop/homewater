/**
 * The edge flash at full strength, for each kind (warning, opening, hit) and with
 * reduced motion: before and after shots for the overlay-memory stream (docs/performance.md). The scene is the lake,
 * held still (no frames stepped) so only the flash differs.
 *
 *   PW_PORT=4233 OUT=docs/gallery TAG=after node tests/smoke/flash-shots.mjs   (a preview of dist/ is started on PW_PORT)
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const port = Number(process.env.PW_PORT ?? 4233);
const out = process.env.OUT ?? 'docs/gallery';
const tag = process.env.TAG ?? 'after';
mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort'], { stdio: 'pipe' });
for (let i = 0; i < 100; i++) {
  try {
    if ((await fetch(`http://localhost:${port}/`)).ok) break;
  } catch {
    // not up yet
  }
  await new Promise((r) => setTimeout(r, 200));
}
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const motion of ['full', 'reduced']) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript((m) => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
    if (m === 'reduced') localStorage.setItem('homewater.access', JSON.stringify({ reducedMotion: true, cinematics: false }));
    else localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
    Element.prototype.requestPointerLock = function () { return Promise.resolve(); };
  }, motion);
  await page.goto(`http://localhost:${port}/?quality=high`);
  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.evaluate(() => window.__hw.app.debugJump(1));
  await page.evaluate(() => document.getElementById('btn-play')?.click());
  await page.waitForTimeout(1500);
  // Hold the scene: no sim steps, the HUD and captions out of the way.
  await page.evaluate(() => {
    window.__hw.app.mode = 'photo-hold';
    document.getElementById('hud').style.visibility = 'hidden';
  });
  for (const kind of ['on', 'opening', 'hit']) {
    // Held at full strength (its end timer cancelled), so the shot doesn't depend on how fast the browser is.
    await page.evaluate((k) => {
      const m = window.__hw.app.messages;
      m.flash(k);
      clearTimeout(m.flashTimer);
    }, kind);
    await page.waitForTimeout(1200);
    const st = await page.evaluate(() => {
      const c = getComputedStyle(document.getElementById('flash'));
      return `${c.visibility} ${c.opacity} ${c.boxShadow}`;
    });
    console.log(motion, kind, st);
    await page.screenshot({ path: `${out}/memory-flash-${kind}${motion === 'reduced' ? '-reduced' : ''}-${tag}.png` });
    await page.evaluate(() => {
      document.getElementById('flash').className = '';
      document.getElementById('flash').classList.remove('lit');
    });
    await page.waitForTimeout(1500); // gone
  }
  await page.close();
}
await browser.close();
server.kill();
