/**
 * "Running dry": a stand-alone challenge level (not part of the lineage, never saved).
 *
 * The fish swims up a creek below a data center whose cooling-water intake, in the game, draws the creek
 * down in cycles. Each cycle: a warning, the level falls over several seconds, holds, and then recovers
 * partly when the pumps ease; every recovery is a little less than the last, so the creek trends drier.
 * Riffles close as the level falls (the shallows rule in `constrain`, swim.ts, reads `arena.surfaceY`,
 * which this stage moves), deep pools stay. Shallow, slow water warms; deep pools and three cold seeps
 * are refuges. A fish left in water shallower than its body is stranded: energy drains, a burst flops
 * it toward deeper water, and too long stranded kills it (`stranded`). The intake on one bank pulls
 * water toward its screen while pumping; a fish pinned there with no strength left dies (`intake`).
 * Reaching the spawning gravel at the top wins.
 *
 * Pure: no rendering, no DOM; all chance through `World.rng`. Every number is a param (`dry.*`, game
 * devices, placeholders) except the creek's shape, which is geometry like the other stages' layouts.
 * Read by the renderer, HUD, sound and bots through `dryView()`.
 *
 * Layout (x upstream, z across, the creek ±HALF wide): pools and riffles in turn, the intake pool in the
 * middle (screen on the +z bank, the data center beyond it), spawning gravel at the top.
 */
import { headingVec } from '../vec';
import { constrain, swimStep } from '../swim';
import type { Box, StageDef } from '../stages';
import { say } from '../stages/returnSay';
import type { Entity, Intent, Vec3 } from '../types';
import { v3 } from '../vec';
import type { World } from '../world';

/** Half-width of the creek (z). */
export const DRY_HALF = 4.5;
/** A reach of the creek: a pool or a riffle with its crest depth at full water and the side its deepest line favours. */
export interface Reach {
  x0: number;
  x1: number;
  kind: 'pool' | 'riffle' | 'gravel';
  /** Depth of the deepest line at full water. */
  depth: number;
  /** z of the deepest line. */
  zt: number;
}
/** Riffles between the start pool and the gravel; the intake pool comes after this many. */
const RIFFLES = 11;
const INTAKE_AFTER = 5;
const POOL_DEPTH = 2.5;
/** z of the intake pool's deepest line: toward the left bank, away from the screen. */
const INTAKE_POOL_ZT = -1.2;
/** The creek, bottom to top: pools and riffles in turn, each riffle's crest a little shallower than the one below. */
export const DRY_REACHES: readonly Reach[] = (() => {
  const out: Reach[] = [{ x0: 0, x1: 24, kind: 'pool', depth: POOL_DEPTH, zt: 0 }];
  let x = 24;
  for (let i = 0; i < RIFFLES; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    out.push({ x0: x, x1: x + 12, kind: 'riffle', depth: 1.1 - (0.18 * i) / (RIFFLES - 1), zt: side * (1.4 + 0.1 * (i % 3)) });
    x += 12;
    const intake = i === INTAKE_AFTER - 1;
    const len = intake ? 36 : 20 + 2 * (i % 2);
    // The intake pool's deep water lies along the left bank (facing upstream), away from the screen on the right,
    // so "keep to the left of the pool" is also deep water to wait in (instruction audit).
    out.push({ x0: x, x1: x + len, kind: 'pool', depth: POOL_DEPTH - 0.04 * (i % 4), zt: intake ? INTAKE_POOL_ZT : -side * 0.6 });
    x += len;
  }
  out.push({ x0: x, x1: x + 26, kind: 'gravel', depth: 1.5, zt: 0 });
  return out;
})();
const INTAKE_POOL = DRY_REACHES[2 * INTAKE_AFTER]!;
/** Where the gravel starts (reaching it wins) and where the arena ends. */
export const DRY_GRAVEL = DRY_REACHES[DRY_REACHES.length - 1]!.x0 + 4;
export const DRY_END = DRY_REACHES[DRY_REACHES.length - 1]!.x1;
/** The intake's screen: a stretch of the +z bank in the long intake pool. */
export const INTAKE_X0 = INTAKE_POOL.x0 + 14;
export const INTAKE_X1 = INTAKE_POOL.x0 + 24;
export const INTAKE_Z = DRY_HALF;
/** Cold seeps: three pools, toward the bank, against the bank (cool refuges in a warm creek). */
export const DRY_SEEPS: readonly { x: number; z: number }[] = [2, 8, 16].map((i) => {
  const r = DRY_REACHES[i]!;
  return { x: (r.x0 + r.x1) / 2, z: r.zt - Math.sign(r.zt || 1) * -2 };
});

