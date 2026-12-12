// Bug hunt 8 (docs/bughunt8.md; not part of the smoke suite): do the markers fight? Three mechanisms keep them off
// the Field guide's box and the caption (clearOfGuide, clearOfCaptions, on touch the keep-out layout of
// markerLayout.ts). This plays stages with the balance bot (Field guide first life, so the guide box shows) and
// records every marker each frame: a marker that jumps far and back within a few frames, or flips between ring and
// arrow or label up and down and back, is a fight. Also times the layout reads per frame (getBoundingClientRect).
// Usage: build, `npx vite preview --port 4432`, bundle the bot as for bughunt5-play.mjs, then
//   BOT=<dir>/bot.js PW_PORT=4432 FORM=desktop|phone SECS=40 node tests/smoke/bughunt8-markers.mjs [stage ...]
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';

const env = process.env;
const BASE = `http://localhost:${env.PW_PORT ?? 4432}/?quality=low`;
const BOT = readFileSync(env.BOT ?? 'bot.js', 'utf8');
const FORM = env.FORM ?? 'desktop';
const SECS = Number(env.SECS ?? 40);
const OUT = env.OUT ?? 'tests/smoke/screenshots/bughunt8-markers';
const STAGES = (process.argv.slice(2).length ? process.argv.slice(2) : ['1', '2', '4', '5']).map(Number);
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const stage of STAGES) {
  const ctx = FORM === 'phone' ? await browser.newContext({ ...devices['Pixel 7 landscape'] }) : await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('  PAGEERROR', e.message));
  await page.addInitScript((touch) => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
    if (touch) localStorage.setItem('homewater.access', JSON.stringify({ touchControls: 'on' }));
    Element.prototype.requestPointerLock = function () {};
    window.__mk = [];
    const loop = (t) => {
      const layer = document.getElementById('threats');
      if (layer && window.__rec) {
        const W = window.innerWidth;
        const H = window.innerHeight;
        window.__mk.push({
          t,
          ms: [...layer.children].map((el) => ({ x: (parseFloat(el.style.left) / 100) * W, y: (parseFloat(el.style.top) / 100) * H, cls: el.className, label: el.querySelector('span')?.textContent ?? '', arrow: !!el.querySelector('.arrow') })),
        });
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }, FORM === 'phone');
  await page.addInitScript(BOT);
  await page.goto(BASE);
  await page.waitForSelector('#btn-new');
  await page.evaluate(() => window.__hw.click('#btn-new'));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__hw.click('#btn-setup-next'));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__hw.click('#btn-accept-name'));
  await page.waitForTimeout(400);
  if (stage > 0) await page.evaluate((i) => window.__hw.app.debugJump(i), stage);
  await page.evaluate(() => window.__hw.click('#btn-play'));
  await page.waitForTimeout(300);
  await page.evaluate((seed) => {
    const app = window.__hw.app;
    let bot = null;
    let key = '';
    const real = app.input.consume.bind(app.input);
    app.input.consume = () => {
      const it = real();
      const w = app.world;
      if (!w) return it;
      const k = `${w.fish.name}:${w.stageIndex}:${w.siblingsLeft}`;
      if (k !== key) {
        key = k;
        bot = window.__mkBot('average', seed);
        bot.begin();
      }
      return bot.act(w);
    };
    window.__rec = true;
  }, 300 + stage);
  // Layout reads: count forced layouts per frame (Performance.getMetrics) over the run.
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  for (let s = 0; s < SECS; s += 10) {
    await page.waitForTimeout(10_000);
    // Keep the fish alive and in play for the sample.
    await page.evaluate(() => {
      const app = window.__hw.app;
      if (app.world && app.world.status !== 'playing') window.__rec = false;
    });
    writeFileSync(`${OUT}/${FORM}-s${stage}-${s}.png`, await page.screenshot());
  }
  const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const rec = await page.evaluate(() => {
    window.__rec = false;
    return window.__mk;
  });
  // Fights: per label, a jump of more than JUMP px followed within 4 frames by a jump back near where it was.
  const JUMP = 40;
  const byLabel = new Map();
  for (const f of rec) {
    const seen = new Map();
    for (const m of f.ms) {
      const k = `${m.label}#${(seen.get(m.label) ?? 0)}`;
      seen.set(m.label, (seen.get(m.label) ?? 0) + 1);
      if (!byLabel.has(k)) byLabel.set(k, []);
      byLabel.get(k).push({ t: f.t, ...m });
    }
  }
  let fights = 0;
  let flips = 0;
  const examples = [];
  for (const [k, list] of byLabel) {
    for (let i = 1; i + 1 < list.length; i++) {
      const a = list[i - 1];
      const b = list[i];
      if (b.t - a.t > 100) continue; // not consecutive frames
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d > JUMP) {
        for (let j = i + 1; j < Math.min(list.length, i + 5); j++) {
          if (Math.hypot(list[j].x - a.x, list[j].y - a.y) < JUMP / 4 && list[j].t - a.t < 200) {
            fights++;
            if (examples.length < 8) examples.push(`${k} ${a.x.toFixed(0)},${a.y.toFixed(0)} -> ${b.x.toFixed(0)},${b.y.toFixed(0)} -> ${list[j].x.toFixed(0)},${list[j].y.toFixed(0)} (${a.cls} / ${b.cls})`);
            break;
          }
        }
      }
      const c = list[i + 1];
      if (c.t - a.t < 200 && (a.arrow !== b.arrow && b.arrow !== c.arrow)) flips++;
      if (c.t - a.t < 200 && a.cls.includes(' up') !== b.cls.includes(' up') && b.cls.includes(' up') !== c.cls.includes(' up')) flips++;
    }
  }
  const frames = rec.length;
  const withMarkers = rec.filter((f) => f.ms.length).length;
  const layouts = m1.LayoutCount - m0.LayoutCount;
  const layoutMs = (m1.LayoutDuration - m0.LayoutDuration) * 1000;
  const recalc = (m1.RecalcStyleDuration - m0.RecalcStyleDuration) * 1000;
  console.log(`${FORM} stage ${stage}: ${frames} frames, ${withMarkers} with markers, labels ${[...byLabel.keys()].join(' ')}`);
  console.log(`  fights (jump > ${JUMP} px and back within 4 frames): ${fights}; ring/arrow or label flip-flops: ${flips}`);
  for (const e of examples) console.log('   ', e);
  console.log(`  layouts ${layouts} (${(layouts / Math.max(1, frames)).toFixed(2)} a frame), layout ${(layoutMs / Math.max(1, frames)).toFixed(2)} ms a frame, style ${(recalc / Math.max(1, frames)).toFixed(2)} ms a frame`);
  await ctx.close();
}
await browser.close();
