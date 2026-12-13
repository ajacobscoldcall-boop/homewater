// Screenshots for the fixes after the AI Documentary view playtest (docs/aiplay/fixes-documentary6.md), all with
// Documentary view on: the fork's line and its soft blue light, a river bear's rust-red edge and the green light out of
// its reach, the upstream light behind a fish turned downstream, the plunge pool's light, the lake's gold light toward
// food out of sight and the green light toward the weeds while a Dolly Varden comes, an orca coming head on (the camera
// swings aside), and the gap buoys on Low. Not part of the smoke suite; the "before" pictures are the playtest's own
// (docs/gallery/aiplay-documentary6-*.png).
// Usage: after a build, start `npx vite preview --port 4391`, then
//   PW_PORT=4391 node tests/smoke/aifix-doc6-shots.mjs [outDir]
// ONLY=<comma list of scene names> runs some. Q=low|medium|high (default low, the AI playtest's setting).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-doc6';
const Q = process.env.Q ?? 'low';
const PREFIX = process.env.PREFIX ?? 'aifix-doc6';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const BASE = `http://localhost:${process.env.PW_PORT ?? 4391}/?quality=${Q}`;
mkdirSync(OUT, { recursive: true });
const want = (name) => !ONLY || ONLY.has(name);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.addInitScript((CINE) => {
  localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
  localStorage.setItem('homewater.access', JSON.stringify({ cinematics: CINE, documentaryView: true }));
  localStorage.removeItem('homewater.cinematics.seen');
  Element.prototype.requestPointerLock = function () {};
  let s = 12345;
  Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
}, !!process.env.CINE);
await page.goto(BASE);
await page.click('#btn-new');
await page.click('[data-preset="quick"]');
await page.click('#btn-setup-next');
await page.click('#btn-accept-name');
if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
await page.waitForFunction(() => window.__hw.app.world, null, { timeout: 60000 });

async function snap(name, info = '') {
  await page.waitForTimeout(400);
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  const hud = await page.evaluate(() => {
    const parts = ['guide', 'hud-captions', 'hud-water']
      .map((id) => {
        const el = document.getElementById(id);
        return el && !el.hidden && el.innerText ? `${id}: ${el.innerText.replace(/\s+/g, ' ').slice(0, 220)}` : '';
      })
      .filter(Boolean);
    const cue = (id) => {
      const el = document.getElementById(id);
      if (!el || !el.classList.contains('shown')) return '';
      const cs = getComputedStyle(el);
      return `${id}[${el.dataset.kind ?? ''}] op ${Number(cs.opacity).toFixed(2)} at ${el.style.getPropertyValue('--ex') || ''} ${el.style.getPropertyValue('--ey') || el.style.transform || ''}`;
    };
    return [...parts, cue('edge-pull'), cue('edge-shadow'), cue('way-glow')].filter(Boolean).join(' | ');
  });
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

/** The return, in the home river: no migrants or lures, and one bear (the first below the falls, the lip's, or none). */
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
    if (w.stage.falls) w.stage.falls.leaps = 5;
  }, pick);
}

/** Hold the fish at a place (x, y, z relative to the home mouth) facing `yaw`. */
async function holdAt(x, y, dz, yaw = 0) {
  await page.evaluate(
    ({ x, y, dz, yaw }) => {
      const w = window.__hw.app.world;
      const at = { x, y, z: w.stage.homeMouth + dz };
      w.body.pos = { ...at };
      w.body.yaw = yaw;
      window.__hw.app.renderer.rig.reset();
      clearInterval(window.__hold);
      window.__hold = setInterval(() => {
        w.body.pos.x = at.x;
        w.body.pos.z = at.z;
        w.body.yaw = yaw;
        w.body.vel = { x: 0, y: 0, z: 0 };
      }, 20);
    },
    { x, y, dz, yaw },
  );
}