export type DryPhase = 'calm' | 'warn' | 'fall' | 'hold' | 'recover';

interface Cycle {
  warn: number;
  fall: number;
  hold: number;
  recover: number;
  rest: number;
  draw: number;
}

export interface DryState {
  cycles: Cycle[];
  /** Water level (the surface's height; 0 = full). */
  level: number;
  phase: DryPhase;
  /** 0..1 through the phase. */
  phaseT: number;
  /** Index of the current cycle (0 before the first draw is done). */
  cycle: number;
  /** 0..1: how hard the pumps are drawing now (the intake's pull, the hum). */
  pump: number;
  stranded: boolean;
  strandT: number;
  strands: number;
  closeCalls: number;
  flopCool: number;
  /** Seconds pinned at the screen without strength to leave. */
  pinT: number;
  atScreen: boolean;
  heat: number;
  heatPeak: number;
  temp: number;
  seep: number;
  /** Farthest upstream so far. */
  best: number;
  /** Highest level since the water last fell below it (the wet band on stones above the water). */
  wetLine: number;
  /** Time since the level was last at the wet line (it dries from there). */
  dryFor: number;
  wasBursting: boolean;
  blockedT: number;
  /** Draws whose easing has begun, and draws whose "swim on" line has been said (instruction audit). */
  draws: number;
  movedFor: number;
  /** Stranded: seconds into this strand of the last flop, and whether the reminder was said. */
  lastFlop: number;
  reminded: boolean;
  /** Stage time each repeated line was last said. */
  nagged: Record<string, number>;
}

const st = (w: World): DryState | null => (w.challenge === 'dryRun' ? ((w.stage as unknown as { dry?: DryState }).dry ?? null) : null);

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

function reachAt(x: number): { r: Reach; i: number } {
  for (let i = 0; i < DRY_REACHES.length; i++) {
    const r = DRY_REACHES[i]!;
    if (x < r.x1 || i === DRY_REACHES.length - 1) return { r, i };
  }
  return { r: DRY_REACHES[0]!, i: 0 };
}

/** Depth of the deepest line at x, with smooth steps between reaches. */
function lineDepth(x: number): { depth: number; zt: number; riffle: number } {
  const { r, i } = reachAt(x);
  const next = DRY_REACHES[i + 1];
  const prev = DRY_REACHES[i - 1];
  const RAMP = 5;
  let depth = r.depth;
  let zt = r.zt;
  if (next && x > r.x1 - RAMP) {
    const k = smooth((x - (r.x1 - RAMP)) / (2 * RAMP));
    depth += (next.depth - r.depth) * k;
    zt += (next.zt - r.zt) * k;
  } else if (prev && x < r.x0 + RAMP) {
    const k = smooth((r.x0 + RAMP - x) / (2 * RAMP));
    depth += (prev.depth - r.depth) * k;
    zt += (prev.zt - r.zt) * k;
  }
  const riffle = r.kind === 'riffle' ? 1 : 0;
  return { depth, zt, riffle };
}

/** The creek's bed at (x, z) (fixed; the water level moves, not the bed). */
export function dryFloor(x: number, z: number): number {
  const { depth, zt } = lineDepth(x);
  const s = Math.min(1.2, Math.abs(z - zt) / (DRY_HALF + Math.abs(zt) * 0.6));
  // Deep along the line, shelving toward the banks (riffles shelve to a few cobbles' depth at the edge).
  const share = depth > 1.5 ? 0.62 : 0.78;
  const bed = -depth * (1 - share * Math.min(1, s) ** 1.6) + 0.05 * Math.sin(x * 1.7 + z * 2.3);
  // The intake's sump: dredged deep in front of the screen, so the intake draws even at low water.
  const dx = Math.max(0, INTAKE_X0 - 1 - x, x - INTAKE_X1 - 1);
  const k = smooth(1 - dx / 3) * smooth((z - (DRY_HALF - 3.2)) / 2);
  return k > 0 ? Math.min(bed, bed + (SUMP - bed) * k) : bed;
}
const SUMP = -2.6;

