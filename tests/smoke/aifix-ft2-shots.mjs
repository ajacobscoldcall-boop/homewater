// Before-and-after screenshots for the AI first-timer round 2 fixes (docs/aiplay/fixes-firsttimer2.md): the lake's
// home water (specks, the "home" mark), the fork's line, the hook's line and count, the "out of reach" mark for a
// river bear, the practice ledge's step and mark, the camera by a bank in the rapids, the silt's open gap in the egg,
// and the ocean map with the food marks. Not part of the smoke suite. Usage: after a build, start
// `npx vite preview --port 4480` (or `--outDir` a saved build on another port for the "before" shots), then
//   PW_PORT=4480 PREFIX=after node tests/smoke/aifix-ft2-shots.mjs [outDir]
// ONLY=<comma list of scene names> runs some. Q=low|medium|high (default low, the AI playtest's setting).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-ft2';
const Q = process.env.Q ?? 'low';
const PREFIX = process.env.PREFIX ?? 'after';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const BASE = `http://localhost:${process.env.PW_PORT ?? 4480}/?quality=${Q}`;
mkdirSync(OUT, { recursive: true });
const want = (name) => !ONLY || ONLY.has(name);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.addInitScript(() => {
  localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
  localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
  Element.prototype.requestPointerLock = function () {};
  // Repeatable lineage (names, traits, the sim's seeds).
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

const NONE = { forward: 0, hold: false, turn: 0, mouseX: 0, mouseY: 0, rise: false, dive: false, burst: false, action: false, actionPressed: false, risePressed: false };

async function snap(name, info = '') {
  await page.waitForTimeout(300);
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  const hud = await page.evaluate(() =>
    ['hud-water', 'hud-flow', 'guide', 'threats', 'hud-oceanmap', 'hud-captions']
      .map((id) => {
        const el = document.getElementById(id);
        return el && !el.hidden && el.innerText ? `${id}: ${el.innerText.replace(/\s+/g, ' ').slice(0, 150)}` : '';
      })
      .filter(Boolean)
      .join(' | '),
  );
  console.log('shot', `${PREFIX}-${name}`, info, '|', hud);
}

/** Into a stage by the playtest jump, clearing anything held. */
async function jump(i) {
  await page.evaluate((i) => {
    clearInterval(window.__hold);
    window.__hw.app.debugJump(i);
  }, i);
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.waitForTimeout(500);
}

// ---------- The egg: silt ----------
if (want('silt')) {
  await jump(0);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    window.__hw.step(Math.ceil(w.p.get('alevin.eggPhase') * 60) + 5);
    const t = w.stage.threats;
    t.queue = ['silt'];
    t.active = 'silt';
    t.silt = { phase: 'settled', left: 1e4, level: 1 };
    // The alevin in still water between stones, high in the gravel, facing upstream.
    const st = t.stones;
    let best = { x: 0, z: 0 };
    let far = -1;
    for (let a = 0; a < 24; a++) {
      const x = Math.cos(a) * 0.55;
      const z = Math.sin(a) * 0.55;
      const d = Math.min(...st.map((s) => Math.hypot(x - s.x, z - s.z) - s.r));
      if (d > far) {
        far = d;
        best = { x, z };
      }
    }
    window.__hold = setInterval(() => {
      w.body.pos.x = best.x;
      w.body.pos.z = best.z;
      w.body.pos.y = -1.25;
      w.body.energy = 1;
      w.stage.threats.o2 = 0.4;
    }, 20);
  });
  await page.waitForTimeout(2500);
  await snap('silt', 'silt settled, alevin in still water');
}

// ---------- The return ----------
/** Place the fish on the return and hold it there (bears and lures cleared unless asked). */
async function place(o) {
  await page.evaluate(
    ({ o, NONE }) => {
      clearInterval(window.__hold);
      const w = window.__hw.app.world;
      const hm = w.stage.homeMouth;
      if (!o.keepBears) for (const b of w.live('bear')) b.alive = false;
      if (!o.keepLures) for (const l of w.live('lure')) l.alive = false;
      for (const m of w.live('migrant')) m.alive = false;
      const z = hm + (o.dz ?? 0);
      w.body.pos = { x: o.x, y: o.y ?? -1.4, z };
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.yaw = o.yaw ?? 0;
      w.body.pitch = 0;
      w.progress.fat = 0.85;
      window.__hw.app.renderer.rig.reset();
      w.step(NONE);
      if (o.pin) {
        window.__hold = setInterval(() => {
          w.body.pos.x = o.x;
          w.body.pos.z = z;
          w.body.yaw = o.yaw ?? 0;
          w.body.energy = 1;
        }, 20);
      }
    },
    { o, NONE },
  );
  await page.waitForTimeout(o.wait ?? 1500);
}

