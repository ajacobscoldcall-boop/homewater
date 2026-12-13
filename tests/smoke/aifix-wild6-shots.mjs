// Screenshots for the sixth Wild playtest's fixes in the home river (docs/aiplay/fixes-wild6.md): a river bear's warning
// with its out-of-reach mark (read twice, a second apart, to show it holding still) and its clock full on the first frame,
// the lip bear's warning just above the falls, the go mark after a swipe that missed, the plunge pool's "bear: wait for
// its swipe" ring with the lip bear's line, the rapids with no headway (mark, chip and the low-fat line), a faint scent
// below the fork, the view's name after V, and the practice ledge's optional step. Not part of the smoke suite.
// Usage: after a build, `npx vite preview --port 4371` (and the build before on 4372), then
//   PW_PORT=4371 PREFIX=aifix-wild6 node tests/smoke/aifix-wild6-shots.mjs docs/gallery
//   PW_PORT=4372 PREFIX=aifix-wild6-before node tests/smoke/aifix-wild6-shots.mjs docs/gallery
// ONLY=<comma list of scene names> runs some. Q=low|medium|high (default low, the playtest's setting).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-wild6';
const Q = process.env.Q ?? 'low';
const PREFIX = process.env.PREFIX ?? 'aifix-wild6';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const BASE = `http://localhost:${process.env.PW_PORT ?? 4371}/?quality=${Q}`;
mkdirSync(OUT, { recursive: true });
const want = (name) => !ONLY || ONLY.has(name);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.addInitScript(() => {
  localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
  localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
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
    ['guide', 'threats', 'hud-captions', 'hud-vitals', 'hud-water', 'hud-view']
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

/** The out-of-reach mark's place on screen (left/top of its marker), or null. */
const escapeAt = () =>
  page.evaluate(() => {
    const el = [...document.querySelectorAll('#threats .threat')].find((e) => /out of reach/i.test(e.textContent ?? ''));
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return `${Math.round(r.left)},${Math.round(r.top)} ${el.textContent.replace(/\s+/g, ' ').trim()}`;
  });

async function jump(i) {
  await page.evaluate((i) => {
    clearInterval(window.__hold);
    window.__hw.app.debugJump(i);
  }, i);
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.waitForTimeout(500);
}

/** The return with one bear left: `pick` chooses it from the river bears (sorted up the river). */
async function river(pick) {
  await jump(4);
  await page.evaluate((pick) => {
    const w = window.__hw.app.world;
    for (const m of w.live('migrant')) m.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    const bears = w.live('bear').filter((b) => b.pos.x > 90 && b.pos.x < 240).sort((a, b) => a.pos.x - b.pos.x);
    const lip = bears.find((b) => b.pos.x > 155 && b.pos.x < 160.5);
    const bear = pick === 'lip' ? lip : pick === 'none' ? null : bears.filter((b) => b !== lip)[0];
    for (const b of w.live('bear')) if (b !== bear) b.alive = false;
    window.__bear = bear;
    // (No Field guide grace for the bear on the lip in these shots.)
    if (w.stage.falls) w.stage.falls.leaps = 5;
  }, pick);
}

/** Hold the fish at a place (x, y, z relative to the home mouth) facing upstream. */
async function holdAt(x, y, dz, keepX = true) {
  await page.evaluate(
    ({ x, y, dz, keepX }) => {
      const w = window.__hw.app.world;
      const at = { x, y, z: w.stage.homeMouth + dz };
      w.body.pos = { ...at };
      w.body.yaw = 0;
      window.__hw.app.renderer.rig.reset();
      clearInterval(window.__hold);
      window.__hold = setInterval(() => {
        if (keepX) w.body.pos.x = at.x;
        w.body.pos.z = at.z;
        w.body.vel = { x: 0, y: 0, z: 0 };
      }, 20);
    },
    { x, y, dz, keepX },
  );
}

// ---------- 1. A river bear warns: its clock full at first, the out-of-reach mark holding still ----------
if (want('escape')) {
  await river('river');
  const bx = await page.evaluate(() => window.__bear.pos.x);
  await holdAt(bx - 3, -1, 2);
  await page.waitForFunction(() => window.__bear.state === 'warn', null, { timeout: 20000 });
  await snap('bear-clock', 'the warning\'s first moment: the clock full');
  // Read twice, half a second apart, as a player would (the mark had crossed the screen in a second).
  const a = await escapeAt();
  await page.waitForTimeout(500);
  const b = await escapeAt();
  console.log('out of reach mark:', a, '->', b);
  await page.evaluate(() => clearInterval(window.__hold));
  await snap('out-of-reach', `mark ${a} then ${b}`);
}

// ---------- 2. Just above the falls' lip, the lip bear warns ----------
if (want('lip')) {
  await river('lip');
  await page.evaluate(() => (window.__hw.app.world.stage.falls.passed = true));
  await holdAt(158.2, -0.6, 0);
  await page.waitForFunction(() => window.__bear?.state === 'warn', null, { timeout: 20000 });
  await page.evaluate(() => clearInterval(window.__hold));
  await page.waitForTimeout(300);
  await snap('lip-escape', 'above the lip: the way out is up or aside, never back over the step');
}

// ---------- 3. The go mark after a swipe that missed ----------
if (want('go')) {
  await river('river');
  const bx = await page.evaluate(() => window.__bear.pos.x);
  await holdAt(bx - 3, -1.5, 0);
  await page.waitForFunction(() => window.__bear.state === 'warn', null, { timeout: 20000 });
  await holdAt(bx - 12, -1.8, 0);
  await page.waitForFunction(() => window.__bear.state === 'rest', null, { timeout: 15000 });
  await page.waitForTimeout(900);
  await snap('go', 'the swipe missed: go now, a short burst past');
  await page.evaluate(() => clearInterval(window.__hold));
}

// ---------- 4. The plunge pool: the lip bear reaches in ----------
if (want('pool')) {
  await river('lip');
  await holdAt(152.5, -4, 0);
  await page.waitForFunction(() => window.__bear?.state === 'warn', null, { timeout: 25000 });
  await page.waitForTimeout(500);
  await snap('pool-wait', 'the lip bear reaches in: the ring counts down to its swipe');
  await page.waitForFunction(() => window.__bear?.state === 'rest', null, { timeout: 15000 });
  await page.waitForTimeout(300);
  await snap('pool-go', 'it has swiped: leap now');
  await page.evaluate(() => clearInterval(window.__hold));
}

// ---------- 5. The rapids, getting nowhere, low on fat ----------
if (want('rapids')) {
  await river('none');
  await page.evaluate(() => (window.__hw.app.world.progress.fat = 0.22));
  await holdAt(141.5, -1.2, -2);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(6000);
  await snap('rapids', 'pushing up the rapids, no headway, fat low');
  await page.keyboard.up('KeyW');
  await page.evaluate(() => clearInterval(window.__hold));
}

// ---------- 6. A faint scent below the fork ----------
if (want('fork')) {
  await river('none');
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.progress.imprint = 0;
    w.fish.z.homing = -3;
    w.stage.falls.passed = true;
  });
  const fork = await page.evaluate(() => window.__hw.returnLayout?.().fork ?? 175);
  await holdAt(fork - 9, -1.2, 0);
  await page.waitForTimeout(6000);
  await snap('fork-faint', 'faint scent below the fork: watch which branch the specks come down');
  await page.evaluate(() => clearInterval(window.__hold));
}

// ---------- 7. V: the view named ----------
if (want('view')) {
  await river('none');
  await holdAt(110, -1.2, 0);
  await page.keyboard.press('KeyV');
  await page.waitForTimeout(400);
  await snap('view-high', 'one press of V');
  await page.keyboard.press('KeyV');
  await page.waitForTimeout(400);
  await snap('view-first', 'two presses: first person, named');
  await page.waitForTimeout(3500);
  await snap('view-first-later', 'first person a few seconds on: still named');
  await page.keyboard.press('KeyV');
  await page.evaluate(() => clearInterval(window.__hold));
}

// ---------- 8. The practice ledge's step: optional ----------
if (want('ledge')) {
  await river('none');
  await holdAt(132, -1, 3);
  for (let i = 0; i < 8; i++) {
    const text = await page.evaluate(() => document.getElementById('guide')?.innerText ?? '');
    if (/ledge/.test(text)) break;
    await page.evaluate((i) => (window.__hw.app.messages.guide.state.index = i), i);
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(800);
  await snap('ledge', 'the practice ledge: optional');
  await page.evaluate(() => clearInterval(window.__hold));
}

await browser.close();
