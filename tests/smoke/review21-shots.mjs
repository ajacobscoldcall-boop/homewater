// Review 21 (docs/review21.md): the fixes checked from the built game's screen. Not part of the smoke suite.
//   bank     a bear warns, the fish out of its reach drops back and slides along a bank: no "upstream" mark back at the
//            bear beside "out of its reach here: hold your place" (it showed after 0.8 s before the fix)
//   heatdoc  Documentary view, out of reach in near-lethal water: the chip names the soft green light, and the light shows
//   sea      a guided first life at sea: the Field guide's feeding step says to go to the food mark and wait
// Usage: after a build, `npx vite preview --port 4792 --strictPort`, then
//   PW_PORT=4792 node tests/smoke/review21-shots.mjs docs/gallery
// ONLY=<comma list> runs some. PREFIX names the files (default review21).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/review21';
const PREFIX = process.env.PREFIX ?? 'review21';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const BASE = `http://localhost:${process.env.PW_PORT ?? 4792}/?quality=${process.env.Q ?? 'medium'}`;
mkdirSync(OUT, { recursive: true });
const want = (name) => !ONLY || ONLY.has(name);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function open(access, difficulty) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(
    ({ access, difficulty }) => {
      localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
      localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, ...access }));
      localStorage.setItem('homewater.setup', JSON.stringify({ difficulty }));
      Element.prototype.requestPointerLock = function () {};
      let s = 12345;
      Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    },
    { access, difficulty },
  );
  await page.goto(BASE);
  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.waitForFunction(() => window.__hw.app.world, null, { timeout: 60000 });
  return page;
}

const hudText = (page) =>
  page.evaluate(() =>
    ['threats', 'hud-captions', 'hud-water', 'guide-text', 'edge-pull', 'way-glow']
      .map((id) => {
        const el = document.getElementById(id);
        if (!el) return '';
        const shown = !el.hidden && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden';
        return shown ? `${id}: ${(el.innerText || '(shown)').replace(/\s+/g, ' ').slice(0, 220)}` : '';
      })
      .filter(Boolean)
      .join(' | '),
  );

async function snap(page, name, info) {
  await page.waitForTimeout(250);
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  const text = await hudText(page);
  console.log('shot', `${PREFIX}-${name}`, info, '|', text);
  return text;
}

async function jump(page, i) {
  await page.evaluate((i) => window.__hw.app.debugJump(i), i);
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.waitForTimeout(500);
}

/** The return with only its first river bear; up the middle until it warns. `hot`: a hot afternoon, stressed fish. */
async function bearWarns(page, hot) {
  await jump(page, 4);
  await page.evaluate((hot) => {
    const w = window.__hw.app.world;
    for (const m of w.live('migrant')) m.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    const bear = w.live('bear').filter((b) => b.pos.x > 90 && b.pos.x < 140).sort((a, b) => a.pos.x - b.pos.x)[0];
    for (const b of w.live('bear')) if (b !== bear) b.alive = false;
    window.__bear = bear;
    if (hot) {
      w.conditions = { ...w.conditions, flow: 0.7, temperature: 1.25 };
      w.stageTime = 180;
      w.stage.heatStress = 0.55;
    }
    w.body.pos = { x: bear.pos.x - 15, y: -1.4, z: w.stage.homeMouth };
    w.body.yaw = 0;
    window.__hw.app.renderer.rig.reset();
  }, hot);
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => window.__bear.state === 'warn', null, { timeout: 20000 });
  await page.keyboard.up('KeyW');
}

let bad = 0;
if (want('bank')) {
  const page = await open({ guidance: false }, 'wild');
  await bearWarns(page, false);
  // Drop back and to one side, then press along the bank (W, turned into it), as a fish swimming back out of reach does.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const half = w.stage.riverHalf;
    w.body.pos = { x: w.body.pos.x - 2, y: w.body.pos.y, z: w.stage.homeMouth + (half - 1.2) };
    w.body.yaw = Math.atan2(0.9, -0.45);
  });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1400);
  const text = await snap(page, 'bank', 'a bear warns; out of reach, pressed along a bank for 1.4 s');
  await page.keyboard.up('KeyW');
  if (/upstream/i.test(text)) {
    bad++;
    console.log('BAD: "upstream" shown while the bear warns');
  }
  await page.close();
}

if (want('heatdoc')) {
  const page = await open({ guidance: false, documentaryView: true }, 'wild');
  await bearWarns(page, true);
  await page.keyboard.down('KeyS');
  await page.waitForFunction(() => document.getElementById('hud-water')?.innerText.includes('too warm'), null, { timeout: 8000 }).catch(() => console.log('no hot chip'));
  await page.waitForTimeout(400);
  const text = await snap(page, 'heatdoc', 'Documentary view, hot afternoon, out of a bear\'s reach');
  await page.keyboard.up('KeyS');
  if (/too warm/.test(text) && !/soft green light/.test(text)) {
    bad++;
    console.log('BAD: the hot chip does not name the light');
  }
  if (/too warm/.test(text) && !/edge-pull|way-glow/.test(text)) {
    bad++;
    console.log('BAD: no light for the cooler water');
  }
  await page.close();
}

if (want('sea')) {
  const page = await open({ guidance: true }, 'fieldGuide');
  await jump(page, 3);
  await page.waitForFunction(() => /Feed/.test(document.getElementById('guide-text')?.innerText ?? ''), null, { timeout: 15000 }).catch(() => console.log('no feed step'));
  const text = await snap(page, 'sea', 'a guided life at sea: the feeding step');
  if (/chase the bites/.test(text) || !/wait there/.test(text)) {
    bad++;
    console.log('BAD: the feeding step does not say wait');
  }
  await page.close();
}

await browser.close();
console.log(bad ? `${bad} problem(s)` : 'all as expected');
process.exit(bad ? 1 : 0);
