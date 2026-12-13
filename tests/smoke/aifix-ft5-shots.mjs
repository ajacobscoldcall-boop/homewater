// Before-and-after screenshots for the AI first-timer's fifth playtest fixes (docs/aiplay/fixes-firsttimer5.md) and the
// Wild round-five items handed to the same session: the lake's home bear warning and then resting after a swipe that
// missed (out-of-reach and go marks), the lake's HOME mark the moment the colours are on, the Field guide's falls step,
// the stuck chip beside the upstream mark, the estuary with gulls overhead once the salt ring has filled, then without
// them, a smolt turned back up the estuary, a salmon shark's warning at sea, E held at the rim of a redd site, and a fry
// deep in the weeds. Not part of the smoke suite.
// Usage: after a build, start `npx vite preview --port 4371` (and a saved build of the commit before on 4372), then
//   PW_PORT=4371 PREFIX=after node tests/smoke/aifix-ft5-shots.mjs [outDir]
// ONLY=<comma list of scene names> runs some. Q=low|medium|high (default low, the AI playtest's setting).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-ft5';
const Q = process.env.Q ?? 'low';
const PREFIX = process.env.PREFIX ?? 'after';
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

async function snap(name, info = '') {
  await page.waitForTimeout(300);
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  const hud = await page.evaluate(() =>
    ['guide', 'threats', 'hud-captions', 'hud-rings', 'hud-vitals', 'hud-chip', 'hud-water']
      .map((id) => {
        const el = document.getElementById(id);
        return el && !el.hidden && el.innerText ? `${id}: ${el.innerText.replace(/\s+/g, ' ').slice(0, 260)}` : '';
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

/** The return, at the lake with the colours on, only the home site's bear left. */
async function lake() {
  await jump(4);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const L = w.stage.lake;
    L.entered = true;
    L.ripe = 1;
    const lay = L.layout;
    const home = lay.sites[lay.home];
    for (const m of w.live('migrant')) m.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    const lakeBears = w.live('bear').filter((b) => b.pos.x > lay.start);
    const bear = lakeBears.sort((a, b) => Math.hypot(a.pos.x - home.x, a.pos.z - home.z) - Math.hypot(b.pos.x - home.x, b.pos.z - home.z))[0];
    for (const b of w.live('bear')) if (b !== bear) b.alive = false;
    window.__bear = bear;
    window.__home = home;
    window.__lay = lay;
  });
}

// ---------- 1. The lake's home bear: warn, then the swipe that missed ----------
if (want('lakebear')) {
  await lake();
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const home = window.__home;
    const lay = window.__lay;
    // Off the home stream's mouth, in the shallows the bear watches.
    const at = home.kind === 'inflow' ? { x: lay.end - 5, y: -1.4, z: home.z } : { x: home.x, y: -1.4, z: home.z - home.side * 3 };
    w.body.pos = { ...at };
    w.body.yaw = home.kind === 'inflow' ? 0 : Math.atan2(home.side, 0);
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      w.body.pos.x = at.x;
      w.body.pos.z = at.z;
      w.body.vel = { x: 0, y: 0, z: 0 };
    }, 20);
  });
  await page.waitForFunction(() => window.__bear.state === 'warn', null, { timeout: 20000 });
  // It aims where the fish was: drop back out of its reach.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    clearInterval(window.__hold);
    const at = { x: w.body.pos.x - 6, y: -1.6, z: w.body.pos.z };
    window.__hold = setInterval(() => {
      w.body.pos.x = at.x;
      w.body.pos.z = at.z;
      w.body.vel = { x: 0, y: 0, z: 0 };
    }, 20);
  });
  await page.waitForTimeout(400);
  await snap('lake-bear-warn', 'the lake bear warns at the home stream mouth');
  await page.waitForFunction(() => window.__bear.state === 'rest', null, { timeout: 15000 });
  await page.waitForTimeout(900);
  await snap('lake-bear-go', 'it has swiped and missed: the go time');
  await page.evaluate(() => clearInterval(window.__hold));
}