/** True in a riffle (not its ramps). */
export const isDryRiffle = (x: number): boolean => reachAt(x).r.kind === 'riffle';

/** The water level at stage time t (pure: the state's planned cycles). */
export function levelAt(w: World, s: Pick<DryState, 'cycles'>, t: number): { level: number; phase: DryPhase; phaseT: number; cycle: number; pump: number; back: number } {
  const p = w.p;
  const base = (n: number) => baseLevel(w, n);
  let at = p.get('dry.firstDraw');
  if (t < at) return { level: 0, phase: 'calm', phaseT: t / at, cycle: 0, pump: 0, back: 0 };
  for (let n = 0; ; n++) {
    const c = s.cycles[n % s.cycles.length]!;
    const b0 = base(n);
    const low = b0 - c.draw;
    const b1 = base(n + 1);
    const parts: [DryPhase, number][] = [
      ['warn', c.warn],
      ['fall', c.fall],
      ['hold', c.hold],
      ['recover', c.recover],
      ['calm', c.rest],
    ];
    for (const [phase, len] of parts) {
      if (t < at + len) {
        const k = (t - at) / len;
        switch (phase) {
          case 'warn':
            return { level: b0, phase, phaseT: k, cycle: n, pump: 0.25 * k, back: b1 };
          case 'fall':
            return { level: b0 + (low - b0) * smooth(k), phase, phaseT: k, cycle: n, pump: 0.25 + 0.75 * Math.min(1, k * 2), back: b1 };
          case 'hold':
            return { level: low, phase, phaseT: k, cycle: n, pump: 1, back: b1 };
          case 'recover':
            return { level: low + (b1 - low) * smooth(k), phase, phaseT: k, cycle: n, pump: 1 - k, back: b1 };
          default:
            return { level: b1, phase, phaseT: k, cycle: n + 1, pump: 0, back: b1 };
        }
      }
      at += len;
    }
  }
}

/** The creek's level between draws after n draws (each recovery a little lower, to `dry.trendMax`). */
export function baseLevel(w: World, n: number): number {
  return -Math.min(w.p.get('dry.trendMax'), n * w.p.get('dry.trendStep'));
}

/**
 * The next shallow crossing upstream of x (the riffle the fish is in, else the next riffle up, else the step up
 * onto the gravel) and the depth of its deepest line at full water (instruction audit: "the riffle ahead").
 */
export function crossingAhead(x: number): { reach: Reach; depth: number } {
  for (const r of DRY_REACHES) if (r.kind !== 'pool' && r.x1 > x) return { reach: r, depth: r.depth };
  const g = DRY_REACHES[DRY_REACHES.length - 1]!;
  return { reach: g, depth: g.depth };
}

/** The creek's own downstream current at a point (u/s along x, before the year's flow factor; no intake pull). */
function creekFlow(w: World, pos: Vec3): number {
  const c = w.p.get(lineDepth(pos.x).riffle ? 'dry.riffleCurrent' : 'dry.poolCurrent');
  return -c * (1 - 0.5 * (pos.z / DRY_HALF) ** 2);
}

/** Nearest point of the intake screen to (x, z). */
function screenPoint(x: number): { x: number; z: number } {
  return { x: Math.max(INTAKE_X0, Math.min(INTAKE_X1, x)), z: INTAKE_Z };
}

/** The intake's pull at a point (before the year's flow factor), while the pumps draw. */
export function intakePull(w: World, pos: Vec3, pump: number): Vec3 {
  if (pump <= 0) return v3();
  const q = screenPoint(pos.x);
  const dx = q.x - pos.x;
  const dz = q.z - pos.z;
  const d = Math.hypot(dx, dz);
  const reach = w.p.get('dry.intakeReach');
  if (d >= reach || d < 1e-6) return v3();
  const m = w.p.get('dry.intakePull') * pump * (1 - d / reach) ** 1.5;
  return v3((dx / d) * m, 0, (dz / d) * m);
}

