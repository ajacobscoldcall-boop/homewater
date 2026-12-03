/**
 * The return's instructions, done as literally as a new player would (docs/instructions.md).
 * Each test names the caption or Field guide step it plays, does what the words say with the keys they
 * name, from where the fish is when the line appears, and checks the promised result.
 */
import { describe, expect, it } from 'vitest';
import { FACE, fallsView, POOL_START, RAPIDS_START } from '../../../src/sim/stages/falls';
import { returnLayout } from '../../../src/sim/stages/return';
import { INLET_TROUGH, lakeState } from '../../../src/sim/stages/returnLake';
import { returnWaterView } from '../../../src/sim/stages/returnWater';
import type { Difficulty } from '../../../src/sim/params';
import type { World } from '../../../src/sim/world';
import { depthOf } from '../../../src/sim/swim';
import { newWorld } from '../helpers';
import { Player, READ, REACTION, type Key } from '../player';

function atRiver(opts: { seed?: number; difficulty?: Difficulty; x?: number; dz?: number; y?: number; keepBears?: boolean; keepLures?: boolean } = {}): World {
  const { w } = newWorld({ startStage: 4, seed: opts.seed ?? 7, difficulty: opts.difficulty ?? 'fieldGuide' });
  const L = returnLayout(w)!;
  w.body.pos = { x: opts.x ?? 128, y: opts.y ?? -2, z: L.homeMouth + (opts.dz ?? 0) };
  w.body.yaw = 0; // placed in the river facing upstream (the stage itself starts facing along the track)
  w.progress.fat = 0.8;
  if (!opts.keepBears) for (const b of w.live('bear')) b.alive = false;
  if (!opts.keepLures) for (const l of w.live('lure')) l.alive = false;
  w.drainEvents();
  return w;
}

/** "High in the water", "just under the surface": hold rise while deeper than about a body depth, let go near the top. */
function high(p: Player, keys: Key[]): Key[] {
  return depthOf(p.w) > 1.0 ? [...keys, 'rise'] : keys;
}

const SEEDS = [1, 2, 3, 4, 5, 6];
const passed = (w: World) => !!fallsView(w)?.passed;

/** Swim at the falls from the foot of the plunge pool, doing `keys` (given the player) each step; stop at the first leap's landing. */
function runAtFalls(w: World, keys: (p: Player) => Key[], seconds = 6): Player {
  const p = new Player(w);
  const v = fallsView(w)!;
  let leapt = false;
  p.for(seconds, (pp) => {
    const lv = fallsView(w)!;
    if (lv.leapT !== null) {
      leapt = true;
      pp.letGo();
      return;
    }
    if (leapt) return true;
    pp.toward(v.face + 4, v.notchZ, keys(pp));
  });
  return p;
}

describe('return: the falls (literal)', () => {
  it('Field guide step "Run at them high in the water; when the leap gauge is full, burst": the gauge does not fill without a burst (the old words left players waiting)', () => {
    // Forward only, high in the water, straight at the falls: the gauge never reaches full on most tries.
    let full = 0;
    for (const seed of SEEDS) {
      const w = atRiver({ seed, x: POOL_START - 2, y: -0.8 });
      let max = 0;
      runAtFalls(w, (p) => {
        max = Math.max(max, fallsView(w)!.leapPower ?? 0);
        return high(p, ['forward']);
      });
      if (max >= 1) full++;
    }
    expect(full).toBeLessThan(SEEDS.length);
  });

  it('Field guide step (new words): swim hard at the falls just under the surface holding burst: it leaps at the white water and clears on Field guide', () => {
    for (const seed of SEEDS) {
      const w = atRiver({ seed, x: POOL_START - 2, y: -0.8 });
      // Burst from the moment the fish is in the pool, held all the way.
      runAtFalls(w, (p) => high(p, w.body.pos.x > POOL_START ? ['forward', 'burst'] : ['forward']));
      expect(fallsView(w)!.leaps, `seed ${seed}`).toBeGreaterThan(0);
      expect(passed(w), `seed ${seed}`).toBe(true);
    }
  });

  it('return.falls (old words): "swim hard at the falls just under the surface, and burst as you reach the white water": a fresh burst there leaps at the speed the fish already has, so a first try misses as too slow', () => {
    let slow = 0;
    for (const seed of SEEDS) {
      const w = atRiver({ seed, x: POOL_START - 2, y: -0.8 });
      const v = fallsView(w)!;
      // "Swim hard" read as swim forward; burst pressed as the white water (the standing wave's foam) is reached.
      const r = oneLeap(w, (p) => p.toward(v.face + 4, v.notchZ, high(p, p.w.body.pos.x > v.waveX - 1.5 ? ['forward', 'burst'] : ['forward'])), 6);
      if (r.miss === 'slow') slow++;
    }
    expect(slow).toBeGreaterThan(SEEDS.length / 2);
  });

  it('return.falls (new words): from the foot of the pool hold burst all the way, aimed below the low step: clears on Field guide at the first try', () => {
    for (const seed of SEEDS) {
      const w = atRiver({ seed, x: POOL_START - 2, y: -0.8 });
      const r = oneLeap(w, goodRun(fallsView(w)!), 6);
      expect(r.cleared, `seed ${seed}`).toBe(true);
    }
  });

  it('return.falls on Wild: the same, with a burst from the foot of the pool, clears in most tries', () => {
    let ok = 0;
    for (const seed of SEEDS) {
      const w = atRiver({ seed, difficulty: 'wild', x: POOL_START - 2, y: -0.8 });
      runAtFalls(w, (p) => high(p, w.body.pos.x > POOL_START ? ['forward', 'burst'] : ['forward']));
      if (passed(w)) ok++;
    }
    expect(ok).toBeGreaterThanOrEqual(SEEDS.length - 2);
  });
});

interface LeapResult {
  leapt: boolean;
  cleared: boolean;
  miss: string | null;
  said: string[];
}

/** Play `policy` until one leap (or hop) has landed, or the time runs out. The policy sets the keys each step. */
function oneLeap(w: World, policy: (p: Player) => void, seconds = 10, p = new Player(w)): LeapResult {
  const leaps = fallsView(w)!.leaps;
  const tries = fallsView(w)!.practiceTries;
  const from = p.seen.length;
  p.for(seconds, (pp) => {
    const v = fallsView(w)!;
    if (v.leapT !== null) return void pp.letGo();
    if (v.leaps > leaps || v.practiceTries > tries || v.passed) return true;
    policy(pp);
  });
  // Let the landing's caption come.
  p.for(0.1);
  const v = fallsView(w)!;
  const said = p.seen.slice(from).map((e) => e.key ?? '');
  return { leapt: v.leaps > leaps || v.practiceTries > tries, cleared: v.passed, miss: v.leaps > leaps && !v.passed ? v.lastMiss : null, said };
}

/** "Swim hard at the falls just under the surface, and burst at the white water", aimed at the low step. */
/** The new words: from the foot of the plunge pool, swim at the falls just under the surface holding burst, aimed below the low step. */
function goodRun(v: NonNullable<ReturnType<typeof fallsView>>, z = v.notchZ) {
  return (p: Player) => p.toward(v.face + 4, z, high(p, p.w.body.pos.x > v.poolStart ? ['forward', 'burst'] : ['forward']));
}

/** "Drop back down the pool": turn and swim downstream to the foot of the pool, below the low step, then turn and go again. */
function dropBack(v: NonNullable<ReturnType<typeof fallsView>>, to = POOL_START + 0.5) {
  let back = false;
  const run = goodRun(v);
  return (p: Player) => {
    const b = p.w.body.pos;
    if (!back && (b.x > to || Math.abs(b.z - v.notchZ) > 1.2)) return p.toward(to - 1.5, v.notchZ, ['forward']);
    back = true;
    run(p);
  };
}

