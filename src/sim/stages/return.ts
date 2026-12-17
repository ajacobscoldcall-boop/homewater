/**
 * Stage 5: the return, built around navigation (advisor: the most interesting
 * challenge). At sea, salmon follow the magnetic field: here, a faint track
 * the fish can sense when it is close to it. Near the coast, the usual
 * mistakes are overshooting and entering the wrong river. In the river,
 * fish test a branch by smell and back out if it is wrong.
 *
 * Layout (x upstream):
 *   0..COAST     open coastal water, with gillnet lines across the approach
 *   COAST        the coastline, with three river mouths
 *   COAST..L     the home river: riffles with bears, rapids and a falls
 *                (falls.ts), then a fork
 *   wrong mouths lead into short channels that dead-end
 *   L..          the home branch opens into the nursery lake; across it are
 *                the inflowing streams or the beaches, one of them home
 *                (returnLake.ts)
 * Other returning sockeye travel the home river with the player (migrants.ts).
 */
import { yearEffects } from '../genetics';
import { netLinesFor } from '../population';
import { depthOf, swimStep } from '../swim';
import { worldClarity } from '../imprint';
import type { Entity, Intent, Vec3 } from '../types';
import { clamp, distXZ, v3 } from '../vec';
import { heatStress, stepWater, waterAt } from './returnWater';
import type { World } from '../world';
import { afterSwim, fallsCurrent, fallsFloor, FACE, inFallsZone, LIP_END, initFalls, isLipBear, leapPower, lipBearHolds, lipBearWarnScale, stepPlayerLeap, type FallsState } from './falls';
import type { Box, StageDef } from './index';
import { stepReturnScent, type ScentLayout } from './returnScent';
import { bearAim, bearStrike, spawnMigrants, stepMigrants } from './migrants';
import { resetHeatToll, seedResumeToll } from './heatToll';
import { say } from './returnSay';
import { INLET_TROUGH, initLake, lakeCurrent, lakeEscapeView, lakeFloor, lakeGoView, lakeSwipeReaches, spawnLakeBears, stepLake, type LakeLayout, type LakeState } from './returnLake';

const COAST = 90;
const HALF = 40;
const RIVER_HALF = 7;
const WRONG_HALF = 3.5;
const WRONG_LEN = 30;
const MOUTHS = [-26, 0, 26];
const FORK = 175;
/** How far ahead (x) the start's heading looks along the track. Geometry, like the layout constants. */
const TRACK_AIM = 8;
/** How far out along the lake's inlet trough a sibling resumed at the lake starts (u from the river's end). */
const LAKE_RESUME_U = 28;
const DEAD_END = 205;
const RIFFLE_PERIOD = 34;
const RIFFLE_PHASE = COAST + 26;
/** A fish freed from the mesh runs along it this far off parallel, away from it (rad): geometry of the turn. */
const NET_FREE_ANGLE = 0.3;
/** A fish glancing off a net line is set back this far on its own side (u): geometry, a step clear of the mesh. */
const GLANCE_SET_BACK = 0.3;

interface ReturnState {
  homeMouth: number;
  homeSide: 1 | -1;
  prevX: number;
  netXs: number[];
  /** A sibling resumed past the nets (marker 1 and on): no "past the nets" line for it. */
  netsBehind?: boolean;
  /** A sibling resumed above the falls or at the lake (marker 2 and on): no "This is the river" line, and no home-river shot, far up it (bug hunt 6). */
  upRiver?: boolean;
  /**
   * A sibling resumed mid-river holds where it took over until the player first steers or swims, for at most
   * `return.resumeHold` s (bug hunt 8: above the falls an idle sibling drifted back into the next pool's lure in 4 s
   * and was landed at 6.6 s, or down to the lip bear). Seconds left, and where it holds.
   */
  resumeHold?: number;
  resumeAt?: Vec3;
  /** Stage time a sibling took over mid-return (return.resumeBearGrace), or undefined for a fish that swam here. */
  resumedTime?: number;
  scentTimer: number;
  trackTimer: number;
  /** Seconds the fish has been too far off the track to sense it (return.lostTrackGrace). */
  offTrackFor?: number;
  /** Bend of the magnetic track: start z and a mid-course offset. */
  trackStartZ: number;
  trackBend: number;
  /** When the glancing-off line was last said (stage time). */
  glanceSaidAt?: number;
  /** Field guide's free touches of the mesh used, by net line x (AI first-timer fixes). */
  netTouches?: Record<number, number>;
  hookPulls?: number;
  wasBursting?: boolean;
  /** Wrong rivers' smell timer (returnScent.ts). */
  strayTimer?: number;
  /** 0..1: farthest the fish has come up the home river (the renderer's body change reads it). */
  upstream?: number;
  /** The falls and rapids (falls.ts); read through fallsView(). */
  falls?: FallsState;
  riverHalf: number;
  /** The nursery lake at the head of the home branch (returnLake.ts); read through lakeView(). */
  lake?: LakeState;
  /**
   * A river bear's swipe has just missed this fish while it waited below: the time to swim past while the bear
   * rests (AI first-timer round 4; bearGoView). The bear's id, its stage-time end and its length (s).
   */
  bearGo?: { id: number; until: number; total: number; last?: boolean };
  /**
   * How many times each river bear has swiped and missed this fish while it waited below (goWindow): after
   * `return.bearMisses` of them the bear rests long (`return.bearGiveUp`; AI Wild playtest 9). Written only while that is on.
   */
  bearMissed?: Record<number, number>;
  /**
   * Each river bear's warning now under way: when it began and whether its time already allows for getting out of the
   * swipe (return.bearLateReach; written only while that is on).
   */
  bearWarn?: Record<number, { start: number; covered: boolean }>;
  /** Lures whose line has been said (return.lureEachSay; written only while that is on). */
  luresSaid?: number[];
}

const st = (w: World) => w.stage as unknown as ReturnState;

const isRiffle = (x: number) => x > COAST && !inFallsZone(x) && Math.cos((2 * Math.PI * (x - RIFFLE_PHASE)) / RIFFLE_PERIOD) > 0.5;

function floorAt(x: number, z: number, homeMouth: number, falls?: FallsState): number {
  if (x < COAST) return -12 + 7 * Math.max(0, (x - 40) / (COAST - 40));
  const zc = z - homeMouth;
  if (Math.abs(zc) <= RIVER_HALF + 0.5) {
    const base = -3.3 + 1.4 * Math.cos((2 * Math.PI * (x - RIFFLE_PHASE)) / RIFFLE_PERIOD);
    return fallsFloor(falls, x, zc, RIVER_HALF, base + 0.6 * (zc / RIVER_HALF) ** 2);
  }
  return -2.6;
}

/** Everything that is not water above the coastline: banks, dead ends, the fork divider. */
function walls(L: number, homeMouth: number, homeSide: 1 | -1): Box[] {
  const H = 2;
  const free: [number, number, number][] = []; // [zMin, zMax, xEnd]
  for (const m of MOUTHS) {
    if (m === homeMouth) free.push([m - RIVER_HALF, m + RIVER_HALF, L]);
    else free.push([m - WRONG_HALF, m + WRONG_HALF, COAST + WRONG_LEN]);
  }
  free.sort((a, b) => a[0] - b[0]);
  const out: Box[] = [];
  let z = -HALF;
  for (const [z0, z1, xEnd] of free) {
    if (z0 > z) out.push({ min: v3(COAST, -20, z), max: v3(L, H, z0) });
    // The dead end of a wrong river.
    if (xEnd < L) out.push({ min: v3(xEnd, -20, z0), max: v3(L, H, z1) });
    z = z1;
  }
  if (z < HALF) out.push({ min: v3(COAST, -20, z), max: v3(L, H, HALF) });
  // The fork in the home river, and its wrong branch's dead end.
  out.push({ min: v3(FORK, -20, homeMouth - 1), max: v3(L, H, homeMouth + 1) });
  const wrong = -homeSide;
  const zMin = wrong > 0 ? homeMouth + 1 : homeMouth - RIVER_HALF;
  const zMax = wrong > 0 ? homeMouth + RIVER_HALF : homeMouth - 1;
  out.push({ min: v3(DEAD_END, -20, zMin), max: v3(L, H, zMax) });
  return out;
}

/** The magnetic track: from the start, curving toward the home mouth. */
export function trackZ(w: World, x: number): number {
  const s = st(w);
  const t = Math.min(1, Math.max(0, x / COAST));
  const straight = s.trackStartZ + (s.homeMouth - s.trackStartZ) * t;
  return straight + s.trackBend * Math.sin(Math.PI * t);
}

function inGap(w: World, x: number, z: number, margin = 0): boolean {
  return w.live('netGap').some((g) => Math.abs(g.pos.x - x) < 0.5 && Math.abs(g.pos.z - z) < g.radius - margin);
}

/** The first and last gillnet lines' places across the approach when they are spread evenly (u). */
const NET_FIRST = 52;
const NET_LAST = 74;
const NET_ONE = 60;

/**
 * Where the approach's gillnet lines stand (x, seaward first). Spread evenly from NET_FIRST to NET_LAST, as before,
 * unless that leaves them closer than `spacing`: then they keep `spacing` apart, the last one still at NET_LAST, so a
 * big run's extra lines reach further out to sea instead of crowding together (crowded nets: at 4-6 lines they stood
 * 4.4-7.3 u apart, too close to line up for the next gap after passing one). Pure.
 */
export function netLineXs(lines: number, spacing: number): number[] {
  if (lines <= 0) return [];
  if (lines === 1) return [NET_ONE];
  const step = Math.max((NET_LAST - NET_FIRST) / (lines - 1), spacing);
  return Array.from({ length: lines }, (_, i) => NET_LAST - (lines - 1 - i) * step);
}

/** Free touches of the mesh left on this net line (Field guide: the first touch throws the fish back, scraped). */
function netGraceLeft(w: World, lineX: number): boolean {
  const s = st(w);
  const grace = w.p.get(w.difficulty === 'wild' ? 'return.netGrace.wild' : 'return.netGrace.fieldGuide');
  const used = s.netTouches?.[lineX] ?? 0;
  return used < grace;
}