/** Water temperature (°C) at a point now. */
export function dryTemp(w: World, s: DryState, pos: Vec3): { temp: number; seep: number } {
  const p = w.p;
  const level = s.level;
  const bed = dryFloor(pos.x, pos.z);
  const depth = Math.max(0.05, level - bed);
  const drop = Math.max(0, -level);
  const shallow = clamp01((p.get('dry.poolDepth') - depth) / (p.get('dry.poolDepth') - p.get('dry.riffleDepth')));
  const nearBottom = clamp01((level - pos.y) / depth);
  let temp =
    p.get('dry.baseTemp') +
    p.get('dry.warmPerDrop') * drop +
    p.get('dry.timeWarm') * (w.stageTime / 60) +
    p.get('dry.shallowWarm') * shallow * (p.get('dry.shallowFloor') + drop) -
    p.get('dry.poolCool') * (1 - shallow) * (0.4 + 0.6 * nearBottom);
  const r = p.get('dry.seepRadius');
  let seep = 0;
  for (const q of DRY_SEEPS) seep = Math.max(seep, Math.exp(-((pos.x - q.x) ** 2 + (pos.z - q.z) ** 2) / (r * r)));
  // Deep water near the bottom of a pool stays cool enough to rest in (instruction audit: "rest deep in a pool").
  const refugeTemp = p.get('dry.refugeTemp');
  const refuge = clamp01((depth - p.get('dry.refugeDepth')) / p.get('dry.refugeBlend')) * nearBottom;
  if (temp > refugeTemp) temp += (refugeTemp - temp) * refuge;
  const seepTemp = p.get('dry.seepTemp');
  if (temp > seepTemp) temp += (seepTemp - temp) * seep * nearBottom;
  return { temp, seep: seep * nearBottom };
}

/** Water depth where the fish is (surface minus bed). */
const depthHere = (w: World, x: number, z: number): number => w.arena.surfaceY - w.arena.floor(x, z);
/** The depth a fish needs to swim (its body: the shallows rule in `constrain`). */
const needDepth = (w: World): number => 0.6 * w.body.scale;

/**
 * A line that matters comes back while the player hasn't acted on it (instruction audit): said as soon as
 * `now` holds, then again every `dry.repeatGap` while it still holds.
 */
function nag(w: World, s: DryState, key: string, now: boolean): void {
  if (!now) return;
  const last = s.nagged[key] ?? -Infinity;
  if (w.stageTime - last < w.p.get('dry.repeatGap')) return;
  s.nagged[key] = w.stageTime;
  w.emit('caption', key);
}

/**
 * Direction (x, z unit) of a flop: toward the nearest water deep enough to swim in, else (none within reach)
 * toward the deepest water close by.
 */
function deeperWay(w: World): { x: number; z: number } {
  const b = w.body.pos;
  const need = needDepth(w) + w.p.get('dry.freeMargin');
  let best = { x: 1, z: 0 };
  let bestR = Infinity;
  let deepest = { x: 1, z: 0 };
  let deepD = -Infinity;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    for (let r = 0.5; r <= 10 && r < bestR; r += 0.5) {
      if (depthHere(w, b.x + dx * r, b.z + dz * r) >= need) {
        bestR = r;
        best = { x: dx, z: dz };
        break;
      }
    }
    const d = depthHere(w, b.x + dx * 1.5, b.z + dz * 1.5);
    if (d > deepD) {
      deepD = d;
      deepest = { x: dx, z: dz };
    }
  }
  return bestR < Infinity ? best : deepest;
}

function planCycles(w: World): Cycle[] {
  const p = w.p;
  const j = p.get('dry.jitter');
  const out: Cycle[] = [];
  for (let i = 0; i < 12; i++) {
    const f = () => 1 + w.rng.range(-j, j);
    out.push({
      warn: p.get('dry.warnTime'),
      fall: p.get('dry.fallTime') * f(),
      hold: p.get('dry.holdTime') * f(),
      recover: p.get('dry.recoverTime') * f(),
      rest: p.get('dry.restTime') * f(),
      draw: p.get('dry.drawDepth') * f(),
    });
  }
  return out;
}