// ---------- 2. The lake's HOME mark, the moment the colours are on ----------
if (want('lakehome')) {
  await lake();
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const L = w.stage.lake;
    const lay = window.__lay;
    for (const b of w.live('bear')) b.alive = false;
    L.lost = 0;
    // Out in the lake on the home water, facing away from home (the playtest saw no specks and no mark).
    const at = { x: lay.start + 45, y: -3, z: 0 };
    w.body.pos = { ...at };
    w.body.yaw = Math.PI * 0.75;
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      w.body.pos.x = at.x;
      w.body.pos.z = at.z;
      w.body.yaw = Math.PI * 0.75;
      L.lost = 0;
    }, 20);
  });
  await page.waitForTimeout(1500);
  await snap('lake-home', 'colours on, facing away from home');
  await page.evaluate(() => clearInterval(window.__hold));
}

// ---------- 3. The falls: the Field guide's step and the pool's mark ----------
if (want('falls')) {
  await jump(4);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage;
    for (const b of w.live('bear')) b.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    for (const m of w.live('migrant')) m.alive = false;
    // The plunge pool starts at x 149 (falls.ts POOL_START): just below it, facing the falls.
    const at = { x: 148, y: -1, z: s.homeMouth };
    w.body.pos = { ...at };
    w.body.yaw = 0;
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      w.body.pos.x = at.x;
      w.body.pos.z = at.z;
      w.body.yaw = 0;
    }, 20);
  });
  // The Field guide on its falls step (the shot jumps here; the steps before it are the coast's).
  for (let i = 0; i < 8; i++) {
    const text = await page.evaluate(() => document.getElementById('guide')?.innerText ?? '');
    if (/Over the falls/.test(text)) break;
    await page.evaluate((i) => (window.__hw.app.messages.guide.state.index = i), i);
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(1500);
  await snap('falls', 'below the plunge pool, the falls ahead');
  await page.evaluate(() => clearInterval(window.__hold));
}

// ---------- 4. Stuck against the bank, the upstream mark beside the chip ----------
if (want('stuck')) {
  await jump(4);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage;
    for (const b of w.live('bear')) b.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    for (const m of w.live('migrant')) m.alive = false;
    // Nose into the bank, square on, a little back the way it came (the playtest's T1779 case).
    const at = { x: 118, z: s.homeMouth + 6.2 };
    w.body.pos = { x: at.x, y: -1.2, z: at.z };
    w.body.yaw = 1.75;
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      w.body.pos.x = at.x;
      w.body.pos.z = at.z;
      w.body.yaw = 1.75;
      w.body.vel = { x: 0, y: 0, z: 0 };
    }, 20);
  });
  await page.keyboard.down('w');
  await page.waitForTimeout(4500);
  await snap('stuck', 'nose into the home river\'s bank facing a little back the way it came, W held');
  await page.keyboard.up('w');
  await page.evaluate(() => clearInterval(window.__hold));
}