/**
 * Whether a fish meeting a net line's mesh slides off it instead of being caught. Only a fish swimming head first into
 * the mesh is caught by its gill covers: one meeting it at a slant (more than `return.netGlance` off head-on), one
 * turning away from it as it touches (`return.netGlanceTurning`, wider), and one carried into it tail first by the
 * current (AI Wild stray playtest: a fish stopped between close lines to turn drifted back into the line behind it
 * and was caught) all glance off on their own side. `yawBefore` is the heading at the start of this step. Pure.
 */
export function glancesOff(p: World['p'], yaw: number, yawBefore: number, dir: number): boolean {
  // How much of the heading points across the line the way the fish is crossing it (1 head first, -1 tail first).
  const across = Math.cos(yaw) * dir;
  const headFirst = p.get('return.netHeadFirst') > 0;
  const into = headFirst ? across : Math.abs(across);
  const turningAway = Math.abs(Math.cos(yaw)) < Math.abs(Math.cos(yawBefore)) - 1e-6;
  const limit = turningAway ? Math.max(p.get('return.netGlance'), p.get('return.netGlanceTurning')) : p.get('return.netGlance');
  return into < limit;
}

function crossNet(w: World, lineX: number, fromX: number, yawBefore: number): void {
  const p = w.p;
  if (inGap(w, lineX, w.body.pos.z)) return;
  // A fish that meets the mesh at a slant, sliding along it or turning away, or that drifts into it tail first,
  // glances off: only head first into it are its gill covers caught (AI first-timer fixes: a fish turning away from a
  // net at its edge was caught all the same; crowded nets: and one turning against it, or drifting back into it).
  const back = fromX < lineX ? -1 : 1;
  if (glancesOff(p, w.body.yaw, yawBefore, -back)) {
    const s = st(w);
    w.body.pos.x = lineX + back * GLANCE_SET_BACK;
    w.body.vel.x = 0;
    if (w.stageTime - (s.glanceSaidAt ?? -Infinity) >= p.get('return.sayAgainGap')) {
      s.glanceSaidAt = w.stageTime;
      w.emit('caption', 'return.netGlance');
    }
    return;
  }
  const size = (w.progress.adultSize ?? 1) + (w.fish.sex === 'M' ? p.get('return.maleNetBonus') : 0);
  const mesh = p.get('return.meshSize');
  const band = p.get('return.meshSlipBand');
  if (size < mesh - band) {
    w.emitOnce('caption', 'return.netSlip');
    return;
  }
  const catchChance = size > mesh + band ? 1 : (size - (mesh - band)) / (2 * band);
  if (w.rng.chance(catchChance)) {
    if (netGraceLeft(w, lineX)) {
      // Field guide: tangled for a moment, the fish twists free on the side it came from, scraped and tired.
      const s = st(w);
      s.netTouches = { ...s.netTouches, [lineX]: (s.netTouches?.[lineX] ?? 0) + 1 };
      // Twisted free on its own side, turned to run along the mesh toward the nearest gap and a little away from it,
      // so a fish still swimming on does not meet it again at once (AI replay: turned right round, seaward, the
      // camera swung with it and the player lost the net and the track).
      w.body.pos.x = lineX + back * p.get('return.netThrowBack');
      w.body.vel.x = back * Math.abs(w.body.vel.x) * 0.5;
      const z = w.body.pos.z;
      const gap = w.live('netGap').filter((g) => Math.abs(g.pos.x - lineX) < 0.5).sort((a, b) => Math.abs(a.pos.z - z) - Math.abs(b.pos.z - z))[0];
      const along = gap ? Math.sign(gap.pos.z - z) || 1 : 1;
      w.body.yaw = Math.atan2(along * Math.cos(NET_FREE_ANGLE), back * Math.sin(NET_FREE_ANGLE));
      w.body.energy = Math.max(0, w.body.energy - p.get('return.netGraceEnergy'));
      w.emit('graze', 'net');
      w.emit('warning', 'net');
      w.emit('caption', 'return.netGrace');
      return;
    }
    w.die('gillnet');
  } else {
    // Squeezed through the mesh: the renderer draws net marks from this.
    w.emit('graze', 'net');
    w.emitOnce('caption', 'return.netSlip');
  }
}

/** A resumed sibling holds its place until the player first swims or steers, or the hold runs out (ReturnState.resumeHold). */
function holdResumed(w: World, s: ReturnState, intent: Intent, dt: number): void {
  if (!s.resumeHold || !s.resumeAt) return;
  const moving = intent.forward > 0 || intent.turn !== 0 || intent.burst || intent.rise || intent.dive || intent.hold || intent.mouseX !== 0 || intent.mouseY !== 0;
  // Moved by something else than one step's drift (a test or playtest tool placing the fish): no hold.
  const placed = Math.hypot(w.body.pos.x - s.resumeAt.x, w.body.pos.z - s.resumeAt.z) > 1;
  if (placed) s.resumeHold = 0;
  s.resumeHold = moving ? 0 : Math.max(0, s.resumeHold - dt);
  if (!s.resumeHold) return;
  w.body.pos.x = s.resumeAt.x;
  w.body.pos.z = s.resumeAt.z;
  w.body.vel.x = 0;
  w.body.vel.z = 0;
}

/**
 * Anglers' lures swing across the pools. A fish that touches one is hooked
 * and must burst repeatedly (Shift) to break free before it is landed.
 */
function stepLures(w: World, intent: { burst: boolean; actionPressed: boolean; burstPressed?: boolean }, dt: number): void {
  const p = w.p;
  const fish = w.body.pos;
  const s = st(w);
  for (const lure of w.live('lure')) {
    const home = lure.home ?? lure.pos;
    if (lure.state === 'swing') {
      // An arc across the current, then a recast.
      lure.value = (lure.value ?? 0) + dt * p.get('return.lureSpeed');
      const a = Math.sin(lure.value);
      lure.pos = v3(home.x - 2 + 1.5 * Math.cos(lure.value * 0.5), -1.0 - 0.8 * (1 - Math.abs(a)), s.homeMouth + a * (RIVER_HALF - 1.5));
      if (Math.hypot(lure.pos.x - fish.x, lure.pos.y - fish.y, lure.pos.z - fish.z) < p.get('return.lureRadius')) {
        lure.state = 'hooked';
        lure.timer = p.get('return.hookTime');
        s.hookPulls = 0;
        w.emit('warning', 'hooked');
        // Every hook says what to do and how many pulls it takes (AI first-timer round 2: a second fish hooked got no
        // line at all, the once-a-fish line having gone, and a first one's line waited behind "give it a wide berth").
        w.emit('caption', 'return.hooked', { pulls: Math.ceil(p.get('return.hookPulls') - 1e-9) });
      } else if (Math.hypot(lure.pos.x - fish.x, lure.pos.z - fish.z) < (p.get('return.lureEachSay') > 0 ? p.get('return.lureSay') : 7)) {
        // Each lure, not only the first (AI Wild playtest 8: the lure below the fork hooked a fish at 8% fat with no
        // line at all), and a little sooner, so there is time to dive under it. `return.lureEachSay` 0: the first lure
        // only, at 7 u, as before (and nothing written).
        if (p.get('return.lureEachSay') > 0) {
          const said = (s.luresSaid ??= []);
          if (!said.includes(lure.id)) {
            said.push(lure.id);
            w.emit('caption', 'return.angler');
          }
        } else w.emitOnce('caption', 'return.angler');
      }
    } else if (lure.state === 'hooked') {
      lure.timer -= dt;
      lure.pos = v3(fish.x + 0.4, fish.y, fish.z);
      // Each fresh burst is a pull against the line.
      const pulling = (intent.burst && !s.wasBursting) || !!intent.burstPressed;
      s.wasBursting = intent.burst;
      if (pulling || intent.actionPressed) s.hookPulls = (s.hookPulls ?? 0) + 1;
      w.progress.fat = Math.max(0, w.progress.fat - p.get('return.hookFatCost') * dt);
      if ((s.hookPulls ?? 0) >= p.get('return.hookPulls')) {
        lure.state = 'free';
        lure.timer = p.get('return.lureRest');
        w.emit('caption', 'return.unhooked');
      } else if (lure.timer <= 0) {
        w.die('angler');
        return;
      }
    } else {
      lure.timer -= dt;
      lure.pos = v3(home.x, 1, home.z);
      if (lure.timer <= 0) lure.state = 'swing';
    }
  }
}

/**
 * A river bear has swiped and missed a fish waiting below it, as its line says to (AI first-timer round 4: "drop back
 * … until it swipes" never resolved on screen, and a fish that then swam on met the bear fishing again before it was
 * past, 35 of 60 times on Field guide). The bear rests long enough for the fish to swim past it from where it waits:
 * a reaction and the way to `return.bearGoPast` u above the bear at `return.bearGoSpeed`, at least `return.bearRest`,
 * at most `return.bearRestMax` (0: the plain rest, as before). The moment is said (`return.bearGo`) and marked
 * (bearGoView). Draws nothing from the rng.
 */