function walls(): Box[] {
  // The intake's concrete headwall stands out a little from the bank around the screen.
  return [
    { min: v3(INTAKE_X0 - 2.5, -4, DRY_HALF - 0.6), max: v3(INTAKE_X0 - 0.4, 2, DRY_HALF + 2) },
    { min: v3(INTAKE_X1 + 0.4, -4, DRY_HALF - 0.6), max: v3(INTAKE_X1 + 2.5, 2, DRY_HALF + 2) },
  ];
}

/** A stranded fish: it turns, wriggles a little forward, slides to a stop on the stones; no current, no recovery. */
function wriggle(w: World, intent: Intent, dt: number): { thrust: number; burst: boolean } {
  const p = w.p;
  const b = w.body;
  b.yaw += intent.turn * p.get('swim.turnRate') * dt + intent.mouseX * p.get('swim.mouseSensitivity');
  b.pitch = 0;
  const fwd = Math.max(0, Math.min(1, intent.forward));
  const v = p.get('dry.strandThrust') * (p.get('swim.thrust') / p.get('swim.drag')) * fwd;
  const k = Math.min(1, p.get('dry.strandStop') * dt);
  b.vel.x += (Math.cos(b.yaw) * v - b.vel.x) * k;
  b.vel.z += (Math.sin(b.yaw) * v - b.vel.z) * k;
  b.vel.y = 0;
  b.pos.x += b.vel.x * dt;
  b.pos.z += b.vel.z * dt;
  constrain(w);
  b.burst = false;
  b.thrust = fwd;
  return { thrust: fwd, burst: false };
}

