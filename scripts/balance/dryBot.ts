/**
 * A bot for the "Running dry" challenge (src/sim/challenges/dryRun.ts), through the public World API and
 * Intent only. It waits deep in a pool while the pumps draw and moves on when the water comes back, with
 * per-skill timing:
 *   - skilled: plans with the level's schedule (as a player who has learned the rhythm), crosses a riffle
 *     only if it will be over before the riffle closes, waits at the far end of the intake pool from the
 *     screen, and makes for a seep when the water warms;
 *   - average: reacts to the warning after its reaction time, starts again once the level is rising and the
 *     riffle ahead is open, keeps off the intake's bank;
 *   - novice: hears the warning late and sometimes presses on, starts again as soon as the pumps ease,
 *     waits wherever it is in the intake pool.
 * Stranded, every bot bursts to flop toward deeper water (novices press less often).
 */
import { DRY_GRAVEL, DRY_REACHES, DRY_SEEPS, dryDepthAt, dryLevelAt, dryView, INTAKE_X0, INTAKE_X1, type Reach } from '../../src/sim/challenges/dryRun';
import { Rng } from '../../src/sim/rng';
import { NO_INTENT, type Intent } from '../../src/sim/types';
import { wrapAngle } from '../../src/sim/vec';
import type { World } from '../../src/sim/world';
import type { SkillName } from './skills';

export interface DrySkill {
  /** Seconds before it acts on a warning. */
  reaction: number;
  /** Chance it ignores a warning and presses on. */
  ignore: number;
  /** Plans with the level's schedule. */
  plans: boolean;
  /** Seconds of margin it wants before a riffle closes. */
  margin: number;
  /** Starts again: 'eased' as soon as the pumps ease, 'open' once the riffle ahead is open. */
  resume: 'eased' | 'open';
  /** Keeps away from the intake's bank while it waits. */
  intakeWary: boolean;
  /** Heat stress at which it makes for a seep or the deepest water. */
  heatRefuge: number;
  /** Chance per second of pressing burst while stranded. */
  flopRate: number;
  /** Bursts across a riffle. */
  burstRiffles: boolean;
  steerNoise: number;
  /** Waits at the head of the pool, just below the next riffle (else in its middle). */
  waitAtHead: boolean;
}

export const DRY_SKILLS: Record<SkillName, DrySkill> = {
  novice: { reaction: 2.5, ignore: 0.5, plans: false, margin: 0, resume: 'eased', intakeWary: false, heatRefuge: 0.85, flopRate: 0.6, burstRiffles: false, steerNoise: 0.35, waitAtHead: false },
  average: { reaction: 1.0, ignore: 0.12, plans: false, margin: 1, resume: 'open', intakeWary: true, heatRefuge: 0.6, flopRate: 2.5, burstRiffles: true, steerNoise: 0.15, waitAtHead: true },
  skilled: { reaction: 0.4, ignore: 0, plans: true, margin: 1.5, resume: 'open', intakeWary: true, heatRefuge: 0.4, flopRate: 5, burstRiffles: true, steerNoise: 0.05, waitAtHead: true },
};

const NEED = 0.6;
/** About how fast a fish makes ground up a riffle (u/s), for planning. */
const RIFFLE_SPEED = 3.6;

/**
 * The next crossing: a riffle, or the step up onto the spawning gravel (reaching its foot wins). The bot used to
 * see nothing ahead once past the last riffle, so in a deep Wild draw it pressed on toward the gravel's shallow
 * step and sat there in warm water (Running dry bug hunt).
 */
function nextRiffle(x: number): Reach | null {
  for (const r of DRY_REACHES) if ((r.kind === 'riffle' && r.x1 > x) || (r.kind === 'gravel' && r.x0 > x)) return r;
  return null;
}
/** How far up a crossing the fish must get to be over it. */
const crossEnd = (r: Reach) => (r.kind === 'gravel' ? r.x0 : r.x1 + 3);
function poolAt(x: number): Reach | null {
  for (const r of DRY_REACHES) if (r.kind === 'pool' && x >= r.x0 - 1 && x < r.x1 + 1) return r;
  return null;
}
const open = (r: Reach, level: number, margin = 0.04) => r.depth + level > NEED + margin;

export class DryBot {
  readonly rng: Rng;
  private waiting = false;
  private heardAt = -1;
  private ignoring = false;
  private lastPhase = '';
  private wasBurst = false;
  private noise = 0;

  constructor(
    readonly skill: DrySkill,
    seed: number,
  ) {
    this.rng = new Rng(seed);
  }

