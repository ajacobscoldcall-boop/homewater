import { chromium, devices } from '@playwright/test';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'] });
const page = await ctx.newPage();
await page.addInitScript(() => {
  localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
  localStorage.setItem('homewater.access', JSON.stringify({ touchControls: 'on' }));
});
await page.goto(`http://localhost:${process.env.PW_PORT}/?quality=low`);
await page.waitForSelector('#btn-new');
await page.evaluate(() => window.__hw.click('#btn-new'));
await page.waitForTimeout(300);
await page.evaluate(() => window.__hw.click('#btn-setup-next'));
await page.waitForTimeout(300);
await page.evaluate(() => window.__hw.click('#btn-accept-name'));
await page.waitForTimeout(300);
await page.evaluate((i) => window.__hw.app.debugJump(i), Number(process.env.STAGE ?? 5));
await page.evaluate(() => window.__hw.click('#btn-play'));
await page.waitForTimeout(1500);
await page.keyboard.down('KeyW');
await page.keyboard.down('KeyD');
const out = await page.evaluate(async () => {
  const ph = window.__hw.app.playHud;
  const real = ph.layout.bind(ph);
  const log = [];
  ph.layout = (ms) => {
    const inp = ms.map((m) => `${m.label}@${(m.x * 100).toFixed(1)},${(m.y * 100).toFixed(1)}${m.off ? 'off' : ''}`).join(' | ');
    const raw = JSON.stringify({ ms, keep: ph.keepOut, vw: window.innerWidth, vh: window.innerHeight });
    const r = real(ms);
    log.push(inp + '  =>  ' + r.map((m) => `${m.label}@${(m.x * 100).toFixed(1)},${(m.y * 100).toFixed(1)}${m.off ? 'off' : ''}${m.labelUp ? 'U' : ''}`).join(' | ') + '   keep ' + ph.keepOut.map((b) => `${(b.x0*100).toFixed(0)},${(b.y0*100).toFixed(0)},${(b.x1*100).toFixed(0)},${(b.y1*100).toFixed(0)}`).join(' ') + '   RAW ' + raw);
    return r;
  };
  await new Promise((r) => setTimeout(r, 3000));
  ph.layout = real;
  return log;
});
// A marker whose place jumps and comes back on the next frame.
const parse = (l) => Object.fromEntries(l.split('  =>  ')[1].split('   keep')[0].split(' | ').map((m) => { const [lab, pos] = m.split('@'); const [x, y] = pos.split(','); return [lab, [parseFloat(x), parseFloat(y)]]; }));
let flips = 0;
for (let i = 1; i + 1 < out.length; i++) {
  const a = parse(out[i - 1]), b = parse(out[i]), c = parse(out[i + 1]);
  for (const k of Object.keys(b)) {
    if (!a[k] || !c[k]) continue;
    const d = Math.hypot(b[k][0] - a[k][0], b[k][1] - a[k][1]);
    const back = Math.hypot(c[k][0] - a[k][0], c[k][1] - a[k][1]);
    if (d > 5 && back < 1.5) {
      flips++;
      if (flips < 6) console.log('FLIP', k, '\nRAW1', out[i - 1].split('RAW ')[1], '\nRAW2', out[i].split('RAW ')[1], '\nRAW3', out[i + 1].split('RAW ')[1]);
    }
  }
}
console.log(out.length, 'frames,', flips, 'flips');
await browser.close();