// ---------- 1. The fork: its line names the soft blue light, which shows up the home branch ----------
if (want('fork')) {
  await river('none');
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.progress.imprint = 1;
    w.fish.z.homing = 1.5;
    w.stage.falls.passed = true;
  });
  const fork = await page.evaluate(() => window.__hw.returnLayout?.().fork ?? 175);
  await holdAt(fork - 6, -1.2, 0);
  await page.waitForTimeout(5000);
  await snap('fork', 'below the fork with a clear scent');
}

// ---------- 3. Turned downstream in the home river: the upstream light behind ----------
if (want('upstream')) {
  await river('none');
  await holdAt(112, -1.4, 0, Math.PI);
  await page.waitForTimeout(2500);
  await snap('upstream', 'facing downstream in the home river');
  await page.evaluate(() => clearInterval(window.__hold));
}

// ---------- 4. The plunge pool: the soft light where to run from ----------
if (want('falls')) {
  await river('none');
  await holdAt(152.5, -3, 1.5, 0);
  await page.waitForTimeout(1500);
  await snap('falls', 'in the plunge pool, away from its foot');
  await page.evaluate(() => clearInterval(window.__hold));
}

// ---------- 5. The lake: food out of sight, then a Dolly Varden coming ----------
if (want('fry')) {
  await jump(1);
  // Into the summer (past the lesson), by day or dusk.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (let i = 0; i < 60 * 25 && w.stage.phase !== 'summer'; i++) window.__hw.app.stepSim(1);
    for (const m of w.live('merganser')) m.alive = false;
    for (const t of w.live('trout')) t.pos = { ...t.pos, x: t.pos.x + 200 };
  });
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    // Far from every swarm: out over the open lake.
    const food = w.live('plankton');
    let best = { x: w.body.pos.x, z: w.body.pos.z, d: -1 };
    for (let x = w.arena.min.x + 4; x < w.arena.max.x - 4; x += 4)
      for (let z = w.arena.min.z + 4; z < w.arena.max.z - 4; z += 4) {
        const d = Math.min(...food.map((f) => Math.hypot(f.pos.x - x, f.pos.z - z)));
        if (d > best.d) best = { x, z, d };
      }
    w.body.pos = { x: best.x, y: w.body.pos.y, z: best.z };
    window.__hw.app.renderer.rig.reset();
  });
  await page.waitForTimeout(1500);
  await snap('fry-food', 'no swarm in view');
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const t = w.live('trout')[0];
    const f = w.body.pos;
    t.pos = { x: f.x + 5, y: f.y, z: f.z + 2 };
    t.state = 'warn';
    t.timer = 3;
    w.emit('warning', 'trout');
  });
  await page.waitForTimeout(700);
  await snap('fry-char', 'a Dolly Varden comes');
}

// ---------- 6. An orca head on at sea: the camera swings aside ----------
if (want('orca')) {
  await jump(3);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (let i = 0; i < 60 * 3; i++) window.__hw.app.stepSim(1);
    const orca = w.live('orca')[0] ?? w.spawn('orca', { ...w.body.pos }, { radius: 2, state: 'warn' });
    const f = w.body.pos;
    const h = { x: Math.cos(w.body.yaw), z: Math.sin(w.body.yaw) };
    orca.pos = { x: f.x + h.x * 16, y: f.y, z: f.z + h.z * 16 };
    orca.state = 'warn';
    orca.timer = 4;
    window.__orca = orca;
  });
  await page.waitForTimeout(1600);
  await snap('orca', 'an orca straight ahead, warning');
}

