/**
 * Instruction audit, "Running dry" (docs/instructions.md, section Running dry): every line the challenge
 * gives, done as literally as a new player would, with the keys it names, from where the fish plausibly is
 * when the line shows, on Field guide and Wild, and the promised result checked.
 *
 * The player (tests/unit/player.ts) holds keys by name, turns with the keyboard ramp, waits a reaction time
 * after a warning and a reading time after a line, and knows only what is on screen: the pools and riffles
 * it can see, the intake's screen (a marker), the rings (water, stranded, heat).
 */
import { describe, expect, it } from 'vitest';
import { challengeSetup } from '../../../src/sim/challenges';
import { crossingAhead, DRY_GRAVEL, DRY_HALF, DRY_REACHES, DRY_SEEPS, dryFloor, dryView, INTAKE_X0, INTAKE_X1, INTAKE_Z, levelAt, type DryState, type Reach } from '../../../src/sim/challenges/dryRun';
import type { Difficulty } from '../../../src/sim/params';
import { NO_INTENT } from '../../../src/sim/types';
import { World } from '../../../src/sim/world';
import { params } from '../helpers';
import { Player, READ, REACTION } from '../player';

const DIFFS: Difficulty[] = ['fieldGuide', 'wild'];
const SEEDS = [1, 2, 3, 4, 5, 6];
const dryWorld = (d: Difficulty, seed: number) => new World(params(d), challengeSetup('dryRun', d, seed));
const state = (w: World) => (w.stage as unknown as { dry: DryState }).dry;
const POOLS = DRY_REACHES.filter((r) => r.kind === 'pool');
const RIFFLES = DRY_REACHES.filter((r) => r.kind === 'riffle');
const INTAKE_POOL = POOLS.find((r) => r.x0 <= INTAKE_X0 && r.x1 >= INTAKE_X1)!;
const SCREEN_X = (INTAKE_X0 + INTAKE_X1) / 2;
/** "The left of the pool" in the intake pool, facing upstream: its deep line (away from the screen at +z). */
const LEFT_Z = Math.min(INTAKE_POOL.zt, -1.2);
const CLOSED_LINES = ['dry.closed'];

/**
 * The channel across the creek at x, as a player sees it: the deepest line of the reach (the intake's dredged sump
 * against the screen is not the way up), tabled every 0.5 u.
 */
const DEEP: number[] = [];
for (let i = 0; i * 0.5 <= DRY_REACHES[DRY_REACHES.length - 1]!.x1; i++) {
  const x = i * 0.5;
  let best = 0;
  let bed = Infinity;
  const nearScreen = x > INTAKE_X0 - 5 && x < INTAKE_X1 + 5;
  for (let z = -DRY_HALF + 0.4; z <= (nearScreen ? DRY_HALF - 3.5 : DRY_HALF - 0.4); z += 0.1) {
    const f = dryFloor(x, z);
    if (f < bed) {
      bed = f;
      best = z;
    }
  }
  DEEP.push(best);
}
const deepZ = (x: number): number => DEEP[Math.max(0, Math.min(DEEP.length - 1, Math.round(x * 2)))]!;
const reachAt = (x: number): Reach => DRY_REACHES.find((r) => x < r.x1) ?? DRY_REACHES[DRY_REACHES.length - 1]!;
/** The deep middle of a pool. */
const poolSpot = (r: Reach) => ({ x: (r.x0 + r.x1) / 2, z: r.zt });
/** The nearest deep pool to x, as a player sees it (the deep part of the nearest pool, or the gravel at the top). */
function nearestPool(x: number): { x: number; z: number } {
  let best = { x: DRY_GRAVEL + 2, z: 0 };
  let d = Math.abs(DRY_GRAVEL + 2 - x);
  for (const r of POOLS) {
    const px = Math.max(r.x0 + 5, Math.min(r.x1 - 5, x));
    if (Math.abs(px - x) < d) {
      d = Math.abs(px - x);
      best = { x: px, z: r.zt };
    }
  }
  return best;
}

/** Stage time of the start of a phase in a cycle. */
function phaseStart(w: World, phase: string, cycle: number): number {
  const s = state(w);
  let last = '';
  for (let t = 0; t < 900; t += 0.02) {
    const L = levelAt(w, s, t);
    if (L.phase === phase && last !== phase && L.cycle === cycle) return t;
    last = L.phase;
  }
  throw new Error(`no ${phase} ${cycle}`);
}

