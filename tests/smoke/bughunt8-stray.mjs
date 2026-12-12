import { chromium } from '@playwright/test';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.addInitScript(() => { localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true })); Element.prototype.requestPointerLock = () => Promise.resolve(); });
await page.goto(`http://localhost:${process.env.PW_PORT}/?quality=low`);
await page.waitForSelector('#btn-new');
const tap = (s) => page.evaluate((s) => window.__hw.click(s), s);
await tap('#btn-new'); await page.waitForTimeout(300); await tap('#btn-setup-next'); await page.waitForTimeout(300); await tap('#btn-accept-name'); await page.waitForTimeout(300);
await tap('#btn-play'); await page.waitForTimeout(500);
for (let i = 0; i < 12; i++) {
  const st = await page.evaluate(() => ({ mode: window.__hw.app.mode, status: window.__hw.app.world?.status, sibs: window.__hw.app.world?.siblingsLeft, stray: !!document.querySelector('#btn-stray') }));
  if (st.stray) break;
  if (st.mode === 'playing' && st.status === 'playing') { await page.evaluate(() => { const a = window.__hw.app; a.world.die('char'); a.afterStatus(a.world); }); await page.waitForTimeout(600); await page.keyboard.press('Space'); await page.waitForTimeout(1200); }
  await page.evaluate(() => { for (const s of ['#btn-accept-name', '#btn-play']) { const el = document.querySelector(s); if (el && el.offsetParent) { el.click(); return; } } });
  await page.waitForTimeout(800);
}
console.log('screen:', (await page.evaluate(() => document.getElementById('screen').innerText)).replace(/\n+/g, ' | ').slice(0, 300));
await tap('#btn-stray'); await page.waitForTimeout(600);
await page.evaluate(() => { for (const s of ['#btn-accept-name']) { const el = document.querySelector(s); if (el && el.offsetParent) el.click(); } });
await page.waitForTimeout(600);
console.log('card:', (await page.evaluate(() => document.getElementById('screen').innerText)).replace(/\n+/g, ' | ').slice(0, 300));
await tap('#btn-play'); await page.waitForTimeout(3000);
const r = await page.evaluate(() => { const a = window.__hw.app; return { gen: a.lineage.generation, records: a.lineage.records.length, guided: a.guided(a.world), firstLife: a.world.firstLife, guide: document.getElementById('guide')?.hidden === false ? document.getElementById('guide').innerText.slice(0, 120) : null }; });
console.log(JSON.stringify(r));
await page.screenshot({ path: process.env.OUT + '/stray-guide.png' });
await browser.close();