describe('return: what each miss and no-leap line says to do fixes it', () => {
  it('return.leapMiss.slow: "Drop back down the pool, then swim hard at the falls and burst at the white water"', () => {
    for (const seed of SEEDS) {
      const w = atRiver({ seed, x: FACE - 2.5, y: -0.8 });
      const v = fallsView(w)!;
      // Drifted up to the white water with little speed, then a fresh burst.
      w.body.vel = { x: 1.2, y: 0, z: 0 };
      const first = oneLeap(w, (p) => p.toward(v.face + 4, v.notchZ, ['forward', 'burst']), 2);
      expect(first.miss, `seed ${seed}`).toBe('slow');
      expect(first.said).toContain('return.leapMiss.slow');
      const p = new Player(w);
      p.for(READ);
      const next = oneLeap(w, dropBack(v), 12, p);
      expect(next.leapt, `seed ${seed}`).toBe(true);
      expect(next.miss, `seed ${seed}`).not.toBe('slow');
    }
  });

  it('return.leapMiss.deep / noLeap.deep: "come up to just under the surface, then burst"', () => {
    for (const seed of SEEDS) {
      const w = atRiver({ seed, x: POOL_START + 1, y: -3.6 });
      const v = fallsView(w)!;
      // Deep in the pool, burst at the white water without rising.
      const first = oneLeap(w, (p) => p.toward(v.face + 4, v.notchZ, [...(p.w.body.pos.x > v.waveX - 1.5 ? ['forward', 'burst'] : ['forward']), ...(depthOf(w) < 3 ? ['dive'] : [])] as Key[]), 4);
      expect(first.leapt && first.miss !== 'deep' && first.miss !== null ? 'other' : 'deep-or-none', `seed ${seed}`).toBe('deep-or-none');
      const said = first.said.some((k) => k === 'return.noLeap.deep' || k === 'return.leapMiss.deep');
      expect(said, `seed ${seed}: the fish was told it was too deep`).toBe(true);
      const p = new Player(w);
      p.for(READ);
      const next = oneLeap(w, dropBack(v), 12, p);
      expect(next.leapt, `seed ${seed}`).toBe(true);
      expect(next.miss, `seed ${seed}`).not.toBe('deep');
    }
  });

  it('return.leapMiss.close: "Drop back and hold burst from the foot of the pool: the fish leaps at the standing wave, a few lengths out"', () => {
    for (const seed of SEEDS) {
      const w = atRiver({ seed, x: FACE - 0.6, y: -0.8 });
      const v = fallsView(w)!;
      // Fast, right up against the falling water, then a burst.
      w.body.vel = { x: 7, y: 0, z: 0 };
      const first = oneLeap(w, (p) => p.toward(v.face + 4, v.notchZ, ['forward', 'burst']), 2);
      expect(first.miss, `seed ${seed}`).toBe('close');
      expect(first.said).toContain('return.leapMiss.close');
      const p = new Player(w);
      p.for(READ);
      const next = oneLeap(w, dropBack(v), 12, p);
      expect(next.leapt, `seed ${seed}`).toBe(true);
      expect(next.miss, `seed ${seed}`).not.toBe('close');
    }
  });

  it('return.leapMiss.spot: "Try the standing wave below the low step"', () => {
    let fixed = 0;
    let spots = 0;
    for (const seed of SEEDS) {
      const w = atRiver({ seed, difficulty: 'wild', x: POOL_START + 1, y: -0.8 });
      const v = fallsView(w)!;
      // Run at the far side of the river from the low step.
      const far = v.notchZ - Math.sign(v.notchZ - returnLayout(w)!.homeMouth) * 5;
      // Fairly fast, at the standing wave but well across the river from the low step: a fresh burst.
      w.body.pos = { x: v.waveX, y: -0.6, z: far };
      w.body.vel = { x: 6.3, y: 0, z: 0 };
      const first = oneLeap(w, (p) => p.toward(v.face + 4, far, ['forward', 'burst']), 2);
      if (first.miss !== 'spot') continue;
      spots++;
      const p = new Player(w);
      p.for(READ);
      const next = oneLeap(w, dropBack(v), 14, p);
      if (next.cleared || (next.miss !== 'spot' && next.leapt)) fixed++;
    }
    expect(spots).toBeGreaterThan(0);
    expect(fixed).toBe(spots);
  });

  it('return.noLeap.slow: "Not moving fast enough to leap. Drop back, then swim hard at the falls"', () => {
    for (const seed of SEEDS) {
      const w = atRiver({ seed, x: FACE - 2, y: -0.8 });
      const v = fallsView(w)!;
      w.body.vel = { x: 0, y: 0, z: 0 };
      const p = new Player(w);
      // Sitting still in the white water, a fresh burst.
      p.for(0.5, (pp) => void pp.hold('easeOff'));
      p.hold('burst');
      p.for(0.1);
      expect(p.saw('return.noLeap.slow'), `seed ${seed}`).toBe(true);
      p.for(READ, (pp) => void pp.letGo());
      const next = oneLeap(w, dropBack(v), 12, p);
      expect(next.leapt, `seed ${seed}`).toBe(true);
    }
  });

  it('silent failure fixed: swimming into the falls without a burst now says to hold burst (return.noLeap.burst), and doing so leaps', () => {
    for (const seed of SEEDS) {
      const w = atRiver({ seed, x: POOL_START + 1, y: -0.8 });
      const v = fallsView(w)!;
      const p = new Player(w);
      // Forward only, into the face, for as long as a puzzled person might.
      p.for(5, (pp) => pp.toward(v.face + 4, v.notchZ, high(pp, ['forward'])));
      expect(fallsView(w)!.leaps, `seed ${seed}`).toBe(0);
      expect(p.saw('return.noLeap.burst'), `seed ${seed}`).toBe(true);
      // Said at most every few seconds.
      expect(p.count('return.noLeap.burst')).toBeLessThanOrEqual(2);
      p.for(READ);
      const next = oneLeap(w, dropBack(v), 12, p);
      expect(next.leapt, `seed ${seed}`).toBe(true);
    }
  });

  it('return.noLeap.heading: "Face the falls to leap"', () => {
    const w = atRiver({ seed: 2, x: FACE - 2, y: -0.8 });
    const v = fallsView(w)!;
    w.body.yaw = Math.PI / 2;
    w.body.vel = { x: 3, y: 0, z: 0 };
    const p = new Player(w);
    p.hold('forward', 'burst');
    p.for(0.1);
    expect(p.saw('return.noLeap.heading')).toBe(true);
    p.for(READ, (pp) => void pp.letGo());
    expect(oneLeap(w, dropBack(v), 12, p).leapt).toBe(true);
  });

  it('return.noLeap.tired: "Too tired to leap. Rest deep in the pool until your energy comes back"', () => {
    const w = atRiver({ seed: 3, x: FACE - 2, y: -0.8 });
    const v = fallsView(w)!;
    w.body.energy = 0.02;
    w.body.vel = { x: 4, y: 0, z: 0 };
    const p = new Player(w);
    p.hold('forward', 'burst');
    p.for(0.1);
    expect(p.saw('return.noLeap.tired')).toBe(true);
    // Rest deep: dive, let go, ease off against the outflow, for about as long as a person would wait (about 5 s).
    p.for(5, (pp) => void pp.hold(...((depthOf(w) < 3 ? ['dive', 'easeOff'] : ['easeOff']) as Key[])));
    expect(w.body.energy).toBeGreaterThan(0.6);
    expect(oneLeap(w, dropBack(v), 12, p).leapt).toBe(true);
  });

  it('return.leapMiss.nearly: "The same again could clear it" (Wild, from a spot that scores just under the need)', () => {
    let nearly = 0;
    let after = 0;
    for (let seed = 1; seed <= 24 && nearly < 4; seed++) {
      const w = atRiver({ seed, difficulty: 'wild', x: POOL_START + 1, y: -0.8 });
      const v = fallsView(w)!;
      const run = goodRun(v);
      const first = oneLeap(w, run, 5);
      if (first.miss !== 'nearly') continue;
      nearly++;
      const p = new Player(w);
      p.for(READ);
      // "The same again": drop back and do the same run, a few times if need be.
      for (let i = 0; i < 4 && !passed(w); i++) oneLeap(w, dropBack(v), 12, p);
      if (passed(w)) after++;
    }
    if (nearly > 0) expect(after).toBe(nearly);
  });
});