/** Put the fish at (x, z), heading upstream, at stage time t (one still step so the level is set). */
function place(w: World, x: number, t: number, opts: { z?: number; energy?: number; speed?: number; y?: 'mid' | 'bottom'; heat?: number } = {}): void {
  w.stageTime = t;
  const z = opts.z ?? deepZ(x);
  const level = levelAt(w, state(w), t).level;
  const bed = dryFloor(x, z);
  w.body.pos = { x, y: opts.y === 'bottom' ? bed + 0.35 : (level + bed) / 2, z };
  w.body.yaw = 0;
  w.body.pitch = 0;
  w.body.vel = { x: opts.speed ?? 0, y: 0, z: 0 };
  w.body.energy = opts.energy ?? 0.8;
  if (opts.heat !== undefined) state(w).heat = opts.heat;
  w.step({ ...NO_INTENT });
}

type Mode = 'go' | 'shelter' | 'wait' | 'flop' | 'away' | 'escape' | 'cool';

/**
 * A player who does what the lines say, and nothing cleverer:
 * - before anything is said, and when told to move on, swims up the channel;
 * - told the pumps are starting ("get to a deep pool"), goes to the nearest pool's deep part and lets go;
 * - told the water is coming back ("keep moving", "Swim on now"), swims on;
 * - told it is too shallow to pass, waits in the pool (or drops back to the pool below);
 * - stranded, taps burst about four times a second until "Back in deep enough water";
 * - told the intake is pulling, swims straight across, away from that bank, to the left of the pool; at the
 *   screen, the same with burst held ("hard");
 * - told the water is too warm, rests deep (dive held) in the nearest pool, or by a seep, until the heat ring
 *   is gone;
 * - on Field guide, told to keep to the left of the intake pool, waits there.
 * It lets go a little short of where it is going, so the glide ends there (as a person does).
 */
class DryPlayer extends Player {
  mode: Mode = 'go';
  target = { x: 0, z: 0 };
  /** The last instruction about the pumps was to shelter (not yet told to move on). */
  drawOn = false;
  intakeSide = false;
  private pending: { at: number; key: string }[] = [];
  private read = 0;
  private flopT = 0;
  readonly log: string[] = [];

  private shelterSpot(x: number) {
    const s = nearestPool(x);
    if (reachAt(s.x) === INTAKE_POOL && this.intakeSide) return { x: s.x, z: LEFT_Z };
    return s;
  }

  private hear(key: string) {
    const b = this.w.body.pos;
    switch (key) {
      case 'dry.drawComing':
      case 'dry.drawAgain':
        this.drawOn = true;
        if (this.mode !== 'flop' && this.mode !== 'escape') {
          this.mode = 'shelter';
          this.target = this.shelterSpot(b.x);
        }
        break;
      case 'dry.easing':
      case 'dry.easingAgain':
      case 'dry.guide.move':
        this.drawOn = false;
        if (this.mode === 'wait' || this.mode === 'shelter' || this.mode === 'away') this.mode = 'go';
        break;
      case 'dry.guide.intake':
        this.intakeSide = true;
        break;
      case 'dry.closed':
        // "Drop back into the deep part of the pool and wait there."
        if (this.mode === 'go') {
          this.mode = 'shelter';
          this.drawOn = true;
          const pool = [...POOLS].reverse().find((r) => r.x0 <= b.x) ?? POOLS[0]!;
          this.target = { x: Math.max(pool.x0 + 5, Math.min(pool.x1 - 5, b.x)), z: pool.zt };
          if (pool === INTAKE_POOL) this.target.z = LEFT_Z;
        }
        break;
      case 'dry.stranded':
      case 'dry.strandedAgain':
        this.mode = 'flop';
        break;
      case 'dry.freed':
        if (this.mode === 'flop') {
          this.mode = this.drawOn ? 'shelter' : 'go';
          this.target = this.shelterSpot(b.x);
        }
        break;
      case 'dry.intake':
        if (this.mode !== 'flop' && this.mode !== 'escape') {
          this.mode = 'away';
          this.intakeSide = true;
        }
        break;
      case 'dry.screen':
        this.mode = 'escape';
        this.intakeSide = true;
        break;
      case 'dry.warm':
        if (this.mode !== 'flop' && this.mode !== 'escape') {
          this.mode = 'cool';
          const seep = DRY_SEEPS.find((q) => Math.abs(q.x - b.x) < 12);
          this.target = seep ?? this.shelterSpot(b.x);
        }
        break;
    }
  }