function goWindow(w: World, bear: Entity, sameBranch: boolean): void {
  const p = w.p;
  const max = p.get('return.bearRestMax');
  const fish = w.body.pos;
  // Past the fork a bear works one branch: a fish below the fork, or up that branch, has it in its way.
  if (max <= 0 || (!sameBranch && fish.x > FORK) || isLipBear(bear)) return;
  const s = st(w);
  // Below the bear, in its stretch of river (the fish it warned at, perhaps dropped well back as its line says).
  const below = bear.pos.x + RIVER_WARN_AHEAD - fish.x;
  if (below <= 0 || below > RIVER_WARN_REACH + p.get('return.goBack') || Math.abs(fish.z - s.homeMouth) > RIVER_HALF + 1) return;
  const way = bear.pos.x + p.get('return.bearGoPast') - fish.x;
  // The turn to face up the river counts too (AI Wild playtest 9: a fish that had waited facing downstream lost 0.5-1 s
  // of the rest turning round before it could burst). return.bearGoTurn 0: as before.
  const turn = p.get('return.bearGoTurn') > 0 ? Math.abs(Math.atan2(Math.sin(w.body.yaw), Math.cos(w.body.yaw))) / p.get('swim.turnRate') : 0;
  let rest = Math.min(max, Math.max(p.get('return.bearRest'), p.get('return.bearReact') + turn + way / p.get('return.bearGoSpeed')));
  // A bear that has missed this fish waiting below it `return.bearMisses` times rests long now (AI Wild playtest 9: one
  // bear warned at a fish nine times, each wait and burst a little more fat, until the fish died below it).
  const misses = p.get('return.bearMisses');
  let last = false;
  if (misses > 0 && p.get('return.bearGiveUp') > 0) {
    const missed = ((s.bearMissed ??= {})[bear.id] ?? 0) + 1;
    s.bearMissed[bear.id] = missed;
    if (missed >= misses) {
      rest = Math.max(rest, p.get('return.bearGiveUp'));
      last = true;
    }
  }
  bear.timer = rest;
  s.bearGo = { id: bear.id, until: w.stageTime + rest, total: rest, ...(last ? { last } : {}) };
  // (The shell says it as `return.bearGoLast` when the rest is the long one: bearGoView's `last`.)
  w.emit('caption', 'return.bearGo');
}

/**
 * A fish holding its place (ease off, S) in the current with no steer key turns its head into the current, as a fish
 * holding station in a stream does (AI Wild playtest 9: after waiting out a bear it was left facing down the river, and
 * almost every "go now" mark was behind it). `return.holdFaceUp` rad/s; 0: it keeps its heading. Draws nothing.
 */
function faceIntoCurrent(w: World, intent: Intent, dt: number): void {
  const rate = w.p.get('return.holdFaceUp');
  if (rate <= 0 || !intent.hold || intent.turn !== 0 || intent.mouseX !== 0) return;
  const c = w.arena.current(w.body.pos);
  if (Math.hypot(c.x, c.z) < HOLD_FACE_CURRENT) return;
  const want = Math.atan2(-c.z, -c.x);
  const d = Math.atan2(Math.sin(want - w.body.yaw), Math.cos(want - w.body.yaw));
  w.body.yaw += clamp(d, -rate * dt, rate * dt);
}
/** Below this current (u/s, before the year's flow) there is no "into the current" to face (the still lake). */
const HOLD_FACE_CURRENT = 0.3;

/**
 * A sibling that has just taken over mid-return (AI Documentary playtest 6: at the river mouth with 60% fat, and above
 * the falls, siblings met a bear's warning within 4-5 s, before the player had found the fish): no river bear starts a
 * warning at it for `return.resumeBearGrace` s. 0 switches it off.
 */
function resumeGrace(w: World): boolean {
  const s = st(w);
  return s.resumedTime !== undefined && w.stageTime - s.resumedTime < w.p.get('return.resumeBearGrace');
}

/** A river bear warns at a fish within this many u of it along the river, and not more than RIVER_WARN_AHEAD above it. */
const RIVER_WARN_REACH = 12;
const RIVER_WARN_AHEAD = 4;

/**
 * A warning river bear whose swipe comes to reach the fish only after the warning began (AI playtests round 8: a fish
 * deep in a pool, or not yet up to the riffle, when the bear warned swam on up into the swipe; its warning had not
 * allowed for getting out, and the mark said to swim out with the clock mostly gone): once, the warning is lengthened
 * to a reaction and the quickest way out from here, as at its start, but never past `return.bearWarningMax` from its
 * start. `return.bearLateReach` 0 switches it off (and writes nothing).
 */
function stepLateReach(w: World, bear: Entity, branchSide: number): void {
  const s = st(w);
  const rec = s.bearWarn?.[bear.id];
  if (!rec || rec.covered || !bear.home) return;
  const p = w.p;
  const fish = w.body.pos;
  const { reach, radius } = bearReachOf(w);
  const soon = v3(fish.x + w.body.vel.x * ESCAPE_LOOK, 0, fish.z + w.body.vel.z * ESCAPE_LOOK);
  // As the out-of-reach mark reckons it (bearEscapeView), so the time is there when the mark comes up.
  const margin = p.get('return.escapeMargin');
  if (!(Math.min(distXZ(bear.home, fish), distXZ(bear.home, soon)) < radius + margin && depthOf(w) < reach + margin)) return;
  rec.covered = true;
  const out = escapeFrom(w, bear.home, branchSide);
  if (!out) return;
  const left = p.get('return.bearWarningMax') * lipBearWarnScale(w, bear) - (w.stageTime - rec.start);
  bear.timer = Math.max(bear.timer, Math.min(left, p.get('return.bearReact') + out.time));
}

function stepBear(w: World, bear: Entity, dt: number): void {
  const p = w.p;
  const fish = w.body.pos;
  bear.timer -= dt;
  const s = st(w);
  // Past the fork a bear works one branch: it can't reach across the divider into the other.
  const branchSide = bear.pos.x > FORK ? Math.sign(bear.pos.z - s.homeMouth) : 0;
  const sameBranch = branchSide === 0 || Math.sign(fish.z - s.homeMouth) === branchSide;
  if (bear.state === 'idle') {
    // The lip bear holds off on Field guide's first tries at the falls, and warns longer on Wild (falls.ts).
    // Only a fish in the home river: a bear does not warn at a fish up a wrong river across the land (instruction audit).
    const inHome = Math.abs(fish.z - s.homeMouth) <= RIVER_HALF + 1;
    if (inHome && Math.abs(fish.x - bear.pos.x) < RIVER_WARN_REACH && fish.x < bear.pos.x + RIVER_WARN_AHEAD && sameBranch && !lipBearHolds(w, bear) && !resumeGrace(w)) {
      const warn = p.get('return.bearWarning') * lipBearWarnScale(w, bear);
      bear.state = 'warn';
      bear.timer = warn;
      const tx = fish.x + w.body.vel.x * warn;
      const lo = branchSide > 0 ? s.homeMouth + 1.5 : s.homeMouth - RIVER_HALF + 0.5;
      const hi = branchSide < 0 ? s.homeMouth - 1.5 : s.homeMouth + RIVER_HALF - 0.5;
      const tz = Math.max(lo, Math.min(hi, fish.z + w.body.vel.z * warn));
      // Among other migrants, the bear may go for one of them instead (migrants.ts).
      bear.home = bearAim(w, bear, v3(tx, 0, tz), p.get('return.bearReachDepth'), branchSide, FORK);
      // Long enough to get out of reach (AI Wild playtest 3: at the bank the swipe came before a person could turn and
      // swim clear): at least a reaction and the quickest way out of this swipe, up to return.bearWarningMax.
      // Reckoned from where the fish will be once a person has reacted and its way has run off (it may be swimming
      // straight on into the swipe, which lands where it is going).
      const { reach, radius } = bearReachOf(w);
      const react = p.get('return.bearReact');
      const coast = Math.hypot(w.body.vel.x, w.body.vel.z) > 1 ? 1 / p.get('swim.drag') : 0;
      const then = v3(fish.x + w.body.vel.x * (react + coast), fish.y, fish.z + w.body.vel.z * (react + coast));
      // (Not for a fish already bursting on past it: it is acting, and a longer warning only lets the swipe land where it
      // is going; AI Wild playtest 6, with the longer return.bearReact.)
      // Nor for one swimming on that will be past its reach by the plain warning's end.
      const acting = p.get('return.escapePath') > 0 && (w.body.burst || fish.x + w.body.vel.x * warn > bear.pos.x + RIVER_WARN_AHEAD);
      if (!acting && Math.min(distXZ(bear.home, fish), distXZ(bear.home, then)) < radius && depthOf(w) < reach) {
        const out = escapeFrom(w, bear.home, branchSide, then);
        if (out) bear.timer = Math.max(bear.timer, Math.min(p.get('return.bearWarningMax') * lipBearWarnScale(w, bear), react + coast + out.time));
      }
      // Whether this warning's time already allows for getting out of the swipe (stepLateReach).
      if (p.get('return.bearLateReach') > 0) (s.bearWarn ??= {})[bear.id] = { start: w.stageTime, covered: Math.min(distXZ(bear.home, fish), distXZ(bear.home, then)) < radius && depthOf(w) < reach };
      w.emit('warning', 'bear');
      w.emitOnce('caption', 'return.bear');
      if (isLipBear(bear) && s.falls && !s.falls.passed) w.emitOnce('caption', 'return.lipBear');
    }
  } else if (bear.state === 'warn' && bear.timer > 0) {
    stepLateReach(w, bear, branchSide);
  } else if (bear.state === 'warn' && bear.timer <= 0) {
    bear.state = 'strike';
    bear.timer = 0.6;
    const target = bear.home ?? fish;
    const bonus = p.get('return.bearDepthBodyBonus') * Math.max(0, w.fish.z.bodyDepth) + yearEffects(p, w.fish, w.conditions).bearReach;
    const radius = p.get('return.bearStrikeRadius') * (0.75 + 0.35 * (w.progress.adultSize ?? 1));
    const inReach = sameBranch && distXZ(target, fish) < radius && depthOf(w) < p.get('return.bearReachDepth') + bonus;
    // A swipe among other migrants takes only one fish (migrants.ts).
    if (bearStrike(w, bear, target, radius, p.get('return.bearReachDepth'), inReach, branchSide, FORK)) w.die('bear');
  } else if (bear.state === 'strike' && bear.timer <= 0) {
    bear.state = 'rest';
    bear.timer = w.p.get('return.bearRest');
    // The lip bear has swiped and missed: the moment to leap (AI Wild playtest 3: nothing said when it was safe to go).
    if (isLipBear(bear) && s.falls && !s.falls.passed && w.status === 'playing' && leapPower(w) !== null) w.emit('caption', 'return.lipBearSwiped');
    else if (w.status === 'playing') goWindow(w, bear, sameBranch);
  } else if (bear.state === 'rest' && bear.timer <= 0) {
    bear.state = 'idle';
  }
}