describe('return: practice ledge, side channel, lip bear (literal)', () => {
  /** In the rapids below the practice ledge, where its caption shows. */
  function belowLedge(seed: number, difficulty: Difficulty = 'fieldGuide') {
    const w = atRiver({ seed, difficulty, x: 134.5, y: -1.2 });
    const v = fallsView(w)!;
    const z = (v.practiceZ[0] + v.practiceZ[1]) / 2;
    return { w, v, z };
  }

  it('return.practice: "swim at it just under the surface and burst": a hop, read and done when the caption shows', () => {
    for (const seed of SEEDS) {
      const { w, v, z } = belowLedge(seed);
      const p = new Player(w);
      // Swim up the rapids toward the ledge; the caption comes on the way.
      expect(p.until((pp) => pp.saw('return.practice'), 6, (pp) => pp.toward(v.practiceX[0], z, ['forward']))).toBe(true);
      p.for(READ, (pp) => pp.toward(v.practiceX[0], z, high(pp, ['forward'])));
      // Then at it just under the surface, and burst (held) as it comes close.
      const r = oneLeap(w, (pp) => pp.toward(v.practiceX[1] + 4, z, high(pp, pp.w.body.pos.x > v.practiceX[0] - 2 ? ['forward', 'burst'] : ['forward'])), 8, p);
      expect(r.leapt, `seed ${seed}: a hop started`).toBe(true);
      expect(fallsView(w)!.practiced, `seed ${seed}: over the ledge`).toBe(true);
    }
  });

  it('Field guide step: "Swim at it fast, high in the water, and burst": a burst held from the bottom of the rapids hops it too', () => {
    for (const seed of SEEDS) {
      const { w, v, z } = belowLedge(seed);
      // Lined up below it first ("swim at it"), then fast with burst held.
      const r = oneLeap(w, (pp) => (Math.abs(pp.w.body.pos.z - z) > 0.8 && pp.w.body.pos.x < v.practiceX[0] - 2.5 ? pp.toward(pp.w.body.pos.x + 1, z, ['forward']) : pp.toward(v.practiceX[1] + 4, z, high(pp, ['forward', 'burst']))), 8);
      expect(r.leapt && fallsView(w)!.practiced, `seed ${seed}`).toBe(true);
    }
  });

  it('return.practiceMiss: "Come at the ledge faster, just under the surface, and burst close to it"', () => {
    for (const seed of SEEDS) {
      const { w, v, z } = belowLedge(seed);
      // A slow approach: a press right at the ledge with little speed.
      w.body.pos = { x: v.practiceX[0] - 1, y: -0.6, z };
      w.body.yaw = 0;
      w.body.vel = { x: 0.5, y: 0, z: 0 };
      const first = oneLeap(w, (pp) => pp.toward(v.practiceX[1] + 4, z, ['burst']), 2);
      expect(first.leapt && !fallsView(w)!.practiced, `seed ${seed}: a missed hop`).toBe(true);
      expect(first.said).toContain('return.practiceMiss');
      const p = new Player(w);
      p.for(READ);
      // Drop back a little, then faster, just under the surface, bursting close to it.
      let back = false;
      oneLeap(
        w,
        (pp) => {
          if (!back && pp.w.body.pos.x > v.practiceX[0] - 4) return void pp.hold('easeOff');
          back = true;
          pp.toward(v.practiceX[1] + 4, z, high(pp, pp.w.body.pos.x > v.practiceX[0] - 1.6 ? ['forward', 'burst'] : ['forward']));
        },
        10,
        p,
      );
      expect(fallsView(w)!.practiced, `seed ${seed}`).toBe(true);
    }
  });

  it('return.sideChannel: "A lower side channel along the bank is open now ... it gets past the falls": swim up it', () => {
    for (const difficulty of ['fieldGuide', 'wild'] as const) {
      for (const seed of SEEDS.slice(0, 3)) {
        const w = atRiver({ seed, difficulty, x: POOL_START + 1, y: -1.5 });
        const v = fallsView(w)!;
        // Open it the way the game does: misses at the falls (slow ones, far from the low step).
        const p = new Player(w);
        for (let i = 0; i < 6 && !fallsView(w)!.sideOpen; i++) {
          w.body.pos = { x: v.waveX - 1.5, y: -0.6, z: (v.notchZ + v.chute[0] + v.chute[1]) / 3 - v.chuteSide * 2.5 };
          w.body.vel = { x: 1.2, y: 0, z: 0 };
          w.body.yaw = 0;
          w.body.energy = 1;
          oneLeap(w, (pp) => pp.hold('forward', 'burst'), 2, p);
        }
        expect(p.saw('return.sideChannel'), `${difficulty} ${seed}`).toBe(true);
        p.for(READ, (pp) => void pp.letGo());
        // "Along the bank": over to the side channel's bank, then up it, swimming hard (burst while there is energy).
        const cz = (v.chute[0] + v.chute[1]) / 2;
        p.until(
          () => passed(w),
          40,
          (pp) => {
            const b = pp.w.body;
            const off = Math.abs(b.pos.z - cz) > 0.5;
            if (off) return pp.toward(Math.min(b.pos.x + 3, v.chuteX[0] - 1), cz, ['forward']);
            pp.toward(b.pos.x + 6, cz, b.energy > 0.3 ? ['forward', 'burst'] : ['forward']);
          },
        );
        if (!passed(w)) console.log('chute', difficulty, seed, w.body.pos, cz, v.chute, v.chuteX, w.body.energy, w.status, p.seen.slice(-6).map((e) => e.key));
        expect(passed(w), `${difficulty} seed ${seed}: up the side channel`).toBe(true);
        expect(p.saw('return.chuteUp')).toBe(true);
      }
    }
  });
});

