/**
 * AI first-timer playtest fixes in the lake, the smolt run and at sea (docs/aiplay/fixes-lake-sea.md): what the
 * screen now says and points at, and that the reworded burst lines work when followed literally.
 */
import { describe, expect, it } from 'vitest';
import { fryView } from '../../src/sim/stages/fry';
import { oceanView } from '../../src/sim/stages/ocean';
import type { Difficulty } from '../../src/sim/params';
import type { Entity } from '../../src/sim/types';
import { World } from '../../src/sim/world';
import { FOOD_MARKS, foodMarks, foodPatches, nearestFryFood } from '../../src/render/foodMarks';
import { clampViewPitch, travelPitch } from '../../src/render/cameraRig';
import { CAMERA } from '../../src/render/cameraConfig';
import { clearOfGuide, fryBirdChip } from '../../src/ui/vitals';
import { guideSteps } from '../../src/ui/tutorial';
import captionsFile from '../../src/data/captions.json';
import { breathe, newWorld } from './helpers';

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;
import { Player, REACTION, type Key } from './player';

/** A later life's fry stage, at the weed-edge lesson. */
function fryWorld(seed: number, difficulty: Difficulty = 'fieldGuide'): World {
  const { w: w0, p } = newWorld({ seed, difficulty });
  const w = new World(p, { fish: w0.fish, conditions: w0.conditions, difficulty, siblings: 0, seed: seed * 31 + 7, firstLife: false });
  w.debugJumpTo(1);
  return w;
}

/** Into the lived summer of the lake. */
function summer(seed: number, difficulty: Difficulty = 'fieldGuide'): { w: World; a: Player } {
  const w = fryWorld(seed, difficulty);
  const a = new Player(w);
  a.until(() => fryView(w)!.phase === 'summer', 60, (p) => p.toward(-25, 0, ['forward', 'burst']));
  return { w, a };
}

const food = (id: number, x: number, y: number, z: number, extra: Partial<Entity> = {}): Entity =>
  ({ id, kind: 'plankton', alive: true, pos: { x, y, z }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 0.15, state: '', timer: 0, value: 0, ...extra }) as Entity;

describe('the lake: food on screen', () => {
  it('the Field guide points at food while it asks the fry to feed, and in the lake days', () => {
    const steps = guideSteps('fry', null);
    expect(steps.find((s) => /^Feed:/.test(s.text))?.point).toBe('food');
    expect(steps.find((s) => /lake days/.test(s.text))?.point).toBe('food');
    // ...and in a second summer's lake days (AI first-timer, round three: its own step).
    expect(steps.find((s) => /second summer/.test(s.text))?.point).toBe('food');
    expect(steps.filter((s) => s.point).length).toBe(3);
  });

  it('the food mark goes on the nearest swarm; by day on the nearest deep one when there is one', () => {
    const fish = { x: 0, y: -2, z: 0 };
    const list = [food(1, 1, -1.5, 0), food(2, 6, -7, 0), food(3, 3, -2, 0, { state: 'winter' })];
    expect(nearestFryFood(list, fish, 0, false)?.id).toBe(1);
    expect(nearestFryFood(list, fish, 0, true)?.id).toBe(2);
    // Only shallow food by day: the nearest of it, rather than none.
    expect(nearestFryFood([list[0]!], fish, 0, true)?.id).toBe(1);
    expect(nearestFryFood([food(4, 1, -1, 0, { alive: false })], fish, 0, false)).toBeNull();
    expect(FOOD_MARKS.fryDayDepth).toBeGreaterThan(0);
  });

  it('in the lake, the mark shows only while the guide points, and is labelled food (by day, "deep food" for food down in the cold)', () => {
    const { w } = summer(3);
    expect(foodMarks(w, { pointFood: false, day: true, seasonAge: Infinity })).toEqual([]);
    const m = foodMarks(w, { pointFood: true, day: true, seasonAge: Infinity });
    expect(m.length).toBe(1);
    expect(m[0]!.kind).toBe('food');
    expect(m[0]!.label).toBe(-m[0]!.y >= FOOD_MARKS.fryDayDepth ? 'deep food' : 'food');
    expect(foodMarks(w, { pointFood: true, day: false, seasonAge: Infinity })[0]!.label).toBe('food');
  });

  it('"Go down after it" by day: there is food down in the cold water at the start of a lake day', () => {
    for (const seed of [1, 2, 3, 4]) {
      const { w } = summer(seed);
      expect(fryView(w)!.tod).toBe('day');
      // Let the rich swarms sink a few seconds.
      const a = new Player(w);
      a.for(5, (p) => void p.letGo());
      const deep = w.live('plankton').filter((e) => w.arena.surfaceY - e.pos.y >= w.p.get('fry.warmDepth'));
      expect(deep.length, `seed ${seed}`).toBeGreaterThan(3);
    }
  });

  it('the lines name the gold glow, and the spring specks and the plume stay their own things', () => {
    expect(CAPTIONS['fry.controls.short']).toMatch(/gold/);
    expect(guideSteps('fry', null).find((s) => /^Feed:/.test(s.text))!.text).toMatch(/gold/);
    expect(CAPTIONS['fry.decide.short']).toMatch(/drifting specks/);
  });
});

