// The fish shadows' review scenes (tests/smoke/shadow-shots.mjs pictures, scripts/shadow-cost.mjs timings): each sets
// its moment up through window.__hw (stage jumps, the year's run, placing the fish) and holds the camera at an offset
// from the fish (back along its heading, side to its left, up; the point it looks at ahead of the fish and dy above it).
import { SCENES as LOOK_SCENES, steps } from './lookScenes.mjs';

const look = (name) => LOOK_SCENES.find((s) => s.name === name);
// Runs in the page, so it can't call helpers from here: each setup clears the river's bears and lures itself.
const quietRiver = () => {
  const w = window.__hw.app.world;
  for (const b of w.live('bear')) b.alive = false;
  for (const l of w.live('lure')) l.alive = false;
};

// stage: the stage index jumped to; run: the year's run (spawning crowd); habitat; setup/after run in the page.
export const SCENES = [
  {
    name: 'grounds',
    // A big run's crowded creek grounds, seen from above the female's gravel.
    stage: 5,
    habitat: 'creek',
    run: 2.4,
    setup: look('creek').setup,
    after: look('creek').after,
    steps: 600,
    cam: { back: 2.5, side: 1.0, up: 1.35, ahead: 2.5, dy: -1.2 },
  },
  {
    name: 'female',
    // The player's female low over her gravel, the camera close and low (the look test's creek shot).
    stage: 5,
    habitat: 'creek',
    run: 1,
    setup: look('creek').setup,
    after: look('creek').after,
    steps: 600,
    cam: { back: 2.2, side: 1.3, up: 1.0, ahead: 1.4, dy: -0.8 },
  },
  {
    name: 'river',
    // The home river: the player close over the bed of a pool below the rapids, the school gone on ahead.
    stage: 4,
    setup: quietRiver,
    after: () => {
      const w = window.__hw.app.world;
      for (const b of w.live('bear')) b.alive = false;
      for (const l of w.live('lure')) l.alive = false;
      const z = w.stage.homeMouth;
      const x = 124;
      w.body.pos = { x, y: w.arena.floor(x, z) + 0.3, z };
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.yaw = 0;
      w.body.pitch = 0;
    },
    // After the last steps: the school met at the mouth is sent off, so the picture is the player's own shadow.
    post: () => {
      for (const m of window.__hw.app.world.live('migrant')) m.alive = false;
    },
    steps: 60,
    cam: { back: 2.2, side: 1.2, up: 0.9, ahead: 1.2, dy: -0.6 },
  },
  {
    name: 'migrants',
    // Fellow migrants round the player in a pool of the home river.
    stage: 4,
    setup: quietRiver,
    after: () => {
      const w = window.__hw.app.world;
      for (const b of w.live('bear')) b.alive = false;
      for (const l of w.live('lure')) l.alive = false;
      const z = w.stage.homeMouth;
      const x = 124;
      w.body.pos = { x, y: w.arena.floor(x, z) + 0.45, z };
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.yaw = 0;
      w.body.pitch = 0;
    },
    steps: 60,
    cam: { back: 2.6, side: 1.5, up: 1.3, ahead: 1.6, dy: -0.9 },
  },
  {
    ...look('smolt'),
    name: 'smolt',
    // The smolt run at night, the player and its school low over the river bed.
    after: () => {
      const w = window.__hw.app.world;
      const b = w.body.pos;
      const lift = w.arena.floor(b.x, b.z) + 0.7 - b.y;
      b.y += lift;
      for (const m of w.live('smolt')) m.pos.y = Math.max(w.arena.floor(m.pos.x, m.pos.z) + 0.4, m.pos.y + lift);
    },
    cam: { back: 2.2, side: 1.0, up: 1.1, ahead: 1.6, dy: -0.8 },
  },
  {
    ...look('estuary'),
    name: 'estuary',
    // First light in the estuary, the school low over the sand.
    after: () => {
      const w = window.__hw.app.world;
      const b = w.body.pos;
      const lift = w.arena.floor(b.x, b.z) + 0.7 - b.y;
      b.y += lift;
      for (const m of w.live('smolt')) m.pos.y = Math.max(w.arena.floor(m.pos.x, m.pos.z) + 0.4, m.pos.y + lift);
    },
    cam: { back: 2.2, side: 1.0, up: 1.1, ahead: 1.6, dy: -0.8 },
  },
  {
    ...look('fry'),
    name: 'fry',
    // A summer morning in the lake, the fry low over the open bed just past the weeds.
    after: () => {
      const w = window.__hw.app.world;
      for (const e of w.entities) if (['trout', 'merganser'].includes(e.kind)) e.alive = false;
      const b = w.body.pos;
      b.z -= 4;
      b.y = w.arena.floor(b.x, b.z) + 0.25;
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.pitch = 0;
    },
    cam: { back: 1.4, side: 0.6, up: 0.75, ahead: 0.9, dy: -0.4 },
  },
];