describe('return: bears and anglers (literal)', () => {
  it('return.lipBear: "When it reaches in, drop deep into the pool" (Wild, where it does not hold off)', () => {
    let ok = 0;
    for (const seed of SEEDS) {
      const w = atRiver({ seed, difficulty: 'wild', x: POOL_START + 0.5, y: -0.8, keepBears: true });
      for (const b of w.live('bear')) if (b.pos.x < FACE - 1 || b.pos.x > FACE + 4) b.alive = false;
      const v = fallsView(w)!;
      const p = new Player(w);
      // Swimming at the falls; the bear's warning comes.
      const warned = p.until((pp) => pp.saw('bear'), 6, (pp) => pp.toward(v.face, v.notchZ, high(pp, ['forward'])));
      expect(warned, `seed ${seed}`).toBe(true);
      expect(p.saw('return.lipBear')).toBe(true);
      // Reaction, then straight down, still swimming at the falls.
      p.for(REACTION - 0.1, (pp) => pp.toward(v.face, v.notchZ, high(pp, ['forward'])));
      p.for(4, (pp) => pp.toward(v.face, v.notchZ, ['forward', 'dive']));
      if (w.status === 'playing') ok++;
    }
    expect(ok).toBe(SEEDS.length);
  });

  it('return.bear: "Shallow riffles are where bears fish. Wait in a pool, or cross deep and fast"', () => {
    // A riffle bear well below the falls; the fish swims up the middle of the river and the warning comes.
    const results: Record<string, number> = { pool: 0, fast: 0, burst: 0, onward: 0 };
    for (const seed of SEEDS) {
      for (const plan of ['pool', 'fast', 'burst', 'onward'] as const) {
        const w = atRiver({ seed, x: 98, y: -2, keepBears: true });
        const bear = w.live('bear').filter((b) => b.pos.x > 100).sort((a, b) => a.pos.x - b.pos.x)[0]!;
        for (const b of w.live('bear')) if (b !== bear) b.alive = false;
        const L = returnLayout(w)!;
        const p = new Player(w);
        const warned = p.until((pp) => pp.saw('bear'), 15, (pp) => pp.toward(pp.w.body.pos.x + 6, L.homeMouth, ['forward']));
        expect(warned, `${plan} ${seed}`).toBe(true);
        const at = w.body.pos.x;
        p.for(REACTION, (pp) => pp.toward(pp.w.body.pos.x + 6, L.homeMouth, ['forward']));
        if (plan === 'pool') {
          // Back down into the pool below the riffle and wait there until the bear has swiped (its lunge and splash), then burst across.
          let swiped = false;
          p.for(8, (pp) => {
            if (bear.state === 'strike' || bear.state === 'rest') swiped = true;
            if (swiped) return true;
            if (pp.w.body.pos.x > at - 6) pp.toward(at - 10, L.homeMouth, ['forward']);
            else pp.hold('easeOff');
          });
          p.for(3, (pp) => pp.toward(pp.w.body.pos.x + 6, L.homeMouth, ['forward', 'burst']));
        } else if (plan === 'fast') {
          // Deep and fast: dive and burst straight on through.
          p.for(3, (pp) => pp.toward(pp.w.body.pos.x + 6, L.homeMouth, ['forward', 'burst', 'dive']));
        } else if (plan === 'burst') {
          // Fast only: burst straight on, level.
          p.for(3, (pp) => pp.toward(pp.w.body.pos.x + 6, L.homeMouth, ['forward', 'burst']));
        } else {
          // Carry on as before (what a player does who ignores it), for comparison.
          p.for(3, (pp) => pp.toward(pp.w.body.pos.x + 6, L.homeMouth, ['forward']));
        }
        // Then on up past the bear.
        p.until(() => w.body.pos.x > bear.pos.x + 8, 20, (pp) => pp.toward(pp.w.body.pos.x + 6, L.homeMouth, ['forward']));
        if (w.status === 'playing') results[plan]!++;
        else console.log(plan, seed, 'died at', w.body.pos.x.toFixed(1), 'bear', bear.pos.x.toFixed(1), 'warned at', at.toFixed(1), 'warnings', p.count('bear'), 't', w.stageTime.toFixed(1));
      }
    }
    console.log('bear plans survived of', SEEDS.length, results);
    expect(results.pool).toBe(SEEDS.length);
    expect(results.fast).toBe(SEEDS.length);
    expect(results.burst).toBe(SEEDS.length);
  });

  it('return.hooked: "Burst again and again to tear free before the line wins": tapping burst after reading it frees the fish (Field guide 3 a second, Wild 5)', () => {
    for (const difficulty of ['fieldGuide', 'wild'] as const) {
      for (const seed of SEEDS) {
        const w = atRiver({ seed, difficulty, x: 110, keepLures: true });
        const lure = w.live('lure')[0]!;
        // Caught by the lure as it swings past (placed in its path: the test is about getting free).
        const p = new Player(w);
        const hooked = p.until((pp) => pp.saw('return.hooked'), 10, () => {
          w.body.pos = { ...lure.pos };
          w.body.vel = { x: 0, y: 0, z: 0 };
        });
        expect(hooked, `${difficulty} ${seed}`).toBe(true);
        p.letGo();
        // Field guide: notice and read "Hooked! Burst again and again" (about a second), then tap about three times a second.
        // Wild expects a quicker hand: a reaction, then mashing the key about five times a second.
        const wait = difficulty === 'wild' ? REACTION : 1.0;
        const every = difficulty === 'wild' ? 0.2 : 0.33;
        p.for(wait);
        let t = 0;
        p.for(3, (pp) => {
          t += 1 / 60;
          if (Math.floor(t / every) !== Math.floor((t - 1 / 60) / every)) pp.tap('burst');
          else pp.hold('forward');
        });
        expect(w.status, `${difficulty} seed ${seed}`).toBe('playing');
        expect(p.saw('return.unhooked')).toBe(true);
      }
    }
  });

  it('return.angler: "Give it a wide berth": swimming past a swinging lure away from it, and under it, does not get hooked', () => {
    let hooked = 0;
    for (const seed of SEEDS) {
      const w = atRiver({ seed, x: 100, keepLures: true });
      const lure = w.live('lure')[0]!;
      const L = returnLayout(w)!;
      const p = new Player(w);
      p.until(
        () => w.body.pos.x > lure.home!.x + 6,
        25,
        (pp) => {
          const near = Math.abs(pp.w.body.pos.x - lure.pos.x) < 7 && pp.saw('return.angler');
          // Keep to the side the lure is not on, and stay deep under it.
          const side = near ? -Math.sign(lure.pos.z - L.homeMouth || 1) * 4 : 0;
          pp.toward(pp.w.body.pos.x + 6, L.homeMouth + side, ['forward', ...(near && depthOf(pp.w) < 2.8 ? (['dive'] as Key[]) : [])]);
        },
      );
      if (p.saw('return.hooked')) hooked++;
      expect(w.body.pos.x, `seed ${seed}`).toBeGreaterThan(lure.home!.x);
    }
    expect(hooked).toBe(0);
  });
});

/** What a player can make out on screen: within `sight`, in front of the fish (inside the chase camera's view), bright enough. */
const SIGHT = 15;
const FAINT = 0.15;
function visible(w: World, kind: string, sight = SIGHT, faint = FAINT, filter: (e: { state: string; value?: number }) => boolean = () => true) {
  const b = w.body;
  return w.live(kind as never).filter((e) => {
    const dx = e.pos.x - b.pos.x;
    const dz = e.pos.z - b.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > sight || (e.value ?? 1) <= faint || !filter(e)) return false;
    // In front: within about 70 degrees of the heading.
    return d < 2 || (dx * Math.cos(b.yaw) + dz * Math.sin(b.yaw)) / d > Math.cos(1.2);
  });
}

/** "Sweep side to side": swing the heading across, each swing a little wider, while swimming on. */
function sweeper() {
  let t = 0;
  return (p: Player, base = 0) => {
    t += 1 / 60;
    const amp = Math.min(1.2, 0.5 + 0.1 * t);
    p.hold('forward');
    p.faceKeys(base + amp * Math.sign(Math.sin(t * 0.7)), 0.15);
  };
}

describe('return: the track, the nets and the coast (literal)', () => {
  /** Swim the open water as the Field guide says: toward the shimmer; sweep when it fades; at a net line, to a gap you can see. */
  function openWater(w: World, p: Player, seconds: number, until: () => boolean) {
    const sweep = sweeper();
    let lastSeen = -99;
    let lastZ = w.body.pos.z;
    return p.until(until, seconds, (pp) => {
      const b = pp.w.body.pos;
      const nets = w.live('netLine').filter((n) => n.pos.x > b.x && n.pos.x - b.x < 12);
      if (nets.length) {
        const gaps = w.live('netGap').filter((g) => Math.abs(g.pos.x - nets[0]!.pos.x) < 0.5 && Math.abs(g.pos.z - b.z) < 25);
        if (gaps.length) {
          const g = gaps.sort((a, c) => Math.abs(a.pos.z - b.z) - Math.abs(c.pos.z - b.z))[0]!;
          // Line up with the gap before reaching the line, then straight through.
          if (Math.abs(g.pos.z - b.z) > 0.8) return pp.toward(Math.max(b.x + 2, g.pos.x - 6), g.pos.z, ['forward'], 0.1);
          return pp.toward(g.pos.x + 4, g.pos.z, ['forward'], 0.1);
        }
        // No gap in sight: swim along the net, not into it.
        return pp.toward(b.x - 0.5, b.z + 20, ['forward']);
      }
      const marks = visible(w, 'track', 18, 0);
      if (marks.length) {
        lastSeen = pp.w.stageTime;
        const far = marks.sort((a, c) => c.pos.x - a.pos.x)[0]!;
        lastZ = far.pos.z;
        return pp.toward(far.pos.x, far.pos.z, ['forward']);
      }
      // Faded: back toward where it was last seen, then sweep.
      if (Math.abs(b.z - lastZ) > 2) return pp.toward(b.x + 6, lastZ, ['forward']);
      sweep(pp);
    });
  }

  it('Field guide step 1 and return.track: "Follow the blue shimmer toward the coast; if it fades, sweep side to side": it leads to the home river mouth, and the nets are threaded at a gap', () => {
    for (const seed of SEEDS) {
      const { w } = newWorld({ startStage: 4, seed });
      const L = returnLayout(w)!;
      const p = new Player(w);
      openWater(w, p, 70, () => w.body.pos.x > L.coast - 8);
      expect(w.status, `seed ${seed}: through the nets`).toBe('playing');
      expect(w.body.pos.x, `seed ${seed}: reached the coast`).toBeGreaterThan(L.coast - 8);
      expect(Math.abs(w.body.pos.z - L.homeMouth), `seed ${seed}: off the home mouth`).toBeLessThan(10);
    }
  });

  it('return.lostTrack (new words): "Turn back toward where you last saw the shimmer": from well off the track, it comes back', () => {
    for (const seed of SEEDS) {
      const { w } = newWorld({ startStage: 4, seed });
      const p = new Player(w);
      // Drift off: straight across for a while, noting where the shimmer was last on screen.
      w.body.yaw = (Math.PI / 2) * (w.body.pos.z > 0 ? -1 : 1);
      let lastZ = w.body.pos.z;
      const note = () => {
        const m = visible(w, 'track', 18, 0);
        if (m.length) lastZ = m[0]!.pos.z;
      };
      expect(p.until((pp) => pp.saw('return.lostTrack'), 20, (pp) => (note(), void pp.hold('forward'))), `seed ${seed}`).toBe(true);
      p.for(READ, () => note());
      const found = p.until(() => visible(w, 'track', 18, 0).length > 0, 20, (pp) => pp.toward(pp.w.body.pos.x + 6, lastZ, ['forward']));
      expect(found, `seed ${seed}: shimmer back`).toBe(true);
    }
  });

  it('return.lostTrack (old words): "Sweep across until the shimmer returns": sweeping about where the fish is often does not find it', () => {
    let missed = 0;
    for (const seed of SEEDS) {
      const { w } = newWorld({ startStage: 4, seed });
      const p = new Player(w);
      w.body.yaw = (Math.PI / 2) * (w.body.pos.z > 0 ? -1 : 1);
      p.until((pp) => pp.saw('return.lostTrack'), 20, (pp) => void pp.hold('forward'));
      p.for(READ);
      const sweep = sweeper();
      if (!p.until(() => visible(w, 'track', 18, 0).length > 0, 20, (pp) => sweep(pp))) missed++;
    }
    expect(missed).toBeGreaterThan(0);
  });
});