export const returnStage: StageDef = {
  id: 'return',
  arena: (w) => {
    const L = w.p.get('return.length');
    const s = w.stage as unknown as Partial<ReturnState>;
    const homeMouth = s.homeMouth ?? 0;
    // The river ends at L; the lake and its streams lie beyond (returnLake.ts).
    const end = L + w.p.get('return.lake.length') + w.p.get('return.lake.inflowLength') + 1;
    const riverEnd = (z: number) => floorAt(L, z, homeMouth, s.falls);
    return {
      kind: 'bayCreek',
      min: v3(0, -13, -HALF),
      max: v3(end, 0, HALF),
      surfaceY: 0,
      water: 'fresh',
      floor: (x, z) => (s.lake && x > L ? lakeFloor(w, s.lake.layout, x, z, riverEnd) : floorAt(x, z, homeMouth, s.falls)),
      current: (pos) => {
        if (pos.x < COAST) return v3(-0.4, 0, 0);
        const c = w.p.get('return.current');
        if (s.lake && pos.x > L) return lakeCurrent(w, s.lake.layout, pos, c);
        const inHome = Math.abs(pos.z - homeMouth) <= RIVER_HALF;
        // Rapids, plunge pool and the falls' crest have their own water (falls.ts).
        const falls = inHome ? fallsCurrent(w, pos, pos.z - homeMouth, RIVER_HALF, c) : null;
        if (falls !== null) return v3(falls * yearEffects(w.p, w.fish, w.conditions).flowFactor, 0, 0);
        const edge = inHome ? 1 - 0.5 * (Math.abs(pos.z - homeMouth) / RIVER_HALF) ** 2 : 0.6;
        const lowWater = w.conditions.flow < 0.9 ? 1.1 : 1;
        const timing = yearEffects(w.p, w.fish, w.conditions).flowFactor;
        return v3(-c * (isRiffle(pos.x) ? 1.25 : 0.8) * edge * lowWater * timing, 0, 0);
      },
      walls: walls(L, homeMouth, s.homeSide ?? 1),
    };
  },
  init(w, marker) {
    const p = w.p;
    resetHeatToll(w);
    const L = p.get('return.length');
    const rolledMouth = w.rng.pick(MOUTHS);
    const rolledSide: 1 | -1 = w.rng.chance(0.5) ? 1 : -1;
    // A sibling's home is its brood-mate's (World.homeWater); the numbers are drawn all the same, so the rest of the
    // stage draws as before.
    const same = p.get('return.siblingSameHome') > 0 && !!w.homeWater;
    const homeMouth = same && w.homeWater ? w.homeWater.mouth : rolledMouth;
    const homeSide: 1 | -1 = same && w.homeWater ? w.homeWater.side : rolledSide;
    if (!w.homeWater && !w.challenge) w.homeWater = { mouth: homeMouth, side: homeSide };
    // The track starts away from home, so the fish must sense its way.
    const trackStartZ = w.rng.range(-30, 30);
    const s: ReturnState = { homeMouth, homeSide, prevX: 0, netXs: [], scentTimer: 0, trackTimer: 0, trackStartZ, trackBend: w.rng.range(-10, 10), riverHalf: RIVER_HALF };
    w.stage = s as unknown as Record<string, unknown>;
    const falls = initFalls(w);
    const lake = initLake(w, homeMouth, homeSide, RIVER_HALF);
    w.arena = returnStage.arena(w);
    w.body.scale = w.progress.adultSize ?? 1;
    w.body.yaw = 0;
    if (marker === 0) {
      w.progress.fat = 1;
      w.body.pos = v3(3, -5, trackStartZ);
      // Face along the magnetic track, so its glows are ahead on screen from the first moment: where the track
      // bends steeply toward home, a fish facing straight out to sea had them off to the side, out of view.
      w.body.yaw = Math.atan2(trackZ(w, 3 + TRACK_AIM) - trackZ(w, 3), TRACK_AIM);
    } else if (marker === 3) {
      // A sibling taking over where the river opens into the lake: out along the inlet trough, past most of
      // the river's outflow, so an idle fish is not carried back down into the river (bug hunt 4).
      const zc = (lake.layout.inletZ0 + lake.layout.inletZ1) / 2;
      w.body.pos = v3(L + LAKE_RESUME_U, -3, zc * (1 - (0.6 * LAKE_RESUME_U) / INLET_TROUGH));
      w.progress.fat = Math.max(w.progress.fat, p.get('return.resumeFat'));
      falls.passed = true;
      falls.resumedAbove = true;
      falls.above = true;
      s.upstream = 1;
    } else if (marker === 2) {
      // A sibling taking over above the falls, past the lip bear's reach (it turns on fish below bear.x + 4) and above the next pool's angler, with room to drift back,
      // so it is not struck before it can move (bug hunt 4).
      w.body.pos = v3(LIP_END + 13.5, -2, homeMouth);
      w.progress.fat = Math.max(w.progress.fat, p.get('return.resumeFat'));
      falls.passed = true;
      falls.resumedAbove = true;
      falls.above = true;
    } else {
      w.body.pos = v3(COAST + 4, -2.5, homeMouth);
      // A sibling taking over at the river mouth is a different fish: it arrives with its own reserves, not the last one's empty tank.
      w.progress.fat = Math.max(w.progress.fat, p.get('return.resumeFat'));
    }
    s.prevX = w.body.pos.x;
    if (marker > 0) {
      s.resumeHold = p.get('return.resumeHold');
      s.resumeAt = { ...w.body.pos };
      s.resumedTime = w.stageTime;
    }
    if (marker > 0) s.netsBehind = true;
    if (marker > 1) s.upRiver = true;
    // A sibling resumed up the river gets the year's typical toll for the river below its checkpoint (heatToll.ts).
    if (marker > 0) seedResumeToll(w, (w.body.pos.x - COAST) / (L - COAST));

    // Gillnet lines across the approach to the coast, with gaps.
    // The fishery fishes harder in big runs and closes in small ones (population.ts).
    const lines = netLinesFor(p, w.conditions, p.get('return.netLines'));
    const gaps = p.get('return.netGaps');
    const xs = netLineXs(lines, p.get('return.netLineSpacing'));
    for (let i = 0; i < lines; i++) {
      const x = xs[i]!;
      s.netXs.push(x);
      w.spawn('netLine', v3(x, 0, 0), { size: v3(0.2, 7, HALF * 2) });
      for (let g = 0; g < gaps; g++) {
        // (Each gap's half-width is return.netGapRadius, drawn exactly as it is: gillnet.ts.)
        // One gap of every line lies near the magnetic track, so a fish following it meets a way through, not only
        // mesh (AI first-timer fixes); the others anywhere along the line. One draw per gap, as before.
        const off = p.get('return.netTrackOffset');
        const z = g === 0 ? Math.max(-HALF + 4, Math.min(HALF - 4, trackZ(w, x) + w.rng.range(-off, off))) : w.rng.range(-HALF + 4, HALF - 4);
        w.spawn('netGap', v3(x, 0, z), { radius: p.get('return.netGapRadius') });
      }
    }
    // Bears at the riffles of the home river.
    for (let x = RIFFLE_PHASE; x < L - 10; x += RIFFLE_PERIOD) {
      if (x < COAST + 15) continue;
      const coin = w.rng.chance(0.5) ? 1 : -1;
      // Past the fork, bears fish the home branch from its outer bank.
      const side = x > FORK - 2 ? homeSide : coin;
      // Bears like falls: the riffle bear nearest the falls waits at the lip, on the side of the low step.
      if (inFallsZone(x)) w.spawn('bear', v3(FACE + 0.5, 0.8, homeMouth + Math.sign(falls.notchZ) * (RIVER_HALF + 0.6)), { radius: 1.2 });
      else w.spawn('bear', v3(x, 0.8, homeMouth + side * (RIVER_HALF + 0.6)), { radius: 1.2 });
    }
    // Anglers fish the pools between riffles (advisor: gillnets and anglers are the human pressures).
    const anglers = p.get('return.anglers');
    for (let i = 0; i < anglers; i++) {
      const x = RIFFLE_PHASE + RIFFLE_PERIOD * (i + 0.5);
      if (x > FORK - 6) break;
      w.spawn('lure', v3(x, -1.2, homeMouth), { radius: 0.5, state: 'swing', home: v3(x, -1.2, homeMouth), value: w.rng.range(0, 6) });
    }
    spawnLakeBears(w);
    if (marker === 0) {
      w.emit('caption', 'return.track');
      if (w.firstLife) w.emit('caption', 'return.fatHint');
    }
    if (w.conditions.temperature > 1.12 && w.conditions.flow < 0.9) w.emit('caption', 'return.heat');
  },
  step(w, intent, dt) {
    const p = w.p;
    const s = st(w);
    const lowFat = w.progress.fat < 0.15;
    const ye = yearEffects(p, w.fish, w.conditions);
    // In the air over the falls the leap carries the fish (falls.ts); otherwise it swims.
    const leaping = stepPlayerLeap(w, dt);
    // Water temperature and oxygen where the fish is (returnWater.ts): warm water burns fat and slows recovery, low oxygen weakens the burst.
    const water = stepWater(w, dt, intent.forward < 0.3 && !intent.burst);
    // Heat stress builds a lasting toll carried to the grounds (heatToll.ts); only full stress in extreme water kills here.
    if (water.lethal) {
      w.die('heat');
      return;
    }
    const stressed = 1 - p.get('return.water.stressThrust') * heatStress(w);
    const yawBefore = w.body.yaw;
    const r = leaping
      ? { thrust: 1, burst: false }
      : swimStep(w, intent, dt, {
          thrustScale: (lowFat ? 0.7 : 1) * ye.thrustFactor * stressed,
          burstScale: water.effects.burstFactor,
          regenScale: water.effects.regenFactor,
        });
    if (!leaping) afterSwim(w, intent, r.burst, dt);
    if (!leaping) faceIntoCurrent(w, intent, dt);
    holdResumed(w, s, intent, dt);
    const fish = w.body.pos;
    const L = p.get('return.length');

    // Fat: salmon stop eating on the return. Warm water is harder.
    const heat = ye.temperature * water.effects.fatFactor;
    // Through the rapids and at the falls the fish works in bursts and holds in slack water between them,
    // so its swimming there costs less fat than open-river swimming (the base burn is unchanged).
    const effort = s.falls && inFallsZone(fish.x) && Math.abs(fish.z - s.homeMouth) < RIVER_HALF + 2 ? p.get('return.fallsEffortFat') : 1;
    // In the still lake there is no current to hold against: the burn is lower (returnLake.ts).
    const still = s.lake && fish.x > L ? p.get('return.lake.fatDrainFactor') : 1;
    const drain = still * p.get('return.fatDrainBase') * heat + still * effort * (p.get('return.fatDrainSwim') * r.thrust + (r.burst ? p.get('return.fatDrainBurst') : 0));
    w.progress.fat = Math.max(0, w.progress.fat - drain * dt);
    if (w.progress.fat < 0.25) w.emitOnce('caption', 'return.lowFat');
    if (w.progress.fat <= 0) {
      w.die('exhaustion');
      return;
    }

    for (const x of s.netXs) {
      const moved = Math.abs(fish.x - s.prevX) < 5; // ignore teleports (playtest tools)
      if (moved && ((s.prevX < x && fish.x >= x) || (s.prevX > x && fish.x <= x))) {
        crossNet(w, x, s.prevX, yawBefore);
        if (w.status !== 'playing') return;
      }
    }
    if (s.netXs.length && !s.netsBehind && fish.x > Math.max(...s.netXs) + 3) w.emitOnce('caption', 'return.pastNets');
    // Nets ahead: said as the first line comes into view ahead (AI first-timer fixes); the HUD marks where the fish would meet it.
    if (!s.netsBehind && netAhead(w)) w.emitOnce('caption', 'return.netsAhead');
    s.prevX = fish.x;

    // The magnetic track: glows along it ahead of the fish while the fish is close enough to sense it. Each glow has
    // its place along the track (every `trackSpacing`), out to `trackReach` ahead, and lasts `trackLife` (a little more
    // or less each, so they shimmer out of step); a place whose glow has gone is lit again (AI first-timer fixes: the
    // old glows, at random 2-16 u ahead for 1.4 s, vanished within a second of swimming).
    s.trackTimer -= dt;
    // Not once the fish has been up the home river: the track only leads to the coast, and back out at sea its pull
    // and "the pull has faded" sent the fish off again beside the home river's mark (AI first-timer, round three).
    if (fish.x < COAST - 2 && s.trackTimer <= 0 && !((s.upstream ?? 0) > 0)) {
      s.trackTimer = p.get('return.trackTick');
      const { off, sense } = trackSense(w);
      if (sense > 0) {
        const spacing = p.get('return.trackSpacing');
        const end = Math.min(COAST - 1, fish.x + p.get('return.trackReach'));
        const lit = w.live('track');
        let made = 0;
        for (let sx = Math.ceil((fish.x + 2) / spacing) * spacing; sx <= end && made < TRACK_PER_TICK; sx += spacing) {
          if (lit.some((m) => Math.abs(m.pos.x - sx) < spacing * 0.4)) continue;
          // Around the fish's own depth, so the shimmer shows ahead of it in the low chase view (it used to sit up to
          // 3.5 u above a fish that starts 5 deep: at the top of the screen, under the Field guide).
          const band = p.get('return.trackBand');
          const tx = sx + w.rng.range(-0.3, 0.3);
          const ty = Math.max(-6, Math.min(-1, fish.y + w.rng.range(-band, band)));
          const tz = trackZ(w, tx) + w.rng.range(-0.6, 0.6);
          w.spawn('track', v3(tx, ty, tz), { radius: 0.2, timer: p.get('return.trackLife') * w.rng.range(0.8, 1.2), value: sense });
          made++;
        }
      }
      // Each time the fish drifts off the track, not only the first (instruction audit), as soon as the glows are
      // gone, and again while it stays off (AI first-timer fixes: it came at 14 u off, once).
      // After a moment off it (AI Wild playtest 2: one short turn brought it, so often it became noise).
      const grace = p.get('return.lostTrackGrace');
      const offNow = off >= p.get('return.trackSense');
      if (grace > 0) s.offTrackFor = offNow ? (s.offTrackFor ?? 0) + p.get('return.trackTick') : 0;
      say(w, 'return.lostTrack', grace > 0 ? (s.offTrackFor ?? 0) >= grace : offNow, p.get('return.sayAgainGap'), p.get('return.lostTrackRepeat'));
    }
    for (const m of w.live('track')) {
      m.timer -= dt;
      if (m.timer <= 0) m.alive = false;
    }

    // Overshooting along the coast, and wrong rivers.
    // Once the fish has been up the home river, "this doesn't feel like the right mouth" would contradict "This is the
    // river" (AI first-timer, round three): back out at the coast it is told the home river is behind it.
    const outAlongCoast = fish.x > COAST - 15 && fish.x < COAST && Math.abs(fish.z - s.homeMouth) > 13;
    // (The line's memory is made only once it has been said, so a fish that never leaves home water keeps its scratch.)
    if ((s.upstream ?? 0) > 0 && (outAlongCoast || (s as { said?: Record<string, unknown> }).said?.['return.leftHome'])) say(w, 'return.leftHome', outAlongCoast, p.get('return.sayAgainGap'));
    else if (outAlongCoast) w.emitOnce('caption', 'return.overshoot');
    const inRiver = fish.x > COAST + 2 && fish.x < L;
    const inWrongRiver = inRiver && Math.abs(fish.z - s.homeMouth) > RIVER_HALF + 1;
    // Every wrong river says so as the fish enters it, not only the first one (a second dead end was silent).
    say(w, 'return.wrongRiver', inWrongRiver, p.get('return.sayAgainGap'));
    if (inRiver && !inWrongRiver) {
      if (!s.upRiver) w.emitOnce('caption', 'return.rightRiver');
      w.setCheckpoint(1);
      spawnMigrants(w);
    }

    for (const bear of w.live('bear')) {
      if (s.lake && bear.pos.x > L) continue; // the lake's bears (returnLake.ts)
      stepBear(w, bear, dt);
      if (w.status !== 'playing') return;
    }
    stepLures(w, intent, dt);
    if (w.status !== 'playing') return;
    stepMigrants(w, dt, FORK, COAST);

    // Home scent and the wrong rivers' smells, shaped by imprinting (returnScent.ts).
    stepReturnScent(w, scentLayout(w, L), s, dt);
    say(w, 'return.wrongBranch', fish.x > FORK + 6 && fish.x < L && Math.abs(fish.z - s.homeMouth) <= RIVER_HALF && Math.sign(fish.z - s.homeMouth) !== s.homeSide, p.get('return.sayAgainGap'));

    if (fish.x > COAST && Math.abs(fish.z - s.homeMouth) <= RIVER_HALF) s.upstream = Math.max(s.upstream ?? 0, Math.min(1, (fish.x - COAST) / (L - COAST)));

    // Across the lake to home (returnLake.ts): the stage ends there.
    stepLake(w, dt);
  },
  debugComplete(w) {
    w.progress.fat = Math.max(0.4, w.progress.fat);
    w.completeStage();
  },
  fillProgress(w) {
    w.progress.fat = 0.45;
  },
};