  act(w: World): Intent {
    const v = dryView(w);
    const it: Intent = { ...NO_INTENT };
    if (!v) return it;
    const sk = this.skill;
    const b = w.body;
    const t = w.stageTime;
    if (v.phase !== this.lastPhase) {
      if (v.phase === 'warn') {
        this.heardAt = t;
        this.ignoring = this.rng.chance(sk.ignore);
      }
      this.lastPhase = v.phase;
    }
    const riffle = nextRiffle(b.pos.x);
    const inRiffle = !!riffle && b.pos.x >= riffle.x0 - 3;
    // Decide: wait in the pool, or go on. Above the last riffle there is nothing left to wait for (the bot used to
    // keep waiting in the last pool for good, and die there of exhaustion).
    if (!riffle) this.waiting = false;
    if (sk.plans && riffle) {
      // Will it be over this riffle before it closes? Look ahead along the schedule.
      const need = Math.max(0, (crossEnd(riffle) - b.pos.x) / RIFFLE_SPEED) + sk.margin;
      let ok = true;
      for (let dt = 0; dt <= need; dt += 0.5) {
        const lv = dryLevelAt(w, t + dt);
        if (lv !== null && !open(riffle, lv)) {
          ok = false;
          break;
        }
      }
      this.waiting = !ok && !inRiffle ? true : !ok && inRiffle && b.pos.x < riffle.x0 + 2 ? true : false;
    } else if (riffle) {
      const warned = (v.phase === 'warn' && t - this.heardAt > sk.reaction) || v.phase === 'fall' || v.phase === 'hold';
      if (warned && !this.ignoring && !(inRiffle && b.pos.x > riffle.x0 + 3)) this.waiting = true;
      if (this.waiting) {
        const eased = v.phase === 'recover' || v.phase === 'calm';
        if (sk.resume === 'eased' ? eased : eased && open(riffle, v.level) && v.trend >= -0.001) this.waiting = false;
      }
    }

    // Where to go.
    let tx: number;
    let tz: number;
    const pool = poolAt(b.pos.x);
    if (v.heat > sk.heatRefuge) {
      const seep = DRY_SEEPS.reduce((a, q) => (Math.abs(q.x - b.pos.x) < Math.abs(a.x - b.pos.x) ? q : a));
      if (Math.abs(seep.x - b.pos.x) < 30) {
        tx = seep.x;
        tz = seep.z;
      } else {
        tx = pool ? (pool.x0 + pool.x1) / 2 : b.pos.x;
        tz = pool?.zt ?? 0;
      }
    } else if (this.waiting) {
      const p = pool ?? DRY_REACHES.find((r) => r.kind === 'pool' && r.x1 > b.pos.x - 3)!;
      tx = sk.waitAtHead ? p.x1 - 6 : (p.x0 + p.x1) / 2;
      tz = p.zt;
      if (sk.intakeWary && p.x0 < INTAKE_X1 && p.x1 > INTAKE_X0) tz = -1.5;
    } else {
      tx = Math.min(DRY_GRAVEL + 6, b.pos.x + 8);
      // Follow the deepest line of whatever is ahead.
      const ahead = DRY_REACHES.find((r) => tx < r.x1) ?? DRY_REACHES[DRY_REACHES.length - 1]!;
      tz = ahead.zt;
      if (sk.intakeWary && v.pump > 0.1 && tx > INTAKE_X0 - 6 && tx < INTAKE_X1 + 6) tz = Math.min(tz, -2);
    }
    // Stranded: flop toward deeper water.
    if (v.stranded) {
      const press = this.rng.chance(Math.min(1, sk.flopRate * w.dt));
      it.burst = press && !this.wasBurst;
      it.burstPressed = it.burst;
      this.wasBurst = it.burst;
      return it;
    }
    this.wasBurst = false;
    this.noise += (this.rng.range(-1, 1) * sk.steerNoise - this.noise) * 0.05;
    const dx = tx - b.pos.x;
    const dz = tz - b.pos.z;
    const d = Math.hypot(dx, dz);
    const arrived = this.waiting && d < 2;
    // Waiting, it faces upstream, ready to go (a fish in a pool no longer drifts back, so it used to wait facing
    // wherever it stopped and lose a second turning round when the water came back).
    const want = arrived ? 0 : Math.atan2(dz, dx);
    const diff = wrapAngle(want - b.yaw) + this.noise;
    it.turn = Math.max(-1, Math.min(1, diff * 2.5));
    it.forward = arrived ? 0 : Math.max(0, Math.cos(diff)) * (d > 2 ? 1 : 0.4);
    it.hold = arrived;
    // Depth: about the middle of the water column.
    const depth = dryDepthAt(b.pos.x, b.pos.z, v.level);
    const ty = v.level - Math.max(0.35, depth * 0.55);
    it.rise = b.pos.y < ty - 0.3;
    it.dive = b.pos.y > ty + 0.3;
    if (!this.waiting && sk.burstRiffles && inRiffle && b.energy > 0.5 && Math.abs(diff) < 0.4) it.burst = true;
    return it;
  }
}

/** The plain level schedule, for tests: true when the riffle at x is open at a level. */
export const riffleOpen = (x: number, level: number): boolean => {
  const r = DRY_REACHES.find((q) => q.kind === 'riffle' && x >= q.x0 && x < q.x1);
  return !r || open(r, level, 0);
};

export { dryLevelAt };