// ---------- 7. Gap buoys on Low ----------
if (want('nets')) {
  await jump(4);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const xs = w.live('netLine').map((n) => n.pos.x).sort((a, b) => b - a);
    const gap = w.live('netGap').filter((g) => Math.abs(g.pos.x - xs[0]) < 1)[0];
    w.body.pos = { x: (gap?.pos.x ?? 70) - 9, y: -1.2, z: gap?.pos.z ?? 0 };
    w.body.yaw = 0;
    window.__hw.app.renderer.rig.reset();
    const at = { ...w.body.pos };
    window.__hold = setInterval(() => ((w.body.pos.x = at.x), (w.body.pos.z = at.z), (w.body.yaw = 0)), 20);
  });
  await page.waitForTimeout(1500);
  await snap('nets', 'in front of a net line');
  await page.evaluate(() => clearInterval(window.__hold));
}

// ---------- 2. A river bear warns: a rust-red edge toward it, a green light out of its reach ----------
if (want('bear')) {
  await river('river');
  const bx = await page.evaluate(() => window.__bear.pos.x);
  await holdAt(bx - 3, -1, 2);
  await page.waitForFunction(() => window.__bear.state === 'warn', null, { timeout: 20000 });
  await page.waitForTimeout(200);
  await snap('bear', 'a river bear warns');
  await page.evaluate(() => clearInterval(window.__hold));
}

// ---------- 8. A seal lunges at sea: the pale flash toward it ----------
if (want('lunge')) {
  await jump(3);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (let i = 0; i < 60 * 3; i++) window.__hw.app.stepSim(1);
    for (const e of w.live('orca')) e.alive = false;
    const seal = w.live('seal')[0] ?? w.spawn('seal', { ...w.body.pos }, { radius: 0.8, state: 'warn' });
    const f = w.body.pos;
    const side = { x: -Math.sin(w.body.yaw), z: Math.cos(w.body.yaw) };
    seal.pos = { x: f.x + side.x * 9, y: f.y, z: f.z + side.z * 9 };
    seal.state = 'lunge';
    seal.timer = 4;
    window.__seal = seal;
    // Held where it is for the picture (its lunge would take the fish).
    window.__hold = setInterval(() => ((seal.pos = { x: f.x + side.x * 9, y: f.y, z: f.z + side.z * 9 }), (seal.vel = { x: -side.x * 6, y: 0, z: -side.z * 6 }), (seal.timer = 4)), 20);
  });
  await page.waitForTimeout(300);
  console.log('state', await page.evaluate(() => [window.__hw.app.mode, window.__hw.app.world.status, window.__seal.state, window.__seal.alive, window.__hw.app.world.stage.phase].join(' ')));
  writeFileSync(`${OUT}/${PREFIX}-lunge.png`, await page.screenshot());
  console.log('shot lunge', await page.evaluate(() => {
    const e = document.getElementById('edge-shadow');
    return `${e.className} ${e.dataset.kind} ${e.style.opacity} ${document.getElementById('hud-captions').innerText}`;
  }));
}

// ---------- 9. "This is the river": the cinematic keeps clear of a fellow migrant (run with CINE=1 ONLY=cine) ----------
if (want('cine') && process.env.CINE) {
  await river('none');
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const s = w.stage;
    w.body.pos = { x: 92, y: -1.4, z: s.homeMouth };
    w.body.yaw = 0;
    // A migrant right where the shot's camera would sit, behind and a little above the fish, facing it.
    const m = w.spawn('migrant', { x: 90.2, y: -1.1, z: s.homeMouth }, { radius: 0.5, state: 'swim' });
    m.yaw = 0;
    const at = { ...w.body.pos };
    window.__hold = setInterval(() => {
      w.body.pos.x = at.x;
      w.body.pos.z = at.z;
      w.body.yaw = 0;
      m.pos = { x: 90.2, y: -1.1, z: s.homeMouth };
      m.vel = { x: 0, y: 0, z: 0 };
    }, 20);
    w.emit('caption', 'return.rightRiver');
  });
  await page.waitForTimeout(1600);
  writeFileSync(`${OUT}/${PREFIX}-cinematic.png`, await page.screenshot());
  console.log('shot cinematic');
  await page.evaluate(() => clearInterval(window.__hold));
}

await browser.close();
