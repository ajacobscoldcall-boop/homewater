/**
 * Instruction tests for the smolt run and its estuary (docs/instructions.md):
 * each test does what a line or Field guide step says, with the keys it names,
 * as a new player would, and checks the promised result.
 */
import { describe, expect, it } from 'vitest';
import { smoltSection, smoltView } from '../../../src/sim/stages/smolt';
import type { Difficulty } from '../../../src/sim/params';
import type { Entity } from '../../../src/sim/types';
import type { World } from '../../../src/sim/world';
import { advanceGuide, countGuideEvents, freshGuideState, guideKey, guideSnapshot, guideSteps, type GuideState } from '../../../src/ui/tutorial';
import { newWorld } from '../helpers';
import { Player, REACTION, READ } from '../player';

const SMOLT = 2;
type Predator = 'char' | 'bird' | 'merganser' | 'seal';

interface SmoltScratch {
  birdTimer: number;
  mergTimer: number;
  sealTimer: number;
  grace: number;
}
const scratch = (w: World) => w.stage as unknown as SmoltScratch;

/** A smolt run with only the named predators active (null: none). */
function smolt(opts: { seed?: number; difficulty?: Difficulty; only?: Predator[]; school?: boolean; x?: number; depth?: number } = {}): { w: World; pl: Player } {
  const { w } = newWorld({ startStage: SMOLT, seed: opts.seed ?? 11, difficulty: opts.difficulty ?? 'fieldGuide' });
  const only = new Set(opts.only ?? []);
  if (!only.has('char')) for (const t of w.live('trout')) t.alive = false;
  if (opts.school === false) for (const s of w.live('smolt')) s.alive = false;
  if (opts.x !== undefined) {
    w.body.pos.x = opts.x;
    for (const s of w.live('smolt')) s.pos.x += opts.x - 6;
  }
  if (opts.depth !== undefined) w.body.pos.y = -opts.depth;
  const pl = new Player(w);
  const quiet = () => {
    const s = scratch(w);
    if (!only.has('bird')) s.birdTimer = 1e9;
    if (!only.has('merganser')) s.mergTimer = 1e9;
    if (!only.has('seal')) s.sealTimer = 1e9;
  };
  quiet();
  // Keep the other predators away for the whole test.
  const step = pl.step.bind(pl);
  pl.step = () => {
    quiet();
    step();
  };
  return { w, pl };
}

/** Run the Field guide's steps alongside the player. */
function guide(pl: Player): { state: () => GuideState; tick: () => void } {
  const w = pl.w;
  let st = freshGuideState(guideKey(guideSnapshot(w)));
  let seen = 0;
  return {
    state: () => st,
    tick: () => {
      st = countGuideEvents(st, pl.seen.slice(seen));
      seen = pl.seen.length;
      st = advanceGuide(st, guideSnapshot(w), 1 / 60);
    },
  };
}

const near = (w: World, r = 6) => w.live('smolt').filter((s) => Math.hypot(s.pos.x - w.body.pos.x, s.pos.y - w.body.pos.y, s.pos.z - w.body.pos.z) < r).length;
const awayFrom = (w: World, e: Entity) => Math.atan2(w.body.pos.z - e.pos.z, w.body.pos.x - e.pos.x);
/** Square to the line from the predator to the fish, on the side the fish is already turned toward. */
function across(w: World, e: Entity): number {
  const a = awayFrom(w, e);
  const l = a - Math.PI / 2;
  const r = a + Math.PI / 2;
  const dl = Math.abs(Math.atan2(Math.sin(l - w.body.yaw), Math.cos(l - w.body.yaw)));
  const dr = Math.abs(Math.atan2(Math.sin(r - w.body.yaw), Math.cos(r - w.body.yaw)));
  return dl < dr ? l : r;
}

/** Wait for a warning (and a reaction time), keys as they are. */
function warned(pl: Player, kind: string, seconds: number): boolean {
  return pl.waitFor(kind, seconds);
}

describe('smolt run: the school', () => {
  it('"Keep a few other smolts close as you swim downstream" (W): holding W keeps the school round the fish and the step completes', () => {
    const { w, pl } = smolt();
    const g = guide(pl);
    pl.hold('forward');
    let closeFrames = 0;
    let frames = 0;
    pl.for(12, () => {
      g.tick();
      frames++;
      if (near(w) >= 3) closeFrames++;
    });
    expect(closeFrames / frames).toBeGreaterThan(0.9);
    expect(g.state().index).toBeGreaterThan(0);
  });

  it('holding W and burst all the way does leave the school behind (the school is real, not glued on)', () => {
    const { w, pl } = smolt();
    pl.hold('forward', 'burst');
    pl.for(2.5);
    expect(near(w)).toBeLessThan(3);
  });

  it('"Back into the thick of the school" after a near miss: easing off (S) for a moment brings the others back round', () => {
    const { w, pl } = smolt();
    pl.hold('forward', 'burst');
    pl.for(2.5);
    expect(near(w)).toBeLessThan(3);
    // Even from 13 lengths ahead, a couple of seconds of easing off brings them back.
    pl.hold('easeOff');
    expect(pl.until(() => near(pl.w) >= 3, 3)).toBe(true);
  });
});

