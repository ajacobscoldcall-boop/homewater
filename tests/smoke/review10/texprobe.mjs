// Review 10: how the photographic look draws the grounds while its scans have not arrived (blocked).
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
const PORT = process.env.PW_PORT ?? 4530;
const BLOCK = process.env.BLOCK === '1';
const OUT = process.env.OUT ?? '/tmp/texprobe.png';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.error('pageerror', e.message));
if (BLOCK) await page.route('**/textures/*.jpg', (r) => r.abort());
await page.addInitScript(() => {
  localStorage.setItem('homewater.settings', JSON.stringify({ gore: 'documentary', volume: 0, muted: true, contentSeen: true }));
  localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, documentaryView: true }));
  Element.prototype.requestPointerLock = function () {};
});
await page.goto(`http://localhost:${PORT}/?quality=high`);
await page.waitForFunction(() => window.__hw?.app?.renderer);
await page.click('#btn-new');
await page.click('[data-preset="quick"]');
await page.evaluate(() => document.getElementById('btn-setup-next').click());
await page.waitForSelector('#btn-accept-name');
await page.evaluate(() => document.getElementById('btn-accept-name').click());
await page.evaluate(() => { const app = window.__hw.app; app.world.fish.habitat = 'creek'; app.debugJump(5); });
await page.evaluate(() => { document.getElementById('btn-play').click(); });
await page.waitForTimeout(4000);
await page.evaluate(() => { document.getElementById('hud').style.visibility = 'hidden'; window.__hw.app.mode = 'paused'; document.body.classList.remove('paused'); for (const el of document.querySelectorAll('#screen')) el.style.visibility='hidden'; });
await page.waitForTimeout(500);
const png = await page.screenshot();
writeFileSync(OUT, png);
const stats = await page.evaluate(async (b64) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, Math.floor(img.height * 0.55), img.width, Math.floor(img.height * 0.45)).data;
  let s = 0, dark = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) { const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; s += l; if (l < 12) dark++; n++; }
  return { mean: s / n, darkShare: dark / n, real: window.__hw.look?.() ?? null };
}, png.toString('base64'));
console.log(JSON.stringify({ block: BLOCK, ...stats }));
await browser.close();
