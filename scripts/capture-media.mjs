/**
 * Captures the sharing clip and stills from a running build.
 *
 *   npm run build && npx vite preview --port 4180 --strictPort &
 *   node scripts/capture-media.mjs [http://localhost:4180/]
 *   PREVIEW=1 node scripts/capture-media.mjs   # stills only, no clip frames
 *   ONLY=falls,lake node scripts/capture-media.mjs   # just those scenes (with PREVIEW=1 for a look)
 *   Q=medium node scripts/capture-media.mjs   # another graphics preset (default high)
 *
 * Writes docs/media/homewater-clip.webm (needs ffmpeg with libvpx-vp9) and
 * docs/screenshots/*.png. Time is driven by Playwright's fake clock, one
 * animation frame at a time, so the clip plays smoothly at 30 fps however slow
 * the machine's WebGL is (at High under SwiftShader a frame takes about a
 * second, so the whole clip takes a while). Each scene sets up its moment
 * through window.__hw (stage jumps, checkpoints, placing the fish, as the
 * review-shot scripts in tests/smoke/ do) and then plays it through the real
 * keyboard input. Deaths are switched off on the page so every scene plays out,
 * cinematics are off so the framing is the play camera's, and the guide box,
 * captions and key hint are hidden so the picture stays clear.
 */
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const Q = process.env.Q ?? 'high';
const ROOT = process.argv[2] ?? 'http://localhost:4180/';
const BASE = `${ROOT}${ROOT.includes('?') ? '&' : '?'}quality=${Q}`;
const FPS = 30;
const FRAME_MS = 1000 / FPS;
const W = 1280;
const H = 720;
const PREVIEW = !!process.env.PREVIEW;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;

/**
 * Scenes in life order. `stage` is the stage jumped to, `habitat`/`male` the new lineage, `prep` runs in the page once
 * the stage plays (it may start an interval that holds the moment; the fake clock runs intervals too), `keys` are held
 * from the start of filming (`keysAt` for keys pressed a number of seconds in), `seek` steers toward the nearest entity
 * of those kinds, `warm` is seconds played before filming, `film` seconds filmed, `still` where in the film the still is
 * taken (0..1), and `shot` its file name.
 */