describe('smolt run: the memory of home', () => {
  it('"swimming calmly with the school, without panicking, helps the smell of this river stay with you": W alone learns more than W with bursts', () => {
    const learned = (bursts: boolean) => {
      const { w, pl } = smolt();
      const before = w.progress.imprint;
      let t = 0;
      pl.for(20, () => {
        t++;
        // A panicky player: a burst every couple of seconds.
        pl.hold('forward', ...(bursts && t % 120 < 50 ? (['burst'] as const) : []));
      });
      return w.progress.imprint - before;
    };
    expect(learned(false)).toBeGreaterThan(learned(true) * 1.3);
  });
});

describe('smolt run: predators', () => {
  /** Survival over seeds for a response to a predator's warning. */
  function survival(kind: Predator, respond: (pl: Player) => void, opts: { difficulty?: Difficulty; x?: number; depth?: number; school?: boolean; seconds?: number; seeds?: number } = {}): number {
    let alive = 0;
    const n = opts.seeds ?? 24;
    for (let i = 0; i < n; i++) {
      const { w, pl } = smolt({ seed: 300 + i, only: [kind], school: opts.school ?? false, difficulty: opts.difficulty, x: opts.x, depth: opts.depth });
      // The predator comes once the fish is up to cruising speed.
      if (kind === 'bird') scratch(w).birdTimer = 2.5;
      if (kind === 'merganser') scratch(w).mergTimer = 2.5;
      if (kind === 'seal') scratch(w).sealTimer = 2.5;
      // The outlet char waits out the start-of-stage grace (smolt.charStartGrace): these tests are about the lunge itself.
      if (kind === 'char') w.stageTime = w.p.get('smolt.charStartGrace');
      pl.hold('forward');
      // Cruise high in the water, as a fish does that has not yet learned (bird and merganser tests).
      const cruise = () => {
        if (opts.depth !== undefined) {
          const d = -w.body.pos.y;
          pl.hold('forward', ...(d > opts.depth + 0.3 ? (['rise'] as const) : d < opts.depth - 0.3 ? (['dive'] as const) : []));
        }
      };
      const key = kind === 'char' ? 'char' : kind;
      if (!pl.waitFor(key, 30, cruise)) throw new Error(`no ${kind} warning`);
      respond(pl);
      pl.for(opts.seconds ?? 6, () => respond(pl));
      if (w.status === 'playing') alive++;
    }
    return alive / n;
  }

  const doNothing = (pl: Player) => void pl.hold('forward');
  // The fish keeps the depth it had: "doing nothing" from near the surface means staying there.
  const stayHigh = (pl: Player) => {
    const d = -pl.w.body.pos.y;
    pl.hold('forward', ...(d > 1.3 ? (['rise'] as const) : []));
  };

  it('char at the outlet: "If a char lunges, burst on downstream" (Shift as it lunges, keep heading downstream) gets a lone fish clear; bursting straight away from it, often toward the bank, does not', () => {
    const burstWhenLunging = (dir: 'downstream' | 'away') => (pl: Player) => {
      const w = pl.w;
      // Burst while a lunging char is close; otherwise cruise downstream.
      const c = w.live('trout').find((t) => t.state === 'chase' && Math.hypot(t.pos.x - w.body.pos.x, t.pos.y - w.body.pos.y, t.pos.z - w.body.pos.z) < 8);
      pl.hold('forward', ...(c ? (['burst'] as const) : []));
      pl.faceKeys(c && dir === 'away' ? awayFrom(w, c) : 0, 0.3);
    };
    const run = (respond: (pl: Player) => void, d: Difficulty) => survival('char', respond, { difficulty: d, x: 6, seconds: 8, seeds: 40 });
    expect(run(burstWhenLunging('downstream'), 'fieldGuide')).toBe(1);
    const wild = run(burstWhenLunging('downstream'), 'wild');
    expect(wild).toBeGreaterThanOrEqual(0.85);
    expect(run(burstWhenLunging('away'), 'wild')).toBeLessThan(wild - 0.2);
    expect(run(doNothing, 'wild')).toBeLessThan(0.2);
  });

  it('diving bird: "dive deep (C) when a shadow crosses" saves a fish cruising near the surface; staying up does not', () => {
    const dive = (pl: Player) => void pl.hold('forward', 'dive');
    for (const d of ['fieldGuide', 'wild'] as const) {
      const yes = survival('bird', dive, { difficulty: d, x: 100, depth: 0.8, seconds: 3 });
      const no = survival('bird', stayHigh, { difficulty: d, x: 100, depth: 0.8, seconds: 3 });
      expect(yes).toBeGreaterThanOrEqual(0.9);
      expect(no).toBeLessThan(yes - 0.3);
    }
  });

  it('diving bird: "or hide under the overhanging banks" works for a fish that steers under the nearest bank', () => {
    const toBank = (pl: Player) => {
      const w = pl.w;
      const banks = w.live('cover');
      const b = banks.reduce((a, c) => (Math.abs(c.pos.x - w.body.pos.x) < Math.abs(a.pos.x - w.body.pos.x) ? c : a));
      pl.toward(b.pos.x, b.pos.z, ['forward', 'burst']);
    };
    expect(survival('bird', toBank, { x: 100, depth: 0.8, seconds: 3 })).toBeGreaterThanOrEqual(0.8);
  });

  it('a fish that does nothing at its starting depth is already below the diving birds (so the step is about not coming up)', () => {
    expect(survival('bird', doNothing, { x: 100, seconds: 3 })).toBe(1);
  });

  it('merganser: "Burst on downstream past it: turning back against the current is too slow" gets a lone fish clear; turning back upstream away from it does not', () => {
    const burst = (dir: 'downstream' | 'across' | 'away') => (pl: Player) => {
      const w = pl.w;
      const m = w.live('merganser')[0];
      if (!m || m.state === 'surface') return void pl.hold('forward');
      pl.hold('forward', 'burst');
      pl.faceKeys(dir === 'downstream' ? 0 : dir === 'across' ? (w.body.pos.z > m.pos.z ? 1.2 : -1.2) : awayFrom(w, m), 0.3);
    };
    const run = (respond: (pl: Player) => void, d: Difficulty) => survival('merganser', respond, { difficulty: d, x: 100, depth: 1.5, seconds: 5, seeds: 40 });
    for (const d of ['fieldGuide', 'wild'] as const) {
      expect(run(burst('downstream'), d)).toBeGreaterThanOrEqual(0.95);
      expect(run(doNothing, d)).toBeLessThan(0.5);
    }
    // The old words: "Burst away" from a bird that is ahead means turning back into the current.
    expect(run(burst('away'), 'wild')).toBeLessThan(run(burst('downstream'), 'wild') - 0.1);
  });

  it('seal: "When it lunges, burst across its path, not away" saves a lone fish; bursting away does not, and swimming across without a burst is not enough', () => {
    const acrossIt = (withBurst: boolean) => (pl: Player) => {
      const s = pl.w.live('seal')[0];
      if (!s || s.state === 'away') return void pl.hold('forward');
      pl.hold('forward', ...(withBurst && s.state === 'lunge' ? (['burst'] as const) : []));
      pl.faceKeys(across(pl.w, s), 0.3);
    };
    const awayIt = (pl: Player) => {
      const s = pl.w.live('seal')[0];
      if (!s || s.state === 'away') return void pl.hold('forward');
      pl.hold('forward', ...(s.state === 'lunge' ? (['burst'] as const) : []));
      pl.faceKeys(awayFrom(pl.w, s), 0.3);
    };
    for (const d of ['fieldGuide', 'wild'] as const) {
      const yes = survival('seal', acrossIt(true), { difficulty: d, x: 215, seconds: 5, seeds: 30 });
      expect(survival('seal', acrossIt(false), { difficulty: d, x: 215, seconds: 5, seeds: 30 })).toBeLessThan(yes);
      const no = survival('seal', awayIt, { difficulty: d, x: 215, seconds: 5, seeds: 30 });
      expect(yes).toBeGreaterThanOrEqual(0.9);
      expect(no).toBeLessThan(yes - (d === 'wild' ? 0.3 : 0.1));
    }
  });
});

