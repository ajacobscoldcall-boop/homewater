// The look's review scenes, one per place (tests/smoke/look-shots.mjs pictures, scripts/look-cost.mjs timings).
// Each sets its moment up through window.__hw and holds the camera at an offset from the fish.

export async function steps(page, n) {
  for (let i = 0; i < n; i += 6) {
    await page.evaluate(() => window.__hw.step(6));
    await page.waitForTimeout(8);
  }
}

// One pair per place. Each scene sets its moment up through window.__hw (stage jumps, checkpoints, placing the fish)
// and holds the camera at an offset from the fish: back (behind it, along its heading), side (to its left), up, and the
// point it looks at, ahead of the fish and dy above it.
export const SCENES = [
  {
    name: 'egg',
    // The alevin in its nest among the stones, facing into the flow.
    setup: () => {
      const w = window.__hw.app.world;
      for (let i = 0; i < 60 && w.stage.phase !== 'alevin'; i++) window.__hw.step(30);
      w.body.yaw = (w.stage.currentAngle ?? 0) + Math.PI;
    },
    cam: { back: 0.85, side: 0.55, up: 0.32, ahead: 0.1, dy: -0.02 },
  },
  {
    name: 'fry',
    stage: 1,
    // A summer morning on the lake's weed shelf.
    setup: () => {
      const w = window.__hw.app.world;
      for (const e of w.entities) if (['trout', 'merganser'].includes(e.kind)) e.alive = false;
      w.stage.lessonTimer = 1e9;
      w.body.pos.y = Math.max(w.body.pos.y, w.arena.floor(w.body.pos.x, w.body.pos.z) + 0.6);
    },
    cam: { back: 2.6, side: 1.4, up: 0.6, ahead: 1.2, dy: -0.25 },
  },
  {
    name: 'ice',
    stage: 1,
    marker: 1,
    // The fry's winter under the lake ice.
    setup: () => {
      const w = window.__hw.app.world;
      for (const e of w.entities) if (['trout', 'merganser'].includes(e.kind)) e.alive = false;
    },
    cam: { back: 2.4, side: 1.2, up: -0.3, ahead: 1, dy: 0.6 },
  },
  {
    name: 'smolt',
    stage: 2,
    // The smolt run at night with the school.
    setup: () => {
      const w = window.__hw.app.world;
      for (const e of w.entities) if (['birdShadow', 'seal', 'merganser', 'trout', 'gull'].includes(e.kind)) e.alive = false;
    },
    steps: 240,
    cam: { back: 3.2, side: 1.8, up: 0.5, ahead: 1.5, dy: -0.2 },
  },
  {
    name: 'estuary',
    stage: 2,
    marker: 1,
    // The brackish estuary at first light, the school moved on with the fish.
    setup: () => {
      const w = window.__hw.app.world;
      const shift = w.p.get('smolt.estuaryStart') + 45 - w.body.pos.x;
      w.body.pos.x += shift;
      w.body.pos.y = -2.4;
      w.body.yaw = 0;
      for (const e of w.live('smolt')) e.pos.x += shift;
      for (const e of w.entities) if (['birdShadow', 'seal', 'merganser', 'trout', 'gull'].includes(e.kind)) e.alive = false;
    },
    steps: 30,
    cam: { back: 3.2, side: 1.8, up: 0.4, ahead: 1.5, dy: -0.2 },
  },
  {
    name: 'ocean',
    stage: 3,
    // Open water at the edge of the season's richer food patch.
    setup: () => {
      const w = window.__hw.app.world;
      for (const e of w.entities) if (['seal', 'orca', 'shark'].includes(e.kind)) e.alive = false;
      const pa = [...(w.stage.patches ?? [])].sort((x, y) => y.budget - x.budget)[0];
      if (pa) {
        w.body.pos = { x: pa.center.x - 6, y: pa.center.y + 0.5, z: pa.center.z - 2 };
        w.body.yaw = Math.atan2(2, 6);
      }
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.pitch = 0;
    },
    steps: 12,
    cam: { back: 4.5, side: 2.2, up: 0.8, ahead: 3, dy: -0.3 },
  },
  {
    name: 'coast',
    stage: 4,
    // At sea on the approach: the shelf, the track and the first net line ahead.
    setup: () => {
      const w = window.__hw.app.world;
      w.body.pos.y = Math.max(w.body.pos.y, w.arena.floor(w.body.pos.x, w.body.pos.z) + 1.5);
    },
    steps: 120,
    cam: { back: 4.2, side: 2, up: 0.9, ahead: 3, dy: -0.6 },
  },
  {
    name: 'falls',
    stage: 4,
    // The plunge pool, the falls ahead.
    setup: () => {
      const w = window.__hw.app.world;
      const hm = w.stage.homeMouth;
      const f = w.stage.falls;
      for (const b of w.live('bear')) b.alive = false;
      for (const l of w.live('lure')) l.alive = false;
      for (const m of w.live('migrant')) m.alive = false;
      w.body.pos = { x: 149.4, y: -1.1, z: hm + f.notchZ };
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.yaw = 0;
      w.body.pitch = 0;
    },
    steps: 6,
    cam: { back: 3.6, side: 1.6, up: 0.2, ahead: 4, dy: 0.3 },
  },
  {
    name: 'lake',
    stage: 4,
    // Across the nursery lake along the home plume.
    setup: () => {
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
    },
    steps: 6,
    cam: { back: 4.2, side: 2, up: 0.7, ahead: 3, dy: -0.5 },
  },
  ...['creek', 'river', 'beach'].map((habitat) => ({
    name: habitat,
    stage: 5,
    habitat,
    // The spawning grounds in a typical run, the female over the gravel.
    setup: () => {
      const w = window.__hw.app.world;
      w.stage.bearTimer = 1e9;
      for (const b of w.live('bear')) {
        b.state = 'patrol';
        b.timer = 99;
      }
    },
    after: () => {
      const w = window.__hw.app.world;
      const ps = w.live('gravelPatch').sort((a, b) => a.pos.x - b.pos.x);
      const g = ps[Math.floor(ps.length / 2)];
      if (g) {
        w.body.pos = { x: g.pos.x - 1.2, y: w.arena.floor(g.pos.x, g.pos.z) + 0.5, z: g.pos.z };
        w.body.vel = { x: 0, y: 0, z: 0 };
        w.body.yaw = 0;
        w.body.pitch = 0;
      }
    },
    steps: 600,
    cam: { back: 2.6, side: 1.6, up: 0.55, ahead: 1.6, dy: -0.35 },
  })),
];