export const dryRunStage: StageDef = {
  id: 'return',
  intro: 'dry.intro',
  arena: (w) => {
    const s = st(w);
    return {
      kind: 'dryCreek',
      min: v3(0, -4, -DRY_HALF),
      max: v3(DRY_END, 0, DRY_HALF),
      surfaceY: s?.level ?? 0,
      water: 'fresh',
      floor: dryFloor,
      current: (pos) => {
        const pull = s ? intakePull(w, pos, s.pump) : v3();
        return v3(creekFlow(w, pos) + pull.x, 0, pull.z);
      },
      walls: walls(),
    };
  },
  init(w) {
    const cycles = planCycles(w);
    const s: DryState = {
      cycles,
      level: 0,
      phase: 'calm',
      phaseT: 0,
      cycle: 0,
      pump: 0,
      stranded: false,
      strandT: 0,
      strands: 0,
      closeCalls: 0,
      flopCool: 0,
      pinT: 0,
      atScreen: false,
      heat: 0,
      heatPeak: 0,
      temp: w.p.get('dry.baseTemp'),
      seep: 0,
      best: 0,
      wetLine: 0,
      dryFor: 0,
      wasBursting: false,
      blockedT: 0,
      draws: 0,
      movedFor: 0,
      lastFlop: 0,
      reminded: false,
      nagged: {},
    };
    w.stage = { dry: s } as unknown as Record<string, unknown>;
    w.arena = dryRunStage.arena(w);
    w.progress.fat = 1;
    w.body.scale = 1;
    w.body.pos = v3(6, -1.6, 0);
    w.body.yaw = 0;
    // The intake: one entity, for markers and the renderer (it draws the structure itself).
    w.spawn('intake', v3((INTAKE_X0 + INTAKE_X1) / 2, -1.2, INTAKE_Z - 0.3), { radius: (INTAKE_X1 - INTAKE_X0) / 2, state: 'idle' });
    if (w.difficulty === 'fieldGuide') w.emit('caption', 'dry.guide.pools');
  },
  step(w, intent, dt) {
    const s = st(w);
    if (!s) return;
    const p = w.p;
    const b = w.body;
    // The water: its level and the pumps.
    const was = s.phase;
    const L = levelAt(w, s, w.stageTime);
    s.level = L.level;
    s.phase = L.phase;
    s.phaseT = L.phaseT;
    s.cycle = L.cycle;
    s.pump = L.pump;
    w.arena.surfaceY = s.level;
    if (s.level >= s.wetLine - 1e-4) {
      s.wetLine = s.level;
      s.dryFor = 0;
    } else s.dryFor += dt;
    if (was !== s.phase) {
      if (s.phase === 'warn') {
        w.emit('warning', 'pumps');
        w.emit('caption', s.cycle === 0 ? 'dry.drawComing' : 'dry.drawAgain');
      } else if (s.phase === 'recover') s.draws++;
    }
    // "The water comes back ... keep moving" / "Swim on now": said once a draw, when the crossing ahead of the fish
    // is open, or will be by the time a player has read the line (`dry.moveLead`), so swimming on works at once.
    if (s.movedFor < s.draws && (s.phase === 'recover' || s.phase === 'calm')) {
      const ahead = crossingAhead(b.pos.x);
      const soon = levelAt(w, s, w.stageTime + p.get('dry.moveLead')).level;
      if (ahead.depth + soon >= needDepth(w) + p.get('dry.freeMargin') || s.phase === 'calm') {
        s.movedFor = s.draws;
        w.emit('caption', s.draws === 1 ? 'dry.easing' : 'dry.easingAgain');
        if (w.difficulty === 'fieldGuide') w.emitOnce('caption', 'dry.guide.move');
      }
    }
    const intake = w.live('intake')[0];
    if (intake) intake.state = s.pump > 0.3 ? 'pump' : s.phase === 'warn' ? 'warn' : 'idle';

    // Stranded: water shallower than the fish's body where it lies.
    const need = needDepth(w);
    const here = depthHere(w, b.pos.x, b.pos.z);
    const margin = p.get('dry.freeMargin');
    if (!s.stranded && here < need - 0.02) {
      s.stranded = true;
      s.strands++;
      s.strandT = 0;
      s.lastFlop = 0;
      s.reminded = false;
      w.emit('warning', 'stranded');
      w.emit('caption', s.strands === 1 ? 'dry.stranded' : 'dry.strandedAgain');
    } else if (s.stranded && here >= need + margin) {
      s.stranded = false;
      if (s.strandT > p.get('dry.strandTime') * p.get('dry.closeShare')) s.closeCalls++;
      s.strandT = 0;
      w.emit('caption', 'dry.freed');
    }

    // The water's warmth, and heat stress.
    const T = dryTemp(w, s, b.pos);
    s.temp = T.temp;
    s.seep = T.seep;
    const resting = intent.forward < 0.05 && !intent.burst;
    const over = (T.temp - p.get('dry.stressTemp')) / p.get('dry.stressSpan');
    if (over > 0) s.heat += p.get('dry.stressRate') * over * dt;
    else if (T.temp < p.get('dry.stressTemp') - p.get('dry.coolMargin')) s.heat -= p.get('dry.easeRate') * (resting ? 2 : 1) * dt;
    s.heat = clamp01(s.heat);
    if (s.heat > s.heatPeak) s.heatPeak = s.heat;
    if (s.heatPeak > p.get('dry.heatClose') && s.heat < p.get('dry.heatClose') - 0.3) {
      s.closeCalls++;
      s.heatPeak = s.heat;
    }
    nag(w, s, 'dry.warm', s.heat > p.get('dry.warmSay'));
    say(w, 'dry.seep', T.seep > 0.4 && s.level < -0.1, p.get('dry.sayGap'));

    // Swimming. Stranded, the fish can barely wriggle; warm water slows recovery.
    const regenScale = 1 - p.get('dry.heatRegenLoss') * clamp01(over + 0.5);
    // Waiting in a pool (not swimming forward or bursting), a fish keeps its place in the slow water instead of
    // drifting down to the shallow, warm tail (instruction audit: "wait in a deep pool" works when the player lets
    // go of the keys). The intake's pull is not cancelled.
    if (!s.stranded && resting && reachAt(b.pos.x).r.kind !== 'riffle') {
      const k = Math.max(0, p.get('dry.restHold') - (intent.hold ? p.get('swim.holdThrust') : 0)) * p.get('swim.drag') * dt;
      b.vel.x -= creekFlow(w, b.pos) * w.conditions.flow * k;
    }
    // Stranded on the stones the current no longer carries the fish: it can only wriggle (and flop, below).
    const res = s.stranded ? wriggle(w, intent, dt) : swimStep(w, intent, dt, { regenScale });
    // A riffle closed by the draw stopped the fish (the shallows rule held it back, often sliding it along the
    // edge): say why, and again while it keeps pushing. Only where the water will come back (not a bank), and not
    // when the crossing is about to open (the "swim on" line has just been said).
    const tried = (intent.forward > 0.3 || intent.burst) && !s.stranded;
    let blocked = false;
    if (tried) {
      const ax = b.pos.x + Math.cos(b.yaw) * p.get('dry.closedLook');
      const az = b.pos.z + Math.sin(b.yaw) * p.get('dry.closedLook');
      const bed = dryFloor(ax, az);
      const shallow = s.level - bed < need;
      const comesBack = L.back - bed >= need + margin;
      const opensSoon = levelAt(w, s, w.stageTime + p.get('dry.moveLead') + 1).level - bed >= need;
      blocked = shallow && comesBack && !opensSoon;
    }
    s.blockedT = blocked ? s.blockedT + dt : 0;
    nag(w, s, 'dry.closed', s.blockedT > p.get('dry.closedAfter'));

    if (s.stranded) {
      s.strandT += dt;
      b.energy = Math.max(0, b.energy - p.get('dry.strandDrain') * dt);
      // A burst flops the fish toward deeper water (each press, or held, every flopGap).
      s.flopCool -= dt;
      const pressed = intent.burstPressed ?? (intent.burst && !s.wasBursting);
      // Every press flops, however tired the fish (instruction audit: "Press burst to flop" must always do it).
      if (pressed || (intent.burst && s.flopCool <= 0)) {
        const d = deeperWay(w);
        const v = p.get('dry.flopSpeed');
        b.vel.x = d.x * v;
        b.vel.z = d.z * v;
        b.yaw = Math.atan2(d.z, d.x);
        b.energy = Math.max(0, b.energy - p.get('dry.flopCost'));
        s.lastFlop = s.strandT;
        s.flopCool = p.get('dry.flopGap');
        w.emit('wriggle', 'flop');
        // Move now: the flop carries the fish over the stones (the shallows rule doesn't hold a stranded fish).
        b.pos.x += d.x * v * dt;
        b.pos.z += d.z * v * dt;
        constrain(w);
      }
      // Not flopping? Say it again, once a strand.
      if (!s.reminded && s.strandT - s.lastFlop >= p.get('dry.strandRemind')) {
        s.reminded = true;
        w.emit('caption', 'dry.strandedAgain');
      }
      if (s.strandT >= p.get('dry.strandTime')) return w.die('stranded');
    }
    s.wasBursting = intent.burst;

    // The intake: pressed against the screen while the pumps draw, the fish tires fast; pinned there with nothing left, it dies.
    const q = screenPoint(b.pos.x);
    const dScreen = Math.hypot(q.x - b.pos.x, q.z - b.pos.z);
    const atScreen = s.pump > 0.3 && dScreen < p.get('dry.screenDist');
    if (atScreen && !s.atScreen) {
      w.emit('warning', 'intake');
      w.emit('caption', 'dry.screen');
    }
    if (!atScreen && s.atScreen && b.energy < 0.4) s.closeCalls++;
    s.atScreen = atScreen;
    if (w.difficulty === 'fieldGuide' && b.pos.x > INTAKE_POOL.x0 - 6) w.emitOnce('caption', 'dry.guide.intake');
    nag(w, s, 'dry.intake', s.pump > 0.2 && dScreen < p.get('dry.intakeReach') * 0.8 && !atScreen);
    if (atScreen) {
      b.energy = Math.max(0, b.energy - p.get('dry.screenDrain') * dt);
      if (b.energy < p.get('energy.exhaustedBelow')) s.pinT += dt;
      else s.pinT = Math.max(0, s.pinT - dt);
      if (s.pinT >= p.get('dry.pinTime')) return w.die('intake');
    } else s.pinT = Math.max(0, s.pinT - 2 * dt);
    if (s.heat >= 1) return w.die('heat');

    // Fat: swimming against the current costs stored energy; none left is exhaustion.
    // Waiting burns less than swimming (`dry.restFat`): waiting out the draws, as the lines say, is affordable.
    const base = p.get('dry.fatDrain') * (resting ? p.get('dry.restFat') : 1);
    w.progress.fat -= (base + p.get('dry.fatSwim') * res.thrust + (res.burst ? p.get('dry.fatBurst') : 0)) * dt;
    if (w.progress.fat <= 0) {
      w.progress.fat = 0;
      return w.die('exhaustion');
    }

    if (b.pos.x > s.best) s.best = b.pos.x;
    if (b.pos.x >= DRY_GRAVEL) {
      w.emit('caption', 'dry.home');
      w.completeStage();
    }
  },
  debugComplete(w) {
    w.body.pos = v3(DRY_GRAVEL + 1, -0.6, 0);
    w.emit('caption', 'dry.home');
    w.completeStage();
  },
};