const SCENES_ALL = [
  {
    name: 'title',
    title: true,
    warm: 3,
    film: 4.5,
    still: 0.3,
    shot: 'title',
  },
  {
    name: 'egg',
    stage: 0,
    // The alevin out of its egg among its brood-mates in the gravel, facing into the current.
    prep: () => {
      const w = window.__hw.app.world;
      setInterval(() => {
        if (w.stageId !== 'egg') return;
        w.body.yaw = w.stage.currentAngle + Math.PI;
        w.stage.height = 0.15;
        w.body.energy = Math.max(w.body.energy, 0.6);
      }, 4);
    },
    until: () => window.__hw.app.world?.stage?.phase === 'alevin',
    warm: 2.5,
    film: 4,
    still: 0.6,
    shot: '01-egg',
  },
  {
    name: 'fry',
    stage: 1,
    // A lived lake day at dusk: the plankton up in rich swarms, the char moved off so the fry can feed.
    prep: () => {
      const w = window.__hw.app.world;
      w.restore({ stageIndex: 1, marker: 2, progress: { ...w.progress, fryBites: 12, fryRichBites: 5 } });
      window.__fryHold = true;
    },
    replay: true,
    after: () => {
      const w = window.__hw.app.world;
      // Mid-dusk, when the plankton has risen: a few rich swarms laid along the fish's way through open water
      // (spawned as the stage spawns them, `home` being the offset from the swarm's evening depth).
      const y0 = -w.p.get('fry.duskPlanktonDepth');
      Object.assign(w.body.pos, { x: -2, y: y0, z: 2 });
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.yaw = 0;
      w.body.pitch = 0;
      for (const [cx, cz] of [[12, 2.8], [18, 1.4], [24, 2.6], [30, 1.8]]) {
        for (let i = 0; i < 22; i++) {
          const home = { x: cx + (Math.random() - 0.5) * 4, y: (Math.random() - 0.5) * 2, z: cz + (Math.random() - 0.5) * 4 };
          w.spawn('plankton', { x: home.x, y: y0 + home.y, z: home.z }, { radius: 0.15, value: 1, home });
        }
      }
      setInterval(() => {
        const s = w.stage;
        s.clock = Math.floor(s.clock) + 0.69;
        s.clockEnd = 99;
        s.mergTimer = 99;
        for (const e of w.entities) if (e.kind === 'merganser') e.alive = false;
        for (const e of w.entities) if (e.kind === 'trout') e.alive = false;
        w.body.pos.y += (y0 - w.body.pos.y) * 0.05;
        w.body.pos.z += (2 - w.body.pos.z) * 0.01;
        w.body.pitch *= 0.9;
        w.body.energy = 1;
      }, 4);
    },
    keys: ['KeyW'],
    warm: 1.5,
    film: 4.5,
    still: 0.55,
    // In among a swarm.
    stillWhen: () => {
      const w = window.__hw.app.world;
      return w.live('plankton').filter((e) => Math.hypot(e.pos.x - w.body.pos.x - 1.5, e.pos.z - w.body.pos.z) < 2).length >= 6;
    },
    shot: '02-fry',
  },
  {
    name: 'smolt-run',
    stage: 2,
    // Leaving the lake at night with the school.
    keys: ['KeyW'],
    seek: ['smolt'],
    centroid: true,
    warm: 3,
    film: 4.5,
    still: 0.5,
    shot: '03-smolt-run',
  },
  {
    name: 'estuary',
    stage: 2,
    // The brackish estuary at first light, the school around, ready for salt water.
    after: () => {
      const w = window.__hw.app.world;
      // The estuary's checkpoint (as a sibling resumes there), then the whole school moved on into the first light.
      w.startStage(2, 1);
      const shift = w.p.get('smolt.estuaryStart') + 45 - w.body.pos.x;
      w.body.pos.x += shift;
      w.body.pos.y = -2.4;
      w.body.yaw = 0;
      for (const e of w.live('smolt')) e.pos.x += shift;
      setInterval(() => {
        const s = w.stage;
        s.birdTimer = s.mergTimer = s.sealTimer = 1e9;
        for (const e of w.entities) if (['birdShadow', 'seal', 'merganser', 'trout', 'gull'].includes(e.kind)) e.alive = false;
        if (s.salt) s.salt.ready = 1;
        w.body.pos.y += (-2.2 - w.body.pos.y) * 0.02;
        w.body.pitch *= 0.9;
        w.body.energy = 1;
      }, 4);
    },
    keys: ['KeyW'],
    warm: 2,
    film: 4,
    still: 0.5,
    shot: '04-estuary',
  },
  {
    name: 'ocean',
    stage: 3,
    // The first summer ends: the ocean map in the time skip, then the shelf in autumn and an orca coming in.
    after: () => {
      const w = window.__hw.app.world;
      window.__clear = setInterval(() => {
        if (window.__orcaOn) return;
        for (const e of w.entities) if (['seal', 'orca', 'shark'].includes(e.kind)) e.alive = false;
        w.stage.predatorSpawned = true;
        w.stage.goneAt = 0;
      }, 4);
      w.stage.phaseTime = 1e4;
    },
    // Seconds into filming: send in the orca from ahead and to the side.
    at: {
      // Once the skip is over: at the edge of the season's richer food patch.
      3.0: () => {
        const w = window.__hw.app.world;
        const pa = [...(w.stage.patches ?? [])].sort((x, y) => y.budget - x.budget)[0];
        if (!pa) return;
        w.body.pos = { x: pa.center.x - 2, y: pa.center.y + 0.5, z: pa.center.z - 7 };
        w.body.vel = { x: 0, y: 0, z: 0 };
        w.body.yaw = Math.PI / 2;
        w.body.pitch = 0;
      },
      // Then an orca, crossing the picture just in front of the fish (its charge runs straight along its velocity).
      4.4: () => {
        const app = window.__hw.app;
        const w = app.world;
        window.__orcaOn = true;
        const cam = app.renderer.camera;
        const d = cam.getWorldDirection(cam.position.clone());
        const fx = d.x / Math.hypot(d.x, d.z);
        const fz = d.z / Math.hypot(d.x, d.z);
        // Right of the view, on the water's plane.
        const rx = -fz;
        const rz = fx;
        const b = w.body.pos;
        const speed = w.p.get('ocean.orcaSpeed');
        const o = w.spawn('orca', { x: b.x + fx * 9 + rx * 22, y: b.y - 1.5, z: b.z + fz * 9 + rz * 22 }, { radius: 3, state: 'charge', timer: 44 / speed });
        o.vel = { x: -rx * speed, y: 0.05 * speed, z: -rz * speed };
        o.yaw = Math.atan2(o.vel.z, o.vel.x);
        w.emit('warning', 'orca');
      },
    },
    keys: ['KeyW'],
    seek: ['herring'],
    warm: 0.6,
    film: 7.5,
    still: 0.8,
    // As the orca passes close.
    stillWhen: () => {
      const w = window.__hw.app.world;
      return w.live('orca').some((o) => o.state === 'charge' && Math.hypot(o.pos.x - w.body.pos.x, o.pos.z - w.body.pos.z) < 10);
    },
    stills: { 0.25: '05-ocean-map' },
    shot: '05-ocean',
  },
  {
    name: 'falls',
    stage: 4,
    // In the plunge pool below the falls; a run-up and the leap.
    after: () => {
      const w = window.__hw.app.world;
      const hm = w.stage.homeMouth;
      const f = w.stage.falls;
      for (const b of w.live('bear')) b.alive = false;
      for (const l of w.live('lure')) l.alive = false;
      w.body.pos = { x: 149.4, y: -0.9, z: hm + f.notchZ };
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.yaw = 0;
      w.body.pitch = 0;
      w.progress.fat = 0.85;
      setInterval(() => {
        for (const b of w.live('bear')) b.alive = false;
        for (const m of w.live('migrant')) m.alive = false;
        w.body.energy = Math.max(w.body.energy, 0.9);
        // Keep straight at the notch until the leap is made.
        if (!f.passed && !f.leap) {
          w.body.pos.z += (hm + f.notchZ - w.body.pos.z) * 0.2;
          w.body.pos.y += (-0.9 - w.body.pos.y) * 0.2;
          w.body.pitch = 0;
          w.body.yaw = 0;
        }
      }, 4);
    },
    keys: ['KeyW'],
    keysAt: { 0.6: ['ShiftLeft'] },
    warm: 0.3,
    film: 4.2,
    still: 0.42,
    // Mid-air over the step, if the leap is made.
    stillWhen: () => {
      const w = window.__hw.app.world;
      return !!w.stage.falls.leap && w.body.pos.y > 0.25;
    },
    shot: '06-falls',
  },
  {
    name: 'lake',
    stage: 4,
    // Across the nursery lake along the home plume, ripening, the home scent ahead.
    after: () => {
      const w = window.__hw.app.world;
      const lake = w.stage.lake;
      const lay = lake.layout;
      const home = lay.sites[lay.home];
      for (const b of w.live('bear')) b.alive = false;
      for (const l of w.live('lure')) l.alive = false;
      for (const m of w.live('migrant')) m.alive = false;
      const z0 = ((lay.inletZ0 + lay.inletZ1) / 2) * 0.5 + home.z * 0.5;
      const x0 = lay.start + 45;
      w.body.pos = { x: x0, y: -2.6, z: z0 };
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.yaw = Math.atan2(home.z - z0, home.x - x0);
      w.body.pitch = 0;
      w.stage.falls.passed = true;
      w.stage.falls.above = true;
      w.stage.upstream = 1;
      lake.entered = true;
      lake.ripe = 0.75;
      w.progress.fat = 0.6;
    },
    keys: ['KeyW'],
    warm: 2,
    film: 4,
    still: 0.5,
    shot: '07-lake',
  },
  {
    name: 'spawning',
    stage: 5,
    male: true,
    // A big run on the creek's gravel: the crowd of spawners, a male making for a female.
    before: () => {
      const w = window.__hw.app.world;
      w.conditions.runSize = 2.4;
      delete w.conditions.harvestRate;
    },
    after: () => {
      const w = window.__hw.app.world;
      w.stage.bearTimer = 1e9;
      for (const b of w.live('bear')) b.state = 'patrol';
      // Some way into the season, so pairs have formed.
      for (let i = 0; i < 600; i++) w.step({ forward: 0, hold: true, turn: 0, mouseX: 0, mouseY: 0, rise: false, dive: false, burst: false, action: false, actionPressed: false, risePressed: false });
      // Then start a little above the bed, downstream of the nearest female, facing her.
      const b = w.body;
      const fem = w.live('female')[0];
      if (fem) {
        b.pos = { x: fem.pos.x - 6, y: Math.min(-0.9, fem.pos.y + 0.5), z: fem.pos.z + 1.5 };
        b.yaw = Math.atan2(fem.pos.z - b.pos.z, fem.pos.x - b.pos.x);
      }
      b.vel = { x: 0, y: 0, z: 0 };
      b.pitch = 0;
    },
    keys: ['KeyW'],
    seek: ['female'],
    warm: 2,
    film: 5,
    still: 0.5,
    shot: '08-spawning',
  },
];
const SCENES = SCENES_ALL.filter((s) => !ONLY || ONLY.includes(s.name));

