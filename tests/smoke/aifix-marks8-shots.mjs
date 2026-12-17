// Before-and-after screenshots for the marks after the eighth AI playtests (docs/aiplay/fixes-marks8.md): the edge arrow's
// shape (a food mark off screen), food straight above the fry's nose, weeds ahead of a fry with a Dolly Varden behind it,
// a river bear resting after a swipe (the go mark's words), a merganser coming at a smolt (its way past), and the
// ocean map with a food mark beside it. Not part of the smoke suite. Usage: after a build, serve this build and the build
// before the fixes (`npx vite preview --port 4682`, and the old build's dist on 4681), then
//   BEFORE=4681 AFTER=4682 node tests/smoke/aifix-marks8-shots.mjs [outDir]
// Each scene is shot from both, saved as <prefix>-<scene>-before.png and -after.png (and -arrow crops), and what the
// marks said is printed. ONLY=<comma list of scene names> runs some. Q=low|medium|high (default low, as the playtests).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-marks8';
const Q = process.env.Q ?? 'low';
const PREFIX = process.env.PREFIX ?? 'aifix-marks8';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const BUILDS = [
  ['before', process.env.BEFORE ?? '4681'],
  ['after', process.env.AFTER ?? '4682'],
];
mkdirSync(OUT, { recursive: true });
const want = (name) => !ONLY || ONLY.has(name);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