/** What the renderer, HUD, sound and bots read. */
export interface DryView {
  level: number;
  /** Level a moment from now minus now (u/s): falling below 0, rising above. */
  trend: number;
  phase: DryPhase;
  phaseT: number;
  cycle: number;
  pump: number;
  stranded: boolean;
  /** 0..1 of the time a stranded fish can last. */
  strandLeft: number;
  strands: number;
  closeCalls: number;
  heat: number;
  temp: number;
  seep: number;
  atScreen: boolean;
  /** Highest recent level, and seconds the stones above the water have been drying. */
  wetLine: number;
  dryFor: number;
  /** 0..1 up the creek. */
  progress: number;
  /** Seconds until the next warning (0 while it is on or the pumps draw). */
  nextDraw: number;
}

/** dryView is read several times a frame (look, rings, chip, panel, sound): kept per stage time (review). */
const viewCache = new WeakMap<DryState, { t: number; view: DryView }>();

export function dryView(w: World): DryView | null {
  const s = st(w);
  if (!s) return null;
  const hit = viewCache.get(s);
  if (hit && hit.t === w.stageTime) return hit.view;
  const view = computeDryView(w, s);
  viewCache.set(s, { t: w.stageTime, view });
  return view;
}

function computeDryView(w: World, s: DryState): DryView {
  const ahead = levelAt(w, s, w.stageTime + 1).level;
  let nextDraw = 0;
  if (s.phase === 'calm' || s.phase === 'recover') {
    for (let t = w.stageTime; t < w.stageTime + 120; t += 0.5) {
      if (levelAt(w, s, t).phase === 'warn') {
        nextDraw = t - w.stageTime;
        break;
      }
    }
  }
  return {
    level: s.level,
    trend: ahead - s.level,
    phase: s.phase,
    phaseT: s.phaseT,
    cycle: s.cycle,
    pump: s.pump,
    stranded: s.stranded,
    strandLeft: s.stranded ? 1 - s.strandT / w.p.get('dry.strandTime') : 1,
    strands: s.strands,
    closeCalls: s.closeCalls,
    heat: s.heat,
    temp: s.temp,
    seep: s.seep,
    atScreen: s.atScreen,
    wetLine: s.wetLine,
    dryFor: s.dryFor,
    progress: clamp01(w.body.pos.x / DRY_GRAVEL),
    nextDraw,
  };
}