// Frames are kept per scene (FRAMES, default a folder in the system temp directory), so one scene can be refilmed
// with ONLY=<name> and the clip is then encoded from every scene's frames in life order.
const FRAMES = process.env.FRAMES ?? join(tmpdir(), 'hw-clip-frames');
mkdirSync('docs/media', { recursive: true });
mkdirSync('docs/screenshots', { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let page;
const tick = async (frames = 1) => page.clock.runFor(FRAME_MS * frames);
const HIDE = '#guide, #journal-chip, #threats, #hud-captions, #hud-hint, #hud-top, .toast, #toasts { display: none !important; }';

async function newPage() {
  if (page) await page.context().close();
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
  });
  await page.clock.install();
  await page.goto(BASE);
  // Stop the clock flowing with real time: only tick() moves it from here on.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1500);
  await tick(10);
}

/** A new lineage (quick start; male if asked), so every scene starts clean. */
async function freshLife(male = false) {
  await newPage();
  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  if (male) await page.locator('.grid3 button.choice', { hasText: '♂' }).first().click();
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.waitForSelector('#btn-play');
}

const keys = new Set();
async function setKey(code, on) {
  if (on && !keys.has(code)) {
    keys.add(code);
    await page.keyboard.down(code);
  } else if (!on && keys.has(code)) {
    keys.delete(code);
    await page.keyboard.up(code);
  }
}

