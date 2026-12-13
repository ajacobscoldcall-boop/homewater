// Before-and-after screenshots for the AI first-timer's fourth playtest fixes (docs/aiplay/fixes-firsttimer4.md): a
// home-river bear above the falls that has just swiped and missed (the "go now · past the bear" mark and its line), a
// smolt nose-on to a bank (the chip names the key, the way on is marked), a return fish stuck against the home river's
// bank, the estuary once the salt ring has filled (the way to the open sea), a Dolly Varden hunting a fry in the deep by
// day (its mark and the chip), the lesson's char between the camera and the fry (faded), "Over the falls!" after a miss
// line, and a fish at the thin patch at sea (the nearest bite marked, and the bites counted). Not part of the smoke suite.
// Usage: after a build, start `npx vite preview --port 4330` (or `--outDir` a saved build on 4332 for "before"), then
//   PW_PORT=4330 PREFIX=after node tests/smoke/aifix-ft4-shots.mjs [outDir]
// ONLY=<comma list of scene names> runs some. Q=low|medium|high (default low, the AI playtest's setting).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-ft4';
const Q = process.env.Q ?? 'low';
const PREFIX = process.env.PREFIX ?? 'after';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const BASE = `http://localhost:${process.env.PW_PORT ?? 4330}/?quality=${Q}`;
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

// ---------- 1. A home-river bear above the falls ----------
if (want('bear')) {
  await jump(4);
  // The fish waits below the first bear above the falls, out of its reach; the bear warns and swipes at where the fish
  // was, and misses.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage;
    for (const m of w.live('migrant')) m.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    const bear = w.live('bear').filter((b) => b.pos.x > 160).sort((a, b) => a.pos.x - b.pos.x)[0];
    for (const b of w.live('bear')) if (b !== bear) b.alive = false;
    const zc = bear.pos.x > 175 ? s.homeMouth + s.homeSide * 3 : s.homeMouth;
    const at = { x: bear.pos.x - 8, y: -1.6, z: zc };
    w.body.pos = { ...at };
    w.body.yaw = 0;
    window.__hw.app.renderer.rig.reset();
    window.__bear = bear;
    window.__hold = setInterval(() => {
      w.body.pos.x = at.x;
      w.body.pos.z = at.z;
      w.body.yaw = 0;
    }, 20);
  });
  await page.waitForFunction(() => window.__bear.state === 'warn', null, { timeout: 15000 });
  await page.evaluate(() => (window.__bear.home = { x: window.__bear.pos.x - 2, y: 0, z: window.__hw.app.world.body.pos.z + 3 }));
  await page.waitForTimeout(700);
  await snap('bear-warn', 'the bear warns; the fish waits below, out of its reach');
  await page.waitForFunction(() => window.__bear.state === 'rest', null, { timeout: 15000 });
  await page.waitForTimeout(900);
  await snap('bear-go', 'it has swiped and missed: the go window');
}

// ---------- 2. Against a bank ----------
if (want('bank')) {
  await jump(2);
  // Nose-on into the right bank of the river (no split here), W held.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage;
    s.birdTimer = 1e6;
    s.mergTimer = 1e6;
    s.sealTimer = 1e6;
    for (const e of w.live('trout')) e.alive = false;
    w.body.pos = { x: 60, y: -1.2, z: -(w.arena.max.z - 1.5) };
    w.body.yaw = -1.25;
    window.__hw.app.renderer.rig.reset();
  });
  await page.keyboard.down('w');
  await page.waitForTimeout(3500);
  await snap('smolt-bank', 'pushing into the bank, W held');
  await page.keyboard.up('w');
}

if (want('stuck')) {
  await jump(4);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage;
    for (const b of w.live('bear')) b.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    for (const m of w.live('migrant')) m.alive = false;
    w.body.pos = { x: 104, y: -1.2, z: s.homeMouth - s.riverHalf + 0.9 };
    w.body.yaw = -1.3;
    window.__hw.app.renderer.rig.reset();
  });
  await page.keyboard.down('w');
  await page.waitForTimeout(4500);
  await snap('return-stuck', 'nose into the home river\'s bank, W held');
  await page.keyboard.up('w');
}

// ---------- 3. The estuary, ready ----------
if (want('estuary')) {
  await jump(2);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage;
    s.birdTimer = 1e6;
    s.mergTimer = 1e6;
    s.sealTimer = 1e6;
    for (const e of w.live('trout')) e.alive = false;
    const at = { x: 285, y: -1.6, z: 0 };
    w.body.pos = { ...at };
    w.body.yaw = Math.PI * 0.35;
    s.salt.ready = 0.99;
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      Object.assign(w.body.pos, at);
      s.birdTimer = 1e6;
      s.sealTimer = 1e6;
      for (const e of w.entities) if (e.kind === 'gull' || e.kind === 'seal' || e.kind === 'birdShadow') e.alive = false;
    }, 20);
  });
  await page.waitForTimeout(3500);
  await snap('estuary-ready', 'in the estuary, the salt ring just filled');
}