  /** Swim toward a point; a person turns before swimming on when the point is well behind, rather than circling. */
  goTo(x: number, z: number, keys: ('forward' | 'burst')[] = ['forward']): void {
    const b = this.w.body;
    const want = Math.atan2(z - b.pos.z, x - b.pos.x);
    const off = Math.abs(Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)));
    this.toward(x, z, off > 1.2 ? [] : keys);
  }

  /** Close enough to let go and glide the rest. */
  private arrived(x: number, z: number): boolean {
    const b = this.w.body;
    const glide = Math.hypot(b.vel.x, b.vel.z) / this.w.p.get('swim.drag');
    return Math.hypot(x - b.pos.x, z - b.pos.z) < Math.max(1, glide);
  }

  /** One step of following the lines. */
  act(): void {
    const w = this.w;
    for (const e of this.seen.slice(this.read)) {
      if (e.type !== 'caption' || !e.key) continue;
      const warning = /drawComing|drawAgain|stranded|screen|intake|closed|warm/.test(e.key);
      this.pending.push({ at: w.stageTime + (warning ? REACTION : READ), key: e.key });
      this.log.push(`${w.stageTime.toFixed(1)} ${e.key} @${w.body.pos.x.toFixed(1)},${w.body.pos.z.toFixed(1)}`);
    }
    this.read = this.seen.length;
    const due = this.pending.filter((p) => p.at <= w.stageTime);
    this.pending = this.pending.filter((p) => p.at > w.stageTime);
    for (const p of due) this.hear(p.key);

    const b = w.body.pos;
    const v = dryView(w)!;
    switch (this.mode) {
      case 'go': {
        const ax = b.x + 4;
        this.toward(ax, deepZ(ax));
        break;
      }
      case 'shelter':
        if (this.arrived(this.target.x, this.target.z)) {
          this.mode = 'wait';
          this.letGo();
        } else this.goTo(this.target.x, this.target.z);
        break;
      case 'cool':
        if (this.arrived(this.target.x, this.target.z)) this.hold('dive');
        else this.goTo(this.target.x, this.target.z);
        if (v.heat < 0.05) {
          this.mode = this.drawOn ? 'wait' : 'go';
          this.letGo();
        }
        break;
      case 'wait':
        this.letGo();
        break;
      case 'flop':
        this.flopT -= w.dt;
        if (this.flopT <= 0) {
          this.tap('burst');
          this.flopT = 0.25;
        } else this.letGo();
        break;
      case 'away':
      case 'escape': {
        // Straight across, away from the intake's bank, to the left of the pool.
        if (this.mode === 'away' && this.arrived(b.x, LEFT_Z)) {
          this.mode = this.drawOn ? 'wait' : 'go';
          this.letGo();
          break;
        }
        // Turn away with the steer keys and swim; "hard": burst once facing away.
        const off = Math.abs(Math.atan2(Math.sin(-Math.PI / 2 - this.w.body.yaw), Math.cos(-Math.PI / 2 - this.w.body.yaw)));
        this.hold(...(this.mode === 'escape' && off < 0.8 ? (['forward', 'burst'] as const) : (['forward'] as const)));
        this.faceKeys(-Math.PI / 2, 0.3);
        if (this.mode === 'escape' && !v.atScreen && INTAKE_Z - b.z > 2) this.mode = 'away';
        break;
      }
    }
  }

  play(seconds: number, stop?: (p: DryPlayer) => boolean): boolean {
    return this.for(seconds, () => {
      if (stop?.(this)) return true;
      this.act();
    });
  }
}

const said = (P: Player, keys: string[], from = 0) => P.seen.slice(from).filter((e) => e.type === 'caption' && keys.includes(e.key ?? ''));

describe('Running dry: the start (dry.guide.pools)', () => {
  it('Field guide: "When the pumps start, wait in a deep pool" is said at the start, before the first warning; Wild gives no guide lines', () => {
    for (const d of DIFFS) {
      const w = dryWorld(d, 1);
      const P = new Player(w);
      P.seen.push(...w.drainEvents());
      P.until((p) => p.saw('dry.drawComing'), 60);
      const keys = P.seen.filter((e) => e.type === 'caption').map((e) => e.key);
      if (d === 'fieldGuide') expect(keys.indexOf('dry.guide.pools')).toBeLessThan(keys.indexOf('dry.drawComing'));
      else expect(keys.some((k) => k?.startsWith('dry.guide.'))).toBe(false);
    }
  });
});