export async function stageScene(page, sc) {
  await page.evaluate(([k, habitat]) => {
    const app = window.__hw.app;
    if (habitat) {
      app.world.fish.habitat = habitat;
      app.world.conditions.runSize = 1;
      delete app.world.conditions.harvestRate;
    }
    if (k > 0 || app.world.stageIndex !== 0) app.debugJump(k);
  }, [sc.stage ?? 0, sc.habitat ?? null]);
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
  await page.evaluate((c) => {
    const app = window.__hw.app;
    const r = app.renderer;
    const b = app.world.body;
    const fx = Math.cos(b.yaw);
    const fz = Math.sin(b.yaw);
    const p = b.pos;
    const pos = [p.x - fx * c.back + fz * c.side, p.y + c.up, p.z - fz * c.back - fx * c.side];
    const at = [p.x + fx * c.ahead, p.y + c.dy, p.z + fz * c.ahead];
    r.updateCamera = () => {
      r.camera.position.set(pos[0], pos[1], pos[2]);
      r.camera.lookAt(at[0], at[1], at[2]);
    };
    // With the aids shown, the HUD runs (the game's own frame loop) while the sim holds still.
    if (window.__aids) {
      app.world.step = () => {};
      app.mode = 'playing';
    }
  }, sc.cam);
}

/** Running dry's creek at full water, the fish in a pool below the first riffle. */
export async function dryScene(page) {
  await page.click('#btn-challenge');
  await page.waitForSelector('#dry-intro');
  await page.click('#btn-dry-begin');
  await page.waitForFunction(() => window.__hw.app.world?.challenge === 'dryRun');
  await page.evaluate(() => {
    const app = window.__hw.app;
    app.mode = 'menu';
    const w = app.world;
    w.body.pos = { x: 46, y: -1.2, z: -0.6 };
    w.body.vel = { x: 0, y: 0, z: 0 };
    w.body.yaw = 0;
    w.body.pitch = 0;
  });
  await steps(page, 6);
  await page.evaluate(() => {
    const app = window.__hw.app;
    const r = app.renderer;
    const p = app.world.body.pos;
    r.updateCamera = () => {
      r.camera.position.set(p.x - 3.4, p.y + 0.35, p.z - 1.8);
      r.camera.lookAt(p.x + 2.5, p.y - 0.15, p.z);
    };
    if (window.__aids) {
      app.world.step = () => {};
      app.mode = 'playing';
    }
  });
}