// ---------- 5. The lake: a char in the deep, and the lesson's char at the lens ----------
async function summer() {
  await jump(1);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage;
    for (const t of w.live('trout')) t.state = 'patrol';
    s.lessonDone = true;
    s.phaseTime = 999;
    let n = 0;
    while (s.phase !== 'summer' && n++ < 4000) window.__hw.step(1);
  });
  await page.waitForTimeout(300);
}

if (want('deepchar')) {
  await summer();
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const m of w.live('merganser')) m.alive = false;
    const c = w.live('trout')[0];
    for (const t of w.live('trout')) if (t !== c) t.alive = false;
    const at = { x: 8, y: -6.5, z: 0 };
    w.body.pos = { ...at };
    w.body.yaw = 0;
    c.pos = { x: 4, y: -6.5, z: -4 };
    c.state = 'warn';
    c.timer = 99;
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      Object.assign(w.body.pos, at);
      w.body.yaw = 0;
      c.state = 'warn';
      c.timer = 99;
    }, 20);
  });
  await page.waitForTimeout(2500);
  await snap('deep-char', 'by day in the deep, a Dolly Varden begins to hunt the fry');
}

if (want('lens')) {
  await jump(1);
  // The lesson's char right between the camera and the fry.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const c = w.live('trout')[0];
    for (const t of w.live('trout')) if (t !== c) t.alive = false;
    for (const m of w.live('merganser')) m.alive = false;
    const at = { x: -12, y: -2.5, z: 2 };
    w.body.pos = { ...at };
    w.body.yaw = Math.PI;
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      Object.assign(w.body.pos, at);
      w.body.yaw = Math.PI;
      const cam = window.__hw.app.renderer.camera.position;
      const k = 0.2;
      c.pos = { x: at.x + (cam.x - at.x) * k, y: at.y + (cam.y - at.y) * k, z: at.z + (cam.z - at.z) * k };
      c.yaw = Math.atan2(cam.z - at.z, cam.x - at.x) + Math.PI / 2;
      c.state = 'patrol';
      c.timer = 99;
    }, 20);
  });
  await page.waitForTimeout(2500);
  await snap('lesson-char-lens', 'the char between the camera and the fry');
}

// ---------- 6. Over the falls ----------
if (want('falls')) {
  await jump(4);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const b of w.live('bear')) b.alive = false;
    for (const m of w.live('migrant')) m.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    w.body.pos = { x: 160, y: -1.5, z: w.stage.homeMouth };
    w.body.yaw = 0;
    window.__hw.app.renderer.rig.reset();
    const msg = window.__hw.app.messages;
    msg.caption('return.leapMiss.slow');
    setTimeout(() => msg.caption('return.lipBear'), 600);
    setTimeout(() => msg.caption('return.firstLeap'), 1500);
  });
  await page.waitForTimeout(1700);
  await snap('falls-over', '"Too slow", the lip bear\'s line, then over the falls');
}

// ---------- 7. Food at sea ----------
if (want('sea')) {
  await jump(3);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const e of w.entities) if (['seal', 'orca', 'shark'].includes(e.kind)) e.alive = false;
    let n = 0;
    while (w.stage.phase !== 'season' && n++ < 2000) window.__hw.step(1);
  });
  await page.waitForTimeout(500);
  // At the thin patch's middle, where the playtest's fish waited, past the marks' first seconds.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage;
    const pa = s.patches.length > 1 ? s.patches.slice().sort((a, b) => a.budget - b.budget)[0] : s.patches[0];
    window.__pa = pa;
    // Just outside the ring the food circles in (it circles 2.5-6 u out), where a fish waiting at the patch ate little.
    window.__hold = setInterval(() => {
      for (const e of w.entities) if (['seal', 'orca', 'shark'].includes(e.kind)) e.alive = false;
      w.body.pos = { x: pa.center.x - 8, y: pa.center.y, z: pa.center.z };
      w.body.yaw = 0;
    }, 20);
    window.__hw.app.renderer.rig.reset();
  });
  await page.waitForTimeout(9000);
  await snap('sea-food', 'at the thin patch, nothing eaten for a while');
  // A bite.
  await page.evaluate(() => {
    clearInterval(window.__hold);
    const w = window.__hw.app.world;
    const h = w.live('herring').find((e) => e.home === window.__pa.center) ?? w.live('herring')[0];
    h.pos = { ...w.body.pos };
  });
  await page.waitForTimeout(700);
  await snap('sea-fed', 'just after a bite');
}

await browser.close();
