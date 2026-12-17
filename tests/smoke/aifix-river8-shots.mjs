// Screenshots for the home-river fixes after the AI playtests of round eight (docs/aiplay/fixes-river8.md): a bear's
// line that says what its out-of-reach mark shows (swim to it), the line and chip when the fish is already out of
// reach (hold your place), the lip bear warning at the top of the rapids (the river bear's line there, not "drop deep
// into the pool"), how far up the rapids, a lure's line below the fork ("Dive and pass under it") and at low fat, and a
// hook's line replacing a bear's. Not part of the smoke suite.
// Usage: after a build, `npx vite preview --port 4660` (and the build before on 4661), then
//   PW_PORT=4660 PREFIX=aifix-river8 node tests/smoke/aifix-river8-shots.mjs docs/gallery
//   PW_PORT=4661 PREFIX=aifix-river8-before node tests/smoke/aifix-river8-shots.mjs docs/gallery
// ONLY=<comma list of scene names> runs some. Q=low|medium|high (default medium, the playtests' setting).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-river8';
const Q = process.env.Q ?? 'medium';
const PREFIX = process.env.PREFIX ?? 'aifix-river8';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const BASE = `http://localhost:${process.env.PW_PORT ?? 4660}/?quality=${Q}`;
mkdirSync(OUT, { recursive: true });
const want = (name) => !ONLY || ONLY.has(name);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.addInitScript(() => {
  localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
  localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, guidance: false }));
  localStorage.setItem('homewater.setup', JSON.stringify({ difficulty: 'wild' }));
  Element.prototype.requestPointerLock = function () {};
  let s = 12345;
  Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
});
await page.goto(BASE);
await page.click('#btn-new');
await page.click('[data-preset="quick"]');
await page.click('#btn-setup-next');
await page.click('#btn-accept-name');
if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
await page.waitForFunction(() => window.__hw.app.world, null, { timeout: 60000 });

const hudText = () =>
  page.evaluate(() =>
    ['threats', 'hud-captions', 'hud-water', 'hud-vitals']
      .map((id) => {
        const el = document.getElementById(id);
        return el && !el.hidden && el.innerText ? `${id}: ${el.innerText.replace(/\s+/g, ' ').slice(0, 260)}` : '';
      })
      .filter(Boolean)
      .join(' | '),
  );

async function snap(name, info = '') {
  await page.waitForTimeout(250);
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  console.log('shot', `${PREFIX}-${name}`, info, '|', await hudText());
}

async function jump(i) {
  await page.evaluate((i) => {
    clearInterval(window.__hold);
    window.__hw.app.debugJump(i);
  }, i);
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.waitForTimeout(500);
}

/** The return with one bear left ('river': the first river bear; 'lip': the bear on the falls' lip; 'none'), no migrants. */
async function river(pick, lures = false) {
  await jump(4);
  await page.evaluate(
    ({ pick, lures }) => {
      const w = window.__hw.app.world;
      for (const m of w.live('migrant')) m.alive = false;
      if (!lures) for (const l of w.live('lure')) l.alive = false;
      const bears = w.live('bear').filter((b) => b.pos.x > 90 && b.pos.x < 240).sort((a, b) => a.pos.x - b.pos.x);
      const lip = bears.find((b) => b.pos.x > 155 && b.pos.x < 160.5);
      const bear = pick === 'lip' ? lip : pick === 'none' ? null : bears.filter((b) => b !== lip)[0];
      for (const b of w.live('bear')) if (b !== bear) b.alive = false;
      window.__bear = bear;
      if (w.stage.falls) w.stage.falls.leaps = 5;
    },
    { pick, lures },
  );
}

/** Hold the fish at a place (x, y, z across from the home mouth) facing upstream, until released. */
async function holdAt(x, y, dz) {
  await page.evaluate(
    ({ x, y, dz }) => {
      const w = window.__hw.app.world;
      const at = { x, y: typeof y === 'number' ? y : w.arena.floor(x, w.stage.homeMouth + dz) + 0.5, z: w.stage.homeMouth + dz };
      w.body.pos = { ...at };
      w.body.yaw = 0;
      window.__hw.app.renderer.rig.reset();
      clearInterval(window.__hold);
      window.__hold = setInterval(() => {
        w.body.pos = { ...at };
        w.body.vel = { x: 0, y: 0, z: 0 };
      }, 16);
    },
    { x, y, dz },
  );
}
const release = () => page.evaluate(() => clearInterval(window.__hold));

// ---------- 1. Against the bank: the line says swim to the mark (it said "let go and drift back") ----------
if (want('swim')) {
  await river('river');
  const { bx, side } = await page.evaluate(() => ({ bx: window.__bear.pos.x, side: Math.sign(window.__bear.pos.z - window.__hw.app.world.stage.homeMouth) }));
  await holdAt(bx - 3, -0.9, side * 5.6);
  await page.waitForFunction(() => window.__bear.state === 'warn', null, { timeout: 20000 });
  await page.waitForTimeout(400);
  await snap('swim', 'by the bank, the mark mid-river: the line says swim to it');
  await release();
}