describe('return: choosing the river by smell (literal)', () => {
  /**
   * At the coast: follow the scent specks you can see; with none in sight, swim along the shore (one way, turning at the
   * end of the coast). In a river that the game says is wrong, turn around and come out, and carry on along the shore.
   * `onOvershoot` says what to do on the overshoot line: 'reverse' (turn back the way you were going) or 'smell' (go on, by smell).
   */
  function findHome(w: World, p: Player, seconds: number, onOvershoot: 'reverse' | 'smell', firstDir = 1): boolean {
    const L = returnLayout(w)!;
    let dir = firstDir;
    let leaving = false;
    let wrongs = 0;
    let lastWrong = 0;
    let overshoot = false;
    return p.until(
      (pp) => pp.saw('return.rightRiver') && pp.w.body.pos.x > L.coast + 8,
      seconds,
      (pp) => {
        const b = pp.w.body.pos;
        const wrongNow = pp.count('return.wrongRiver') + pp.count('return.strayScentClear');
        if (wrongNow > wrongs) {
          wrongs = wrongNow;
          leaving = true;
          lastWrong = b.z;
        }
        if (!overshoot && pp.saw('return.overshoot')) {
          overshoot = true;
          if (onOvershoot === 'reverse') dir = -dir;
        }
        if (leaving) {
          // Turn around and out of the river mouth, then on along the shore away from it.
          if (b.x > L.coast - 4) return pp.toward(L.coast - 8, b.z, ['forward']);
          leaving = false;
          dir = Math.sign(b.z - lastWrong) || dir;
          if (Math.abs(b.z + dir * 14) > 36) dir = -dir;
        }
        const specks = visible(pp.w, 'scent', SIGHT, FAINT).filter((sc) => Math.abs(sc.pos.z - lastWrong) > 6 || wrongs === 0);
        if (specks.length && !leaving) {
          const wsum = specks.reduce((a, sc) => a + (sc.value ?? 1), 0);
          const z = specks.reduce((a, sc) => a + sc.pos.z * (sc.value ?? 1), 0) / wsum;
          return pp.toward(b.x + 8, z, ['forward']);
        }
        if (b.x > L.coast + 2) return pp.toward(b.x + 8, b.z, ['forward']);
        if (Math.abs(b.z) > 34) dir = -Math.sign(b.z);
        pp.toward(L.coast - 6, b.z + dir * 10, ['forward']);
      },
    );
  }

  function atSea(seed: number, imprint?: number) {
    const { w } = newWorld({ startStage: 4, seed });
    const L = returnLayout(w)!;
    if (imprint !== undefined) w.progress.imprint = imprint;
    for (const n of w.live('netLine')) n.alive = false;
    (w.stage as { netXs: number[] }).netXs = [];
    w.body.pos = { x: 76, y: -3, z: L.homeMouth };
    w.progress.fat = 0.8;
    return { w, L };
  }

  it('Field guide step 3 / return.pastNets: "choose the river mouth with the scent of home; if one seems wrong, turn back": from any point of the coast, an average fish gets home', () => {
    for (const seed of SEEDS) {
      for (const off of [-26, 26, 52]) {
        const { w, L } = atSea(seed);
        const z = L.homeMouth + off;
        if (Math.abs(z) > 30) continue;
        w.body.pos.z = z;
        const p = new Player(w);
        expect(findHome(w, p, 90, 'smell'), `seed ${seed} from ${off}`).toBe(true);
      }
    }
  });

  it('return.wrongRiver: "Turn around": a fish that went up a wrong river and turns around gets out and home (poorly imprinted fish too)', () => {
    for (const seed of SEEDS) {
      const { w, L } = atSea(seed, 0.2);
      const wrong = [-26, 0, 26].find((m) => m !== L.homeMouth)!;
      w.body.pos = { x: L.coast + 6, y: -1.5, z: wrong };
      const p = new Player(w);
      p.until((pp) => pp.saw('return.wrongRiver'), 3, (pp) => pp.toward(pp.w.body.pos.x + 8, wrong, ['forward']));
      expect(p.saw('return.wrongRiver'), `seed ${seed}`).toBe(true);
      expect(findHome(w, p, 120, 'smell'), `seed ${seed}`).toBe(true);
    }
  });

  it('silent failure fixed: a second wrong river says so too, and no bear warns at a fish up a wrong river', () => {
    for (const seed of SEEDS) {
      const { w, L } = atSea(seed, 0.2);
      const p = new Player(w);
      for (const m of [-26, 0, 26].filter((z) => z !== L.homeMouth)) {
        w.body.pos = { x: L.coast + 4, y: -1.5, z: m };
        w.body.yaw = 0;
        const before = p.count('return.wrongRiver');
        p.for(10, (pp) => pp.toward(pp.w.body.pos.x + 8, m, ['forward']));
        expect(p.count('return.wrongRiver'), `seed ${seed} mouth ${m}`).toBe(before + 1);
        // Out again.
        w.body.pos = { x: L.coast - 6, y: -2, z: m };
        p.for(0.5);
      }
      expect(p.saw('bear'), `seed ${seed}`).toBe(false);
    }
  });

  it('return.overshoot (old words "turn back along the shore") sends some fish away from home; following the smell along the shore gets them home', () => {
    let reverseLate = 0;
    for (const seed of SEEDS) {
      for (const side of [-1, 1]) {
        // Arriving at the coast one mouth away, swimming along the shore toward home.
        const mk = () => {
          const { w, L } = atSea(seed);
          const z = L.homeMouth - side * 26;
          if (Math.abs(z) > 30) return null;
          w.body.pos = { x: L.coast - 6, y: -2, z };
          return w;
        };
        const a = mk();
        if (!a) continue;
        const pr = new Player(a);
        const t0 = a.stageTime;
        findHome(a, pr, 120, 'reverse', side);
        const b = mk()!;
        const ps = new Player(b);
        const t1 = b.stageTime;
        expect(findHome(b, ps, 120, 'smell', side), `seed ${seed} side ${side}`).toBe(true);
        if (!pr.saw('return.rightRiver') || a.stageTime - t0 > b.stageTime - t1 + 5) reverseLate++;
      }
    }
    expect(reverseLate).toBeGreaterThan(0);
  });
});