if (want('hooked')) {
  await jump(4);
  // On the first pool's lure's swing, in its path.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const b of w.live('bear')) b.alive = false;
    for (const m of w.live('migrant')) m.alive = false;
    const lure = w.live('lure')[0];
    w.body.pos = { x: lure.pos.x, y: lure.pos.y, z: lure.pos.z };
    w.body.vel = { x: 0, y: 0, z: 0 };
    w.progress.fat = 0.85;
    window.__hw.app.renderer.rig.reset();
  });
  await page.waitForFunction(() => window.__hw.app.world.live('lure').some((l) => l.state === 'hooked'), null, { timeout: 10000 }).catch(() => {});
  await page.evaluate(() => {
    const l = window.__hw.app.world.live('lure').find((x) => x.state === 'hooked');
    if (l) l.timer = 99;
  });
  await page.waitForTimeout(900);
  await snap('hooked', 'hooked');
  await page.keyboard.press('Shift');
  await page.waitForTimeout(400);
  await snap('hooked-pull', 'hooked, after one burst');
}

if (want('bear')) {
  await jump(4);
  // A riffle bear warns at a fish in the shallows near it.
  const info = await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const l of w.live('lure')) l.alive = false;
    for (const m of w.live('migrant')) m.alive = false;
    const bear = w.live('bear').filter((b) => b.pos.x < 130).sort((a, b) => a.pos.x - b.pos.x)[0];
    const hm = w.stage.homeMouth;
    w.body.pos = { x: bear.pos.x - 3, y: -0.9, z: hm + Math.sign(bear.pos.z - hm) * 3.5 };
    w.body.vel = { x: 0, y: 0, z: 0 };
    w.body.yaw = 0;
    window.__hw.app.renderer.rig.reset();
    window.__bearId = bear.id;
    // Held where it is, as a fish waiting at the bank would be (the current would carry it off).
    const at = { ...w.body.pos };
    window.__hold = setInterval(() => {
      Object.assign(w.body.pos, at);
      w.body.yaw = 0;
    }, 20);
    return { bx: bear.pos.x, bz: bear.pos.z - hm, floor: w.arena.floor(w.body.pos.x, w.body.pos.z) };
  });
  await page.waitForFunction(() => window.__hw.app.world.live('bear').some((b) => b.state === 'warn'), null, { timeout: 10000 }).catch(() => {});
  await page.evaluate(() => {
    const b = window.__hw.app.world.live('bear').find((x) => x.state === 'warn');
    if (b) b.timer = 99;
  });
  await page.waitForTimeout(1200);
  await snap('bear-escape', `river bear warning ${JSON.stringify(info)}`);
}

if (want('ledge')) {
  await jump(4);
  await page.evaluate(() => {
    const g = window.__hw.app.messages.guide;
    g.state.index = 3;
  });
  const f = await page.evaluate(() => {
    const v = window.__hw.app.world.stage.falls;
    return { cs: v.chuteSide };
  });
  await place({ x: 131, dz: f.cs * 4.5, yaw: 0, pin: true, wait: 2200 });
  await snap('ledge', 'below the practice ledge, its step up');
}

if (want('rapids')) {
  await jump(4);
  await place({ x: 145, dz: -6.4, y: -1.2, yaw: 0.8, pin: true, wait: 2500 });
  await snap('rapids-bank', 'by the bank in the rapids, facing out');
  await place({ x: 142, dz: -6.4, y: -1.2, yaw: -1.4, pin: true, wait: 2500 });
  await snap('rapids-bank-in', 'by the bank in the rapids, nose to it');
}

if (want('fork')) {
  await jump(4);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.stage.falls.passed = true;
    // A fish that learned home well: its scent says which branch (FORK_FAINT=1 for an unclear one).
    w.progress.imprint = window.__faint ? 0.1 : 1;
  });
  await place({ x: 167, dz: 0, y: -1.6, yaw: 0, pin: true, wait: 2500 });
  await snap('fork', 'below the fork above the falls');
}

