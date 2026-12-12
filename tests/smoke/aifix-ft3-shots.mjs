// Before-and-after screenshots for the AI first-timer's third playtest fixes (docs/aiplay/fixes-firsttimer3.md): the
// lake's weeds on Low with the "weeds" mark and the "in the weeds: hidden" chip, the first life's teaching char and its
// line, a merganser over the weed shelf (the "deep water" mark at the fry's depth), the second summer's guide step with
// the warm-water note, the smolt pressed against the side channel's bank (the "downstream" mark and the bank chip), a
// bird over the main channel's shallow edge, the estuary seal's lunge, the guide at sea after the first summer, and the
// coast's "home river" mark after the fish has left it. Not part of the smoke suite. Usage: after a build, start
// `npx vite preview --port 4320` (or `--outDir` a saved build on 4321 for the "before" shots), then
//   PW_PORT=4320 PREFIX=after node tests/smoke/aifix-ft3-shots.mjs [outDir]
// ONLY=<comma list of scene names> runs some. Q=low|medium|high (default low, the AI playtest's setting).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-ft3';
const Q = process.env.Q ?? 'low';
const PREFIX = process.env.PREFIX ?? 'after';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const BASE = `http://localhost:${process.env.PW_PORT ?? 4320}/?quality=${Q}`;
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

async function snap(name, info = '') {
  await page.waitForTimeout(300);
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  const hud = await page.evaluate(() =>
    ['hud-water', 'guide', 'threats', 'hud-captions']
      .map((id) => {
        const el = document.getElementById(id);
        return el && !el.hidden && el.innerText ? `${id}: ${el.innerText.replace(/\s+/g, ' ').slice(0, 220)}` : '';
      })
      .filter(Boolean)
      .join(' | '),
  );
  console.log('shot', `${PREFIX}-${name}`, info, '|', hud);
}

async function jump(i) {
  await page.evaluate((i) => {
    clearInterval(window.__hold);
    window.__hw.app.debugJump(i);
  }, i);
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.waitForTimeout(500);
}

/** The fry stage, past the lesson into the first summer's day (or `second`), the char held off. */
async function summer(second = false) {
  await jump(1);
  await page.evaluate((second) => {
    const w = window.__hw.app.world;
    const s = w.stage;
    for (const t of w.live('trout')) t.state = 'patrol';
    s.lessonDone = true;
    s.phaseTime = 999;
    let n = 0;
    while (s.phase !== 'summer' && n++ < 4000) window.__hw.step(1);
    if (second) s.phase = 'second';
  }, second);
  await page.waitForTimeout(300);
}

// ---------- The lake ----------
if (want('weeds')) {
  await summer();
  // A Dolly Varden comes for a fry just out from the weed edge: the "weeds" mark, inside the bed.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const m of w.live('merganser')) m.alive = false;
    const at = { x: -16.5, y: -2.4, z: 6 };
    const c = w.live('trout')[0];
    for (const t of w.live('trout')) if (t !== c) t.alive = false;
    c.pos = { x: -4, y: -3, z: 7 };
    c.state = 'warn';
    c.timer = 99;
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      Object.assign(w.body.pos, at);
      w.body.yaw = Math.PI;
      c.timer = 99;
      c.pos.x = Math.max(c.pos.x, -9);
    }, 20);
  });
  await page.waitForTimeout(2200);
  await snap('weeds-mark', 'a Dolly Varden warns at a fry just out from the weeds');
  await page.evaluate(() => {
    clearInterval(window.__hold);
    const w = window.__hw.app.world;
    const at = { x: -23, y: -2.2, z: 6 };
    const c = w.live('trout')[0];
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      Object.assign(w.body.pos, at);
      w.body.yaw = 0;
      c.pos.x = -15;
      c.state = 'patrol';
    }, 20);
  });
  await page.waitForTimeout(2200);
  await snap('weeds-hidden', 'the fry in the weeds, the char close by');
}

if (want('lesson')) {
  // A first life's teaching char, once the fry is back near the weeds after trying the keys.
  await jump(1);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage;
    s.lessonFedAt = 0;
    s.phaseTime = 31;
    const at = { x: -12, y: -3.5, z: 0 };
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      Object.assign(w.body.pos, at);
      w.body.yaw = 0;
      const c = w.live('trout').find((t) => t.state === 'warn' || t.state === 'chase');
      if (c) {
        c.timer = 99;
        c.state = 'warn';
      }
    }, 20);
  });
  await page.waitForFunction(() => window.__hw.app.world.live('trout').some((t) => t.state === 'warn'), null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await snap('lesson-rings', 'a first life: the teaching char comes, near the weeds');
}

