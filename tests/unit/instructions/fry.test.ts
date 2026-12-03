/**
 * Instruction tests, fry stage (docs/instructions.md): each test does what a
 * caption or Field guide step says, literally, with the keys it names, after a
 * person's reaction time, and checks the promised result.
 */
import { describe, expect, it } from 'vitest';
import { fryView } from '../../../src/sim/stages/fry';
import { FRY_PLUME } from '../../../src/sim/imprint';
import { advanceGuide, countGuideEvents, freshGuideState, guideKey, guideSnapshot, guideSteps, type GuideState } from '../../../src/ui/tutorial';
import { World } from '../../../src/sim/world';
import type { Difficulty } from '../../../src/sim/params';
import type { Entity } from '../../../src/sim/types';
import { newWorld } from '../helpers';
import { Player, REACTION, READ, SEC, type Key } from '../player';

/** A world at the start of the fry stage (the weed-edge lesson), as a first life or a later one. */
function fryWorld(seed: number, firstLife: boolean, difficulty: Difficulty = 'fieldGuide'): World {
  const { w: w0, p } = newWorld({ seed, difficulty });
  const w = new World(p, { fish: w0.fish, conditions: w0.conditions, difficulty, siblings: 0, seed: seed * 31 + 7, firstLife });
  w.debugJumpTo(1);
  return w;
}

const view = (w: World) => fryView(w)!;
const depth = (w: World) => w.arena.surfaceY - w.body.pos.y;

/** The Field guide, fed every step like App feeds it, so a test can see which step is up. */
class Guided extends Player {
  g: GuideState;
  constructor(w: World) {
    super(w);
    this.g = freshGuideState(guideKey(guideSnapshot(w)));
  }
  override step(): void {
    const from = this.seen.length;
    super.step();
    this.g = countGuideEvents(this.g, this.seen.slice(from));
    this.g = advanceGuide(this.g, guideSnapshot(this.w), 1 / SEC);
  }
  get stepText(): string {
    return guideSteps('fry', null)[this.g.index]?.text ?? '';
  }
}

/** The nearest plankton the player can see (glowing specks), or null. */
function nearestFood(w: World): Entity | null {
  let best: Entity | null = null;
  let bd = Infinity;
  for (const e of w.live('plankton')) {
    const d = Math.hypot(e.pos.x - w.body.pos.x, e.pos.y - w.body.pos.y, e.pos.z - w.body.pos.z);
    if (d < bd) (bd = d), (best = e);
  }
  return best;
}

/** Swim at a point with the keys: steer keys for the heading, rise/dive for the height. */
function swimAt(p: Player, x: number, y: number, z: number, extra: Key[] = []): void {
  // A person lets go of forward to turn sharply onto something close, rather than circling it.
  const b = p.w.body;
  const off = Math.abs(Math.atan2(Math.sin(Math.atan2(z - b.pos.z, x - b.pos.x) - b.yaw), Math.cos(Math.atan2(z - b.pos.z, x - b.pos.x) - b.yaw)));
  const close = Math.hypot(x - b.pos.x, z - b.pos.z) < 4;
  const keys: Key[] = [...(close && off > 0.7 ? [] : (['forward'] as Key[])), ...extra];
  const dy = y - p.w.body.pos.y;
  if (dy > 0.6) keys.push('rise');
  else if (dy < -0.6) keys.push('dive');
  p.toward(x, z, keys, 0.25);
}

/** The pull of the next turn of the day's lines: what a player following them would do now. */
function lakeDayKeys(p: Player): void {
  const v = view(p.w);
  const food = nearestFood(p.w);
  // Day: deep, in dark cold open water (out past the weeds). Dusk and dawn: up, to feed. Night: rest.
  if (v.tod === 'day') {
    const want = -7;
    swimAt(p, 6, want, p.w.body.pos.z, []);
    if (Math.abs(p.w.body.pos.y - want) < 1 && p.w.body.pos.x > 0) p.hold(...(p.w.body.pos.y > want ? (['dive'] as Key[]) : []));
  } else if ((v.tod === 'dusk' || v.tod === 'dawn') && food) swimAt(p, food.pos.x, food.pos.y, food.pos.z);
  else p.letGo();
}