/**
 * The lowest the water goes in the draw under way (warning, fall or hold), else the level now: the HUD's chip says
 * whether the fish's spot stays deep enough through it (review 7). Pure: reads the planned cycles, draws nothing.
 */
export function dryDrawLow(w: World): number | null {
  const s = st(w);
  if (!s) return null;
  const L = levelAt(w, s, w.stageTime);
  if (L.phase !== 'warn' && L.phase !== 'fall' && L.phase !== 'hold') return s.level;
  return baseLevel(w, L.cycle) - s.cycles[L.cycle % s.cycles.length]!.draw;
}

/** The depth of water the fish needs to swim (its body: the shallows rule in `constrain`). */
export const dryNeedDepth = (w: World): number => needDepth(w);

/** The level at a future stage time (bots plan with it; the renderer doesn't need it). */
export function dryLevelAt(w: World, t: number): number | null {
  const s = st(w);
  return s ? levelAt(w, s, t).level : null;
}

/** Water depth at (x, z) at a level (bots). */
export const dryDepthAt = (x: number, z: number, level: number): number => level - dryFloor(x, z);

/** The direction the fish faces as a vector (bots). */
export const facing = (w: World): Vec3 => headingVec(w.body.yaw, 0);

/** The intake entity, if any. */
export const intakeOf = (w: World): Entity | undefined => w.live('intake')[0];