export interface ReturnLayout {
  coast: number;
  fork: number;
  homeMouth: number;
  homeSide: number;
  riverHalf: number;
  /** x where the river ends and the lake begins. */
  riverEnd: number;
  lake: LakeLayout | null;
}

export function returnLayout(w: World): ReturnLayout | null {
  if (w.stageId !== 'return' || w.challenge) return null;
  const s = st(w);
  return { coast: COAST, fork: FORK, homeMouth: s.homeMouth, homeSide: s.homeSide, riverHalf: RIVER_HALF, riverEnd: w.p.get('return.length'), lake: s.lake?.layout ?? null };
}

export { isRiffle };

/** Below this speed (u/s) the way ahead is where the fish faces, not where it drifts (netAhead). */
const MOVING = 0.8;

/** At most this many of the track's glows are lit in one renewal (a fresh start fills the run in a few ticks). */
const TRACK_PER_TICK = 3;

/** How far off the magnetic track the fish is (u, across it) and how strongly it senses it (1 on it, 0 at `trackSense`). */
function trackSense(w: World): { off: number; sense: number } {
  const fish = w.body.pos;
  const off = Math.abs(fish.z - trackZ(w, fish.x));
  return { off, sense: Math.max(0, 1 - off / w.p.get('return.trackSense')) };
}

export interface TrackView {
  /** Across the track (u). */
  off: number;
  /** 1 on the track, fading to 0 at `return.trackSense`. */
  sense: number;
  /** Too far off to sense it: no glows. */
  lost: boolean;
  /** The track `return.trackPullAhead` ahead of the fish, at its depth: where the HUD's hint points. With a net line
   *  in between, the gap in it nearest the track. */
  pull: Vec3;
}

/** The magnetic track as the fish senses it, while it is out at sea (the coast's approach); null elsewhere. Pure, no rng. */
export function trackView(w: World): TrackView | null {
  if (w.stageId !== 'return' || w.challenge || !w.stage || st(w).homeMouth === undefined) return null;
  const fish = w.body.pos;
  if (fish.x >= COAST - 2 || (st(w).upstream ?? 0) > 0) return null;
  const { off, sense } = trackSense(w);
  const px = Math.min(COAST - 1, fish.x + w.p.get('return.trackPullAhead'));
  const y = Math.max(-6, Math.min(-1, fish.y));
  // A net line between the fish and that point: the pull leads to the track's own gap in it (every line has one near
  // the track), not across the mesh (AI replay: the hint drew a fish back into the net it had just turned from).
  const s = st(w);
  const line = s.netXs.filter((x) => x > fish.x && x <= px).sort((a, b) => a - b)[0];
  if (line !== undefined) {
    const tz = trackZ(w, line);
    const gap = w.live('netGap').filter((g) => Math.abs(g.pos.x - line) < 0.5).sort((a, b) => Math.abs(a.pos.z - tz) - Math.abs(b.pos.z - tz))[0];
    if (gap) return { off, sense, lost: sense <= 0, pull: v3(line, y, gap.pos.z) };
  }
  return { off, sense, lost: sense <= 0, pull: v3(px, y, trackZ(w, px)) };
}

