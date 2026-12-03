// Screen reader review: prints the accessibility (ARIA) snapshot of each menu screen (title, every
// Settings tab, setup, naming, a stage card, pause, the four recap pages and the offspring cards) and
// the Tab focus order on several of them. Not part of the smoke suite. Usage: build, start
// `npx vite preview --port 4223`, then `node tests/smoke/aria-dump.mjs > aria.txt` (PORT overrides).
import { chromium } from '@playwright/test';
const BASE = `http://localhost:${process.env.PORT ?? 4223}/?quality=low`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.addInitScript(() => localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true })));
await page.goto(BASE);
const snap = async (name) => { console.log(`\n===== ${name}`); console.log(await page.locator('body').ariaSnapshot()); };
// focus order: tab through
const tabs = async (name, n = 25) => {
  const seq = [];
  await page.evaluate(() => document.activeElement?.blur());
  for (let i = 0; i < n; i++) { await page.keyboard.press('Tab'); seq.push(await page.evaluate(() => { const e = document.activeElement; return e ? `${e.tagName.toLowerCase()}#${e.id}${e.getAttribute('aria-label') ? '[' + e.getAttribute('aria-label') + ']' : ''}:${(e.textContent || '').trim().slice(0, 30)}` : 'none'; })); }
  console.log(`--- tab order ${name}: ` + seq.join(' | '));
};
await page.locator('#btn-new').waitFor();
await snap('title'); await tabs('title', 10);
await page.click('#btn-settings');
for (const t of ['tab-gameplay','btn-controls','btn-access','tab-graphics','tab-audio','tab-content','btn-playlog']) { await page.click('#'+t); await snap('settings '+t); }
await tabs('settings audio', 16);
await page.click('#screen [data-back], #btn-playlog-back');
await page.click('#btn-new');
await snap('setup'); await tabs('setup', 20);
await page.click('#btn-setup-next');
await snap('naming');
await page.click('#btn-accept-name');
await page.locator('#btn-play').waitFor();
await snap('stage card');
await page.click('#btn-play');
await page.waitForTimeout(300);
await page.keyboard.press('Escape');
await page.locator('#btn-resume').waitFor();
await snap('pause'); await tabs('pause', 8);
await page.click('#btn-resume');
await page.evaluate(() => window.__hw.completeStage());
for (let i = 1; i < 6; i++) { await page.locator('#btn-play').waitFor(); await page.evaluate(() => document.getElementById('btn-play').click()); await page.evaluate(() => window.__hw.completeStage()); }
await page.locator('#recap').waitFor({ timeout: 30000 });
for (const tab of ['life','river','line','next']) { await page.evaluate((t) => document.getElementById(`recap-tab-${t}`).click(), tab); await snap('recap '+tab); }
await tabs('recap next', 25);
await browser.close();