describe('return: up the home river (literal)', () => {
  it('return.wrongBranch: "back out and try the other": out of the wrong branch, round the fork and up the other gets the fish on', () => {
    for (const seed of SEEDS) {
      const w = atRiver({ seed, x: 182, y: -1.5 });
      const L = returnLayout(w)!;
      const wrongZ = L.homeMouth - L.homeSide * 4;
      w.body.pos.z = wrongZ;
      (fallsView(w) as unknown as { passed: boolean }).passed = true;
      const p = new Player(w);
      const said = p.until((pp) => pp.saw('return.wrongBranch'), 4, (pp) => pp.toward(pp.w.body.pos.x + 8, wrongZ, ['forward']));
      expect(said, `seed ${seed}`).toBe(true);
      p.for(READ, (pp) => pp.toward(pp.w.body.pos.x + 8, wrongZ, ['forward']));
      // Turn around, back down past the fork's point, over to the other branch, and up it.
      let out = false;
      p.until(
        () => w.body.pos.x > L.fork + 40,
        40,
        (pp) => {
          const b = pp.w.body.pos;
          if (!out && b.x > L.fork - 2) return pp.toward(L.fork - 6, wrongZ, ['forward']);
          out = true;
          const homeZ = L.homeMouth + L.homeSide * 4;
          if (b.x < L.fork + 1 && Math.abs(b.z - homeZ) > 1) return pp.toward(b.x + 2, homeZ, ['forward']);
          pp.toward(b.x + 8, homeZ, ['forward']);
        },
      );
      expect(w.body.pos.x, `seed ${seed}`).toBeGreaterThan(L.fork + 40);
      expect(Math.sign(w.body.pos.z - L.homeMouth)).toBe(L.homeSide);
    }
  });

  it('return.rapids / return.eddy: "Dash from rock to rock: the slack water behind each boulder is a place to rest": rest there and energy comes back', () => {
    for (const seed of SEEDS) {
      const w = atRiver({ seed, x: RAPIDS_START - 3, y: -1.2 });
      const v = fallsView(w)!;
      const L = returnLayout(w)!;
      const p = new Player(w);
      const rocks = [...v.rocks].sort((a, b) => a.x - b.x);
      let i = 0;
      let rested = 0;
      let lowest = 1;
      // Dash (burst) to just behind the next boulder, then rest there (ease off) until breath is back.
      p.until(
        () => w.body.pos.x > v.poolStart || i >= rocks.length,
        60,
        (pp) => {
          const r = rocks[i]!;
          const b = pp.w.body;
          const behind = { x: r.x - r.r - 0.5, z: r.z };
          const there = Math.hypot(b.pos.x - behind.x, b.pos.z - behind.z) < 0.9;
          lowest = Math.min(lowest, b.energy);
          if (there && b.energy < 0.85) {
            rested += 1 / 60;
            return void pp.hold('easeOff');
          }
          if (there || b.pos.x > behind.x + 0.5) {
            i++;
            return;
          }
          pp.toward(behind.x, behind.z, b.energy > 0.3 ? ['forward', 'burst'] : ['forward'], 0.12);
        },
      );
      expect(p.saw('return.eddy'), `seed ${seed}`).toBe(true);
      expect(w.status).toBe('playing');
      // Up through the rapids to the pool, resting in the slack water on the way.
      expect(w.body.pos.x, `seed ${seed}: through the rapids (rock ${i})`).toBeGreaterThan(rocks[rocks.length - 1]!.x - 2.5);
      expect(rested).toBeGreaterThan(0);
      void L;
    }
  });

  it('return.lowFat: "Rest in the slower water near the banks" (old words) gains nothing: resting burns fat and goes nowhere, and the banks are no cheaper; swimming on steadily without bursting costs least per stretch of river (new words)', () => {
    const burn = (plan: 'restBank' | 'swimMiddle' | 'swimBank' | 'burstMiddle') => {
      const w = atRiver({ seed: 2, x: 98, y: -2, dz: plan.endsWith('Bank') ? 5.5 : 0 });
      w.progress.fat = 0.24;
      const L = returnLayout(w)!;
      const z = w.body.pos.z;
      const p = new Player(w);
      const x0 = w.body.pos.x;
      p.for(20, (pp) => {
        if (plan === 'restBank') return void pp.hold('easeOff');
        pp.toward(pp.w.body.pos.x + 8, z, plan === 'burstMiddle' && pp.w.body.energy > 0.3 ? ['forward', 'burst'] : ['forward'], 0.1);
      });
      void L;
      return { fat: 0.24 - w.progress.fat, gained: w.body.pos.x - x0 };
    };
    const rest = burn('restBank');
    const bank = burn('swimBank');
    const mid = burn('swimMiddle');
    const dash = burn('burstMiddle');
    // Resting still burns fat and makes no headway.
    expect(rest.fat).toBeGreaterThan(0);
    expect(rest.gained).toBeLessThan(2);
    // Per unit of river: the bank is no cheaper than the middle (its shallows slow the fish), and bursting is much dearer.
    // New words: "Don't burst: swim on steadily."
    const per = (r: { fat: number; gained: number }) => r.fat / Math.max(0.1, r.gained);
    expect(per(bank)).toBeGreaterThanOrEqual(per(mid));
    expect(per(mid) * 1.5).toBeLessThan(per(dash));
  });
});

describe('return: heat (literal)', () => {
  /** A world on the return in a hot, low-water year, the fish in the lower home river in the afternoon heat. */
  function hot(seed: number, temperature = 1.25, flow = 0.7) {
    const { w } = newWorld({ startStage: 4, seed });
    (w as { conditions: World['conditions'] }).conditions = { ...w.conditions, flow, temperature };
    for (const b of w.live('bear')) b.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    (w.stage as { netXs: number[] }).netXs = [];
    const L = returnLayout(w)!;
    w.body.pos = { x: L.coast + 6, y: -1.5, z: L.homeMouth };
    w.body.yaw = 0;
    w.progress.fat = 0.9;
    w.stageTime = 180;
    w.drainEvents();
    return { w, L };
  }

  it('return.heatStress: "Find deeper, cooler water and rest": on in the river to the next deep pool, down to the bottom, rest: the stress eases', () => {
    let tested = 0;
    for (const seed of SEEDS) {
      const { w, L } = hot(seed);
      const p = new Player(w);
      // Swim up the river until the warning.
      const warned = p.until((pp) => pp.saw('return.heatStress'), 80, (pp) => pp.toward(pp.w.body.pos.x + 8, L.homeMouth, ['forward']));
      // A fish whose run timing keeps it in cooler water may not be warned below the falls: nothing to test then.
      if (!warned) continue;
      tested++;
      p.for(READ, (pp) => pp.toward(pp.w.body.pos.x + 8, L.homeMouth, ['forward']));
      const peak = (w.stage as { heatStress: number }).heatStress;
      // On to where the bed drops away (a pool: the player sees the deeper water), then down and rest.
      const floor = (x: number) => w.arena.floor(x, L.homeMouth);
      p.until(
        () => floor(w.body.pos.x) < -4.2,
        20,
        (pp) => pp.toward(pp.w.body.pos.x + 8, L.homeMouth, ['forward']),
      );
      p.for(15, (pp) => void pp.hold(...((depthOf(pp.w) < 3.8 ? ['dive', 'easeOff'] : ['easeOff']) as Key[])));
      const after = (w.stage as { heatStress: number }).heatStress;
      expect(w.status, `seed ${seed}`).toBe('playing');
      expect(after, `seed ${seed}: eased from ${peak.toFixed(2)}`).toBeLessThan(peak * 0.7);
    }
    expect(tested).toBeGreaterThanOrEqual(3);
  });

  it('return.coolSeep / return.coolPool: resting where the line shows eases the strain', () => {
    for (const seed of SEEDS) {
      const { w, L } = hot(seed);
      (w.stage as { heatStress: number }).heatStress = 0.5;
      const p = new Player(w);
      const shown = p.until((pp) => pp.saw('return.coolSeep') || pp.saw('return.coolPool'), 90, (pp) => pp.toward(pp.w.body.pos.x + 8, L.homeMouth, ['forward']));
      expect(shown, `seed ${seed}`).toBe(true);
      const before = (w.stage as { heatStress: number }).heatStress;
      // Rest: let go of forward and ease off where the line came, nose down a little ("near the bottom").
      p.for(12, (pp) => void pp.hold(...((pp.saw('return.coolPool') && depthOf(pp.w) < 3.8 ? ['dive', 'easeOff'] : ['easeOff']) as Key[])));
      const after = (w.stage as { heatStress: number }).heatStress;
      expect(after, `seed ${seed}`).toBeLessThan(before);
    }
  });
});