/** A hooked fish's fight with the line (AI first-timer round 2): pulls made and needed, seconds left. Null unless hooked. */
export interface HookView {
  pulls: number;
  need: number;
  left: number;
  time: number;
}

export function hookView(w: World): HookView | null {
  if (w.stageId !== 'return' || w.challenge || !w.stage) return null;
  const lure = w.live('lure').find((l) => l.state === 'hooked');
  if (!lure) return null;
  const p = w.p;
  return { pulls: st(w).hookPulls ?? 0, need: Math.ceil(p.get('return.hookPulls') - 1e-9), left: Math.max(0, lure.timer), time: p.get('return.hookTime') };
}

/**
 * Out of a warning river bear's reach (AI first-timer round 2: "wait in deeper water" sent a fish nose first into the
 * bank, where the bear took it): while a bear in the home river warns and its swipe, landing now, would reach the
 * fish, the nearest spot in the river that it would not: clear of the swipe's radius round where it aims, or deep
 * enough below its reach, preferring the pool downstream. Pure; the same reach rule as the strike (stepBear).
 */
export function bearEscape(w: World): Vec3 | null {
  return bearEscapeView(w)?.at ?? null;
}

/** Out of a warning bear's reach, and how to get there: swimming (turn and go) or letting the current carry the fish back. */
export interface BearEscape {
  at: Vec3;
  /** Seconds to get there, as escapeFrom reckons it (a turn, then a swim; or the drift). */
  time: number;
  /** The way is to let go and drift back with the current (no turn), not to swim. */
  drift: boolean;
  /** The warning river bear's id and where its swipe will land (for the HUD to keep the spot it shows: EscapeHold). */
  bear?: number;
  aim?: Vec3;
}

/** bearEscape's spot and how to reach it (null when no river bear warns at a fish in reach). Pure. */
export function bearEscapeView(w: World): BearEscape | null {
  if (w.stageId !== 'return' || w.challenge || !w.stage || w.status !== 'playing') return null;
  const s = st(w);
  if (s.homeMouth === undefined) return null;
  const p = w.p;
  const fish = w.body.pos;
  const L = p.get('return.length');
  // In the lake, its bears' own (AI first-timer round 5: no out-of-reach mark at the lake's stream mouths).
  if (fish.x > L) return lakeEscapeView(w);
  if (fish.x < COAST) return null;
  const { reach, radius } = bearReachOf(w);
  const margin = p.get('return.escapeMargin');
  // In reach now, or soon: a fish swimming on toward where the swipe will land (the bear aims where it is going).
  const soon = v3(fish.x + w.body.vel.x * ESCAPE_LOOK, 0, fish.z + w.body.vel.z * ESCAPE_LOOK);
  const bear = w.live('bear').find((b) => b.state === 'warn' && b.home && b.pos.x < L && Math.min(distXZ(b.home, fish), distXZ(b.home, soon)) < radius + margin && depthOf(w) < reach + margin);
  if (!bear?.home) return null;
  const out = escapeFrom(w, bear.home, bear.pos.x > FORK ? Math.sign(bear.pos.z - s.homeMouth) : 0);
  return out ? { ...out, bear: bear.id, aim: bear.home } : null;
}

/**
 * A river bear warns (or swipes) in the home river and its swipe would not reach the fish where it is: the fish is out
 * of its reach (bearEscapeView is null) and below it, within the stretch where the go time opens after the swipe
 * (goWindow). Here the way is to hold the place (ease off, S) until it swipes (AI playtests round 8: once a drifting
 * fish was out of reach nothing said so, and with every key let go as the line said, the current carried it on down the
 * whole rapids, past the go time, back into the pool below). The lip bear too: it warns at the top of the rapids. Pure.
 */
export interface RiverWait {
  /** The warning bear's id. */
  bear: number;
}

export function riverWaitView(w: World): RiverWait | null {
  if (w.stageId !== 'return' || w.challenge || !w.stage || w.status !== 'playing') return null;
  const s = st(w);
  if (s.homeMouth === undefined) return null;
  const p = w.p;
  const fish = w.body.pos;
  const L = p.get('return.length');
  if (fish.x < COAST || fish.x > L || Math.abs(fish.z - s.homeMouth) > RIVER_HALF + 1) return null;
  const bear = w.live('bear').find((b) => {
    if ((b.state !== 'warn' && b.state !== 'strike') || b.pos.x > L) return false;
    const below = b.pos.x + RIVER_WARN_AHEAD - fish.x;
    if (below <= 0 || below > RIVER_WARN_REACH + p.get('return.goBack')) return false;
    // Past the fork a bear works one branch.
    const side = b.pos.x > FORK ? Math.sign(b.pos.z - s.homeMouth) : 0;
    return side === 0 || fish.x < FORK || Math.sign(fish.z - s.homeMouth) === side;
  });
  if (!bear || bearEscapeView(w)) return null;
  // Out of its reach, not merely with no spot found to escape to (review 20: pressing at the falls' face, where no way
  // out is open water across the step, the lip bear's reach was called "out of its reach here: hold your place").
  if (riverSwipeReaches(w, bear)) return null;
  return { bear: bear.id };
}

/** Where a fish waiting out a river bear in warm water can wait cooler (hotWaitView). */
export interface HotWait {
  /** The water's temperature where the fish is (°C). */
  here: number;
  /** The nearest cooler spot out of the bear's reach, reachable in a straight line, or null if none is near. */
  cool: { at: Vec3; temp: number } | null;
}

/**
 * Out of a warning river bear's reach (riverWaitView), but in water near the temperature that kills a fish whose heat
 * stress is full (within `return.hotWaitMargin` of it), or warm with the stress already past `return.hotWaitStress`:
 * holding the place is no longer good advice (AI Wild playtest 9: "out of its reach
 * here: hold your place" left a fish in 25 °C water, where it died of heat). The nearest cooler spot downstream of the
 * bear, out of its swipe, deep enough and reachable in a straight line: near the bottom of a pool or by a seep, at
 * least `return.hotWaitCooler` °C cooler than here, the cooler the better. `return.hotWaitReach` 0 switches it off
 * (null). Pure: draws nothing, changes nothing.
 */
export function hotWaitView(w: World): HotWait | null {
  const p = w.p;
  const reachU = p.get('return.hotWaitReach');
  if (reachU <= 0) return null;
  const wait = riverWaitView(w);
  if (!wait) return null;
  const fish = w.body.pos;
  // The search below looks at a few hundred places (about 0.4 ms), and the HUD, the spoken directions and the bear's line
  // each ask for it every frame while a bear warns in a warm year (review 21): the answer is kept while nothing it reads
  // has changed (the same world, sim time, place, heat stress, year and bear).
  const memoKey = `${w.time}|${w.stageTime}|${fish.x}|${fish.y}|${fish.z}|${heatStress(w)}|${wait.bear}|${reachU}`;
  const memo = HOT_WAIT_MEMO.get(w);
  if (memo && memo.key === memoKey && memo.conditions === w.conditions) return memo.out;
  const out = hotWaitSearch(w, wait, reachU);
  HOT_WAIT_MEMO.set(w, { key: memoKey, conditions: w.conditions, out });
  return out;
}

/** hotWaitView's last answer per world (a cache of a pure function; it changes nothing the sim reads). */
const HOT_WAIT_MEMO = new WeakMap<World, { key: string; conditions: World['conditions']; out: HotWait | null }>();

function hotWaitSearch(w: World, wait: RiverWait, reachU: number): HotWait | null {
  const p = w.p;
  const fish = w.body.pos;
  const stressT = p.get('return.water.stressTemp');
  const here = waterAt(w, fish).temp;
  // Only where waiting would do real harm: water near the temperature that kills a fish whose stress is full, or warm
  // water with the stress already high (a detour costs time and fat, and a fish sent further down the river met the
  // bear again more often in the screen-only player's runs).
  const nearLethal = here >= stressT + p.get('heat.lethalOver') - p.get('return.hotWaitMargin');
  if (!nearLethal && !(here >= stressT && heatStress(w) >= p.get('return.hotWaitStress'))) return null;
  const s = st(w);
  const bear = w.entities.find((e) => e.id === wait.bear && e.alive);
  const { reach, radius } = bearReachOf(w);
  const margin = p.get('return.escapeMargin');
  const need = here - p.get('return.hotWaitCooler');
  const branch = fish.x > FORK - 2 ? s.homeMouth + s.homeSide * RIVER_HALF * 0.5 : s.homeMouth;
  const half = fish.x > FORK - 2 ? RIVER_HALF * 0.5 - 0.6 : RIVER_HALF - 0.6;
  let best: { at: Vec3; temp: number } | null = null;
  let bestScore = Infinity;
  for (let dx = -reachU; dx <= 1; dx += 1) {
    const x = fish.x + dx;
    if (x < COAST + 1) continue;
    for (let dz = -half; dz <= half; dz += 1) {
      const z = branch + dz;
      const floor = w.arena.floor(x, z);
      const water = w.arena.surfaceY - floor;
      if (water < p.get('return.escapeWater')) continue;
      const y = Math.min(w.arena.surfaceY - 0.5, floor + 0.8);
      const at = v3(x, y, z);
      // Out of the bear's swipe there too.
      if (bear?.home && distXZ(bear.home, at) < radius + margin && w.arena.surfaceY - y < reach + margin) continue;
      const temp = waterAt(w, at).temp;
      if (temp > need) continue;
      if (!openWay(w, fish, x, z)) continue;
      const score = Math.hypot(dx, z - fish.z, y - fish.y) + 3 * Math.max(0, temp - (stressT - 1));
      if (score < bestScore) {
        bestScore = score;
        best = { at, temp };
      }
    }
  }
  return { here, cool: best };
}

