// Screenshots of the spawning grounds' redd-site choice and "let the season pass" (owner decisions, 11 Dec).
// Not part of the smoke suite.
// Usage: start `npx vite preview --port 4310 --strictPort` after a build, then
//   node tests/smoke/spawnchoice-shots.mjs [outDir]
// ONLY=sites,above,beach,doc,pass,end,touch runs just those. Q=low|medium|high (default high). PW_PORT overrides 4310.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/spawnchoice';
const PORT = process.env.PW_PORT ?? 4310;
const BASE = `http://localhost:${PORT}/?quality=${process.env.Q ?? 'high'}`;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const want = (k) => !ONLY || ONLY.includes(k);
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function boot({ doc = false, touch = false } = {}) {
  const ctx = touch ? await browser.newContext({ ...devices['Pixel 7 landscape'] }) : await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript((d) => {
    localStorage.setItem('homewater.settings', JSON.stringify({ gore: 'documentary', volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, documentaryView: d }));
  }, doc);
  await page.goto(BASE);
  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  await page.locator('.grid3 button.choice', { hasText: '♀' }).first().click().catch(() => {});
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  return page;
}

/** Jump to the grounds (a female), play, and hold the bear off. */
async function grounds(page, habitat = 'creek') {
  await page.evaluate((h) => {
    const app = window.__hw.app;
    app.world.fish.habitat = h;
    app.debugJump(5);
  }, habitat);
  await page.click('#btn-play');
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.stage.bearTimer = 1e9;
    for (const b of w.live('bear')) b.state = 'patrol';
  });
  await page.waitForTimeout(1500);
}

async function snap(page, name, { hud = true } = {}) {
  await page.evaluate((show) => {
    document.getElementById('hud').style.visibility = show ? '' : 'hidden';
  }, hud);
  await page.waitForTimeout(300);
  writeFileSync(`${OUT}/${name}.png`, await page.screenshot());
  console.log('shot', name);
}

async function camera(page, pos, at) {
  await page.evaluate(
    ([p, a]) => {
      const r = window.__hw.app.renderer;
      r.updateCamera = () => {
        r.camera.position.set(p[0], p[1], p[2]);
        r.camera.lookAt(a[0], a[1], a[2]);
      };
    },
    [pos, at],
  );
  await page.waitForTimeout(500);
}

/** A female who dug at a site, spawned and covered her eggs `ago` seconds back. */
async function covered(page, site, ago) {
  await page.evaluate(
    ([which, a]) => {
      const w = window.__hw.app.world;
      const s = w.stage;
      const g = w.entities.find((e) => e.id === s.sites[which]);
      w.body.pos = { x: g.pos.x, y: g.pos.y + 0.7, z: g.pos.z };
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.spawn('redd', { x: g.pos.x, y: -2.2, z: g.pos.z }, { radius: 1.2, value: 1, state: 'buried' });
      s.site = which;
      s.dig = 1;
      s.quality = g.value;
      s.spawned = true;
      s.spawnedAt = w.stageTime - a - 4;
      s.burial = 1;
      s.buriedAt = w.stageTime - a;
    },
    [site, ago],
  );
}

if (want('sites')) {
  const page = await boot();
  await grounds(page);
  // The play camera at the start, with the two sites named.
  await snap(page, 'redd-choice-start');
  await page.close();
}

if (want('above')) {
  const page = await boot();
  await grounds(page);
  await page.evaluate(() => (window.__hw.app.mode = 'menu'));
  const v = await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage.sites;
    const b = w.entities.find((e) => e.id === s.busy);
    const q = w.entities.find((e) => e.id === s.quiet);
    return [b.pos.x, b.pos.z, q.pos.x, q.pos.z];
  });
  // From downstream and above the bed, both sites in view: the busy one among other redds, the quiet one alone.
  await camera(page, [v[0] - 9, -0.25, -6.5], [(v[0] + v[2]) / 2 + 1, -2.4, (v[1] + v[3]) / 2]);
  await snap(page, 'redd-choice-both', { hud: false });
  await camera(page, [v[0] - 3.5, -0.9, v[1] - 3], [v[0], -2.2, v[1]]);
  await snap(page, 'redd-choice-busy', { hud: false });
  await camera(page, [v[2] - 3.5, -0.9, v[3] - 3], [v[2], -2.2, v[3]]);
  await snap(page, 'redd-choice-quiet', { hud: false });
  await page.close();
}

if (want('beach')) {
  const page = await boot();
  await grounds(page, 'beach');
  await snap(page, 'redd-choice-beach');
  await page.close();
}

if (want('doc')) {
  const page = await boot({ doc: true });
  await grounds(page);
  await snap(page, 'redd-choice-documentary');
  await page.close();
}

if (want('pass') || want('end')) {
  const page = await boot();
  await grounds(page);
  await covered(page, 'busy', 21);
  // Step a moment so the offer comes, then let the caption show.
  await page.evaluate(() => window.__hw.step(10));
  await page.waitForTimeout(1500);
  if (want('pass')) await snap(page, 'season-pass-offer');
  if (want('end')) {
    await page.keyboard.press('KeyR');
    await page.waitForTimeout(2500);
    console.log('after pass', await page.evaluate(() => [window.__hw.app.world.status, window.__hw.app.mode, JSON.stringify(window.__hw.app.world.spawnResult)]));
    await snap(page, 'season-pass-after');
    // Skip the end sequence to the recap.
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Space');
      await page.waitForTimeout(700);
    }
    await snap(page, 'season-pass-recap');
  }
  await page.close();
}

if (want('touch')) {
  const page = await boot({ touch: true });
  await grounds(page);
  await covered(page, 'quiet', 21);
  await page.evaluate(() => window.__hw.step(10));
  await page.waitForTimeout(1500);
  await snap(page, 'season-pass-touch');
  await page.close();
}

await browser.close();
