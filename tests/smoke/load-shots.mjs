/**
 * Shots of the load at the moments that matter (docs/performance.md, "Load"), CPU throttled 4x:
 * load-1-first-paint (the name before any script has run), load-2-title (the menu as soon as it paints, the
 * backdrop still getting ready), load-3-title-moving, load-4-card (the card just after Accept, over the title's
 * backdrop), load-5-card-ready (the egg drawn behind it).
 *
 *   npm run build && PW_PORT=4517 node tests/smoke/load-shots.mjs [out dir, default docs/gallery]
 */
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const port = Number(process.env.PW_PORT ?? 4517);
const OUT = process.argv[2] ?? 'docs/gallery';
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
const base = `http://localhost:${port}/`;
for (let i = 0; i < 100; i++) {
  try {
    if ((await fetch(base)).ok) break;
  } catch {
    // not up yet
  }
  await new Promise((r) => setTimeout(r, 200));
}
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.route('**/assets/index-*.js', (r) => r.abort());
  await page.goto(base);
  await page.waitForSelector('#boot-splash');
  await page.screenshot({ path: `${OUT}/load-1-first-paint.png` });
  await page.unroute('**/assets/index-*.js');
  await page.goto(base);
  await page.waitForSelector('#btn-new');
  await page.screenshot({ path: `${OUT}/load-2-title.png` });
  await page.waitForFunction(() => (window.__hw?.app.titleView.backdrop.draws ?? 0) > 2, null, { timeout: 120_000 });
  await page.screenshot({ path: `${OUT}/load-3-title-moving.png` });
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.waitForSelector('#btn-play');
  await page.screenshot({ path: `${OUT}/load-4-card.png` });
  await page.waitForFunction(() => window.__hw?.app.world && !window.__hw.app.stagePrep.holding, null, { timeout: 120_000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/load-5-card-ready.png` });
} finally {
  await browser.close();
  server.kill();
}