describe('Running dry: the warning (dry.drawComing, dry.drawAgain)', () => {
  it('"get to a deep pool, not a riffle": from anywhere up the creek, swimming up when it is said, going to the nearest pool and waiting there keeps the fish off the stones through the draw', () => {
    for (const d of DIFFS) {
      const fails: string[] = [];
      let n = 0;
      for (const cycle of [0, 2, 4]) {
        for (let x = 8; x < DRY_GRAVEL - 2; x += 6) {
          const w = dryWorld(d, 11 + cycle);
          place(w, x, phaseStart(w, 'warn', cycle) - 0.05, { speed: 4 });
          const P = new DryPlayer(w);
          P.intakeSide = d === 'fieldGuide' && x > INTAKE_POOL.x0 - 6;
          P.seen.push(...w.drainEvents());
          P.play(60, () => dryView(w)!.phase === 'recover' && dryView(w)!.phaseT > 0.3);
          n++;
          if (!P.saw('dry.drawComing') && !P.saw('dry.drawAgain')) fails.push(`${d} c${cycle} x${x}: no warning`);
          if (dryView(w)!.strands > 0 || w.status === 'dead') fails.push(`${d} c${cycle} x${x}: ${w.status} strands ${dryView(w)!.strands}\n  ${P.log.join('\n  ')}`);
        }
      }
      expect(n).toBeGreaterThan(150);
      expect(fails, fails.join('\n')).toEqual([]);
    }
  }, 120_000);
});

describe('Running dry: waiting (dry.guide.pools, dry.drawComing: "wait in a deep pool")', () => {
  it('letting go of every key in a pool, the fish stays in the deep water through a whole draw (it used to drift down to the shallow, warm tail)', () => {
    for (const d of DIFFS) {
      for (const pool of POOLS) {
        const w = dryWorld(d, 12);
        const spot = poolSpot(pool);
        place(w, spot.x, phaseStart(w, 'warn', 3), { z: spot.z });
        const P = new Player(w);
        P.until(() => dryView(w)!.phase === 'calm', 90);
        const why = `${d} pool ${pool.x0}`;
        expect(Math.abs(w.body.pos.x - spot.x), why).toBeLessThan(2);
        expect(dryView(w)!.strands, why).toBe(0);
        expect(w.status, why).toBe('playing');
      }
    }
  });
});

describe('Running dry: moving on (dry.easing, dry.easingAgain, dry.guide.move)', () => {
  it('the line is said once a draw (the first draw "easing", then "easingAgain"; Field guide adds "Swim on now" once), when the crossing ahead is open or opens within a reading time', () => {
    for (const d of DIFFS) {
      for (const seed of SEEDS.slice(0, 3)) {
        const w = dryWorld(d, seed);
        const pool = POOLS[1]!;
        place(w, poolSpot(pool).x, 0.5, { z: pool.zt });
        const P = new Player(w).hold('easeOff');
        P.seen.push(...w.drainEvents());
        const end = phaseStart(w, 'warn', 4);
        const late: string[] = [];
        let read = P.seen.length;
        P.until(() => w.stageTime >= end, 400, () => {
          for (const e of P.seen.slice(read)) {
            if (e.type !== 'caption' || (e.key !== 'dry.easing' && e.key !== 'dry.easingAgain')) continue;
            // Open by the time it has been read (a reading time later).
            const open = crossingAhead(w.body.pos.x).depth + levelAt(w, state(w), w.stageTime + READ).level >= 0.6;
            if (!open) late.push(`${w.stageTime.toFixed(1)}`);
          }
          read = P.seen.length;
        });
        const lines = said(P, ['dry.easing', 'dry.easingAgain']);
        expect(lines.map((e) => e.key), `${d} ${seed}`).toEqual(['dry.easing', 'dry.easingAgain', 'dry.easingAgain', 'dry.easingAgain']);
        expect(said(P, ['dry.guide.move']).length).toBe(d === 'fieldGuide' ? 1 : 0);
        expect(late, `${d} ${seed}: said while the crossing ahead was still shut`).toEqual([]);
      }
    }
  });

  it('"Swim on now, through the riffle ahead, before the next draw": waiting in any pool, then swimming up the channel when it is said gets into the next pool, never stranded, never told it is too shallow, before the next warning', () => {
    for (const d of DIFFS) {
      const fails: string[] = [];
      for (const cycle of [0, 1, 3]) {
        for (const pool of POOLS) {
          const w = dryWorld(d, 21 + cycle);
          const spot = poolSpot(pool);
          place(w, spot.x, phaseStart(w, 'hold', cycle) + 1, { z: spot.z });
          const P = new DryPlayer(w);
          P.intakeSide = true;
          P.mode = 'wait';
          P.drawOn = true;
          P.seen.push(...w.drainEvents());
          // Through the crossing ahead and well into the water above it (or onto the gravel), then a few seconds more.
          const ahead = crossingAhead(spot.x + 6).reach;
          const goal = ahead.kind === 'gravel' ? DRY_GRAVEL : ahead.x1 + 6;
          const reached = P.play(120, () => w.body.pos.x >= goal) || w.status === 'stageComplete';
          const warnedFirst = said(P, ['dry.drawAgain']).length > 0;
          P.play(3);
          if (!reached || warnedFirst || dryView(w)!.strands > 0 || said(P, CLOSED_LINES).length > 0)
            fails.push(`${d} c${cycle} pool ${pool.x0}: reached ${reached} warned first ${warnedFirst} strands ${dryView(w)!.strands}\n  ${P.log.join('\n  ')}`);
        }
      }
      expect(fails, fails.join('\n')).toEqual([]);
    }
  }, 120_000);
});

