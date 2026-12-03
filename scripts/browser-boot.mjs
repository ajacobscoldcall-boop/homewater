/**
 * Boots the build in one of Playwright's browsers and logs every step with its time and the page's
 * console, so a browser that hangs or crashes shows where. Each step has its own time limit.
 *
 *   npm run build && node scripts/browser-boot.mjs firefox|webkit|chromium [--port=4230] [--prefs=on|off] [--quality=low] [--headed]
 *
 * --headed opens a window (under xvfb-run on a machine without a display): headless Firefox on Linux has no GL
 * driver and can't make a WebGL context at all, so CI runs Firefox headed in a virtual display.
 * --prefs=off launches Firefox without forcing WebGL on (to see what a default headless Firefox does).
 */
import { spawn } from 'node:child_process';
import { chromium, firefox, webkit } from '@playwright/test';

const args = process.argv.slice(2);
const name = args.find((a) => !a.startsWith('--')) ?? 'firefox';
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const port = Number(opt('port', 4230));
const quality = opt('quality', 'low');
const t0 = Date.now();
const log = (m) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${m}`);

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
const base = `http://localhost:${port}/`;
for (let i = 0; i < 150; i++) {
  try {
    if ((await fetch(base)).ok) break;
  } catch {
    // not up yet
  }
  await new Promise((r) => setTimeout(r, 200));
}

const type = { chromium, firefox, webkit }[name];
const launch = {
  headless: !args.includes('--headed'),
  ...(name === 'firefox' && opt('prefs', 'on') === 'on' ? { firefoxUserPrefs: { 'webgl.force-enabled': true } } : {}),
};
let failed = false;
async function step(what, fn, ms = 90_000) {
  log(`${what}…`);
  let timer;
  try {
    const r = await Promise.race([fn(), new Promise((_, no) => (timer = setTimeout(() => no(new Error(`timed out after ${ms / 1000}s`)), ms)))]);
    log(`${what}: ok${r !== undefined ? ` ${typeof r === 'string' ? r : JSON.stringify(r)}` : ''}`);
    return r;
  } catch (e) {
    failed = true;
    log(`${what}: FAILED ${e.message.split('\n')[0]}`);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

const browser = await step(`launch ${name}`, () => type.launch(launch));
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => log(`  console.${m.type()}: ${m.text().slice(0, 300)}`));
  page.on('pageerror', (e) => log(`  pageerror: ${e.message}`));
  page.on('crash', () => log('  PAGE CRASHED'));
  await step('goto', () => page.goto(`${base}?quality=${quality}`, { waitUntil: 'domcontentloaded' }));
  await step('title drawn', () =>
    page.waitForSelector('#btn-new, #no-webgl', { timeout: 85_000 }).then(async (el) => {
      if ((await el.getAttribute('id')) === 'no-webgl') throw new Error(`no WebGL 2: ${await el.innerText()}`);
    }),
  );
  await step('gl info', () =>
    page.evaluate(() => {
      const r = window.__hw?.app?.renderer?.renderer;
      const gl = r?.getContext();
      return { webgl2: !!gl && typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext, renderer: gl ? String(gl.getParameter(gl.RENDERER)) : 'none', graphics: window.__hw?.app?.graphics?.describe?.() };
    }),
  );
  await step('screenshot', () => page.screenshot({ timeout: 85_000 }).then((b) => `${b.length} bytes`));
  await step('new lineage', async () => {
    await page.click('#btn-new');
    await page.click('[data-preset="quick"]');
    await page.click('#btn-setup-next');
    await page.click('#btn-accept-name');
  });
  for (const stage of ['egg', 'fry', 'smolt', 'ocean', 'return', 'spawn']) {
    await step(`${stage}: play`, () => page.click('#btn-play'));
    await step(`${stage}: 90 steps`, () => page.evaluate(() => window.__hw?.step(90)));
    await step(`${stage}: frames in 3 s`, () =>
      page.evaluate(
        () =>
          new Promise((done) => {
            let n = 0;
            const s = performance.now();
            const f = () => (performance.now() - s < 3000 ? (n++, requestAnimationFrame(f)) : done(n));
            requestAnimationFrame(f);
          }),
      ),
    );
    await step(`${stage}: screenshot`, () => page.screenshot({ timeout: 85_000 }).then((b) => `${b.length} bytes`));
    await step(`${stage}: complete`, () => page.evaluate(() => window.__hw?.completeStage()));
  }
  await step('recap', () => page.waitForSelector('#recap-map', { timeout: 85_000 }).then(() => undefined));
} catch {
  // logged
} finally {
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 10_000))]);
  server.kill();
}
log(failed ? 'FAILED' : 'all steps ok');
process.exit(failed ? 1 : 0);
