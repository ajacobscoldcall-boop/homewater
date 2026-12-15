// Review 19's pictures (docs/review19.md): each at the moment a fix shows. Not part of the smoke suite.
// Usage: npm run build, start `npx vite preview --port 4661 --strictPort`, then
//   PW_PORT=4661 node tests/smoke/review19-shots.mjs [outDir]   (ONLY=fry,smolt,redd,plants narrows it)
// Documentary view's words: the fry and smolt stage cards' objectives, the smolt run's split line and the redd choice.
// The plants' stand-in before the atlas: the photographic look on High with the plant atlas blocked.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/review19';
const PORT = process.env.PW_PORT ?? 4661;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function boot({ doc = true, photo = false, quality = 'low', guidance = true, sex = '♀', block = [] } = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  if (block.length) await page.route('**/*', (r) => (block.some((b) => r.request().url().includes(b)) ? r.abort() : r.continue()));
  await page.addInitScript(
    ([d, ph, g]) => {
      let seed = 20261215;
      Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      localStorage.setItem('homewater.settings', JSON.stringify({ gore: 'documentary', volume: 0, muted: true, contentSeen: true, look: ph ? 'photographic' : 'natural' }));
      localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, documentaryView: d, guidance: g }));
      Element.prototype.requestPointerLock = function () {};
    },
    [doc, photo, guidance],
  );
  await page.goto(`http://localhost:${PORT}/?quality=${quality}&look=${photo ? 'real' : 'plain'}`);
  await page.waitForFunction(() => window.__hw?.app?.renderer);
  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  await page.locator('.grid3 button.choice', { hasText: sex }).first().click().catch(() => {});
  await page.evaluate(() => document.getElementById('btn-setup-next').click());
  await page.waitForSelector('#btn-accept-name');
  await page.evaluate(() => document.getElementById('btn-accept-name').click());
  return page;
}
const steps = async (page, n) => {
  for (let i = 0; i < n; i += 6) {
    await page.evaluate(() => window.__hw.step(6));
    await page.waitForTimeout(8);
  }
};
const shot = async (page, name) => {
  writeFileSync(`${OUT}/${name}.png`, await page.screenshot());
  console.log('shot', name);
};
const want = (n) => !ONLY || ONLY.includes(n);

for (const doc of [false, true]) {
  const tag = doc ? 'doc' : 'plain';
  if (want('fry')) {
    // The fry's stage card: its objective (the merganser's way out).
    const page = await boot({ doc });
    await page.evaluate(() => window.__hw.app.debugJump(1));
    await page.waitForSelector('#card-objective');
    await page.waitForTimeout(800);
    console.log(tag, 'fry objective:', await page.textContent('#card-objective'));
    await shot(page, `review19-fry-card-${tag}`);
    await page.close();
  }
  if (want('smolt')) {
    // The smolt run's card, then the split coming into view: its line in the caption box (guidance off, so no step covers it).
    const page = await boot({ doc, guidance: false });
    await page.evaluate(() => window.__hw.app.debugJump(2));
    await page.waitForSelector('#card-objective');
    await page.waitForTimeout(800);
    console.log(tag, 'smolt objective:', await page.textContent('#card-objective'));
    await shot(page, `review19-smolt-card-${tag}`);
    await page.evaluate(() => document.getElementById('btn-play').click());
    await page.waitForFunction(() => !window.__hw.app.stagePrep.holding);
    await page.evaluate(() => {
      const w = window.__hw.app.world;
      for (const e of w.entities) if (['birdShadow', 'seal', 'merganser', 'trout', 'gull'].includes(e.kind)) e.alive = false;
      const x0 = w.p.get('smolt.channel.start');
      const dx = x0 - 22 - w.body.pos.x;
      w.body.pos.x += dx;
      w.body.yaw = 0;
      for (const m of w.live('smolt')) m.pos.x += dx;
    });
    // The intro line goes first (one caption at a time): step on until the split's line is up.
    for (let i = 0; i < 40 && !/splits/.test((await page.textContent('#hud-captions')) ?? ''); i++) {
      await page.evaluate(() => {
        const w = window.__hw.app.world;
        for (const e of w.entities) if (['birdShadow', 'seal', 'merganser', 'trout', 'gull'].includes(e.kind)) e.alive = false;
        // Held above the split while its line waits its turn on screen.
        const x0 = w.p.get('smolt.channel.start');
        if (w.body.pos.x > x0 - 6) w.body.pos.x = x0 - 6;
      });
      await steps(page, 12);
      await page.waitForTimeout(400);
    }
    await page.waitForTimeout(600);
    console.log(tag, 'caption:', await page.textContent('#hud-captions'));
    await shot(page, `review19-smolt-split-${tag}`);
    await page.close();
  }
  if (want('redd')) {
    // A female on the grounds: the Field guide's first step names the two sites.
    const page = await boot({ doc });
    await page.evaluate(() => window.__hw.app.debugJump(5));
    await page.waitForSelector('#btn-play');
    await page.evaluate(() => document.getElementById('btn-play').click());
    await page.waitForFunction(() => !window.__hw.app.stagePrep.holding);
    await steps(page, 60);
    await page.waitForTimeout(1200);
    console.log(tag, 'guide:', (await page.textContent('#guide').catch(() => '')).slice(0, 160));
    await shot(page, `review19-redd-${tag}`);
    await page.close();
  }
}
if (want('plants')) {
  // The photographic look on High with the plant atlas blocked: the stand-in blades in the lake's weed bed.
  const page = await boot({ doc: false, photo: true, quality: 'high', block: ['plants_col', 'plants_alpha'] });
  await page.evaluate(() => window.__hw.app.debugJump(1));
  await page.waitForSelector('#btn-play');
  await page.waitForFunction(() => !window.__hw.app.stagePrep.holding, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('btn-play').click());
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const e of w.entities) if (['trout', 'merganser'].includes(e.kind)) e.alive = false;
    for (const id of ['hud', 'guide', 'hud-captions']) { const el = document.getElementById(id); if (el) el.style.visibility = 'hidden'; }
  });
  await page.waitForTimeout(3000);
  await shot(page, 'review19-plants-standin');
  await page.close();
}
await browser.close();