if (want('merganser')) {
  await summer();
  // A merganser over the weed shelf: the "deep water" mark at the fry's own depth, out past the weeds.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const t of w.live('trout')) t.alive = false;
    for (const m of w.live('merganser')) m.alive = false;
    const at = { x: -24, y: -1.4, z: -6 };
    const m = w.spawn('merganser', { x: -26, y: 0, z: -6 }, { radius: 0.6, state: 'warn', timer: 99 });
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      Object.assign(w.body.pos, at);
      w.body.yaw = Math.PI * 0.85;
      m.timer = 99;
    }, 20);
  });
  await page.waitForTimeout(2200);
  await snap('merganser-shelf', 'a merganser over the weed shelf, the fry facing the shore');
}

if (want('second')) {
  await summer(true);
  // The second summer's own guide step, with the warm-water note near the surface.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const t of w.live('trout')) t.alive = false;
    for (const m of w.live('merganser')) m.alive = false;
    w.stage.mergTimer = 1e6;
    // On spring's step, as a fry that stayed is when its second summer begins: it moves on by itself if it can.
    const g = window.__hw.app.messages.guide;
    g.state.index = 7;
    const at = { x: -5, y: -0.6, z: 2 };
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      Object.assign(w.body.pos, at);
      w.body.yaw = 0;
    }, 20);
  });
  await page.waitForTimeout(2500);
  await snap('second-summer', 'the second summer, near the surface by day');
}

// ---------- The smolt run ----------
if (want('bank')) {
  await jump(2);
  // In the side channel against its outer bank where it curves back, facing back up it, W held: the downstream mark and
  // the bank chip.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage;
    s.birdTimer = 1e6;
    s.mergTimer = 1e6;
    s.channel.seen = true;
    s.channel.chosen = 'side';
    for (const e of w.live('trout')) e.alive = false;
    w.body.pos = { x: 173.3, y: -1.4, z: 11.2 };
    w.body.yaw = Math.PI * 0.62;
    window.__hw.app.renderer.rig.reset();
  });
  await page.keyboard.down('w');
  await page.waitForTimeout(4500);
  await snap('smolt-bank', 'in the side channel, pushing into its outer bank, W held');
  await page.keyboard.up('w');
}

if (want('bird')) {
  await jump(2);
  // A bird over the main channel's shallow edge through the split.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage;
    s.mergTimer = 1e6;
    s.channel.seen = true;
    s.channel.chosen = 'main';
    for (const e of w.live('trout')) e.alive = false;
    const at = { x: 140, y: -0.8, z: -7.5 };
    w.body.pos = { ...at };
    w.body.yaw = 0;
    const b = w.spawn('birdShadow', { x: 143, y: 0, z: -7.5 }, { radius: w.p.get('smolt.birdStrikeRadius'), state: 'warn', timer: 99 });
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      w.body.pos.z = at.z;
      w.body.pos.y = at.y;
      b.timer = 99;
      b.pos.x = w.body.pos.x + 3;
    }, 20);
  });
  await page.waitForTimeout(2200);
  await snap('smolt-bird-edge', 'a bird over the main channel, the smolt by its shallow edge');
}

if (want('seal')) {
  await jump(2);
  // The estuary: a seal's lunge from out of sight.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage;
    s.birdTimer = 1e6;
    s.mergTimer = 1e6;
    s.sealTimer = 1e6;
    s.salt.ready = 0.9;
    const at = { x: 290, y: -2.5, z: 0 };
    w.body.pos = { ...at };
    w.body.yaw = Math.PI / 2;
    const sl = w.spawn('seal', { x: 316, y: -5.5, z: 3 }, { radius: 1.2, state: 'lunge', timer: 99 });
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      Object.assign(w.body.pos, at);
      sl.state = 'lunge';
      sl.timer = 99;
      sl.pos = { x: 312, y: -5, z: 2.5 };
      sl.vel = { x: -15, y: 0, z: -1 };
    }, 20);
  });
  await page.waitForTimeout(2200);
  await snap('estuary-seal-lunge', 'the estuary: a seal lunging from 22 u off');
}

// ---------- The ocean ----------
if (want('ocean')) {
  await jump(3);
  // The first autumn, nothing eaten: the guide past "Feed 0 / 5".
  await page.evaluate(() => {
    const g = window.__hw.app.messages.guide;
    g.state.counts['ocean.shelf'] = 1;
  });
  await page.waitForTimeout(2500);
  await snap('ocean-guide', 'at sea, the first season over with nothing eaten');
}

// ---------- The return ----------
if (want('coast')) {
  await jump(4);
  // Up the home river and back out at the coast, along it: the "home river" mark and the line.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage;
    for (const b of w.live('bear')) b.alive = false;
    for (const m of w.live('migrant')) m.alive = false;
    const hm = s.homeMouth;
    w.body.pos = { x: 93, y: -1.5, z: hm };
    window.__hw.step(2);
    const at = { x: 84, y: -1.6, z: hm + 18 };
    w.body.pos = { ...at };
    w.body.yaw = Math.PI / 2;
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      w.body.pos.x = at.x;
      w.body.pos.z = at.z;
    }, 20);
  });
  await page.waitForTimeout(3000);
  await snap('coast-home', 'out of the home river again, along the coast');
}

await browser.close();