/** The lake, the colours on, the fish at u along it and dz across from the inlet's line. */
async function lake(u, dz, yawToHome = false) {
  await jump(4);
  await page.evaluate(
    ({ u, dz, yawToHome }) => {
      const w = window.__hw.app.world;
      const L = w.stage.lake;
      const lay = L.layout;
      for (const b of w.live('bear')) b.alive = false;
      for (const l of w.live('lure')) l.alive = false;
      for (const m of w.live('migrant')) m.alive = false;
      L.entered = true;
      L.ripe = 1;
      w.stage.falls.passed = true;
      const zc = (lay.inletZ0 + lay.inletZ1) / 2;
      w.body.pos = { x: lay.start + u, y: -4, z: zc + dz };
      w.body.vel = { x: 0, y: 0, z: 0 };
      const home = lay.sites[lay.home];
      w.body.yaw = yawToHome ? Math.atan2(home.z - w.body.pos.z, home.x - w.body.pos.x) : Math.PI / 2;
      window.__hw.app.renderer.rig.reset();
      const g = window.__hw.app.messages.guide;
      g.state.index = 7;
    },
    { u, dz, yawToHome },
  );
}
if (want('lake')) {
  // Off the home plume: the home mark (after a few seconds lost).
  await lake(60, 30);
  await page.waitForTimeout(6500);
  await snap('lake-lost', 'ready, off the home plume');
  // On the plume's middle 50 u out, facing along it toward home (found by where the fish has the scent).
  await lake(50, 0);
  await page.evaluate((NONE) => {
    const w = window.__hw.app.world;
    const L = w.stage.lake;
    const lay = L.layout;
    const mid = (u) => {
      const zs = [];
      for (let z = -lay.half + 3; z < lay.half - 3; z += 0.5) {
        w.body.pos = { x: lay.start + u, y: -4, z };
        L.lost = 0;
        w.step({ ...NONE, hold: true });
        if (L.lost === 0) zs.push(z);
      }
      return zs.length ? (zs[0] + zs[zs.length - 1]) / 2 : 0;
    };
    const z0 = mid(50);
    const z1 = mid(62);
    for (const e of w.live('scent')) e.alive = false;
    w.body.pos = { x: lay.start + 50, y: -4, z: z0 };
    w.body.vel = { x: 0, y: 0, z: 0 };
    w.body.yaw = Math.atan2(z1 - z0, 12);
    L.lost = 0;
    window.__hw.app.renderer.rig.reset();
  }, NONE);
  await page.waitForTimeout(4000);
  await snap('lake-plume', 'ready, in the home plume near the inlet');
}


if (want('migrant')) {
  await jump(4);
  // A fellow migrant held just behind and beside the fish, where the chase camera sits.
  await page.evaluate(() => {
    clearInterval(window.__hold);
    const w = window.__hw.app.world;
    for (const b of w.live('bear')) b.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    const hm = w.stage.homeMouth;
    const ms = w.live('migrant');
    for (const m of ms.slice(1)) m.alive = false;
    const m = ms[0];
    const at = { x: 112, y: -1.6, z: hm };
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      Object.assign(w.body.pos, at);
      w.body.yaw = 0;
      if (m) {
        m.alive = true;
        m.pos.x = at.x - 2.0;
        m.pos.y = at.y + 0.3;
        m.pos.z = at.z - 0.9;
        m.yaw = 0.2;
        m.vel = { x: 0, y: 0, z: 0 };
      }
    }, 10);
  });
  await page.waitForTimeout(2500);
  await snap('migrant', 'a fellow migrant where the camera would sit');
}

if (want('shore')) {
  // The lake's shore among the cobbles and boulders.
  await lake(70, 0);
  const spot = await page.evaluate(() => {
    clearInterval(window.__hold);
    const w = window.__hw.app.world;
    const lay = w.stage.lake.layout;
    // Toward a side shore, in water about 1.5 deep.
    let z = 0;
    for (let zz = 0; zz < lay.half; zz += 0.25) if (w.arena.surfaceY - w.arena.floor(lay.start + 70, zz) > 1.4) z = zz;
    const at = { x: lay.start + 70, y: w.arena.floor(lay.start + 70, z) + 0.6, z };
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      Object.assign(w.body.pos, at);
      w.body.yaw = Math.PI / 2;
    }, 10);
    return at;
  });
  await page.waitForTimeout(2500);
  await snap('shore', `at the lake's side shore ${JSON.stringify(spot)}`);
}

// ---------- At sea: the map and the food marks ----------
if (want('sea-map')) {
  await jump(3);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.progress.isJack = false;
    w.progress.oceanYears = 3;
    w.progress.adultSize = 1;
    w.startStage(3, 0);
  });
  await page.waitForFunction(() => window.__hw.app.world.stage.phase === 'season', null, { timeout: 30000 });
  await page.evaluate(() => (window.__hw.app.world.stage.phaseTime = 1e4));
  await page.waitForFunction(() => window.__hw.app.world.stage.phase === 'skip', null, { timeout: 20000 }).catch(() => {});
  await page.waitForFunction(() => window.__hw.app.world.stage.phase === 'season', null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1400);
  await snap('sea-map-marks', 'the season after a skip: map lingering, food marks up');
}

await browser.close();