/** Whether a river bear's swipe would reach the fish now or a second on along its way, as bearEscapeView reckons it. Pure. */
function riverSwipeReaches(w: World, bear: Entity): boolean {
  if (!bear.home) return false;
  const fish = w.body.pos;
  const { reach, radius } = bearReachOf(w);
  const margin = w.p.get('return.escapeMargin');
  const soon = v3(fish.x + w.body.vel.x * ESCAPE_LOOK, 0, fish.z + w.body.vel.z * ESCAPE_LOOK);
  return Math.min(distXZ(bear.home, fish), distXZ(bear.home, soon)) < radius + margin && depthOf(w) < reach + margin;
}

/**
 * A lake bear this near the fish (u), warning while the fish is out of its reach, counts for bearOutOfReach. 16 -> 22 (AI
 * Wild playtest 9): the home site's bear now notices a fish swimming at it further out (return.lake.bearNoticeLead), and
 * one warned at 18 u had no hold chip and a line naming a mark that was not there.
 */
const LAKE_WAIT_NEAR = 22;

/**
 * A bear warns, and its swipe would not reach the fish where it is (AI playtests round 8: a fish that had drifted out of
 * reach as told was shown nothing more, and with every key let go the current took it on down the whole rapids): the
 * way is to hold the place there. River bears (riverWaitView) and the lake's. Pure.
 */
export function bearOutOfReach(w: World): boolean {
  if (w.stageId !== 'return' || w.challenge || !w.stage || w.status !== 'playing') return false;
  if (riverWaitView(w)) return true;
  const L = w.p.get('return.length');
  const fish = w.body.pos;
  if (fish.x <= L || lakeEscapeView(w)) return false;
  return w.live('bear').some((b) => b.pos.x > L && b.state === 'warn' && Math.hypot(b.pos.x - fish.x, b.pos.z - fish.z) < LAKE_WAIT_NEAR && !lakeSwipeReaches(w, b));
}

/** The time to swim past a river bear that has swiped and missed (goWindow): where to go and the share of it left. */
export interface BearGo {
  /** Past the bear, mid-river at the fish's depth. */
  at: Vec3;
  /** 1 as the rest begins, 0 as the bear fishes again. */
  left: number;
  /** The resting river bear's id (for the HUD to keep the lane it shows: wayCues.ts GoHold). */
  bear?: number;
  /** The bear's long rest after `return.bearMisses` missed swipes at this fish (AI Wild playtest 9). */
  last?: boolean;
}

/** The go mark, while it is open and the fish is not yet past the bear (null otherwise). Pure. */
export function bearGoView(w: World): BearGo | null {
  if (w.stageId !== 'return' || w.challenge || !w.stage || w.status !== 'playing') return null;
  const s = st(w);
  // At the lake's home site, its bear's go time (AI first-timer round 5; returnLake.ts lakeGoWindow).
  const lake = lakeGoView(w);
  if (lake) return lake;
  const g = s.bearGo;
  if (!g || w.stageTime >= g.until) return null;
  const bear = w.entities.find((e) => e.id === g.id && e.alive && e.kind === 'bear');
  if (!bear || bear.state !== 'rest') return null;
  const fish = w.body.pos;
  if (fish.x > bear.pos.x + RIVER_WARN_AHEAD) return null;
  // Another bear warning or striking: its marks lead now (AI Wild playtest 6: "go now · past the bear" was still up
  // when the next bear warned, two hunters' marks on screen at once).
  if (w.p.get('return.goMarkClear') > 0 && w.live('bear').some((b) => b.id !== bear.id && (b.state === 'warn' || b.state === 'strike'))) return null;
  // Just past its reach (it warns only at a fish below RIVER_WARN_AHEAD above it): reached, the mark goes (AI Wild and
  // phone playtests 6: it lay `return.bearGoPast` + 1 u past, so a fish swimming at it was past the bear before it got
  // there and the mark was never reached). For a bear up a branch and a fish still below the fork, first into that
  // branch, clear of the divider.
  const near = w.p.get('return.goMarkClear') > 0;
  const past = bear.pos.x + (near ? RIVER_WARN_AHEAD + 1 : w.p.get('return.bearGoPast') + 1);
  // From the other half of the river below the fork, first round the divider's end on the bear's side, as forkWay does
  // (a fish dropped back on the other side steered straight at the branch and slid along the divider into the other one).
  const branchSide = bear.pos.x > FORK ? Math.sign(bear.pos.z - s.homeMouth) || s.homeSide : 0;
  const offSide = near && branchSide !== 0 && fish.x < FORK - DIVIDE_BELOW / 2 && Math.sign(fish.z - s.homeMouth) !== branchSide;
  const x = offSide ? FORK - DIVIDE_BELOW : bear.pos.x > FORK && fish.x < FORK + 1 ? Math.min(past, FORK + 4) : past;
  const mid = offSide ? s.homeMouth + branchSide * DIVIDE_CLEAR : x > FORK ? s.homeMouth + s.homeSide * RIVER_HALF * 0.5 : s.homeMouth;
  // In water deep enough to swim, that it can reach in a straight line (goLane).
  const z = near && !offSide ? goLane(w, x, mid, x > FORK ? RIVER_HALF * 0.5 - 0.8 : RIVER_HALF - 1.2, bear.pos.z) : mid;
  // Level with the bear or past it, with the mark now behind it, the fish is on its way: no mark pointing back (AI Wild
  // playtest 5: "go now · past the bear" stayed up 20 screen reads after the bear was passed, saying to turn round).
  if (fish.x >= bear.pos.x - 1 && (x - fish.x) * Math.cos(w.body.yaw) + (z - fish.z) * Math.sin(w.body.yaw) < 0) return null;
  const y = Math.max(w.arena.floor(x, z) + 0.6, Math.min(w.arena.surfaceY - 0.5, fish.y));
  return { at: v3(x, y, z), left: Math.max(0, Math.min(1, (g.until - w.stageTime) / g.total)), bear: bear.id, ...(g.last ? { last: true } : {}) };
}

/**
 * The lane at x for the go mark: mid-river (within `half` of `mid`), or the nearest lane to it, away from the bear's
 * bank first, in water deep enough to swim that the fish can reach in a straight line (the mark had sat over a riffle's
 * crest that the fish could not cross without rising). Mid-river first, as before: the bear fishes from its bank.
 */
function goLane(w: World, x: number, mid: number, half: number, bearZ: number): number {
  const fish = w.body.pos;
  const need = w.p.get('return.escapeWater');
  const away = bearZ > mid ? -1 : 1;
  let fallback = mid;
  let bestDeep = -Infinity;
  for (let k = 0; k <= 12; k++) {
    for (const sgn of k === 0 ? [0] : [away, -away]) {
      const z = mid + sgn * k * 0.5;
      if (z < mid - half || z > mid + half) continue;
      const water = w.arena.surfaceY - w.arena.floor(x, z);
      if (water >= need && openWay(w, fish, x, z)) return z;
      if (water > bestDeep) {
        bestDeep = water;
        fallback = z;
      }
    }
  }
  return fallback;
}

/** Seconds ahead along its way a fish counts as heading into a swipe (bearEscapeView). */
const ESCAPE_LOOK = 1;

/** A river bear's reach below the surface and its swipe's radius, for this fish. */
function bearReachOf(w: World): { reach: number; radius: number } {
  const p = w.p;
  const reach = p.get('return.bearReachDepth') + p.get('return.bearDepthBodyBonus') * Math.max(0, w.fish.z.bodyDepth) + yearEffects(p, w.fish, w.conditions).bearReach;
  const radius = p.get('return.bearStrikeRadius') * (0.75 + 0.35 * (w.progress.adultSize ?? 1));
  return { reach, radius };
}

/**
 * The quickest spot out of a swipe aimed at `aim` (AI Wild playtest 3: the mark was the nearest such spot, often
 * behind the fish, and a half turn takes over a second, so reaching it meant turning while the bear struck): each
 * spot in the river clear of the swipe's radius (or deep enough below its reach) is timed as a turn toward it
 * (`swim.turnRate`) and a swim (`return.escapeSpeed`), or, when it lies downstream behind the fish, as letting the
 * current carry the fish back to it; the quickest wins, the pool below a little preferred. Pure.
 */
export function escapeFrom(w: World, aim: Vec3, branch: number, from: Vec3 = w.body.pos): BearEscape | null {
  const s = st(w);
  const p = w.p;
  const fish = from;
  const L = p.get('return.length');
  const { reach, radius } = bearReachOf(w);
  const margin = p.get('return.escapeMargin');
  const speed = p.get('return.escapeSpeed');
  const turn = p.get('swim.turnRate');
  const c = w.arena.current(fish);
  const drift = Math.max(p.get('return.escapeDriftMin'), -c.x);
  const path = p.get('return.escapePath') > 0;
  let best: BearEscape | null = null;
  let bestScore = Infinity;
  for (let ring = 1; ring <= 5; ring++) {
    const r = ring * 1.6;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const x = fish.x + Math.cos(a) * r;
      const z = fish.z + Math.sin(a) * r;
      if (Math.abs(z - s.homeMouth) > RIVER_HALF - 0.6 || x < COAST + 2 || x > L - 1) continue;
      if (x > FORK && branch !== 0 && Math.sign(z - s.homeMouth) !== branch) continue;
      const floor = w.arena.floor(x, z);
      const water = w.arena.surfaceY - floor;
      if (water < p.get('return.escapeWater')) continue;
      const clear = distXZ(aim, v3(x, 0, z)) > radius + margin;
      const deep = water - 0.6 > reach + margin;
      if (!clear && !deep) continue;
      // The way there has to be open water (AI Wild playtest 6: just above the falls the quickest spot was "drift back"
      // into the plunge pool, across the rock step, and a fish pinned at the lip as told was taken by the lip bear).
      if (path && !openWay(w, fish, x, z)) continue;
      const off = Math.abs(Math.atan2(Math.sin(a - w.body.yaw), Math.cos(a - w.body.yaw)));
      // Against the current a fish makes less headway (AI Wild playtest 6: a spot 2 u up the crest above the falls was
      // reckoned 0.5 s away, and a fish swimming at it as told made none against 3 u/s of water and was taken).
      const along = path ? Math.cos(a) * c.x + Math.sin(a) * c.z : 0;
      const swim = off / turn + r / Math.max(speed * 0.25, speed + along);
      // Behind and downstream, nearly in line: let go and the current takes the fish there with no turn.
      const back = fish.x - x;
      // (Not while it is still swimming on upstream: let go, it would coast on toward the swipe first.)
      // (A fish at rest takes about 1/drag s to come up to the current's speed: AI Wild playtest 6's literal reader,
      // letting go as told, was still on its way through the swipe when it landed.)
      const carried = back > 0 && Math.abs(z - fish.z) < back * 0.5 && Math.cos(w.body.yaw) > 0 && w.body.vel.x < p.get('return.escapeDriftMin') ? back / drift + (path ? 1 / p.get('swim.drag') : 0) : Infinity;
      const time = Math.min(swim, carried);
      const score = time + (p.get('return.escapeUpstreamCost') * Math.max(0, x - fish.x)) / speed;
      if (score < bestScore) {
        bestScore = score;
        const y = deep && !clear ? floor + 0.7 : clamp(fish.y, floor + 0.7, w.arena.surfaceY - 0.6);
        best = { at: v3(x, y, z), time, drift: carried < swim };
      }
    }
  }
  return best;
}