describe('Running dry: stranded (dry.stranded, dry.strandedAgain)', () => {
  /** Riffle shoulders and crests, where a fish can be caught when the water falls. */
  const spots = RIFFLES.flatMap((r) => [r.x0 + 2, (r.x0 + r.x1) / 2, r.x1 - 2].flatMap((x) => [0, 1.5, -1.5].map((dz) => ({ x, dz }))));

  it('"Press burst to flop toward deeper water": tapping burst (or holding it) gets a stranded fish back to water in time, however tired it is', () => {
    for (const d of DIFFS) {
      const fails: string[] = [];
      let tried = 0;
      for (const style of ['tap', 'hold'] as const) {
        for (const energy of [1, 0.3, 0.02]) {
          for (const sp of spots) {
            const w = dryWorld(d, 5);
            place(w, sp.x, phaseStart(w, 'hold', 4) + 1, { z: deepZ(sp.x) + sp.dz, energy });
            if (!dryView(w)!.stranded) continue;
            tried++;
            const P = new Player(w);
            P.seen.push(...w.drainEvents());
            P.for(REACTION);
            let k = 0;
            const free = P.until(() => !dryView(w)!.stranded, w.p.get('dry.strandTime'), (p) => {
              if (style === 'hold') p.hold('burst');
              else if (k++ % 15 === 0) p.tap('burst');
              else p.letGo();
            });
            if (!free || w.status !== 'playing') fails.push(`${d} ${style} e${energy} x${sp.x} dz${sp.dz}: ${w.status}`);
          }
        }
      }
      expect(tried).toBeGreaterThan(100);
      expect(fails, fails.join('\n')).toEqual([]);
    }
  }, 60_000);

  it('a stranded fish that is not flopping is told again, once, with time left to do it', () => {
    for (const d of DIFFS) {
      const w = dryWorld(d, 5);
      const r = RIFFLES[3]!;
      place(w, (r.x0 + r.x1) / 2, phaseStart(w, 'hold', 2) + 1);
      expect(dryView(w)!.stranded).toBe(true);
      const P = new Player(w);
      P.seen.push(...w.drainEvents());
      P.for(w.p.get('dry.strandTime') + 1);
      expect(said(P, ['dry.strandedAgain']).length).toBe(1);
      // Reminded, read and flopping with a few seconds to spare (the flop test shows a few taps are enough).
      expect(w.p.get('dry.strandRemind') + REACTION + 1.5).toBeLessThan(w.p.get('dry.strandTime'));
    }
  });
});