for (const [which, port] of BUILDS) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
    Element.prototype.requestPointerLock = function () {};
    let s = 12345;
    Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  });
  await page.goto(`http://localhost:${port}/?quality=${Q}`);
  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.waitForFunction(() => window.__hw.app.world, null, { timeout: 60000 });

  /** The marks as drawn: words, place and the arrow's angle. */
  const marks = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('#threats .threat')].map((el) => {
        const a = el.querySelector('.arrow');
        const r = el.getBoundingClientRect();
        const t = a ? getComputedStyle(a).transform : '';
        const m = t.match(/matrix\(([^,]+), ([^,]+)/);
        const rot = m ? Math.round((Math.atan2(Number(m[2]), Number(m[1])) * 180) / Math.PI) : null;
        return { label: el.querySelector('span')?.innerText.replace(/\s+/g, ' ') ?? '', x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), arrowDeg: rot === null ? null : rot - 90 };
      }),
    );

  async function snap(name, info = '') {
    await page.waitForTimeout(300);
    writeFileSync(`${OUT}/${PREFIX}-${name}-${which}.png`, await page.screenshot());
    const ms = await marks();
    console.log(`${which} ${name}: ${info}\n  ${ms.map((m) => `"${m.label}" @${m.x},${m.y}${m.arrowDeg === null ? '' : ` arrow ${m.arrowDeg}°`}`).join('\n  ')}`);
    return ms;
  }

  async function crop(name, m) {
    if (!m) return;
    const x = Math.max(0, m.x - 90);
    const y = Math.max(0, m.y - 60);
    writeFileSync(`${OUT}/${PREFIX}-${name}-${which}.png`, await page.screenshot({ clip: { x, y, width: 180, height: 120 } }));
  }

  async function jump(i) {
    await page.evaluate((i) => {
      clearInterval(window.__hold);
      window.__hw.app.debugJump(i);
    }, i);
    if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
    await page.waitForTimeout(500);
  }

  /** The fry stage, past the lesson into the first summer's day, hunters held off, the guide on the lake-days step. */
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
      s.mergTimer = 1e6;
      const g = window.__hw.app.messages.guide;
      if (g?.state) g.state.index = 5;
    });
    await page.waitForTimeout(300);
  }

  // ---------- The lake ----------
  if (want('food')) {
    await summer();
    // One swarm off to the fry's right and a little behind, down in the cold: an edge arrow with turn words.
    await page.evaluate(() => {
      const w = window.__hw.app.world;
      for (const t of w.live('trout')) t.alive = false;
      const at = { x: 0, y: -6, z: 0 };
      const spot = { x: -2.5, y: -8, z: 6 };
      let keep = w.spawn('plankton', { ...spot }, { radius: 0.2, state: 'open', value: 0 });
      window.__hw.app.renderer.rig.reset();
      window.__hold = setInterval(() => {
        if (!keep.alive) keep = w.spawn('plankton', { ...spot }, { radius: 0.2, state: 'open', value: 0 });
        for (const p of w.live('plankton')) if (p !== keep) p.pos = { x: 30, y: -1, z: 30 };
        for (const t of w.live('trout')) t.alive = false;
        keep.pos = { ...spot };
        Object.assign(w.body.pos, at);
        w.body.yaw = 0;
      }, 20);
    });
    await page.waitForTimeout(2200);
    const ms = await snap('food-arrow', 'one swarm to the fry\'s right, behind and below');
    await crop('food-arrow-crop', ms.find((m) => m.label.startsWith('food') || m.label.startsWith('deep food')));
  }

  if (want('overhead')) {
    await summer();
    // Food straight above the fry's nose; the fry swings its head a little, as the first-timer did (turns 351-368).
    await page.evaluate(() => {
      const w = window.__hw.app.world;
      for (const t of w.live('trout')) t.alive = false;
      const at = { x: 0, y: -3.5, z: 0 };
      const spot = { x: 0.8, y: -1.7, z: 0.1 };
      let keep = w.spawn('plankton', { ...spot }, { radius: 0.2, state: 'open', value: 0 });
      window.__hw.app.renderer.rig.reset();
      let i = 0;
      window.__hold = setInterval(() => {
        if (!keep.alive) keep = w.spawn('plankton', { ...spot }, { radius: 0.2, state: 'open', value: 0 });
        // The lake's other plankton held far off (killed, the stage brings more at once).
        for (const p of w.live('plankton')) if (p !== keep) p.pos = { x: 30, y: -1, z: 30 };
        for (const t of w.live('trout')) t.alive = false;
        keep.pos = { ...spot };
        Object.assign(w.body.pos, at);
        w.body.vel = { x: 0, y: 0, z: 0 };
        w.body.yaw = Math.sin(i++ / 20) * 0.25;
      }, 20);
    });
    await page.waitForTimeout(2200);
    await snap('food-overhead', 'food just above the fry\'s nose');
  }

  if (want('weeds')) {
    await summer();
    // A Dolly Varden coming at a fry from open water, the fry facing the weed bed (the first-timer's turn 2084).
    await page.evaluate(() => {
      const w = window.__hw.app.world;
      const [c, ...rest] = w.live('trout');
      for (const t of rest) t.alive = false;
      const at = { x: -15.5, y: -3, z: 2 };
      window.__hw.app.renderer.rig.reset();
      window.__hold = setInterval(() => {
        Object.assign(w.body.pos, at);
        w.body.yaw = Math.PI * 0.92;
        c.state = 'warn';
        c.timer = 99;
        c.pos = { x: -9, y: -3, z: 3 };
      }, 20);
    });
    await page.waitForTimeout(2200);
    await snap('weeds-ahead', 'weeds in front of the fry, a Dolly Varden behind it');
  }

  // ---------- The home river ----------
  if (want('go')) {
    await jump(4);
    // A river bear resting after a swipe that missed, the fish 7 u below it, nose a little off up the river.
    await page.evaluate(() => {
      const w = window.__hw.app.world;
      const bears = w.live('bear').filter((b) => b.pos.x > 100 && b.pos.x < 150).sort((a, b) => a.pos.x - b.pos.x);
      const bear = bears[0];
      for (const o of w.live('bear')) if (o !== bear) o.alive = false;
      for (const l of w.live('lure')) l.alive = false;
      for (const m of w.live('migrant')) m.alive = false;
      const at = { x: bear.pos.x - 7, y: -1.5, z: w.stage.homeMouth };
      window.__hw.app.renderer.rig.reset();
      window.__hold = setInterval(() => {
        bear.state = 'rest';
        w.stage.bearGo = { id: bear.id, until: w.stageTime + 5, total: 6 };
        Object.assign(w.body.pos, at);
        w.body.yaw = 0.5;
        w.progress.fat = 0.8;
      }, 20);
    });
    await page.waitForTimeout(2200);
    await snap('go-now', 'a bear resting after its swipe, the fish below it, nose 30° off up the river');
  }

  // ---------- The smolt run ----------
  if (want('merganser')) {
    await jump(2);
    await page.evaluate(() => {
      const w = window.__hw.app.world;
      const s = w.stage;
      s.birdTimer = 1e6;
      s.mergTimer = 1e6;
      for (const e of w.live('trout')) e.alive = false;
      const at = { x: 60, y: -1.4, z: 0 };
      const m = w.spawn('merganser', { x: 68, y: 0, z: 0.5 }, { radius: 0.6, state: 'warn', timer: 99 });
      window.__hw.app.renderer.rig.reset();
      window.__hold = setInterval(() => {
        Object.assign(w.body.pos, at);
        w.body.yaw = 0;
        m.timer = 99;
        m.pos = { x: 68, y: 0, z: 0.5 };
      }, 20);
    });
    await page.waitForTimeout(2200);
    await snap('merganser', 'a merganser diving straight ahead of the smolt');
  }

  // ---------- The sea ----------
  if (want('map')) {
    await jump(3);
    // The ocean map shows for a few seconds after a season begins: the fish turned so the thick patch is behind it,
    // to its right (the first-timer's turn 1126).
    await page.waitForFunction(() => window.__hw.app.world.stage.phase === 'season', null, { timeout: 60000 });
    // On to this season's end, then through the time skip as played (the HUD sees it), into the next season's first
    // moments, while the map lingers.
    await page.evaluate(() => {
      const s = window.__hw.app.world.stage;
      let n = 0;
      while (s.phase === 'season' && n++ < 20000) window.__hw.step(1);
    });
    await page.waitForFunction(() => window.__hw.app.world.stage.phase === 'season', null, { timeout: 60000 });
    await page.evaluate(() => {
      const w = window.__hw.app.world;
      const s = w.stage;
      const patches = s.patches.map((p) => p.center);
      const rich = patches[0];
      const b = w.body;
      // Face away from the first patch with it a little to the right.
      const yaw = Math.atan2(rich.z - b.pos.z, rich.x - b.pos.x) + Math.PI + 0.5;
      window.__hw.app.renderer.rig.reset();
      const at = { ...b.pos };
      window.__hold = setInterval(() => {
        Object.assign(b.pos, at);
        b.yaw = yaw;
        for (const e of w.entities) if (e.alive && (e.kind === 'seal' || e.kind === 'orca' || e.kind === 'shark')) e.alive = false;
      }, 20);
    });
    await page.waitForTimeout(800);
    await snap('ocean-map', 'a season just begun: the map up, the thick patch behind the fish');
  }
  await page.close();
}
await browser.close();