/**
 * A page at `url` with a seeded lineage founded (a female, quick start) and its first stage's card up; the picture held
 * still (no render time passes, as in photo mode). photo: the photographic look's setting; aids: leave the game's aids
 * on (otherwise Documentary view, so no "this is you" glow or ring over the picture).
 */
export async function bootLineage(page, url, { photo = false, aids = false } = {}) {
  await page.addInitScript(
    ([a, ph]) => {
      window.__aidsOn = a;
      let seed = 20261215;
      Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      window.__seedRandom = (n) => (seed = n);
      localStorage.setItem('homewater.settings', JSON.stringify({ gore: 'documentary', volume: 0, muted: true, contentSeen: true, look: ph ? 'photographic' : 'natural' }));
      localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, documentaryView: !a }));
      Element.prototype.requestPointerLock = function () {};
    },
    [aids, photo],
  );
  await page.goto(url);
  await page.waitForFunction(() => window.__hw?.app?.renderer);
  await page.evaluate(() => {
    const r = window.__hw.app.renderer;
    const draw = r.render.bind(r);
    r.render = (w) => draw(w, 0);
  });
  await page.evaluate(() => window.__seedRandom(4242));
  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  await page.locator('.grid3 button.choice', { hasText: '♀' }).first().click().catch(() => {});
  await page.evaluate(() => {
    window.__seedRandom(4243);
    document.getElementById('btn-setup-next').click();
  });
  await page.waitForSelector('#btn-accept-name');
  await page.evaluate(() => {
    window.__seedRandom(4244);
    document.getElementById('btn-accept-name').click();
  });
}

/** Jump to the scene's stage, set its moment up and hold the camera. */
export async function setScene(page, sc) {
  await page.evaluate(
    ([k, habitat, run]) => {
      const app = window.__hw.app;
      if (habitat) app.world.fish.habitat = habitat;
      if (run) {
        app.world.conditions.runSize = run;
        delete app.world.conditions.harvestRate;
      }
      app.debugJump(k);
    },
    [sc.stage ?? 0, sc.habitat ?? null, sc.run ?? null],
  );
  await page.evaluate(() => {
    document.getElementById('btn-play').click();
    window.__hw.app.mode = 'menu';
  });
  if (sc.marker) await page.evaluate((m) => window.__hw.app.world.startStage(window.__hw.app.world.stageIndex, m), sc.marker);
  await page.evaluate(sc.setup);
  await steps(page, sc.steps ?? 60);
  if (sc.after) {
    await page.evaluate(sc.after);
    await steps(page, 6);
  }
  if (sc.post) {
    await page.evaluate(sc.post);
    await steps(page, 1);
  }
  await page.evaluate((c) => {
    const app = window.__hw.app;
    const r = app.renderer;
    const b = app.world.body;
    const fx = Math.cos(b.yaw);
    const fz = Math.sin(b.yaw);
    const p = b.pos;
    // Kept under the surface, as the play camera is.
    const pos = [p.x - fx * c.back + fz * c.side, Math.min(p.y + c.up, app.world.arena.surfaceY - 0.25), p.z - fz * c.back - fx * c.side];
    const at = [p.x + fx * c.ahead, p.y + c.dy, p.z + fz * c.ahead];
    r.updateCamera = () => {
      r.camera.position.set(pos[0], pos[1], pos[2]);
      r.camera.lookAt(at[0], at[1], at[2]);
    };
    if (window.__aidsOn) {
      app.world.step = () => {};
      app.mode = 'playing';
    }
  }, sc.cam);
}
