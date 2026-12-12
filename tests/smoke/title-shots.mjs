/**
 * Review shots of the title's living backdrop (src/render/title): each place at a few moments.
 * Run against a preview: npx vite preview --port 4225 --strictPort, then
 *   node tests/smoke/title-shots.mjs [out dir] (Q=low|medium|high, default high; PLACES=creek,sea; MENU=0 hides the menu; AT=2,6 seconds)
 * OG=<place> instead writes the sharing preview (1200x630, the menu replaced by the wordmark) to <out dir>/og-title.png.
 */
import { chromium } from 'playwright';

const PORT = process.env.PW_PORT ?? '4225';
const OUT = process.argv[2] ?? 'docs/gallery';
const Q = process.env.Q ?? 'high';
const PLACES = (process.env.PLACES ?? 'creek,river,beach,lake,sea').split(',');
const AT = (process.env.AT ?? '4').split(',').map(Number);
const OG = process.env.OG;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: OG ? { width: 1200, height: 630 } : { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && !/fonts\./.test(m.text()) && errors.push(m.text()));
if (OG) {
  await page.goto(`http://localhost:${PORT}/?quality=high&title=${OG}`);
  await page.waitForFunction(() => window.__hw?.app.titleView.backdrop.active && window.__hw.app.titleView.backdrop.draws > 0, null, { timeout: 120_000 }); // drawn (its shaders are warmed first, shaderWarm.ts)
  // The game's own wordmark and line, bottom left, over a soft shade; no menu.
  await page.addStyleTag({
    content: `#screen{display:none!important}
      #og{position:fixed;left:56px;bottom:48px;padding:22px 30px 24px;border-radius:10px;background:rgba(3,14,18,.55);box-shadow:0 0 80px 40px rgba(3,14,18,.35)}
      #og h1{font-family:var(--f-display);font-size:92px;line-height:1;margin:0;color:var(--fg)}#og h1 span{color:var(--sockeye)}
      #og p{font-family:var(--f-body);font-size:24px;margin:12px 0 0;color:var(--fg);opacity:.9}`,
  });
  await page.evaluate(() => {
    const d = document.createElement('div');
    d.id = 'og';
    d.innerHTML = '<h1>Home<span>water</span></h1><p>Live one sockeye salmon’s whole life.</p>';
    document.body.appendChild(d);
  });
  await page.waitForTimeout(Number(process.env.AT ?? 5) * 1000);
  await page.screenshot({ path: `${OUT}/og-title.png` });
  PLACES.length = 0;
}
for (const place of PLACES) {
  await page.goto(`http://localhost:${PORT}/?quality=${Q}&title=${place}`);
  await page.waitForFunction(() => window.__hw?.app.titleView.backdrop.active && window.__hw.app.titleView.backdrop.draws > 0, null, { timeout: 120_000 }); // drawn (its shaders are warmed first, shaderWarm.ts)
  if (process.env.MENU === '0') await page.addStyleTag({ content: '#screen{display:none!important}' });
  for (const at of AT) {
    await page.waitForTimeout(at * 1000);
    await page.screenshot({ path: `${OUT}/title-${place}${AT.length > 1 ? `-${at}` : ''}${Q === 'high' ? '' : `-${Q}`}.png` });
  }
}
await browser.close();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