describe('estuary', () => {
  function toEstuary(opts: { difficulty?: Difficulty; seed?: number } = {}) {
    const { w, pl } = smolt({ x: 230, difficulty: opts.difficulty, seed: opts.seed });
    pl.hold('forward');
    pl.until(() => smoltSection(w) === 'estuary', 30);
    return { w, pl };
  }

  it('Field guide: "Ease off (S) in the brackish water until the salt ring fills. Then on to the open sea": holding S from the estuary edge fills the ring in well under a minute (about 20 s Field guide, 30 s Wild), at no cost; then W reaches the sea', () => {
    for (const d of ['fieldGuide', 'wild'] as const) {
      const { w, pl } = toEstuary({ difficulty: d });
      expect(guideSteps('smolt', null).at(-1)!.text).toContain('{hold:easeOff}');
      pl.for(READ);
      pl.hold('easeOff');
      const filled = pl.until(() => smoltView(w)!.ready >= smoltView(w)!.readyDone, 40);
      expect(filled).toBe(true);
      expect(pl.saw('estuary.ready')).toBe(true);
      expect(pl.saw('estuary.saltStress')).toBe(false);
      expect(w.body.energy).toBeGreaterThan(0.9);
      pl.hold('forward');
      pl.for(40);
      expect(w.status).toBe('stageComplete');
    }
  });

  it('"Too salty, too soon... Rise into fresher water": rising (Space) ends the salt cost', () => {
    const { w, pl } = toEstuary();
    // Rush on deep into the salt, as a player who ignores the ring does.
    pl.hold('forward', 'dive');
    const stressed = pl.until(() => smoltView(w)!.over > 0.05, 30);
    expect(stressed).toBe(true);
    expect(pl.saw('estuary.saltStress')).toBe(true);
    pl.for(REACTION);
    pl.hold('rise', 'easeOff');
    const fresh = pl.until(() => smoltView(w)!.over === 0, 5);
    expect(fresh).toBe(true);
  });
});