describe('fry: the instructions work when followed literally', () => {
  it('onboarding: swim and turn one way then the other, dive then rise, a burst: each step advances as a person would do it', () => {
    for (const seed of [1, 2, 3]) {
      const w = fryWorld(seed, true);
      const a = new Guided(w);
      a.for(READ);
      expect(a.g.index).toBe(0);
      // "Swim forward and steer: turn one way, then the other."
      a.hold('forward', 'right').for(1);
      a.hold('forward', 'left').for(1);
      a.hold('forward').for(0.5);
      expect(a.g.index, a.stepText).toBe(1);
      a.for(READ);
      // "Change depth: dive, then rise." Held until the fish is seen to go down, then up (about a second and a half each).
      a.hold('forward', 'dive').for(1.5);
      a.hold('forward', 'rise').for(1.5);
      a.hold('forward').for(0.5);
      expect(a.g.index, a.stepText).toBe(2);
      a.for(READ);
      // "Now a burst": the burst key alone.
      a.hold('burst').for(0.6);
      a.letGo().for(0.3);
      expect(a.g.index, a.stepText).toBe(3);
    }
  });

  it('onboarding comes before the weed-edge char: a guided player gets through the first steps before any warning', () => {
    for (const seed of [1, 2, 3, 4]) {
      const w = fryWorld(seed, true);
      const a = new Guided(w);
      a.for(READ);
      a.hold('forward', 'right').for(1);
      a.hold('forward', 'left').for(1);
      a.for(READ);
      a.hold('forward', 'dive').for(1.5);
      a.hold('forward', 'rise').for(1.5);
      a.for(READ);
      a.hold('burst').for(0.6);
      a.letGo().for(READ);
      expect(a.g.index).toBe(3);
      // "Feed: the glowing plankton is just out past the weed edge. Swim through it." From wherever the fish is now.
      a.until(() => a.g.index > 3, 20, (p) => {
        const food = nearestFood(w);
        if (food) swimAt(p, food.pos.x, food.pos.y, food.pos.z);
      });
      if (process.env.FRY_DBG) console.log('ONB', seed, w.stageTime, a.seen.filter((e) => e.type === 'eat').length, a.seen.filter((e) => e.type === 'warning').map((e) => e.key + '@' + e.t.toFixed(1)));
      expect(a.g.index, `seed ${seed}: ${a.stepText}`).toBe(4);
      expect(a.seen.some((e) => e.type === 'warning' && e.key === 'trout'), `seed ${seed}`).toBe(false);
      // Then the next step ("if rings spread, dart into the weeds") is up, with time to read it, before the rings come.
      const t0 = w.stageTime;
      a.letGo().until((p) => p.seen.some((e) => e.type === 'warning' && e.key === 'trout'), 30);
      expect(w.stageTime - t0).toBeGreaterThan(READ);
      expect(a.stepText).toContain('rings');
    }
  });

  it('plankton: from where the lesson starts, the food is straight ahead past the weed edge, and swimming through it feeds', () => {
    for (const seed of [1, 2, 3, 4]) {
      const w = fryWorld(seed, true);
      const a = new Guided(w);
      // The fish starts facing the food: it is ahead, within a dozen lengths.
      const f = nearestFood(w)!;
      const ahead = Math.atan2(f.pos.z - w.body.pos.z, f.pos.x - w.body.pos.x);
      expect(Math.abs(ahead - w.body.yaw)).toBeLessThan(0.6);
      expect(Math.hypot(f.pos.x - w.body.pos.x, f.pos.z - w.body.pos.z)).toBeLessThan(14);
      let eaten = 0;
      a.for(25, (p) => {
        const food = nearestFood(w);
        if (food) swimAt(p, food.pos.x, food.pos.y, food.pos.z);
        eaten = p.seen.filter((e) => e.type === 'eat').length;
        // Before the teaching char comes (the lesson's own test follows it).
        if (eaten >= 5 || p.seen.some((e) => e.type === 'warning')) return true;
      });
      expect(a.seen.filter((e) => e.type === 'eat').length, `seed ${seed}`).toBeGreaterThanOrEqual(5);
      expect(eaten).toBeGreaterThan(0);
    }
  });

  it('fry.lesson / fry.trout: when the rings show, darting back into the weeds saves the fry (both difficulties)', () => {
    for (const difficulty of ['fieldGuide', 'wild'] as const)
      for (const first of [true, false])
        for (const seed of [1, 2, 3, 4, 5, 6]) {
          const w = fryWorld(seed, first, difficulty);
          const a = new Player(w);
          // Feeding at the patch past the weed edge until the rings come.
          const came = a.until(
            (p) => p.seen.some((e) => e.type === 'warning' && e.key === 'trout'),
            30,
            (p) => {
              const food = nearestFood(w);
              if (food) swimAt(p, food.pos.x, food.pos.y, food.pos.z);
            },
          );
          expect(came, `${difficulty} ${first} seed ${seed}`).toBe(true);
          a.for(REACTION);
          // "Dart into the weeds": turn back toward the shallows and burst there.
          a.until((p) => view(w).inWeeds, 6, (p) => p.toward(-25, w.body.pos.z, ['forward', 'burst'], 0.3));
          a.for(3);
          expect(w.status, `${difficulty} first=${first} seed ${seed}`).toBe('playing');
          expect(a.saw('fry.safeWeeds')).toBe(true);
        }
  });

  it('fry.merganser: diving deep, as it says, escapes it in open water (both difficulties)', () => {
    for (const difficulty of ['fieldGuide', 'wild'] as const)
      for (const seed of [1, 2, 3, 4, 5, 6]) {
        const w = fryWorld(seed, false, difficulty);
        const a = new Player(w);
        // Into the summer, then loiter near the surface in open water by day until a merganser lands.
        a.until((p) => view(w).phase === 'summer', 60, (p) => p.toward(-25, 0, ['forward', 'burst']));
        for (const t of w.live('trout')) t.alive = false;
        const came = a.until(
          (p) => p.seen.some((e) => e.type === 'warning' && e.key === 'merganser'),
          60,
          (p) => swimAt(p, 0, -1, 0),
        );
        expect(came, `${difficulty} seed ${seed}`).toBe(true);
        a.for(REACTION);
        // "Dive deep, below where it can follow."
        a.for(8, (p) => {
          p.hold('forward', 'dive');
        });
        expect(w.status, `${difficulty} seed ${seed}`).toBe('playing');
      }
  });

  it('fry.merganser over the weed shallows: the line sends the fry out to open water, where diving works', () => {
    for (const difficulty of ['fieldGuide', 'wild'] as const)
      for (const seed of [1, 2, 3, 4]) {
        const w = fryWorld(seed, false, difficulty);
        const a = new Player(w);
        a.until((p) => view(w).phase === 'summer', 60, (p) => p.toward(-25, 0, ['forward', 'burst']));
        for (const t of w.live('trout')) t.alive = false;
        // Loiter in the shallows over the weeds, near the top.
        const came = a.until(
          (p) => p.seen.some((e) => e.type === 'warning' && e.key === 'merganser'),
          80,
          (p) => swimAt(p, -24, -1, 0),
        );
        expect(came).toBe(true);
        a.for(REACTION);
        // "Dive deep, out in open water": head out past the weed edge, diving.
        a.for(8, (p) => p.hold(...(['forward', 'dive', 'burst'] as Key[])).toward(10, w.body.pos.z, ['forward', 'dive', ...(w.body.energy > 0.3 ? (['burst'] as Key[]) : [])], 0.3));
        expect(w.status, `${difficulty} seed ${seed}`).toBe('playing');
      }
  });

  it.each(['fieldGuide', 'wild'] as const)('the lake days: deep by day, up at dusk and dawn to feed, dive from birds, away from rings: the fry lives through the summer and grows (%s)', (difficulty) => {
    let alive = 0;
    let grown = 0;
    const seeds = [1, 2, 3, 4, 5, 6];
    for (const seed of seeds) {
      const w = fryWorld(seed, true, difficulty);
      const a = new Player(w);
      a.until((p) => view(w).phase === 'summer', 60, (p) => p.toward(-25, 0, ['forward', 'burst']));
      const g0 = view(w).growth;
      let chased = 0;
      a.until(
        (p) => view(w).phase !== 'summer',
        400,
        (p) => {
          // A bird on the surface means dive; rings mean get away into the dark.
          const merg = w.live('merganser').some((m) => m.state !== 'leave');
          if (merg && depth(w) < 7) return void p.hold('forward', 'dive');
          // Rings: dart into the weeds (after a reaction time), bursting while there is energy.
          const char = w.live('trout').find((t) => t.state === 'warn' || t.state === 'chase');
          if (char) {
            chased += 1 / SEC;
            if (chased > REACTION) return void p.toward(-25, w.body.pos.z, ['forward', ...(w.body.energy > 0.15 ? (['burst'] as Key[]) : [])], 0.3);
          } else chased = 0;
          lakeDayKeys(p);
        },
      );
      if (w.status === 'playing') alive++;
      if (process.env.FRY_DBG) console.log('DAYS', seed, w.status, w.deathCause, view(w).growth - g0);
      if (view(w).growth - g0 > 0.5) grown++;
    }
    expect(alive).toBeGreaterThanOrEqual(difficulty === 'wild' ? seeds.length - 2 : seeds.length - 1);
    expect(grown).toBeGreaterThanOrEqual(alive - 1);
  });

  it('fry.winterHint: letting go of forward and resting gets through the winter without starving; bursting about does not', () => {
    for (const style of ['rest', 'burst'] as const) {
      const w = fryWorld(1, false);
      const a = new Player(w);
      a.until((p) => view(w).phase === 'winter', 400, (p) => {
        for (const t of w.live('trout')) t.alive = false;
        for (const m of w.live('merganser')) m.alive = false;
        p.toward(-25, 0, ['forward']);
      });
      expect(view(w).phase).toBe('winter');
      a.for(READ);
      a.until((p) => view(w).phase !== 'winter', 60, (p) => {
        for (const t of w.live('trout')) t.alive = false;
        if (style === 'rest') p.letGo();
        else p.toward(20, 0, ['forward', 'burst']);
      });
      expect(a.saw('fry.starving'), style).toBe(style === 'burst');
    }
  });

  it('fry.merganser: diving straight down over the weed shallows does not escape it (why the line says deep water)', () => {
    let caught = 0;
    for (const seed of [1, 2, 3]) {
      const w = fryWorld(seed, false, 'fieldGuide');
      const a = new Player(w);
      a.until((p) => view(w).phase === 'summer', 60, (p) => p.toward(-25, 0, ['forward', 'burst']));
      for (const t of w.live('trout')) t.alive = false;
      a.until((p) => p.seen.some((e) => e.type === 'warning' && e.key === 'merganser'), 80, (p) => swimAt(p, -24, -1, 0));
      a.for(REACTION);
      a.for(8, (p) => p.toward(-24, 0, ['forward', 'dive']));
      if (w.status !== 'playing') caught++;
    }
    expect(caught).toBeGreaterThan(0);
  });

  it('fry.decide: following the drifting specks to the outlet leaves the lake; going back into the weeds and waiting stays a year', () => {
    for (const seed of [1, 2]) {
      for (const choice of ['leave', 'stay', 'nothing'] as const) {
        const w = fryWorld(seed, false, 'fieldGuide');
        const a = new Player(w);
        a.until((p) => view(w).phase === 'decide' || (view(w).phase === 'skip' && view(w).next === 'decide'), 600, (p) => {
          const v = view(w);
          if (v.phase === 'winter') return void p.letGo();
          for (const t of w.live('trout')) t.alive = false;
          for (const m of w.live('merganser')) m.alive = false;
          p.toward(-25, 0, ['forward']);
        });
        a.until((p) => view(w).phase === 'decide', 10);
        expect(view(w).phase, `seed ${seed}`).toBe('decide');
        for (const t of w.live('trout')) t.alive = false;
        a.for(READ);
        if (choice === 'leave') {
          // "Follow the drifting current to the outlet": the specks drift ahead, toward +x.
          a.until((p) => w.status !== 'playing', 25, (p) => p.toward(30, 0, ['forward']));
          expect(w.status).toBe('stageComplete');
          expect(a.saw('fry.leave')).toBe(true);
        } else if (choice === 'stay') {
          // "Wait in the weeds": back into the weeds behind, and wait there.
          a.until((p) => view(w).phase !== 'decide', 25, (p) => (view(w).inWeeds && w.body.pos.x < -21 ? p.letGo() : p.toward(-26, 0, ['forward'])));
          expect(a.saw('fry.stay')).toBe(true);
          expect(view(w).next).toBe('second');
        } else {
          // Doing neither: the current carries the fish out, and the guide said so.
          a.letGo().until((p) => w.status !== 'playing', 40);
          expect(w.status).toBe('stageComplete');
        }
      }
    }
  });

  it('imprint.fryHint: swimming into the drifting specks of home water near the weeds learns the smell of home', () => {
    const w = fryWorld(1, true);
    const a = new Player(w);
    const before = w.progress.imprint;
    const mid = { x: (FRY_PLUME.start.x + FRY_PLUME.end.x) / 2, y: (FRY_PLUME.start.y + FRY_PLUME.end.y) / 2, z: (FRY_PLUME.start.z + FRY_PLUME.end.z) / 2 };
    a.until((p) => p.saw('imprint.fryHint'), 20);
    a.for(REACTION);
    for (const t of w.live('trout')) t.alive = false;
    a.for(10, (p) => {
      const d = Math.hypot(mid.x - w.body.pos.x, mid.z - w.body.pos.z);
      if (d > 1.5) swimAt(p, mid.x, mid.y, mid.z);
      else p.letGo();
    });
    expect(w.progress.imprint).toBeGreaterThan(before + 0.05);
  });
});