// ---------- 2. Already out of reach: hold your place (it said "(marked)" with nothing marked) ----------
if (want('clear')) {
  // Swimming up the middle (W held) when it warns: its swipe lands ahead, where the fish was going, out of reach of where
  // it is; then ease off (S) as the line says. (A few tries, the first that is out of reach.)
  let found = false;
  for (let i = 0; i < 16 && !found; i++) {
    await river('river');
    const bx = await page.evaluate(() => window.__bear.pos.x);
    await page.evaluate(
      ({ x, i }) => {
        const w = window.__hw.app.world;
        w.body.pos = { x, y: -1.2 - 0.4 * (i % 4), z: w.stage.homeMouth + ((i % 3) - 1) * 2.5 };
        w.body.yaw = 0;
        window.__hw.app.renderer.rig.reset();
      },
      { x: bx - 14, i },
    );
    await page.keyboard.down('KeyW');
    if (i % 2) await page.keyboard.down('ShiftLeft');
    await page.waitForFunction(() => window.__bear.state === 'warn', null, { timeout: 20000 });
    await page.keyboard.up('ShiftLeft');
    await page.keyboard.up('KeyW');
    await page.keyboard.down('KeyS');
    await page.waitForTimeout(500);
    // Out of reach when it warned: no out-of-reach mark (before this round its line still said "(marked)").
    found = await page.evaluate(() => window.__bear.state === 'warn' && !/out of reach/i.test(document.getElementById('threats')?.innerText ?? '') && /bear/i.test(document.getElementById('hud-captions')?.innerText ?? '') && !/swim out of its reach/i.test(document.getElementById('hud-captions')?.innerText ?? ''));
    if (found) await snap('clear', 'swimming up when it warned: out of its reach, hold your place');
    await page.keyboard.up('KeyS');
  }
  if (!found) console.log('clear: not found');
}

// ---------- 3. The lip bear at the top of the rapids ----------
if (want('liprapids')) {
  await river('lip');
  await holdAt(145.8, -1.4, 1.5);
  await page.waitForFunction(() => window.__bear.state === 'warn', null, { timeout: 20000 });
  await page.waitForTimeout(500);
  await snap('lip-rapids', 'the lip bear warns at the top of the rapids');
  await release();
}

// ---------- 4. Up the rapids: how far ----------
if (want('rapids')) {
  await river('none');
  await holdAt(141.5, -1.4, -2);
  await page.waitForTimeout(800);
  await snap('rapids', 'how far up the rapids');
  await release();
}

// ---------- 5. The lure below the fork: its own line ----------
if (want('lure')) {
  await river('none', true);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.stage.falls.passed = true;
    const lures = w.live('lure').sort((a, b) => a.pos.x - b.pos.x);
    lures[0].alive = false;
  });
  // Something said first, so the line below the fork is not the stage's first (before: it was said once a stage).
  await page.evaluate(() => window.__hw.app.world.emitOnce('caption', 'return.angler'));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__hw.app.world.drainEvents?.());
  await holdAt(157.5 + 2.2, -1.2, 0.5);
  await page.waitForTimeout(1600);
  await snap('lure', 'over the falls, the lure in the pool below the fork');
  await release();
}

// ---------- 6. A lure at low fat ----------
if (want('lowlure')) {
  await river('none', true);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.progress.fat = 0.12;
    const lures = w.live('lure').sort((a, b) => a.pos.x - b.pos.x);
    lures[1].alive = false;
  });
  await holdAt(122, -1.2, 0.5);
  await page.waitForTimeout(1600);
  await snap('lure-lowfat', 'a lure ahead at 12% fat');
  await release();
}

// ---------- 7. Hooked while a bear's line is up ----------
if (want('hooked')) {
  await river('river', true);
  const bx = await page.evaluate(() => window.__bear.pos.x);
  await holdAt(bx - 3, -1.0, 0);
  await page.waitForFunction(() => window.__bear.state === 'warn', null, { timeout: 20000 });
  // (The bear held back from its swipe for the shot.)
  await page.evaluate(() => (window.__bear.timer = 30));
  await page.waitForTimeout(1200);
  await snap('hooked-before', 'a bear\'s line up');
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const lure = w.live('lure').sort((a, b) => a.pos.x - b.pos.x)[0];
    lure.state = 'swing';
    lure.home = { x: w.body.pos.x + 2, y: w.body.pos.y, z: w.body.pos.z };
    lure.value = Math.PI / 2;
  });
  await page.waitForFunction(() => window.__hw.app.world.live('lure').some((l) => l.state === 'hooked'), null, { timeout: 8000 }).catch(() => console.log('not hooked'));
  await page.waitForTimeout(500);
  await snap('hooked', 'hooked while the bear\'s line was up: the hook\'s line');
  await release();
}

await browser.close();