/** Steer toward the nearest entity of the given kinds through the A/D keys (and rise/dive with `vertical`). */
async function autopilot(sc) {
  const aim = await page.evaluate(
    ([kinds, centroid]) => {
      const w = window.__hw?.app.world;
      if (!w) return null;
      const b = w.body;
      let best = null;
      let bd = Infinity;
      for (const k of kinds) {
        for (const e of w.live(k)) {
          const d = Math.hypot(e.pos.x - b.pos.x, e.pos.z - b.pos.z);
          if (d > 0.8 && d < bd) {
            bd = d;
            best = e;
          }
        }
        if (best) break;
      }
      if (centroid) {
        const all = w.live(kinds[0]);
        if (all.length) best = { pos: { x: all.reduce((a, e) => a + e.pos.x, 0) / all.length, y: all.reduce((a, e) => a + e.pos.y, 0) / all.length, z: all.reduce((a, e) => a + e.pos.z, 0) / all.length } };
      }
      if (!best) return { turn: 0, dy: 0 };
      // Heading convention from src/sim/vec.ts: forward is (cos yaw, sin yaw) in x/z.
      const want = Math.atan2(best.pos.z - b.pos.z, best.pos.x - b.pos.x);
      let diff = want - b.yaw;
      while (diff > Math.PI) diff -= 2 * Math.PI;
      while (diff < -Math.PI) diff += 2 * Math.PI;
      return { turn: Math.abs(diff) < 0.12 ? 0 : Math.sign(diff), dy: best.pos.y - b.pos.y };
    },
    [sc.seek, !!sc.centroid],
  );
  await setKey('KeyD', aim?.turn === 1);
  await setKey('KeyA', aim?.turn === -1);
  if (sc.vertical) {
    await setKey('Space', (aim?.dy ?? 0) > 0.8);
    await setKey('KeyC', (aim?.dy ?? 0) < -0.8);
  }
}