describe('Running dry: the intake (dry.guide.intake, dry.intake, dry.screen)', () => {
  it('Field guide: "ahead, on your right as you swim up ... keep to the left of the pool" is said before the intake can reach the fish, and the sides are the ones the steer keys name', () => {
    const w = dryWorld('fieldGuide', 2);
    place(w, INTAKE_POOL.x0 - 14, 1, { speed: 4 });
    const P = new Player(w);
    P.seen.push(...w.drainEvents());
    P.until((p) => p.saw('dry.guide.intake'), 20, (p) => p.toward(w.body.pos.x + 4, deepZ(w.body.pos.x + 4)));
    expect(P.saw('dry.guide.intake')).toBe(true);
    expect(w.body.pos.x).toBeLessThan(INTAKE_X0 - w.p.get('dry.intakeReach'));
    // Facing upstream, holding the left key turns the fish toward -z (away from the screen at +z).
    const v = dryWorld('fieldGuide', 2);
    place(v, 40, 1);
    new Player(v).hold('left', 'forward').for(0.6);
    expect(v.body.vel.z).toBeLessThan(0);
    expect(INTAKE_Z).toBeGreaterThan(0);
    // The left of the intake pool is its deep water.
    expect(INTAKE_POOL.zt).toBeLessThan(0);
  });

  it('"keep to the left of the pool": waiting there (letting go) through the deepest draws, the intake never reaches the fish, it stays in water and does not overheat', () => {
    for (const d of DIFFS) {
      for (const cycle of [1, 4, 6]) {
        for (const x of [INTAKE_POOL.x0 + 6, SCREEN_X, INTAKE_POOL.x1 - 8]) {
          const w = dryWorld(d, 4);
          place(w, x, phaseStart(w, 'warn', cycle), { z: LEFT_Z });
          const P = new Player(w);
          P.seen.push(...w.drainEvents());
          let closest = Infinity;
          P.until(() => dryView(w)!.phase === 'calm', 90, (p) => {
            p.letGo();
            closest = Math.min(closest, Math.hypot(Math.max(INTAKE_X0, Math.min(INTAKE_X1, w.body.pos.x)) - w.body.pos.x, INTAKE_Z - w.body.pos.z));
          });
          const why = `${d} c${cycle} x${x}`;
          expect(w.status, why).toBe('playing');
          expect(dryView(w)!.strands, why).toBe(0);
          expect(said(P, ['dry.intake', 'dry.screen']).length, why).toBe(0);
          expect(closest, why).toBeGreaterThan(w.p.get('dry.screenDist'));
        }
      }
    }
  });

  it('"Swim away from that bank": waiting in the intake pool near the screen, swimming straight across when it is said keeps the fish off the screen; letting the pull have it does not', () => {
    for (const d of DIFFS) {
      for (const seed of SEEDS) {
        for (const follow of [true, false]) {
          const w = dryWorld(d, seed);
          place(w, SCREEN_X + (seed - 3.5), phaseStart(w, 'hold', 1) + 0.5, { z: 1.5 });
          const P = new DryPlayer(w);
          P.mode = 'wait';
          P.drawOn = true;
          P.seen.push(...w.drainEvents());
          let pinned = false;
          P.until(() => dryView(w)!.phase === 'calm', 60, () => {
            if (follow) P.act();
            else P.letGo();
            if (dryView(w)!.atScreen) pinned = true;
          });
          const why = `${d} ${seed} ${follow ? 'following' : 'not following'}\n${P.log.join('\n')}`;
          if (follow) {
            expect(P.saw('dry.intake'), why).toBe(true);
            expect(pinned, why).toBe(false);
            expect(w.status, why).toBe('playing');
          } else expect(pinned, why).toBe(true);
        }
      }
    }
  });

  it('"Swim away from it, hard": pressed against the screen, turning away and bursting frees the fish while it has any strength, and it lives', () => {
    for (const d of DIFFS) {
      for (const energy of [1, 0.5, 0.2, 0.1, 0.05]) {
        for (const dx of [-4, 0, 4]) {
          const w = dryWorld(d, 6);
          place(w, SCREEN_X + dx, phaseStart(w, 'hold', 2) + 0.5, { z: INTAKE_Z - 0.6, energy });
          w.body.yaw = Math.PI / 2; // nose to the screen, as the pull leaves it
          const P = new DryPlayer(w);
          P.mode = 'wait';
          P.drawOn = true;
          P.seen.push(...w.drainEvents());
          const why = `${d} e${energy} dx${dx}`;
          expect(dryView(w)!.atScreen, why).toBe(true);
          expect(P.saw('dry.screen'), why).toBe(true);
          let freeAt = -1;
          P.until(() => dryView(w)!.phase === 'calm', 60, () => {
            P.act();
            if (freeAt < 0 && !dryView(w)!.atScreen) freeAt = w.stageTime;
          });
          expect(w.status, `${why}\n${P.log.join('\n')}`).toBe('playing');
          expect(freeAt, why).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe('Running dry: heat (dry.warm, dry.seep)', () => {
  it('"Rest deep in a pool, or by a cold seep, to cool off": resting at the bottom of any pool, or at a seep, lowers heat stress, however late and low the creek is', () => {
    for (const d of DIFFS) {
      for (const cycle of [2, 6, 9]) {
        const spots = [...POOLS.map((r) => ({ ...poolSpot(r), what: `pool ${r.x0}` })), ...DRY_SEEPS.map((q) => ({ ...q, what: `seep ${q.x}` }))];
        for (const sp of spots) {
          const w = dryWorld(d, 7);
          place(w, sp.x, phaseStart(w, 'hold', cycle) + 1, { z: sp.z, y: 'bottom', heat: 0.6 });
          new Player(w).hold('dive').for(8);
          expect(w.status).toBe('playing');
          expect(dryView(w)!.heat, `${d} c${cycle} ${sp.what} ${dryView(w)!.temp.toFixed(1)}°C`).toBeLessThan(0.45);
        }
      }
    }
  });

  it('the line matters: staying in the warm shallows, heat stress keeps building, and the line comes back while it is ignored', () => {
    for (const d of DIFFS) {
      const w = dryWorld(d, 7);
      const r = POOLS[4]!;
      const x = poolSpot(r).x;
      const t = phaseStart(w, 'hold', 5) + 0.5;
      // The pool's shallow edge: the last water a fish can lie in toward the bank.
      const level = levelAt(w, state(w), t).level;
      let z = r.zt;
      while (level - dryFloor(x, z + 0.1) > 0.75) z += 0.1;
      place(w, x, t, { z, heat: 0.35 });
      const P = new Player(w).hold('easeOff');
      P.seen.push(...w.drainEvents());
      const h0 = dryView(w)!.heat;
      // Kept there (as a fish that ignores the line and lies still) until the pumps ease.
      P.until(() => dryView(w)!.phase !== 'hold', 60, () => void (w.body.pos = { ...w.body.pos, x, z }));
      expect(dryView(w)!.heat, d).toBeGreaterThan(h0);
      // Said at once, and again while ignored if the hold lasts past the repeat gap (Wild's long holds).
      const holdLen = w.stageTime - t;
      expect(P.count('dry.warm'), d).toBeGreaterThanOrEqual(holdLen > w.p.get('dry.repeatGap') + 1 ? 2 : 1);
    }
  });

  it('"A good place to wait out a draw": waiting at a seep (ease off) through the deepest draw, the fish stays in water and cool', () => {
    for (const d of DIFFS) {
      for (const q of DRY_SEEPS) {
        const w = dryWorld(d, 8);
        place(w, q.x, phaseStart(w, 'warn', 4), { z: q.z, y: 'bottom', heat: 0.2 });
        const P = new Player(w);
        P.seen.push(...w.drainEvents());
        P.until(() => dryView(w)!.phase === 'calm', 90, (p) => p.hold('easeOff', 'dive'));
        expect(P.saw('dry.seep'), `${d} seep ${q.x}`).toBe(true);
        expect(dryView(w)!.strands, `${d} seep ${q.x}`).toBe(0);
        expect(dryView(w)!.heat, `${d} seep ${q.x}`).toBeLessThan(0.2);
      }
    }
  });
});

describe('Running dry: too shallow to pass (dry.closed)', () => {
  it('pushing on from a pool into a riffle the draw has closed is told why, and told again while it keeps pushing', () => {
    for (const d of DIFFS) {
      let n = 0;
      for (const pool of POOLS.slice(0, 10)) {
        const w = dryWorld(d, 9);
        place(w, pool.x1 - 6, phaseStart(w, 'hold', 3) + 0.5, { z: pool.zt });
        // Only where the draw has closed the riffle ahead (Field guide's gentlest draws can leave the first open).
        if (crossingAhead(pool.x1 - 6).depth + dryView(w)!.level >= 0.6 + w.p.get('dry.freeMargin')) continue;
        n++;
        const P = new Player(w);
        P.seen.push(...w.drainEvents());
        const t0 = w.stageTime;
        P.until(() => dryView(w)!.phase !== 'hold', 60, (p) => p.toward(w.body.pos.x + 4, deepZ(w.body.pos.x + 4)));
        const why = `${d} pool ${pool.x0}`;
        expect(w.body.pos.x, why).toBeLessThan(pool.x1 + 5);
        // Told within a second or so, and again every repeat gap while it keeps pushing.
        const lines = said(P, CLOSED_LINES);
        expect(lines.length, why).toBeGreaterThanOrEqual(1 + Math.floor((w.stageTime - t0 - 2) / w.p.get('dry.repeatGap')));
        expect(lines.length, why).toBeGreaterThanOrEqual(1);
      }
      expect(n, d).toBeGreaterThan(6);
    }
  });

  it('it is not said where waiting would not help: swimming into a bank at full water', () => {
    for (const d of DIFFS) {
      for (const pool of POOLS.slice(0, 8)) {
        for (const side of [-1, 1]) {
          const w = dryWorld(d, 9);
          place(w, poolSpot(pool).x, 1, { z: pool.zt });
          const P = new Player(w);
          P.seen.push(...w.drainEvents());
          P.for(6, (p) => p.toward(w.body.pos.x + 0.3, side * DRY_HALF));
          expect(said(P, CLOSED_LINES).length, `${d} pool ${pool.x0} side ${side}`).toBe(0);
        }
      }
    }
  });

  it('"Drop back into the deep part of the pool and wait there": from wherever a fish pushing on is stopped (a pool head, a riffle foot, while the water falls or holds low), doing so keeps it in water until the pumps ease', () => {
    for (const d of DIFFS) {
      let told = 0;
      for (const r of RIFFLES) {
        for (const [dx, phase, when] of [[-6, 'hold', 0.5], [-3, 'fall', 0.4], [1.5, 'fall', 0.4], [1.5, 'hold', 0]] as const) {
          const w = dryWorld(d, 10);
          place(w, r.x0 + dx, phaseStart(w, phase, 3) + (phase === 'fall' ? w.p.get('dry.fallTime') * when : when), { speed: 3 });
          if (dryView(w)!.stranded) continue;
          const P = new DryPlayer(w);
          P.intakeSide = true;
          P.seen.push(...w.drainEvents());
          // Pushing on until stopped (a fish caught by the falling water before it is stopped is the warning's case, above).
          // (Still in water a reaction time after the line: a fish the falling water catches as it is told is the warning's case.)
          let toldAt = -1;
          let strandsWhenTold = -1;
          P.until(() => dryView(w)!.phase === 'recover', 60, () => {
            P.act();
            if (toldAt < 0 && P.saw('dry.closed')) toldAt = w.stageTime;
            if (toldAt >= 0 && strandsWhenTold < 0 && w.stageTime >= toldAt + REACTION) strandsWhenTold = dryView(w)!.strands;
          });
          if (strandsWhenTold !== 0) continue;
          told++;
          const why = `${d} riffle ${r.x0} dx${dx} at ${when}\n${P.log.join('\n')}`;
          expect(w.status, why).toBe('playing');
          expect(dryView(w)!.strands, why).toBe(0);
        }
      }
      expect(told, d).toBeGreaterThan(5);
    }
  });
});

describe('Running dry: no failure is silent', () => {
  it('a burst while stranded always flops the fish, even with no strength left (it used to do nothing below the flop cost)', () => {
    for (const d of DIFFS) {
      const w = dryWorld(d, 5);
      const r = RIFFLES[2]!;
      place(w, (r.x0 + r.x1) / 2, phaseStart(w, 'hold', 3) + 1, { energy: 0 });
      expect(dryView(w)!.stranded).toBe(true);
      const P = new Player(w);
      P.seen.push(...w.drainEvents());
      const x0 = { ...w.body.pos };
      P.tap('burst');
      P.for(0.6);
      expect(P.saw('flop')).toBe(true);
      expect(Math.hypot(w.body.pos.x - x0.x, w.body.pos.z - x0.z)).toBeGreaterThan(0.5);
    }
  });
});

describe('Running dry: the whole run, every line followed (card.dry.goal)', () => {
  for (const d of DIFFS) {
    it(`${d}: a player who does what each line says ("Wait in deep pools while the pumps draw, and move when the water comes back. Keep clear of the intake screen.") gets up the creek`, () => {
      const out: string[] = [];
      let wins = 0;
      for (const seed of SEEDS) {
        const w = dryWorld(d, seed);
        const P = new DryPlayer(w);
        P.seen.push(...w.drainEvents());
        P.play(900);
        if (w.status === 'stageComplete') wins++;
        out.push(`seed ${seed}: ${w.status} ${w.deathCause ?? ''} t${w.stageTime.toFixed(0)} x${w.body.pos.x.toFixed(0)} fat ${w.progress.fat.toFixed(2)} strands ${dryView(w)!.strands}`);
        if (w.status !== "stageComplete") out.push(`  ${P.log.join("\n  ")}`);
      }
      if (process.env.DRY_LOG) console.log(out.join("\n"));
      expect(wins, out.join('\n')).toBe(SEEDS.length);
    }, 120_000);
  }
});