describe('return: across the lake (literal)', () => {
  /** A world at the lake's edge, just out of the river's trough (marker 3, where a sibling resumes). */
  function atLake(seed: number, habitat: 'creek' | 'beach' = 'creek', imprint?: number) {
    const { w } = newWorld({ seed, habitat, startStage: 4 });
    const lay = returnLayout(w)!.lake!;
    w.body.pos = { x: lay.start + 8, y: -3, z: (lay.inletZ0 + lay.inletZ1) / 2 };
    w.body.yaw = 0;
    w.progress.fat = 0.7;
    if (imprint !== undefined) w.progress.imprint = imprint;
    (fallsView(w) as unknown as { passed: boolean }).passed = true;
    w.drainEvents();
    return { w, lay };
  }

  /** Out along the river's channel into open lake (it curves toward the lake's middle, as the scenery shows), at a mid depth. */
  function channel(p: Player, lay: { start: number; inletZ0: number; inletZ1: number }, extra: Key[] = []) {
    const mid = (lay.inletZ0 + lay.inletZ1) / 2;
    const d = depthOf(p.w);
    p.toward(lay.start + INLET_TROUGH + 16, mid * 0.5, ['forward', ...extra, ...((d < 1.5 ? ['dive'] : d > 3 ? ['rise'] : []) as Key[])]);
  }

  /** Follow the home scent you can see across the lake; with none, turn back to where it was last seen, then sweep. */
  function followScent(p: Player, base: Key[] = ['forward']) {
    let lastSeen: { x: number; z: number } | null = null;
    const sweep = sweeper();
    let stuck = 0;
    let free = 0;
    let wrongAt: number | null = null;
    let toldInflow = 0;
    const bad = new Set<number>();
    return (want: Key[] = base) => {
      const b = p.w.body.pos;
      // Level out after a dive, as a player does when the fish's nose is down.
      const keys: Key[] = p.w.body.pitch < -0.15 ? [...want, 'rise'] : want;
      // Pressing into a bank or the shallows: turn away along it for a moment, as a person would.
      stuck = Math.hypot(p.w.body.vel.x, p.w.body.vel.z) < 0.4 ? stuck + 1 / 60 : 0;
      if (stuck > 1) free = 2;
      if (free > 0) {
        free -= 1 / 60;
        // In the river's channel, on along it; elsewhere, back off the shallows.
        return b.x < returnLayout(p.w)!.lake!.start + INLET_TROUGH ? p.toward(b.x + 10, b.z * 0.7, keys) : p.toward(b.x - 10, b.z, keys);
      }
      const lay = returnLayout(p.w)!.lake!;
      // Told a beach is wrong: its smell is no longer followed.
      if (lay.beach && wrongAt === null && p.saw('return.lake.wrongBeach')) wrongAt = b.x;
      // The brighter specks: an average fish's home scent looks about twice as strong as another site's smell.
      const specks = visible(p.w, 'scent', SIGHT, 0.3, (e) => e.state === 'lake' || e.state === 'lakeStray').filter((e) => wrongAt === null || Math.abs(e.pos.x - wrongAt) > 14 || Math.abs(e.pos.z) < lay.half * 0.5);
      // Remember each stream the game has said is wrong.
      const told = p.count('return.lake.wrongInflow');
      if (told > toldInflow) {
        toldInflow = told;
        const q = lay.sites.filter((x) => x.kind === 'inflow').sort((a, c) => Math.abs(a.z - b.z) - Math.abs(c.z - b.z))[0];
        if (q) bad.add(q.z);
      }
      // Near the far shore, the scent ends at a stream mouth (plain to see): in at the mouth nearest the scent, unless the game said it is wrong.
      if (!lay.beach && b.x > lay.end - 10) {
        const cue = specks.length ? specks.reduce((a, e) => a + e.pos.z, 0) / specks.length : b.z;
        const m = lay.sites.filter((q) => !bad.has(q.z)).sort((a, c) => Math.abs(a.z - cue) - Math.abs(c.z - cue))[0];
        if (m) return Math.abs(m.z - b.z) > 1 && b.x < lay.end ? p.toward(b.x + 1, m.z, keys) : p.toward(lay.end + 12, m.z, keys);
      }
      if (specks.length) {
        const best = specks.sort((a, c) => (c.value ?? 0) - (a.value ?? 0) || c.pos.x - a.pos.x)[0]!;
        lastSeen = { x: best.pos.x, z: best.pos.z };
        return p.toward(best.pos.x + 3, best.pos.z, keys);
      }
      if (lastSeen && Math.hypot(lastSeen.x - b.x, lastSeen.z - b.z) > 2) return p.toward(lastSeen.x, lastSeen.z, keys);
      lastSeen = null;
      // At the end of the scent on a beach lake: onto the beach in front (plain to see); told it is the wrong one, on along the shore.
      if (lay.beach && Math.abs(b.z) > lay.half * 0.55) {
        if (wrongAt !== null && Math.abs(b.x - wrongAt) < 16) return p.toward(b.x + (b.x < lay.start + lay.len / 2 ? 10 : -10), Math.sign(b.z) * lay.half * 0.7, keys);
        return p.toward(b.x, Math.sign(b.z) * lay.half, keys);
      }
      // Nothing to go on (new words): back to where the river came into the lake, where the smell of home starts, and on from there.
      const mouth = { x: lay.start + INLET_TROUGH + 2, z: ((lay.inletZ0 + lay.inletZ1) / 2) * 0.4 };
      if (Math.hypot(mouth.x - b.x, mouth.z - b.z) > 4) return p.toward(mouth.x, mouth.z, keys);
      sweep(p);
    };
  }

  it('return.lake.wait (old words): waiting where the line comes, in the river\'s channel, the outflow carries the fish back down the river', () => {
    let carried = 0;
    for (const seed of SEEDS.slice(0, 4)) {
      const { w, lay } = atLake(seed);
      const p = new Player(w);
      p.until((pp) => pp.saw('return.lake.wait'), 5, (pp) => void pp.hold('forward'));
      p.for(30, (pp) => void pp.letGo());
      if (w.body.pos.x < lay.start) carried++;
    }
    expect(carried).toBeGreaterThan(0);
  });

  it('Field guide step 6 / return.lake.wait / return.lake.ready: wait in the lake until the colours ring is full, then follow the scent home', () => {
    for (const habitat of ['creek', 'beach'] as const) {
      for (const seed of SEEDS.slice(0, 4)) {
        const { w } = atLake(seed, habitat);
        const p = new Player(w);
        // Into the lake: the wait line comes.
        expect(p.until((pp) => pp.saw('return.lake.wait'), 5, (pp) => void pp.hold('forward')), `${habitat} ${seed}`).toBe(true);
        // New words: swim on out of the river's channel into the open lake, then wait there (let go, a little deeper) until the ring is full.
        const lay = returnLayout(w)!.lake!;
        p.until(
          (pp) => pp.saw('return.lake.ready'),
          120,
          (pp) => (pp.w.body.pos.x < lay.start + INLET_TROUGH + 6 ? channel(pp, lay) : void pp.hold(...((depthOf(pp.w) < 4 ? ['dive'] : []) as Key[]))),
        );
        expect(p.saw('return.lake.ready'), `${habitat} ${seed}: ready`).toBe(true);
        // Then home by the scent. A bear's warning: back out into deep water ("deep water is out of reach") until it has swiped, then on.
        const follow = followScent(p);
        let warnings = p.count('bear');
        let backing = false;
        let dash = 0;
        const lakeBears = () => w.live('bear').filter((b) => b.pos.x > returnLayout(w)!.lake!.start);
        p.until(() => w.status !== 'playing', 120, (pp) => {
          if (pp.count('bear') > warnings) {
            warnings = pp.count('bear');
            if (dash <= 0) backing = true;
          }
          if (backing) {
            // Until the swipe (its lunge and splash), then the bear rests: dash in.
            if (lakeBears().some((b) => b.state === 'strike' || b.state === 'rest')) {
              backing = false;
              dash = 4;
            } else {
              const b = pp.w.body;
              return pp.toward(b.pos.x - 10, b.pos.z * 0.5, ['forward', 'dive']);
            }
          }
          if (dash > 0) {
            dash -= 1 / 60;
            return follow(['forward', 'burst']);
          }
          follow();
        });
        if (w.status === 'playing') {
          const lay = returnLayout(w)!.lake!;
          const q = lay.sites[lay.home]!;
          console.log('lake', habitat, seed, w.body.pos, 'home', q.x, q.z, q.kind, 'end', lay.end, 'bears', lakeBears().map((b) => [b.pos.x.toFixed(0), b.pos.z.toFixed(0), b.state]), 'specks', w.live('scent').length, p.seen.slice(-8).map((e) => e.key).join(','));
        }
        expect(w.status, `${habitat} seed ${seed}: home (${p.seen.slice(-4).map((e) => e.key)})`).toBe('stageComplete');
      }
    }
  });
  it('return.lake.warm / coolDeep: "Wait deep": in a warm year, down below the warm top layer, the heat stress eases', () => {
    for (const seed of SEEDS.slice(0, 4)) {
      const { w, lay } = atLake(seed);
      (w as { conditions: World['conditions'] }).conditions = { ...w.conditions, flow: 0.7, temperature: 1.25 };
      w.stageTime = 180;
      const p = new Player(w);
      p.until((pp) => pp.saw('return.lake.wait'), 5, (pp) => void pp.hold('forward'));
      expect(p.saw('return.lake.warm'), `seed ${seed}: ${p.seen.map((e) => e.key)}`).toBe(true);
      // Out of the channel near the surface for a while (the stress builds), then down deep and wait.
      p.until(() => w.body.pos.x > lay.start + INLET_TROUGH + 6, 20, (pp) => channel(pp, lay));
      (w.stage as { heatStress: number }).heatStress = 0.4;
      p.for(20, (pp) => void pp.hold(...((depthOf(pp.w) < 6 ? ['dive'] : []) as Key[])));
      expect(p.saw('return.lake.coolDeep'), `seed ${seed}: ${JSON.stringify(w.body.pos)} ${lay.start} ${JSON.stringify(returnWaterView(w))}`).toBe(true);
      expect((w.stage as { heatStress: number }).heatStress, `seed ${seed}`).toBeLessThan(0.3);
    }
  });

  it('return.lake.notReady: "Wait in deeper water, out of the bears\' reach": back off into deep water and wait; then home', () => {
    for (const seed of SEEDS.slice(0, 4)) {
      const { w, lay } = atLake(seed);
      for (const b of w.live('bear')) if (b.pos.x > lay.start) b.alive = false;
      const q = lay.sites[lay.home]!;
      const p = new Player(w);
      // Straight home before the colours are on (a player who knows the way, and quick: the colours are held back until it gets there).
      p.until(
        (pp) => pp.saw('return.lake.notReady'),
        60,
        (pp) => {
          const b = pp.w.body.pos;
          if (b.x < lay.end - 2) lakeState(pp.w)!.ripe = Math.min(lakeState(pp.w)!.ripe, 0.5);
          if (b.x < lay.start + INLET_TROUGH + 6) return channel(pp, lay);
          const keys: Key[] = pp.w.body.pitch < -0.15 ? ['forward', 'rise'] : ['forward'];
          if (b.x > lay.end - 12 && Math.abs(b.z - q.z) > 1 && b.x < lay.end) return pp.toward(b.x + 1, q.z, keys);
          pp.toward(lay.end + 10, q.z, keys);
        },
      );
      expect(p.saw('return.lake.notReady'), `seed ${seed}: ${p.seen.map((e) => e.key)} ${JSON.stringify(w.body.pos)} ${q.z}`).toBe(true);
      // Back out into deeper water and wait there.
      p.until((pp) => pp.saw('return.lake.ready'), 90, (pp) => (pp.w.body.pos.x > lay.end - 20 ? pp.toward(lay.end - 30, q.z, ['forward', 'dive']) : void pp.hold(...((depthOf(pp.w) < 5 ? ['dive'] : []) as Key[]))));
      expect(p.saw('return.lake.ready'), `seed ${seed}`).toBe(true);
      p.until(() => w.status !== 'playing', 40, (pp) => pp.toward(lay.end + 12, q.z, pp.w.body.pitch < -0.15 ? ['forward', 'rise'] : ['forward']));
      expect(w.status, `seed ${seed}`).toBe('stageComplete');
    }
  });

  it('return.lake.bear: "deep water is out of reach": a fish in the shallows that heads for deep water on the warning gets away', () => {
    let ok = 0;
    let tried = 0;
    for (const seed of SEEDS) {
      const { w, lay } = atLake(seed);
      const bear = w.live('bear').filter((b) => b.pos.x > lay.start)[0]!;
      // In the shallows near the bear, swimming along the shore.
      const out = Math.sign(bear.pos.z) || 1;
      w.body.pos = { x: bear.pos.x - 14, y: -1, z: bear.pos.z - out * 3 };
      const p = new Player(w);
      const warned = p.until((pp) => pp.saw('bear'), 10, (pp) => pp.toward(bear.pos.x, bear.pos.z - out * 3, ['forward']));
      if (!warned) continue;
      tried++;
      p.for(REACTION, (pp) => pp.toward(bear.pos.x, bear.pos.z - out * 3, ['forward']));
      // Away from the shore and down.
      p.for(3, (pp) => pp.toward(pp.w.body.pos.x - 4, pp.w.body.pos.z - out * 10, ['forward', 'dive']));
      if (w.status === 'playing') ok++;
    }
    expect(tried).toBeGreaterThan(2);
    expect(ok).toBe(tried);
  });

  it('return.lake.lostScent: the old words "Sweep across until you find it again" and the new "Turn back toward where you last smelled it"', () => {
    let back = 0;
    for (const seed of SEEDS.slice(0, 4)) {
      const { w, lay } = atLake(seed);
      const p = new Player(w);
      // Out of the channel, then off sideways away from the plume.
      p.until(() => w.body.pos.x > lay.start + INLET_TROUGH + 6, 20, (pp) => channel(pp, lay));
      let last = { ...w.body.pos };
      const note = () => {
        const v = visible(w, 'scent', SIGHT, FAINT, (e) => e.state === 'lake');
        if (v.length) last = { ...v[0]!.pos };
      };
      const side = w.body.pos.z > 0 ? -1 : 1;
      p.until((pp) => pp.saw('return.lake.lostScent'), 40, (pp) => (note(), pp.toward(pp.w.body.pos.x + 2, pp.w.body.pos.z + side * 10, ['forward'])));
      if (!p.saw('return.lake.lostScent')) continue;
      p.for(READ);
      if (p.until(() => visible(w, 'scent', SIGHT, FAINT, (e) => e.state === 'lake').length > 0, 20, (pp) => pp.toward(last.x, last.z, ['forward']))) back++;
    }
    expect(back).toBeGreaterThanOrEqual(3);
  });
  it('return.lake.wrongInflow: "Back out and try another": out of a wrong stream, then by the scent to home', () => {
    for (const seed of SEEDS.slice(0, 4)) {
      const { w, lay } = atLake(seed);
      for (const b of w.live('bear')) if (b.pos.x > lay.start) b.alive = false;
      lakeState(w)!.ripe = 1;
      lakeState(w)!.entered = true;
      const wrong = lay.sites.find((q) => !q.home)!;
      w.body.pos = { x: lay.end + 1, y: -1.2, z: wrong.z };
      const p = new Player(w);
      expect(p.until((pp) => pp.saw('return.lake.wrongInflow'), 4, (pp) => pp.toward(lay.end + 12, wrong.z, ['forward'])), `seed ${seed}`).toBe(true);
      p.for(READ, (pp) => pp.toward(lay.end + 12, wrong.z, ['forward']));
      // Back out into the lake, then follow the scent.
      p.until(() => w.body.pos.x < lay.end - 12, 10, (pp) => pp.toward(lay.end - 20, wrong.z, ['forward']));
      const follow = followScent(p);
      p.until(() => w.status !== 'playing', 90, () => follow());
      expect(w.status, `seed ${seed}: ${JSON.stringify(w.body.pos)} ${JSON.stringify(lay.sites.map((q) => [q.z, q.home]))} ${p.seen.slice(-5).map((e) => e.key)}`).toBe('stageComplete');
    }
  });
});