/**
 * Whether a fish can swim (or be carried) straight from `from` to (x, z): not across the falls' rock step (between the
 * pool's face and the lip, which only a leap crosses), and through water at least `return.escapeWater` × 0.6 deep all
 * the way (no riffle's crest, bank or boulder in between). Pure.
 */
export function openWay(w: World, from: Vec3, x: number, z: number): boolean {
  if (Math.min(from.x, x) < LIP_END && Math.max(from.x, x) > FACE - 0.5) return false;
  const need = w.p.get('return.escapeWater') * 0.6;
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    const px = from.x + (x - from.x) * t;
    const pz = from.z + (z - from.z) * t;
    if (w.arena.surfaceY - w.arena.floor(px, pz) < need) return false;
  }
  return true;
}

/**
 * Whether a spot the HUD already shows as out of a warning bear's reach (aimed at `aim`) still is, and still reachable
 * from where the fish is: so the mark can stay where it is instead of being chosen afresh each frame (AI Wild playtest 6:
 * steered at, the mark swapped sides within a second). Pure.
 */
export function escapeStillGood(w: World, at: Vec3, aim: Vec3): boolean {
  const s = st(w);
  if (s.homeMouth === undefined) return false;
  const p = w.p;
  if (Math.abs(at.z - s.homeMouth) > RIVER_HALF - 0.6) return false;
  const { reach, radius } = bearReachOf(w);
  const water = w.arena.surfaceY - w.arena.floor(at.x, at.z);
  const clear = distXZ(aim, at) > radius + p.get('return.escapeMargin') * 0.5;
  const deep = water - 0.6 > reach + p.get('return.escapeMargin') * 0.5;
  if (!clear && !deep) return false;
  return p.get('return.escapePath') <= 0 || openWay(w, w.body.pos, at.x, at.z);
}

/** A fish this far out from the river's middle (u) is clear of the divider's end on its side (walls(): it is 1 u either side). */
const DIVIDE_CLEAR = 1.6;
/** The "round the divide" point lies this far below the divider's end (u); the back-out point a little further. */
const DIVIDE_BELOW = 1.5;
const BACK_OUT_BELOW = 3;

/** Where the fork's home mark points, and whether it is the way back out of the wrong branch. */
export interface ForkWay {
  at: Vec3;
  /** In the wrong branch: the point is the way back out below the divider, not home itself. */
  back: boolean;
}

/**
 * The way home at the fork above the falls, for the HUD's marks (AI first-timer round 2; AI Wild playtest 4): while the
 * fish is near the fork in the home river and knows which branch is home (a clear enough scent, the line
 * returnScent.ts says, or `known`: the other branch has been tried), a point it can swim straight to without meeting
 * the divider between the branches:
 * - on the home side of the river, or already up the home branch: a point just up the home branch;
 * - below the fork on the other side: just below the divider's end on the home side (the mark had sat up the home
 *   branch, so a fish arriving on the wrong side steered straight at it slid along the divider into the wrong branch,
 *   and the mark then sat across the divider over the bank);
 * - up the wrong branch: back down out of it below the divider (`back`).
 * Null for an unclear scent with no branch tried, which only says to try one. Pure.
 */
export function forkWay(w: World, known = false): ForkWay | null {
  if (w.stageId !== 'return' || w.challenge || !w.stage) return null;
  const s = st(w);
  if (s.homeMouth === undefined) return null;
  const p = w.p;
  const fish = w.body.pos;
  const off = (fish.z - s.homeMouth) * s.homeSide;
  // Up the wrong branch the back-out mark shows all the way to its dead end (review 14: `return.wrongBranch` says
  // "back out (marked)" from 6 u up to the dead end 30 u up, but the mark stopped at `return.forkMarkPast`, 10 u).
  // Not in the lake (AI first-timer round 5: past the river's end, a fish on the wrong branch's side of the home
  // river's line was shown "back out" toward the fork from out in the lake, and swam into the lake's coves after it).
  if (fish.x > p.get('return.length')) return null;
  const upWrong = fish.x > FORK - DIVIDE_BELOW / 2 && off < 0;
  if (fish.x < FORK - p.get('return.forkSayFrom') || (fish.x > FORK + p.get('return.forkMarkPast') && !upWrong) || Math.abs(fish.z - s.homeMouth) > RIVER_HALF) return null;
  if (!known && worldClarity(w) < p.get('imprint.confusedBelow')) return null;
  const depth = (x: number, z: number) => clamp(fish.y, w.arena.floor(x, z) + 0.8, -0.8);
  const homeZ = s.homeMouth + s.homeSide * RIVER_HALF * 0.5;
  if (upWrong) {
    // Up the wrong branch (or at the divider's end on its side): back out below it, on the side it is on.
    const x = FORK - BACK_OUT_BELOW;
    const z = s.homeMouth - s.homeSide * Math.max(DIVIDE_CLEAR, Math.min(RIVER_HALF * 0.5, -off));
    return { at: v3(x, depth(x, z), z), back: true };
  }
  if (fish.x < FORK && off < DIVIDE_CLEAR) {
    const x = Math.min(FORK - DIVIDE_BELOW, fish.x + 4);
    return { at: v3(x, depth(x, homeZ), homeZ), back: false };
  }
  const x = Math.max(FORK + 4, fish.x + 5);
  return { at: v3(x, depth(x, homeZ), homeZ), back: false };
}

/** The fork's home mark's point (forkWay), for a fish that knows which branch is home by its scent. Pure. */
export function forkHome(w: World): Vec3 | null {
  return forkWay(w)?.at ?? null;
}

export interface NetAhead {
  /** Where the fish's heading meets the nearest net line ahead (at the fish's depth). */
  at: Vec3;
  /** How far ahead (u, along the heading). */
  dist: number;
  /** That point is in a gap. */
  gap: boolean;
}

/**
 * The way the fish is actually going across the water (horizontal, unit): it drifts with the current and keeps some
 * way on after a turn; where it faces when nearly still (AI replay: a "gap" read off the heading alone was missed by a
 * fish still sliding sideways). Pure.
 */
export function fishWay(w: World): { x: number; z: number } {
  const v = w.body.vel;
  const sp = Math.hypot(v.x, v.z);
  return sp > MOVING ? { x: v.x / sp, z: v.z / sp } : { x: Math.cos(w.body.yaw), z: Math.sin(w.body.yaw) };
}

/**
 * The nearest gillnet line the fish is heading into, within `return.netWarnDistance`, and whether it would meet
 * mesh or a gap there (AI first-timer fixes: the HUD marks it; the sim says "nets ahead"). Pure, no rng.
 */
export function netAhead(w: World): NetAhead | null {
  if (w.stageId !== 'return' || w.challenge || w.status !== 'playing') return null;
  const s = st(w);
  if (!s.netXs?.length) return null;
  const fish = w.body.pos;
  const { x: hx, z: hz } = fishWay(w);
  if (Math.abs(hx) < 0.15) return null;
  const range = w.p.get('return.netWarnDistance');
  // A gap is promised only well inside it, not at its edge (the fish's middle has to pass inside it).
  const margin = w.p.get('return.netGapMargin');
  let best: NetAhead | null = null;
  for (const x of s.netXs) {
    const t = (x - fish.x) / hx;
    if (t <= 0 || t > range || (best && t >= best.dist)) continue;
    const z = Math.max(-HALF, Math.min(HALF, fish.z + hz * t));
    best = { at: v3(x, fish.y, z), dist: t, gap: inGap(w, x, z, margin) };
  }
  return best;
}

/**
 * 0..1: how far the chase camera should come in behind the fish for the nets (Renderer's `CameraAim.lineUp`). 1 from
 * the moment a net line is within `return.netWarnDistance` ahead until the fish is `past` u past the last one (the
 * camera's own tuning, cameraConfig.ts), whichever way the fish faces (crowded nets: `netAhead` gave nothing while the fish turned across the
 * approach between close lines, so the camera swung back to its side-on place just as a gap had to be aimed at).
 * Pure, no rng.
 */
export function netLineUp(w: World, past: number): number {
  if (w.stageId !== 'return' || w.challenge || w.status !== 'playing' || !w.stage) return 0;
  const s = st(w);
  if (!s.netXs?.length || s.netsBehind) return 0;
  const fish = w.body.pos.x;
  const range = w.p.get('return.netWarnDistance');
  return s.netXs.some((x) => x - fish <= range && fish - x <= past) ? 1 : 0;
}

function scentLayout(w: World, L: number): ScentLayout {
  const s = st(w);
  return { coast: COAST, fork: FORK, length: L, riverHalf: RIVER_HALF, homeMouth: s.homeMouth, homeSide: s.homeSide, wrongMouths: MOUTHS.filter((m) => m !== s.homeMouth), wrongHalf: WRONG_HALF, wrongLen: WRONG_LEN };
}

/** 0..1: how far up the home river the fish has come (for the renderer's gradual body change); 0 at sea. */
export function returnUpstream(w: World): number {
  if (w.stageId !== 'return') return 0;
  return st(w).upstream ?? 0;
}