const info = () =>
  page.evaluate(() => {
    const w = window.__hw?.app.world;
    if (!w) return 'title';
    const b = w.body.pos;
    return `${w.stageId} ${w.stage.phase ?? ''} t=${w.stageTime.toFixed(1)} status ${w.status} at ${b.x.toFixed(1)},${b.y.toFixed(1)},${b.z.toFixed(1)}`;
  });

for (const sc of SCENES) {
  keys.clear();
  let frame = 0;
  const dir = join(FRAMES, sc.name);
  if (!PREVIEW) {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
  }
  if (sc.title) {
    // The title screen's living backdrop (src/render/title).
    await newPage();
    for (let i = 0; i < 600 && !(await page.evaluate(() => window.__hw?.app.titleView.backdrop.active && window.__hw.app.titleView.backdrop.draws > 0)); i++) await tick(1);
  } else {
    await freshLife(!!sc.male);
    if (sc.before) await page.evaluate(sc.before);
    if (sc.stage > 0) await page.evaluate((i) => window.__hw.app.debugJump(i), sc.stage);
    await page.click('#btn-play');
    await page.addStyleTag({ content: HIDE });
    if (sc.prep) await page.evaluate(sc.prep);
    // A restored checkpoint shows its stage card again.
    if (sc.replay) {
      await tick(2);
      if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
    }
    // For filming only: strikes miss, so every scene plays out.
    await page.evaluate(() => {
      const w = window.__hw.app.world;
      w.die = () => undefined;
    });
    if (sc.until) for (let i = 0; i < 60 * FPS && !(await page.evaluate(sc.until)); i++) await tick(1);
    if (sc.after) await page.evaluate(sc.after);
  }
  for (const k of sc.keys ?? []) await setKey(k, true);
  for (let i = 0; i < sc.warm * FPS; i++) {
    if (sc.seek && i % 3 === 0) await autopilot(sc);
    await tick();
  }
  const n = Math.round(sc.film * FPS);
  const stillAt = new Map([[Math.min(n - 1, Math.round(n * sc.still)), sc.shot], ...Object.entries(sc.stills ?? {}).map(([f, name]) => [Math.round(n * Number(f)), name])]);
  const at = new Map(Object.entries(sc.at ?? {}).map(([s, fn]) => [Math.round(Number(s) * FPS), fn]));
  const keysAt = new Map(Object.entries(sc.keysAt ?? {}).map(([s, ks]) => [Math.round(Number(s) * FPS), ks]));
  for (let i = 0; i < n; i++) {
    if (at.has(i)) await page.evaluate(at.get(i));
    for (const k of keysAt.get(i) ?? []) await setKey(k, true);
    if (sc.seek && i % 3 === 0) await autopilot(sc);
    await tick();
    if (!PREVIEW) await page.screenshot({ path: join(dir, `f${String(frame++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
    if (sc.stillWhen && !sc.stillDone && (await page.evaluate(sc.stillWhen))) {
      sc.stillDone = true;
      await page.screenshot({ path: `docs/screenshots/${sc.shot}.png` });
      console.log(`  still ${sc.shot} (when): ${await info()}`);
    }
    if (stillAt.has(i) && !(sc.stillWhen && stillAt.get(i) === sc.shot && sc.stillDone)) {
      await page.screenshot({ path: `docs/screenshots/${stillAt.get(i)}.png` });
      console.log(`  still ${stillAt.get(i)}: ${await info()}`);
    }
  }
  for (const k of [...keys]) await setKey(k, false);
  console.log(`${sc.name}: ${n} frames, ${await info()}`);
}
await browser.close();
if (PREVIEW) process.exit(0);

// Hard cuts between scenes: ffmpeg's concat demuxer reads every scene's frames in life order.
const list = join(FRAMES, 'list.txt');
const lines = [];
for (const sc of SCENES_ALL) {
  const dir = join(FRAMES, sc.name);
  if (!existsSync(dir)) {
    console.warn(`no frames for ${sc.name}; left out of the clip`);
    continue;
  }
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.jpg')).sort()) lines.push(`file '${join(dir, f)}'`, `duration ${1 / FPS}`);
}
writeFileSync(list, lines.join('\n') + '\n');
const out = 'docs/media/homewater-clip.webm';
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-r', String(FPS), '-vf', 'scale=1280:720', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '40', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '4', '-an', out]);
console.log(`${out}: ${(statSync(out).size / 1e6).toFixed(2)} MB`);