// ---------- 5. The estuary, ready, with gulls overhead; then without ----------
async function estuary(gull) {
  await jump(2);
  await page.evaluate((gull) => {
    const w = window.__hw.app.world;
    const s = w.stage;
    s.mergTimer = 1e6;
    s.sealTimer = 1e6;
    for (const e of w.entities) if (['seal', 'trout', 'merganser', 'birdShadow'].includes(e.kind)) e.alive = false;
    const at = { x: w.p.get('smolt.estuaryStart') + 30, y: -1.5, z: 0 };
    w.body.pos = { ...at };
    w.body.yaw = 0;
    s.salt.ready = 0.89;
    window.__hw.app.renderer.rig.reset();
    if (gull) window.__gull = w.spawn('birdShadow', { x: at.x + 2, y: 0, z: 1 }, { state: 'warn', timer: 99 });
    window.__hold = setInterval(() => {
      w.body.pos.x = at.x;
      w.body.pos.z = at.z;
      if (window.__gull) window.__gull.timer = 99;
      s.birdTimer = 1e6;
      s.salt.ready = Math.max(s.salt.ready, 0.95);
    }, 20);
  }, gull);
  await page.waitForTimeout(2500);
}
if (want('estuary')) {
  await estuary(true);
  await snap('estuary-gulls', 'salt ring full, a gull overhead');
  await page.evaluate(() => {
    window.__gull.alive = false;
    window.__gull = null;
  });
  await page.waitForTimeout(1800);
  await snap('estuary-ready', 'the gull gone');
  await page.evaluate(() => clearInterval(window.__hold));
}
if (want('turned')) {
  await estuary(false);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    clearInterval(window.__hold);
    const at = { ...w.body.pos };
    window.__hold = setInterval(() => {
      w.body.pos.x = at.x;
      w.body.pos.z = at.z;
      w.body.yaw = Math.PI + 0.3 * Math.sin(performance.now() / 300);
    }, 20);
  });
  await page.waitForTimeout(1200);
  await snap('estuary-turned', 'ready, facing back up the estuary, wobbling');
  await page.waitForTimeout(700);
  await snap('estuary-turned-2', 'a moment later');
  await page.evaluate(() => clearInterval(window.__hold));
}

// ---------- 6. A salmon shark at sea ----------
if (want('shark')) {
  await jump(3);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const e of w.entities) if (['seal', 'orca', 'shark'].includes(e.kind)) e.alive = false;
    let n = 0;
    while (w.stage.phase !== 'season' && n++ < 2000) window.__hw.step(1);
    const f = w.body.pos;
    const a = w.body.yaw + Math.PI * 0.85;
    window.__shark = w.spawn('shark', { x: f.x + Math.cos(a) * 25, y: Math.max(-28, f.y - 8), z: f.z + Math.sin(a) * 25 }, { radius: 1.5, state: 'warn', timer: 99 });
    window.__hw.app.renderer.rig.reset();
    const at = { ...f };
    const yaw = w.body.yaw;
    window.__hold = setInterval(() => {
      w.body.pos.x = at.x;
      w.body.pos.z = at.z;
      w.body.yaw = yaw;
      window.__shark.timer = 99;
    }, 20);
  });
  await page.waitForTimeout(1500);
  await snap('shark', 'a salmon shark warns, behind and to one side');
  await page.evaluate(() => {
    clearInterval(window.__hold);
    window.__shark.alive = false;
  });
}

// ---------- 7. The grounds: E at a site's rim ----------
if (want('rim')) {
  await jump(5);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const b of w.live('bear')) b.alive = false;
    const g = w.stage.reddSites ? null : null;
    const patches = w.live('gravelPatch');
    const p = patches.sort((a, b) => b.radius - a.radius)[0];
    const at = { x: p.pos.x - p.radius - 0.5, z: p.pos.z };
    w.body.pos = { x: at.x, y: w.arena.floor(at.x, at.z) + 0.6, z: at.z };
    w.body.yaw = 0;
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      w.body.pos.x = at.x;
      w.body.pos.z = at.z;
      w.body.vel = { x: 0, y: 0, z: 0 };
    }, 20);
  });
  await page.keyboard.down('e');
  await page.waitForTimeout(2500);
  await snap('rim', 'E held just off the gravel\'s edge');
  await page.keyboard.up('e');
  await page.evaluate(() => clearInterval(window.__hold));
}

// ---------- 8. A fry deep in the weeds ----------
if (want('weeds')) {
  await jump(1);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const weed = w.live('weed').sort((a, b) => b.radius - a.radius)[0];
    const at = { x: weed.pos.x, y: w.arena.floor(weed.pos.x, weed.pos.z) + 0.5, z: weed.pos.z };
    w.body.pos = { ...at };
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      w.body.pos.x = at.x;
      w.body.pos.z = at.z;
    }, 20);
  });
  await page.waitForTimeout(1500);
  await snap('weeds', 'a fry hiding deep in the weed bed');
  await page.evaluate(() => clearInterval(window.__hold));
}

await browser.close();
