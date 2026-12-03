// Bug hunt 6 (docs/bughunt6.md; not part of the smoke suite): the save edge cases on purpose. For each case
// a line is started and saved, the browser's storage is broken in one way, the page is reloaded, and the
// title, page errors and whether Continue brings the line back are logged.
// Usage: build, `npx vite preview --port 4232`, then PW_PORT=4232 node tests/smoke/bughunt6-saves.mjs [case ...]
// Cases: lsBlocked (localStorage throws), idbBlocked (indexedDB.open throws), idbHang (open never answers),
// idbCorrupt (the IndexedDB copy is garbage), lsCorrupt, bothCorrupt, idbReadFails (every read aborts), bothBlocked.
import { chromium } from '@playwright/test';

const BASE = `http://localhost:${process.env.PW_PORT ?? 4232}/?quality=low`;
const ALL = ['lsBlocked', 'idbBlocked', 'idbHang', 'idbCorrupt', 'lsCorrupt', 'bothCorrupt', 'idbReadFails', 'bothBlocked'];
const CASES = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

/** Breaks storage before the page's scripts run, as the case says (read from sessionStorage, set per load). */
function breaker() {
  const mode = sessionStorage.getItem('hw6.break') ?? '';
  const has = (m) => mode.split(',').includes(m);
  if (has('lsBlocked')) {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('The operation is insecure.', 'SecurityError'); }, configurable: true });
  }
  if (has('idbBlocked')) {
    Object.defineProperty(window, 'indexedDB', { get() { return { open() { throw new DOMException('blocked', 'SecurityError'); } }; }, configurable: true });
  }
  if (has('idbHang')) {
    Object.defineProperty(window, 'indexedDB', { get() { return { open() { return {}; } }; }, configurable: true });
  }
  if (has('idbReadFails')) {
    const real = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (s, m) {
      if (m === 'readonly' || m === undefined) throw new DOMException('aborted', 'AbortError');
      return real.call(this, s, m);
    };
  }
}

for (const c of CASES) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(`PAGEERROR ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errs.push(`CONSOLE ${m.text().slice(0, 160)}`));
  await page.addInitScript(() => {
    try {
      if (!localStorage.getItem('homewater.settings')) localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
    } catch {
      // blocked
    }
  });
  await page.addInitScript(breaker);
  await page.goto(BASE);
  // Some cases break storage from the first load (the line is started with it broken).
  const fromStart = c === 'lsBlocked' || c === 'idbBlocked' || c === 'idbHang' || c === 'bothBlocked';
  if (fromStart) {
    await page.evaluate((m) => sessionStorage.setItem('hw6.break', m === 'bothBlocked' ? 'lsBlocked,idbBlocked' : m), c);
    await page.reload();
  }
  const ok = await page.waitForSelector('#btn-new', { timeout: 30_000 }).then(() => true, () => false);
  if (!ok) {
    console.log(`== ${c}: no title. ${errs.join(' | ')}`);
    await ctx.close();
    continue;
  }
  const tap = (sel) => page.evaluate((s) => window.__hw.click(s), sel);
  await tap('#btn-new');
  await page.waitForTimeout(200);
  await tap('#btn-setup-next');
  await page.waitForTimeout(200);
  const name = await page.evaluate(() => document.querySelector('#name-input, input')?.value ?? null);
  await tap('#btn-accept-name');
  await page.waitForTimeout(300);
  await tap('#btn-play');
  await page.evaluate(() => window.__hw.step(30));
  await page.evaluate(() => window.__hw.app.save?.());
  await page.waitForTimeout(c === 'idbHang' || c === 'bothBlocked' ? 5000 : 1500);
  // Break the stored copies now, for the cases that start whole.
  if (c === 'idbCorrupt' || c === 'bothCorrupt') {
    await page.evaluate(
      () =>
        new Promise((res) => {
          const r = indexedDB.open('homewater', 1);
          r.onsuccess = () => {
            const tx = r.result.transaction('saves', 'readwrite');
            tx.objectStore('saves').put({ schema: 999999, savedAt: '9999-01-01T00:00:00Z', junk: true }, 'current');
            tx.oncomplete = () => res(null);
          };
        }),
    );
  }
  if (c === 'lsCorrupt' || c === 'bothCorrupt') await page.evaluate(() => localStorage.setItem('homewater.save', '{"schema": 7, "savedAt": "9999", "lineage": null'));
  if (c === 'idbReadFails') await page.evaluate(() => sessionStorage.setItem('hw6.break', 'idbReadFails'));
  await page.reload();
  const back = await page.waitForSelector('#btn-new', { timeout: 30_000 }).then(() => true, () => false);
  await page.waitForTimeout(c === 'idbHang' || c === 'bothBlocked' || c === 'idbReadFails' ? 9000 : 1500);
  const title = await page.evaluate(() => ({
    text: document.getElementById('screen')?.innerText.replace(/\n+/g, ' | ').slice(0, 400),
    cont: !!document.getElementById('btn-continue'),
    warn: !!document.getElementById('save-unreadable'),
    focus: document.activeElement?.id ?? null,
  }));
  let resumed = null;
  if (title.cont) {
    await tap('#btn-continue');
    await page.waitForTimeout(800);
    resumed = await page.evaluate(() => ({ mode: window.__hw.app.mode, fish: window.__hw.app.world?.fish?.name ?? null, screen: document.getElementById('screen')?.innerText.split('\n')[0] }));
  }
  console.log(`== ${c}: title=${back} continue=${title.cont} warn=${title.warn} focus=${title.focus} name=${name} resumed=${JSON.stringify(resumed)}`);
  console.log(`   ${title.text}`);
  if (errs.length) console.log(`   ${errs.slice(0, 6).join('\n   ')}`);
  await ctx.close();
}
await browser.close();