describe('the lake: where deep enough is', () => {
  it('no chip without a merganser; with one: dive, deep enough, or too shallow over the weed shelf', () => {
    const { w } = summer(2);
    for (const m of w.live('merganser')) m.alive = false;
    expect(fryBirdChip(w)).toBeNull();
    const m = w.spawn('merganser', { x: 0, y: 0, z: 0 }, { radius: 0.6, state: 'warn', timer: 9 });
    const reach = w.p.get('fry.mergReach');
    w.body.pos = { x: 0, y: -(reach - 1.5), z: 0 };
    expect(fryBirdChip(w)).toEqual({ id: 'fry.cue.dive', calm: false });
    w.body.pos = { x: 0, y: -(reach + 0.3), z: 0 };
    expect(fryBirdChip(w)).toEqual({ id: 'fry.cue.deep', calm: true });
    // Over the weed shelf the bed itself is within the bird's reach.
    w.body.pos = { x: -25, y: -2, z: 0 };
    expect(fryBirdChip(w)).toEqual({ id: 'fry.cue.shallow', calm: false });
    m.state = 'leave';
    expect(fryBirdChip(w)).toBeNull();
    for (const id of ['fry.cue.deep', 'fry.cue.dive', 'fry.cue.shallow']) expect(CAPTIONS[id]).toBeTruthy();
  });

  it.each(['fieldGuide', 'wild'] as const)('"deep enough" is true: a fry held below the chip line is never taken by a merganser (%s)', (difficulty) => {
    for (const seed of [1, 2, 3]) {
      const { w, a } = summer(seed, difficulty);
      for (const t of w.live('trout')) t.alive = false;
      const reach = w.p.get('fry.mergReach');
      w.body.pos = { x: 2, y: -1.5, z: 0 };
      // Loiter high until a bird lands, then dive until the chip says deep enough, and stay there.
      a.until((p) => p.seen.some((e) => e.type === 'warning' && e.key === 'merganser'), 60, (p) => void p.hold(...(w.body.pos.y < -1.5 ? (['rise'] as Key[]) : [])));
      a.for(REACTION);
      a.for(10, (p) => {
        const chip = fryBirdChip(w);
        p.hold(...(chip && !chip.calm ? (['dive'] as Key[]) : w.arena.surfaceY - w.body.pos.y < reach + 0.4 ? (['dive'] as Key[]) : []));
      });
      expect(w.status, `${difficulty} seed ${seed}`).toBe('playing');
    }
  });
});

describe('the lake: a Dolly Varden in the deep by day', () => {
  it.each(['fieldGuide', 'wild'] as const)('"If one chases, swim on away from it into the dark: it soon loses you" (%s)', async (difficulty) => {
    const run = (respond: 'away' | 'nothing'): number => {
      let alive = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const { w, a } = summer(seed, difficulty);
        for (const m of w.live('merganser')) m.alive = false;
        const ts = w.live('trout');
        for (const t of ts.slice(1)) t.alive = false;
        const t = ts[0]!;
        w.body.pos = { x: 4, y: -7, z: 0 };
        w.body.yaw = 0;
        w.body.energy = 1;
        t.pos = { x: 1.8, y: -7, z: 0.8 };
        t.state = 'warn';
        t.timer = w.p.get('fry.troutWarning');
        a.for(REACTION, (p) => void p.hold('forward'));
        a.for(8, (p) => {
          (w.stage as { mergTimer: number }).mergTimer = 1e9;
          if (respond === 'nothing') return void p.letGo();
          p.hold('forward');
          p.faceKeys(Math.atan2(w.body.pos.z - t.pos.z, w.body.pos.x - t.pos.x), 0.3);
        });
        if (w.status === 'playing') alive++;
      }
      return alive / 12;
    };
    expect(run('away')).toBe(1);
    await breathe();
    expect(run('nothing')).toBeLessThan(0.5);
  });
});

// ---------- The smolt run: bursts that end ----------

