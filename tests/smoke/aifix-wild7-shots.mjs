// Screenshots of the AI Wild playtest 7 fixes on the spawning grounds (docs/aiplay/fixes-wild7.md). Not part of the
// smoke suite.
// Usage: start `npx vite preview --port 4371 --strictPort` after a build, then
//   PW_PORT=4371 node tests/smoke/aifix-wild7-shots.mjs [outDir]
// ONLY=clock,end,pass runs just those. Q=low|medium|high (default low). PREFIX names the files (default aifix-wild7).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-wild7';
const PORT = process.env.PW_PORT ?? 4371;
const BASE = `http://localhost:${PORT}/?quality=${process.env.Q ?? 'low'}`;
const PREFIX = process.env.PREFIX ?? 'aifix-wild7';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const want = (k) => !ONLY || ONLY.includes(k);
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function boot({ touch = false } = {}) {
  const ctx = touch ? await browser.newContext({ ...devices['Pixel 7 landscape'] }) : await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('homewater.settings', JSON.stringify({ gore: 'documentary', volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
    Element.prototype.requestPointerLock = () => Promise.resolve();
    // The post-spawn sequence plays at its own pace (not the tests' fast one), so its first card can be seen.
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
  });
  await page.goto(BASE);
  await page.click('#btn-new');
  await page.click('text=Wild');
  await page.locator('[aria-labelledby="setup-sex"] button.choice').nth(0).click();
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.evaluate(() => window.__hw.app.debugJump(5));
  await page.click('#btn-play');
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.stage.bearTimer = 1e9;
    for (const b of w.live('bear')) b.state = 'patrol';
  });
  await page.waitForTimeout(1200);
  return page;
}

/** She dug at the quiet site, spawned and covered her eggs `ago` seconds back. */
async function covered(page, ago) {
  await page.evaluate((a) => {
    const w = window.__hw.app.world;
    const s = w.stage;
    const g = w.entities.find((e) => e.id === s.sites.quiet);
    w.body.pos = { x: g.pos.x, y: g.pos.y + 0.7, z: g.pos.z };
    w.body.vel = { x: 0, y: 0, z: 0 };
    w.spawn('redd', { x: g.pos.x, y: -2.2, z: g.pos.z }, { radius: 1.2, value: 1, state: 'buried' });
    s.site = 'quiet';
    s.dig = 1;
    s.quality = g.value;
    s.spawned = true;
    s.spawnedAt = w.stageTime - a - 4;
    s.burial = 1;
    s.buriedAt = w.stageTime - a;
  }, ago);
}

/** The bear goes for her: walks the bank `walk` s, then warns. */
async function bearAtHer(page, walk) {
  await page.evaluate((t) => {
    const w = window.__hw.app.world;
    w.stage.bearTimer = 1e9;
    const bear = w.live('bear')[0];
    bear.state = 'stalk';
    bear.value = 0;
    bear.timer = t;
  }, walk);
}

async function snap(page, name) {
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  console.log('shot', name);
}

if (want('clock')) {
  const page = await boot();
  await covered(page, 5);
  // A rival is on its way to her redd and its line is up, as in the playtest.
  await page.evaluate(() => window.__hw.app.messages.caption('spawn.rivalFemale'));
  await page.waitForTimeout(1200);
  await bearAtHer(page, 0.2);
  // About a third of the way through the warning: the pie on her, the bear line in the caption box.
  await page.waitForFunction(() => {
    const b = window.__hw.app.world.live('bear')[0];
    return b.state === 'warn' && b.timer < 1.25;
  });
  console.log('caption', await page.evaluate(() => [...document.querySelectorAll('#hud-captions .caption:not(.fade)')].map((c) => c.getAttribute('data-caption-id'))));
  await snap(page, 'bear-clock');
  await page.close();
}

if (want('end')) {
  const page = await boot();
  await covered(page, 5);
  await bearAtHer(page, 0.2);
  await page.waitForFunction(() => window.__hw.app.world.status === 'lifeComplete', null, { timeout: 15000 });
  await page.waitForSelector('.end-card [data-caption-id="end.bearFemale"]', { state: 'attached' });
  await page.waitForTimeout(2200);
  await snap(page, 'bear-end-card');
  for (let i = 0; i < 8 && !(await page.locator('#recap-outcome').isVisible()); i++) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(800);
  }
  await page.waitForSelector('#recap-outcome');
  await page.waitForTimeout(800);
  await snap(page, 'bear-recap');
  await page.close();
}

if (want('pass')) {
  const page = await boot({ touch: true });
  await covered(page, 40);
  // A bear walking the bank toward her: no Pass button.
  await bearAtHer(page, 30);
  await page.evaluate(() => window.__hw.step(10));
  await page.waitForTimeout(1200);
  console.log('pass button while stalked', await page.locator('[data-control="pass"]').isVisible());
  await snap(page, 'pass-stalked');
  // The bear turns away: the Pass button comes.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const b = w.live('bear')[0];
    b.state = 'rest';
    b.timer = 30;
  });
  await page.waitForTimeout(1200);
  console.log('pass button after', await page.locator('[data-control="pass"]').isVisible());
  await snap(page, 'pass-clear');
  await page.close();
}

await browser.close();