type Predator = 'char' | 'merganser';
const scratch = (w: World) => w.stage as unknown as { birdTimer: number; mergTimer: number; sealTimer: number };
function smolt(seed: number, d: Difficulty, only: Predator, x: number, depth?: number): { w: World; pl: Player } {
  const { w } = newWorld({ startStage: 2, seed, difficulty: d, set: { 'smolt.channelChoice.enabled': 0 } });
  if (only !== 'char') for (const t of w.live('trout')) t.alive = false;
  for (const s of w.live('smolt')) s.alive = false;
  w.body.pos.x = x;
  if (depth !== undefined) w.body.pos.y = -depth;
  const pl = new Player(w);
  const quiet = () => {
    const s = scratch(w);
    s.birdTimer = 1e9;
    s.sealTimer = 1e9;
    if (only !== 'merganser') s.mergTimer = 1e9;
  };
  quiet();
  const step = pl.step.bind(pl);
  pl.step = () => {
    quiet();
    step();
  };
  return { w, pl };
}
/** Share that lives, and the mean energy left, over seeds; `make` builds a fresh response per life. */
function outcome(kind: Predator, make: () => (pl: Player) => void, d: Difficulty, x: number, depth: number | undefined, seconds: number): { alive: number; energy: number } {
  let alive = 0;
  let energy = 0;
  const n = 30;
  for (let i = 0; i < n; i++) {
    const { w, pl } = smolt(300 + i, d, kind, x, depth);
    if (kind === 'merganser') scratch(w).mergTimer = 2.5;
    if (kind === 'char') w.stageTime = w.p.get('smolt.charStartGrace');
    pl.hold('forward');
    if (!pl.waitFor(kind, 30)) throw new Error(`no ${kind} warning`);
    const r = make();
    pl.for(seconds, () => r(pl));
    if (w.status === 'playing') alive++;
    energy += w.body.energy;
  }
  return { alive: alive / n, energy: energy / n };
}

describe('the smolt run: "let go once it is past"', () => {
  it.each(['fieldGuide', 'wild'] as const)('merganser: a burst on downstream right away, a second or two, then stop, gets clear and keeps energy that holding on spends (%s)', (d) => {
    const burstFor = (secs: number) => () => {
      let t = 0;
      return (pl: Player) => {
        t += 1 / 60;
        // From the moment the warning is seen (waitFor already waited a reaction time).
        pl.hold('forward', ...(t < secs ? (['burst'] as Key[]) : []));
        pl.faceKeys(0, 0.3);
      };
    };
    const short = outcome('merganser', burstFor(2), d, 100, 1.5, 6);
    const held = outcome('merganser', burstFor(60), d, 100, 1.5, 6);
    expect(short.alive).toBeGreaterThanOrEqual(0.9);
    expect(short.energy).toBeGreaterThan(held.energy + 0.3);
  });

  it.each(['fieldGuide', 'wild'] as const)('char at the outlet: bursting as it closes in, and letting go once it is past, gets clear with energy to spare (%s)', (d) => {
    const near = (r: number) => () => (pl: Player) => {
      const c = pl.w.live('trout').some((t) => t.state === 'chase' && Math.hypot(t.pos.x - pl.w.body.pos.x, t.pos.y - pl.w.body.pos.y, t.pos.z - pl.w.body.pos.z) < r);
      pl.hold('forward', ...(c ? (['burst'] as Key[]) : []));
      pl.faceKeys(0, 0.3);
    };
    const closing = outcome('char', near(2.5), d, 6, undefined, 8);
    const allLunge = outcome('char', near(99), d, 6, undefined, 8);
    expect(closing.alive).toBeGreaterThanOrEqual(0.95);
    expect(closing.energy).toBeGreaterThan(allLunge.energy);
  });

  it('the lines say how long to burst, and to let go', () => {
    expect(CAPTIONS['smolt.merganser.short']).toMatch(/a second or two, then stop/);
    expect(CAPTIONS['smolt.char.short']).toMatch(/let go once it is past/);
    expect(guideSteps('smolt', null).find((s) => /lake outlet/.test(s.text))!.text).toMatch(/let go once it is past/);
  });
});

// ---------- At sea ----------

describe('at sea: the two food patches and the hunters passing', () => {
  it('foodPatches groups food by its patch, thickest first', () => {
    const a = { x: -13, y: -4, z: 4 };
    const b = { x: 13, y: -18, z: 4 };
    const mk = (id: number, home: typeof a) => ({ ...food(id, home.x, home.y, home.z), kind: 'herring', home }) as Entity;
    const list = [mk(1, a), mk(2, b), mk(3, a), mk(4, a)];
    const ps = foodPatches(list);
    expect(ps.map((p) => p.count)).toEqual([3, 1]);
    expect(ps[0]!.thick).toBe(true);
  });

  it('a season starts with "thick food" on the sim\'s richer patch and "thin food" on the other; they fade once the fish is among the food', () => {
    const { w } = newWorld({ startStage: 3, seed: 5 });
    const v = oceanView(w)!;
    expect(v.patches.filter((p) => p.rich).length).toBe(1);
    const marks = foodMarks(w, { pointFood: false, day: false, seasonAge: 0 });
    const rich = v.patches.find((p) => p.rich)!;
    const thick = marks.find((m) => m.label === 'thick food')!;
    expect(Math.hypot(thick.x - rich.x, thick.y - rich.y, thick.z - rich.z)).toBeLessThan(1e-6);
    expect(marks.some((m) => m.label === 'thin food')).toBe(true);
    // Later in the season, beside a patch: no marks.
    const thin = v.patches.find((p) => !p.rich)!;
    w.body.pos = { x: thin.x, y: thin.y, z: thin.z };
    expect(foodMarks(w, { pointFood: false, day: false, seasonAge: FOOD_MARKS.seaShow + 1 }).filter((m) => m.kind === 'food')).toEqual([]);
    // Far from both: back again.
    w.body.pos = { x: 0, y: -12, z: -40 };
    expect(foodMarks(w, { pointFood: false, day: false, seasonAge: 60 }).filter((m) => m.kind === 'food').length).toBe(2);
  });

  it('a hunter making its pass gets a "passing" mark', () => {
    const { w } = newWorld({ startStage: 3, seed: 5 });
    w.spawn('shark', { x: 10, y: -21, z: 10 }, { radius: 1, state: 'pass', timer: 5 });
    expect(foodMarks(w, { pointFood: false, day: false, seasonAge: 99 }).filter((m) => m.kind === 'sighting').map((m) => m.label)).toEqual(['shark passing']);
  });
});

// ---------- Camera and HUD helpers ----------

describe('the view never tips onto the bed or the sky', () => {
  it('a look point far below or above is brought back within the view\'s limits, but never so far the fish leaves the frame', () => {
    const lim = CAMERA.viewPitch.chase;
    const cam = { x: 0, y: 0, z: 0 };
    const fish = { x: 1.5, y: -0.3, z: 0 };
    const down = { x: 2, y: -10, z: 0 };
    clampViewPitch(cam, down, fish, lim, CAMERA.viewPitch.fishMargin);
    expect(Math.atan2(down.y, 2)).toBeCloseTo(-lim.down, 5);
    const up = { x: 2, y: 10, z: 0 };
    clampViewPitch(cam, up, fish, lim, CAMERA.viewPitch.fishMargin);
    expect(Math.atan2(up.y, 2)).toBeCloseTo(lim.up, 5);
    // A fish steeply below the camera widens the limit so it stays inside the frame.
    const lowFish = { x: 1, y: -2, z: 0 };
    const look = { x: 2, y: -10, z: 0 };
    clampViewPitch(cam, look, lowFish, lim, CAMERA.viewPitch.fishMargin);
    expect(-Math.atan2(look.y, 2)).toBeGreaterThan(-Math.atan2(lowFish.y, 1) - 1e-9);
    // Within the limits: untouched.
    const ok = { x: 2, y: -0.5, z: 0 };
    clampViewPitch(cam, ok, fish, lim, CAMERA.viewPitch.fishMargin);
    expect(ok.y).toBe(-0.5);
  });
});

describe('the camera follows the way the fish travels, not only its tilt', () => {
  it('a fish nosed down into the bed (still) is followed level; diving, at the slower of its tilt and its travel', () => {
    expect(travelPitch({ pitch: -1.1, vel: { x: 0, y: 0, z: 0 } })).toBe(0);
    expect(travelPitch({ pitch: -1.1, vel: { x: 1, y: 0, z: 0 } })).toBe(0);
    expect(travelPitch({ pitch: -1.1, vel: { x: 1, y: -0.5, z: 0 } })).toBeCloseTo(Math.atan2(-0.5, 1), 6);
    expect(travelPitch({ pitch: -0.2, vel: { x: 1, y: -2, z: 0 } })).toBe(-0.2);
    // Tilted up but sinking: level.
    expect(travelPitch({ pitch: 0.6, vel: { x: 1, y: -0.5, z: 0 } })).toBe(0);
    expect(CAMERA.viewPitch.riseShare).toBeLessThan(1);
  });
});

describe('markers keep off the Field guide\'s box', () => {
  it('a marker on the box moves below it or to its right; others stay', () => {
    const box = { left: 0.01, top: 0.09, right: 0.31, bottom: 0.25 };
    const ms = [
      { x: 0.06, y: 0.24 },
      { x: 0.29, y: 0.12 },
      { x: 0.6, y: 0.5 },
    ];
    clearOfGuide(ms, box);
    expect(ms[0]!.y).toBeGreaterThan(box.bottom);
    expect(ms[1]!.x).toBeGreaterThan(box.right);
    expect(ms[2]).toEqual({ x: 0.6, y: 0.5 });
    expect(clearOfGuide([{ x: 0.1, y: 0.1 }], null)).toEqual([{ x: 0.1, y: 0.1 }]);
  });
});
