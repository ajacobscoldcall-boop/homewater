/**
 * Home through the lake: the last part of the return. Bristol Bay-type
 * sockeye come up the river into their nursery lake, cross it and spawn in
 * the streams that feed it or on its beaches. Here the home branch of the
 * river opens into the lake at its near end; across it are three inflowing
 * streams (creek and river homes) or three stretches of beach (lake-beach
 * homes), and only one of them is home.
 *
 * The crossing's decisions:
 * - Navigation. A plume of home water drifts through the lake from home
 *   toward the outlet. Close to it the fish smells home (scent specks,
 *   state 'lake'); off it the smell is gone and the fish must sweep to find
 *   it again. The other streams and beaches carry their own smell (state
 *   'lakeStray'): faint and close to the shore for a well imprinted fish,
 *   nearly home-strength and reaching far out for a poorly imprinted one
 *   (scentClarity, as in returnScent.ts).
 * - Waiting. The fish reaches the lake before it is ready to spawn and must
 *   wait while its spawning colours come on (`ripe`, 0..1, a game device:
 *   weeks compressed into under a minute). In a warm year the lake's top
 *   layer is warm and the water below the thermocline is cool: waiting deep
 *   costs less fat and lets heat stress ease, cruising the warm shallows
 *   builds it (temperatures in `lakeWater`, read by returnWater.ts).
 * - Bears. A bear fishes the mouth of the home stream (or walks the home
 *   beach), another a wrong one. They reach only shallow water.
 * Fat keeps draining: there is no feeding on the return.
 *
 * Pure simulation, read by the renderer and bots through `lakeView()`.
 * Every number is a param (`return.lake.*`).
 */
import { say } from './returnSay';
import { yearEffects } from '../genetics';
import { worldClarity } from '../imprint';
import { depthOf } from '../swim';
import type { Entity, Vec3 } from '../types';
import { clamp, distXZ, v3 } from '../vec';
import type { World } from '../world';
import { scentBlur, wrongStrength } from './returnScent';

export interface LakeSite {
  kind: 'inflow' | 'beach';
  /** For an inflow: x of its mouth on the far shore and z of its centre line. For a beach: the middle of the stretch, out on the shelf. */
  x: number;
  z: number;
  /** Beach: which side shore (+1 or -1); inflow: 0. */
  side: number;
  /** Half the inflow's width, or half the beach stretch's length. */
  half: number;
  home: boolean;
  /** Plume: from the lake end of the river toward this site, with a sideways bend. */
  bend: number;
}

export interface LakeLayout {
  /** x where the river ends and the lake begins. */
  start: number;
  /** x of the far shore. */
  end: number;
  len: number;
  /** Half the lake's width (z). */
  half: number;
  /** The home branch's band where it enters (z). */
  inletZ0: number;
  inletZ1: number;
  inflowLen: number;
  sites: LakeSite[];
  home: number;
  beach: boolean;
  /** The plume's old course (return.lake.plumeOld, for comparison and the switched-off determinism case). */
  plumeOld?: boolean;
}

export interface LakeState {
  layout: LakeLayout;
  entered: boolean;
  /** 0..1: how far the spawning colours have come on. */
  ripe: number;
  scentTimer: number;
  strayTimer: number;
  /** Seconds since the fish last had home scent around it (for the "lost it" caption). */
  lost: number;
  /** Seconds the fish has held still in cool water while waiting, and 0..1 how far time has sped up (pacing stream). */
  still?: number;
  rest?: number;
  /**
   * The time to swim past the home site's bear after a swipe that missed (AI first-timer round 5: "drop back … until it
   * swipes" never resolved at the lake's home stream; lakeGoWindow). The bear's id, its stage-time end and its length.
   * Set only when it opens (absent otherwise, so a crossing that never meets it hashes as before).
   */
  bearGo?: { id: number; until: number; total: number };
}

interface Host {
  lake?: LakeState;
}

const host = (w: World) => w.stage as unknown as Host;
export const lakeState = (w: World): LakeState | null => (w.stageId === 'return' ? (host(w).lake ?? null) : null);

const smooth = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const INFLOW_ZS = [-22, 0, 22];
/** Beach stretches along the side shores, as fractions of the lake's length. */
const BEACH_US = [0.42, 0.8, 0.62];
/** Dry land around the lake rises to this (the sim only needs it above the surface; the scenery reads it). */
const LAND = 1.85;
/** The lake's near shore stands this far past the river's end, so the river runs on a little before it opens out. */
const NEAR = 12;
/** Length of the trough the river cuts out into the lake, curving toward its middle. */
export const INLET_TROUGH = 36;
/** How far into the lake the inflows' troughs reach. */
const INFLOW_TROUGH = 22;

/** Lay out the lake (called from the return's init, after the river). */
export function initLake(w: World, homeMouth: number, homeSide: 1 | -1, riverHalf: number): LakeState {
  const p = w.p;
  const start = p.get('return.length');
  const len = p.get('return.lake.length');
  const half = p.get('return.lake.halfWidth');
  const beach = w.fish.habitat === 'beach';
  const inletZ0 = homeMouth + (homeSide > 0 ? 1 : -riverHalf);
  const inletZ1 = homeMouth + (homeSide > 0 ? riverHalf : -1);
  const inletSide = Math.sign((inletZ0 + inletZ1) / 2) || homeSide;
  const home = w.rng.int(0, 3);
  const sites: LakeSite[] = [];
  for (let i = 0; i < 3; i++) {
    const bend = w.rng.range(-1, 1) * p.get('return.lake.plumeBend');
    if (beach) {
      // Two stretches on the shore across from where the river comes in, one on its own side.
      const side = i === 2 ? inletSide : -inletSide;
      const shelf = p.get('return.lake.beachDepth') * 0.6;
      const u = BEACH_US[i]! * len;
      sites.push({ kind: 'beach', x: start + u, z: side * beachZ(basinU(len, u), half, shelf, p.get('return.lake.shelfDepth')), side, half: p.get('return.lake.beachHalf'), home: i === home, bend });
    } else {
      sites.push({ kind: 'inflow', x: start + len, z: INFLOW_ZS[i]!, side: 0, half: p.get('return.lake.inflowHalf'), home: i === home, bend });
    }
  }
  const layout: LakeLayout = { start, end: start + len, len, half, inletZ0, inletZ1, inflowLen: p.get('return.lake.inflowLength'), sites, home, beach };
  if (p.get('return.lake.plumeOld') > 0) layout.plumeOld = true;
  const s: LakeState = { layout, entered: false, ripe: 0, scentTimer: 0, strayTimer: 0, lost: 0 };
  host(w).lake = s;
  return s;
}

/** Bears: one fishes home (the stream's mouth, or walks its stretch of beach), one a wrong site. */
export function spawnLakeBears(w: World): void {
  const s = lakeState(w);
  if (!s) return;
  const { sites, home, half } = s.layout;
  const wrong = sites.filter((q) => !q.home);
  const bearSites = [sites[home]!, wrong[w.rng.int(0, wrong.length)]!];
  for (const q of bearSites) {
    if (q.kind === 'inflow') {
      const side = w.rng.chance(0.5) ? 1 : -1;
      w.spawn('bear', v3(q.x + 1.5, 0.8, q.z + side * (q.half + 1.2)), { radius: 1.2, size: v3(0, 0, side) });
    } else {
      w.spawn('bear', v3(q.x, 0.8, q.side * (half - 0.6)), { radius: 1.2, size: v3(0, 0, q.side), value: q.x });
    }
  }
}

/** z of a beach stretch's middle: out on the shelf where the water is `depth` deep. */
function beachZ(du: number, half: number, depth: number, shelf: number): number {
  for (let z = half; z > half * 0.6; z -= 0.05) if (-shelfFloor(du, z / half, shelf) >= depth) return z;
  return half * 0.92;
}

/** Normalised position along the basin (-1 at the near shore, 1 at the far shore) from u = x - start. */
const basinU = (len: number, u: number) => {
  const a = (len - NEAR) / 2;
  return (u - NEAR - a) / a;
};

/** The inlet trough's centre line: from the river's end toward the middle of the lake. Returns along (0..1), distance and half-width there. */
export function inletAt(lay: LakeLayout, u: number, z: number): { t: number; d: number; hw: number } {
  const zc = (lay.inletZ0 + lay.inletZ1) / 2;
  const bu = INLET_TROUGH;
  const bz = -0.6 * zc;
  const t = clamp((u * bu + (z - zc) * bz) / (bu * bu + bz * bz), 0, 1);
  const d = Math.hypot(u - bu * t, z - zc - bz * t);
  return { t, d, hw: (lay.inletZ1 - lay.inletZ0) / 2 + 0.5 + 3.5 * t };
}

const SHELF = 0.1;
const DROP = 0.32;

/** Floor of the open lake by its normalised position (du, dz in -1..1), without troughs. */
function shelfFloor(du: number, dz: number, shelf = 2.8, deep = 11): number {
  const r = Math.pow(du ** 4 + dz ** 4, 0.25);
  if (r >= 1) return 0.25 + Math.min(LAND - 0.25, (r - 1) * 14);
  const t1 = smooth(1, 1 - SHELF, r);
  const t2 = smooth(1 - SHELF, 1 - SHELF - DROP, r);
  return 0.25 - (shelf + 0.25) * t1 - (deep - shelf) * t2;
}

/**
 * Height of the lake's bottom at (x, z), for x past the river's end. `riverEnd`
 * is the river's own floor at its last cross-section, so the inlet continues it.
 */
export function lakeFloor(w: World, lay: LakeLayout, x: number, z: number, riverEnd: (z: number) => number): number {
  const p = w.p;
  const u = x - lay.start;
  let f = shelfFloor(basinU(lay.len, u), z / lay.half, p.get('return.lake.shelfDepth'), p.get('return.lake.depth'));
  // The river's mouth: a trough continuing the home branch out into the lake.
  if (u < INLET_TROUGH + 8) {
    const { t, d, hw } = inletAt(lay, u, z);
    if (d < hw) {
      const trough = riverEnd(clamp(z, lay.inletZ0, lay.inletZ1)) * (1 - t) - 6.5 * t + 1.2 * Math.max(0, 1 - (hw - d) / 1.2);
      f = Math.min(f, trough);
    }
  }
  // Inflowing streams: a channel up from the far shore, ending in a dead end (only home goes on).
  for (const q of lay.sites) {
    if (q.kind !== 'inflow' || Math.abs(z - q.z) > q.half + 0.5) continue;
    const zc = Math.abs(z - q.z) / (q.half + 0.5);
    const bed = -p.get('return.lake.inflowDepth') * (1 - 0.35 * zc * zc);
    if (u > lay.len - INFLOW_TROUGH && u < lay.len + lay.inflowLen) f = Math.min(f, bed + 0.5 * smooth(lay.len, lay.len + lay.inflowLen, u));
  }
  return f;
}

/** Water velocity in the lake: the river's current fading out of the inlet, a little outflow from each stream. */
export function lakeCurrent(w: World, lay: LakeLayout, pos: Vec3, riverCurrent: number): Vec3 {
  const u = pos.x - lay.start;
  if (u < INLET_TROUGH + 8) {
    const { t, d, hw } = inletAt(lay, u, pos.z);
    if (d < hw + 0.5) {
      // Along the trough, out into the lake (away from the river), fading as it spreads.
      const zc = (lay.inletZ0 + lay.inletZ1) / 2;
      const n = Math.hypot(INLET_TROUGH, 0.6 * zc) || 1;
      const k = riverCurrent * 0.8 * (1 - smooth(0, 1, t));
      return v3((-k * INLET_TROUGH) / n, 0, (k * 0.6 * zc) / n);
    }
  }
  for (const q of lay.sites) {
    if (q.kind === 'inflow' && Math.abs(pos.z - q.z) < q.half && u > lay.len - 6) return v3(-w.p.get('return.lake.inflowCurrent') * smooth(lay.len - 6, lay.len + 2, u), 0, 0);
  }
  return v3(0, 0, 0);
}

/**
 * Where the plume of a site's water runs: from the river's mouth (t = 0) to the site (t = 1). It follows the inlet
 * trough's centre line out into the open lake, then runs to the site with its bend, kept out of the shallows along the
 * shore until it nears the site (AI first-timer round 5: a straight line from a point beside the trough bent toward the
 * shore ran over land and along the coves for up to half its length in about half of all lakes, and the HOME mark and
 * the specks led a player in and out of two dead ends). `return.lake.plumeOld` 1: the old line, for comparison.
 */
export function plumeAt(lay: LakeLayout, q: LakeSite, t: number, out: Vec3 = v3()): Vec3 {
  const b = siteWater(q);
  const zc = (lay.inletZ0 + lay.inletZ1) / 2;
  if (lay.plumeOld) {
    const a = v3(lay.start + 10, 0, zc);
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const n = Math.hypot(dx, dz) || 1;
    const bend = q.bend * Math.sin(Math.PI * t);
    out.x = a.x + dx * t - (dz / n) * bend;
    out.y = 0;
    out.z = a.z + dz * t + (dx / n) * bend;
    return out;
  }
  // From the inlet trough's centre line (inletAt: z = zc - 0.6 zc u / INLET_TROUGH) a little past the river's end, to the
  // site, with its bend.
  const x0 = lay.start + PLUME_FROM;
  const z0 = zc - 0.6 * zc * (PLUME_FROM / INLET_TROUGH);
  const dx = b.x - x0;
  const dz = b.z - z0;
  const l1 = Math.hypot(dx, dz) || 1;
  const k = t;
  const bend = q.bend * Math.sin(Math.PI * k);
  let x = x0 + dx * k - (dz / l1) * bend;
  let z = z0 + dz * k + (dx / l1) * bend;
  out.y = 0;
  // Out of the shore's shallows (the basin's floor, as shelfFloor): a point over shallow water or land is drawn in toward
  // the lake's middle until the water is PLUME_WATER deep, easing off as it nears the site.
  const half = (lay.len - NEAR) / 2;
  const cx = lay.start + NEAR + half;
  const du = (x - cx) / half;
  const dzn = z / lay.half;
  // (Not in the inlet trough, which the open lake's floor leaves out: it is the plume's own start.)
  const hold = (1 - smooth(0.8, 1, k)) * smooth(INLET_TROUGH - 10, INLET_TROUGH, x - lay.start);
  if (hold > 0 && -shelfFloor(du, dzn) < PLUME_WATER) {
    let lo = 0.3;
    let hi = 1;
    for (let i = 0; i < 12; i++) {
      const m = (lo + hi) / 2;
      if (-shelfFloor(du * m, dzn * m) >= PLUME_WATER) lo = m;
      else hi = m;
    }
    const f = 1 + (lo - 1) * hold;
    x = cx + du * f * half;
    z = dzn * f * lay.half;
  }
  // In the trough's reach, inside the trough (its centre line where the bend would take it over its banks).
  const u = x - lay.start;
  if (u < INLET_TROUGH) {
    const at = inletAt(lay, u, z);
    const keep = at.hw * 0.8;
    if (at.d > at.hw) {
      const cx2 = lay.start + INLET_TROUGH * at.t;
      const cz2 = zc - 0.6 * zc * at.t;
      const f = keep / at.d;
      x = cx2 + (x - cx2) * f;
      z = cz2 + (z - cz2) * f;
    }
  }
  out.x = x;
  out.z = z;
  return out;
}

/** The plume follows the inlet trough's centre line from this far past the river's end (u). */
const PLUME_FROM = 10;
/** The plume keeps over water at least this deep (u, the open lake's shelf, without troughs) until it nears the site. */
const PLUME_WATER = 2;

/** A point inside a site: up an inflow's channel past its mouth, or in a beach stretch's shallows. */
export function siteInside(lay: LakeLayout, q: LakeSite): Vec3 {
  return q.kind === 'inflow' ? v3(lay.end + 4, 0, q.z) : v3(q.x, 0, q.z);
}

/** A point in open water just off the site: where its plume starts. */
export function siteWater(q: LakeSite): Vec3 {
  return q.kind === 'inflow' ? v3(q.x - 6, 0, q.z) : v3(q.x, 0, q.z - q.side * 4);
}

const plumeLen = (lay: LakeLayout, q: LakeSite) => {
  let d = 0;
  const a = v3();
  const b = v3();
  plumeAt(lay, q, 0, a);
  for (let i = 1; i <= 12; i++) {
    plumeAt(lay, q, i / 12, b);
    d += Math.hypot(b.x - a.x, b.z - a.z);
    a.x = b.x;
    a.z = b.z;
  }
  return d;
};

/** The point of a plume nearest (x, z): its t and distance. */
export function nearestOnPlume(lay: LakeLayout, q: LakeSite, x: number, z: number): { t: number; d: number } {
  let best = { t: 0, d: Infinity };
  const pt = v3();
  for (let i = 0; i <= 40; i++) {
    plumeAt(lay, q, i / 40, pt);
    const d = Math.hypot(pt.x - x, pt.z - z);
    if (d < best.d) best = { t: i / 40, d };
  }
  return best;
}

/** True when the fish is at a site: up an inflow's channel, or in the shallows of a stretch of beach. */
export function atSite(w: World, lay: LakeLayout, q: LakeSite, pos: Vec3): boolean {
  if (q.kind === 'inflow') return pos.x > lay.end + 3 && Math.abs(pos.z - q.z) < q.half + 0.5;
  const water = w.arena.surfaceY - w.arena.floor(pos.x, pos.z);
  return Math.abs(pos.x - q.x) < q.half && Math.sign(pos.z) === q.side && Math.abs(pos.z) > lay.half * 0.75 && water < w.p.get('return.lake.beachDepth');
}

/** Seconds of waiting for the colours to come on. */
export function ripenTime(w: World): number {
  return w.p.get('return.lake.ripenTime') * (w.firstLife ? 1 : w.p.get('return.lake.ripenLater'));
}

/**
 * The wait, sped up (pacing stream, a game device): once the fish has held still for
 * `return.lake.restAfter` seconds deep in the lake's cool water (`restDepth` below the
 * surface, under a warm year's top layer), the colours come on `restRipen` times as fast,
 * easing in and out over `restEase` seconds. The ripening rule is unchanged: it is time
 * that passes faster, shown by the renderer as a gentle fast-forward. Returns the rate.
 */
function restRate(w: World, s: LakeState, dt: number): number {
  const p = w.p;
  const b = w.body;
  const speed = Math.hypot(b.vel.x, b.vel.y, b.vel.z);
  const deep = w.arena.surfaceY - b.pos.y >= p.get('return.lake.restDepth');
  const still = s.ripe < 1 && inLake(s.layout, b.pos.x) && deep && speed < p.get('return.lake.restSpeed');
  s.still = still ? (s.still ?? 0) + dt : 0;
  const target = s.still >= p.get('return.lake.restAfter') ? 1 : 0;
  s.rest = (s.rest ?? 0) + (target - (s.rest ?? 0)) * Math.min(1, dt / Math.max(0.01, p.get('return.lake.restEase')));
  return 1 + (p.get('return.lake.restRipen') - 1) * s.rest;
}

/** In the lake (past the river's end)? */
export const inLake = (lay: LakeLayout, x: number) => x > lay.start;

/** One step of the crossing. Returns true if the stage ended (death or arrival). */
export function stepLake(w: World, dt: number): boolean {
  const s = lakeState(w);
  if (!s) return false;
  const lay = s.layout;
  const fish = w.body.pos;
  const p = w.p;
  if (!s.entered && fish.x > lay.start + 6) {
    s.entered = true;
    w.setCheckpoint(3);
    w.emit('caption', lay.beach ? 'return.lake.enterBeach' : 'return.lake.enter');
    w.emit('caption', 'return.lake.wait');
    // Low on fat (AI Wild playtest 4: a fish came in with 14% and swam about through the wait, which never said that it
    // costs fat): the rest line says resting is also the cheapest way to wait.
    w.emitOnce('caption', w.progress.fat < p.get('return.lake.lowFatSay') ? 'return.lake.restLowFat' : 'return.lake.rest');
    if (yearEffects(p, w.fish, w.conditions).temperature > 1.05 || w.conditions.flow < 0.9) w.emitOnce('caption', 'return.lake.warm');
  }
  // A fish resting still and deep while it waits is not carried off by the water (AI Wild playtest 5: resting "deep and
  // still" as the chip said, 12 s later the lake's outflow had drawn the fish back down the inlet trough to the river's
  // last bear). `return.lake.restHold` is the share of the flow it holds against; 0: none, as before.
  const hold = p.get('return.lake.restHold');
  if (hold > 0 && s.ripe < 1 && fish.x > lay.start && w.body.thrust < 0.1 && w.arena.surfaceY - fish.y >= p.get('return.lake.restDepth') * 0.6) {
    const c = w.arena.current(fish);
    const k = Math.min(1, hold * p.get('swim.drag') * dt);
    w.body.vel.x -= c.x * k;
    w.body.vel.z -= c.z * k;
  }
  if (s.entered) {
    // Fat runs low during the wait while the fish is not resting: say so (again after a gap while it stays so).
    if (s.ripe < 1 && inLake(lay, fish.x)) say(w, 'return.lake.restLowFat', w.progress.fat < p.get('return.lake.lowFatSay') && (s.rest ?? 0) < 0.5 && (s.still ?? 0) <= 0, p.get('return.sayAgainGap'));
    const before = s.ripe;
    s.ripe = Math.min(1, s.ripe + (dt * restRate(w, s, dt)) / Math.max(1, ripenTime(w)));
    if (before < 1 && s.ripe >= 1) w.emit('caption', 'return.lake.ready');
  }
  stepLakeScent(w, s, dt);
  for (const bear of w.live('bear')) {
    if (bear.pos.x < lay.start) continue;
    if (stepLakeBear(w, s, bear, dt)) return true;
  }
  if (!inLake(lay, fish.x)) return false;

  // Each wrong site, and each early visit home, says so as the fish gets there (not only the first time: instruction audit).
  const gap = p.get('return.sayAgainGap');
  let wrongInflow = false;
  let wrongBeach = false;
  let early = false;
  let arrived = false;
  for (const q of lay.sites) {
    if (!atSite(w, lay, q, fish)) continue;
    if (!q.home) {
      if (q.kind === 'inflow') wrongInflow = true;
      else wrongBeach = true;
      continue;
    }
    if (s.ripe < 1) {
      early = true;
      continue;
    }
    arrived = true;
  }
  say(w, 'return.lake.wrongInflow', wrongInflow, gap);
  say(w, 'return.lake.wrongBeach', wrongBeach, gap);
  say(w, 'return.lake.notReady', early, gap);
  if (arrived) {
    w.emit('caption', lay.beach ? 'return.arriveBeach' : 'return.arrive');
    w.completeStage();
    return true;
  }
  return false;
}

/** Home scent across the lake, and the other sites' smells. */
function stepLakeScent(w: World, s: LakeState, dt: number): void {
  const p = w.p;
  const lay = s.layout;
  const fish = w.body.pos;
  const inside = fish.x > lay.start - 8;
  const c = worldClarity(w);
  const blur = scentBlur(w, c);
  const home = lay.sites[lay.home]!;
  const width = p.get('return.lake.plumeWidth');
  if (inside) {
    s.scentTimer -= dt;
    const near = nearestOnPlume(lay, home, fish.x, fish.z);
    if (s.scentTimer <= 0) {
      s.scentTimer = p.get('imprint.scentInterval') / c;
      if (near.d < width * (1 + blur)) {
        // A speck ahead along the plume, scattered more for an unclear fish, around the fish's own depth (AI first-timer
        // round 2: specks anywhere from near the bed to the surface, drawn river-sized, went unseen in the lake's haze
        // for 100 s; `return.lake.scentDepthBand`). Laying them nearer or on the fish's own line through the plume was
        // tried and dropped: the bots and the literal player then read the way home worse.
        const t = clamp(near.t + w.rng.range(0.02, p.get('return.lake.scentAhead')), 0, 1);
        const at = plumeAt(lay, home, t);
        const spread = 1.5 + 4 * blur;
        const band = p.get('return.lake.scentDepthBand');
        const y = clamp(fish.y + w.rng.range(-band, band), w.arena.floor(at.x, at.z) + 0.6, w.arena.surfaceY - 0.6);
        w.spawn('scent', v3(at.x + w.rng.range(-spread, spread), y, at.z + w.rng.range(-spread, spread)), { radius: 0.2, timer: 9, value: c, state: 'lake' });
      }
    }
    s.lost = near.d < width * (1 + blur) ? 0 : s.lost + dt;
    say(w, 'return.lake.lostScent', s.entered && s.lost > 4, p.get('return.sayAgainGap'));

    // Each other site's own smell, near its shore: further out and stronger for an unclear fish.
    s.strayTimer -= dt;
    if (s.strayTimer <= 0) {
      s.strayTimer = p.get('imprint.wrongInterval');
      const reach = p.get('return.lake.wrongReachBase') + p.get('return.lake.wrongReachLoss') * (1 - c);
      const strength = wrongStrength(w, c);
      for (const q of lay.sites) {
        if (q.home) continue;
        const L = plumeLen(lay, q);
        const into = w.rng.range(0, Math.min(L, reach));
        const at = plumeAt(lay, q, clamp(1 - into / L, 0, 1));
        if (distXZ(at, fish) > 45) continue;
        w.spawn('scent', v3(at.x + w.rng.range(-2, 2), w.rng.range(-5, -0.8), at.z + w.rng.range(-2, 2)), { radius: 0.2, timer: 9, state: 'lakeStray', value: strength * (1 - into / Math.max(1, reach)), home: siteWater(q) });
      }
    }
  }
  const flicker = blur * p.get('imprint.scentFlicker');
  for (const sc of w.entities) {
    if (!sc.alive || sc.kind !== 'scent' || (sc.state !== 'lake' && sc.state !== 'lakeStray')) continue;
    sc.timer -= dt;
    // Lake water drifts slowly toward the outlet.
    sc.pos.x -= 0.35 * dt;
    sc.pos.z += Math.sin(sc.id * 1.37 + w.stageTime * 0.7) * (0.3 + blur * p.get('imprint.scentNoise') * 0.3) * dt;
    if (sc.state === 'lakeStray') sc.value = Math.max(0, (sc.value ?? 0) - p.get('imprint.wrongFadeRate') * 0.5 * dt);
    else sc.value = c * (1 - flicker * (0.5 + 0.5 * Math.sin(w.stageTime * 3.1 + sc.id * 2.3)));
    if (sc.timer <= 0 || (sc.value ?? 0) <= 0.02 || !inside) sc.alive = false;
  }
}

/**
 * A bear at a stream mouth or on a beach. It notices a fish in the shallows
 * near its spot, warns (the same warning as in the river), and swipes at
 * where the fish will be, but only within reach of the shore and only into
 * shallow water. Returns true if it took the player.
 */
function stepLakeBear(w: World, s: LakeState, bear: Entity, dt: number): boolean {
  const p = w.p;
  const fish = w.body.pos;
  const lay = s.layout;
  bear.timer -= dt;
  const beach = bear.value !== undefined;
  const reachDepth = p.get('return.bearReachDepth') + p.get('return.bearDepthBodyBonus') * Math.max(0, w.fish.z.bodyDepth) + yearEffects(p, w.fish, w.conditions).bearReach;
  if (bear.state === 'idle') {
    // On a beach the bear walks its stretch, slowly.
    if (beach) {
      const q = lay.sites.find((x) => Math.abs(x.x - (bear.value ?? 0)) < 0.1);
      const span = q ? q.half : 8;
      bear.pos.x = (bear.value ?? bear.pos.x) + span * 0.8 * Math.sin(w.stageTime * 0.08 + bear.id);
    }
    // A fish swimming at it is noticed further out, by the way it covers in a reaction and its way running off once let
    // go (AI Wild playtest 9: at 11 u a fish arriving at full swim was already in the swipe before it could stop).
    const dist = Math.hypot(fish.x - bear.pos.x, fish.z - bear.pos.z);
    const toward = dist > 1e-6 ? Math.max(0, (w.body.vel.x * (bear.pos.x - fish.x) + w.body.vel.z * (bear.pos.z - fish.z)) / dist) : 0;
    // (The home site's bear, at a fish ready to go home and swimming in: the one that must pass it. A wrong site's
    // bear, and fish milling about while their colours come on, are noticed as before.)
    const lead = s.ripe >= 1 && toward >= LEAD_SWIMMING && lakeBearSite(s.layout, bear)?.home ? p.get('return.lake.bearNoticeLead') : 0;
    const near = dist < p.get('return.lake.bearNotice') + toward * lead;
    if (near && depthOf(w) < reachDepth + 1) {
      // Noticed early, it swipes when it would have, had it noticed the fish at return.lake.bearNotice: the warning is
      // longer by the time the fish takes to come that far, and the swipe lands where it would have. A fish that keeps
      // on swims past as before; one that stops when warned, as the line says, stops well short of it.
      const early = toward > 1e-6 ? Math.max(0, dist - p.get('return.lake.bearNotice')) / toward : 0;
      const warn = p.get('return.bearWarning') + early;
      bear.state = 'warn';
      bear.timer = warn;
      const tx = fish.x + w.body.vel.x * warn;
      const tz = fish.z + w.body.vel.z * warn;
      // Only so far out from where it stands.
      const dx = tx - bear.pos.x;
      const dz = tz - bear.pos.z;
      const d = Math.hypot(dx, dz);
      const k = Math.min(1, p.get('return.lake.bearReach') / Math.max(1e-6, d));
      bear.home = v3(bear.pos.x + dx * k, 0, bear.pos.z + dz * k);
      // Long enough to get out of reach, as a river bear's (AI first-timer round 5): a reaction, the fish's way running
      // off, and the quickest way out of this swipe (lakeEscapeFrom), up to return.bearWarningMax.
      if (p.get('return.lake.bearGo') > 0) {
        const radius = bearRadius(w);
        const react = p.get('return.bearReact');
        const coast = Math.hypot(w.body.vel.x, w.body.vel.z) > 1 ? 1 / p.get('swim.drag') : 0;
        const then = v3(fish.x + w.body.vel.x * (react + coast), fish.y, fish.z + w.body.vel.z * (react + coast));
        if (Math.min(distXZ(bear.home, fish), distXZ(bear.home, then)) < radius && depthOf(w) < reachDepth) {
          const out = lakeEscapeFrom(w, s, bear.home, then);
          if (out) bear.timer = Math.max(bear.timer, Math.min(p.get('return.bearWarningMax'), react + coast + out.time));
        }
      }
      w.emit('warning', 'bear');
      w.emitOnce('caption', 'return.lake.bear');
    }
  } else if (bear.state === 'warn' && bear.timer <= 0) {
    bear.state = 'strike';
    bear.timer = 0.6;
    const radius = bearRadius(w);
    if (distXZ(bear.home!, fish) < radius && depthOf(w) < reachDepth) {
      w.die('bear');
      return true;
    }
  } else if (bear.state === 'strike' && bear.timer <= 0) {
    bear.state = 'rest';
    bear.timer = p.get('return.bearRest');
    if (w.status === 'playing') lakeGoWindow(w, s, bear);
  } else if (bear.state === 'rest' && bear.timer <= 0) {
    bear.state = 'idle';
  }
  return false;
}

/**
 * Whether a lake bear's swipe would reach the fish now or a second on along its way, as lakeEscapeView reckons it
 * (review 20: "out of its reach here" must never be said of a fish the swipe can reach). Pure.
 */
export function lakeSwipeReaches(w: World, bear: Entity): boolean {
  if (!bear.home) return false;
  const fish = w.body.pos;
  const margin = w.p.get('return.escapeMargin');
  const soon = v3(fish.x + w.body.vel.x, 0, fish.z + w.body.vel.z);
  return Math.min(distXZ(bear.home, fish), distXZ(bear.home, soon)) < bearRadius(w) + margin && depthOf(w) < bearReachDepth(w) + margin;
}

/** A bear's swipe radius for this fish (as the river's: return.ts bearReachOf). */
function bearRadius(w: World): number {
  return w.p.get('return.bearStrikeRadius') * (0.75 + 0.35 * (w.progress.adultSize ?? 1));
}

/** A bear's reach below the surface for this fish (as the river's). */
function bearReachDepth(w: World): number {
  const p = w.p;
  return p.get('return.bearReachDepth') + p.get('return.bearDepthBodyBonus') * Math.max(0, w.fish.z.bodyDepth) + yearEffects(p, w.fish, w.conditions).bearReach;
}

/** The lake site a bear fishes: the one whose mouth or stretch of beach it stands by. */
export function lakeBearSite(lay: LakeLayout, bear: Entity): LakeSite | null {
  let best: LakeSite | null = null;
  let bestD = Infinity;
  for (const q of lay.sites) {
    const d = q.kind === 'beach' ? (bear.value !== undefined ? Math.abs((bear.value ?? 0) - q.x) : Infinity) : Math.hypot(bear.pos.x - q.x, bear.pos.z - q.z);
    if (d < bestD) ((bestD = d), (best = q));
  }
  return best;
}

/**
 * Where a fish goes past the home site's resting bear: up the home stream past it (the stage ends 3 u up), or onto the
 * home beach's shallows on the far side of the bear along the shore. Pure.
 */
function lakeGoPoint(w: World, lay: LakeLayout, q: LakeSite, bear: Entity): Vec3 {
  const fish = w.body.pos;
  if (q.kind === 'inflow') {
    // From a fish waiting off to one side (it is warned further out now: return.lake.bearNoticeLead), the straight way
    // up the stream can cross the shallows by its mouth, where the fish runs aground: first out in front of the mouth.
    const front = lay.end - LAKE_MOUTH_FRONT;
    const aside = Math.abs(fish.z - q.z) > LAKE_MOUTH_LANE;
    const x = w.p.get('return.lake.bearNoticeLead') > 0 && fish.x < front + 1 && (aside || !lakeOpen(w, fish, lay.end + 4, q.z)) ? front : lay.end + 4;
    return v3(x, clamp(fish.y, w.arena.floor(x, q.z) + 0.6, w.arena.surfaceY - 0.6), q.z);
  }
  const x = q.x + (bear.pos.x > q.x ? -1 : 1) * q.half * 0.6;
  return v3(x, clamp(fish.y, w.arena.floor(x, q.z) + 0.6, w.arena.surfaceY - 0.6), q.z);
}

/** A fish coming toward the home site's bear at least this fast (u/s) counts as swimming in (return.lake.bearNoticeLead). */
const LEAD_SWIMMING = 1.5;

/** The go mark's first point lies this far (u) out in front of an inflow's mouth when the straight way in is not open. */
const LAKE_MOUTH_FRONT = 4;
/** A fish further than this (u) to one side of an inflow's middle is not lined up with its mouth. */
const LAKE_MOUTH_LANE = 1.5;

/** Whether the straight way from `from` to (x, z) keeps to water deep enough to swim (as return.ts openWay samples it). */
function lakeOpen(w: World, from: Vec3, x: number, z: number): boolean {
  const need = w.p.get('return.escapeWater') * 0.6;
  for (let i = 1; i <= 6; i++) {
    const t = i / 7;
    if (w.arena.surfaceY - w.arena.floor(from.x + (x - from.x) * t, from.z + (z - from.z) * t) < need) return false;
  }
  return true;
}

/** A fish waiting this far (u) from the home site's bear still gets the go time once it has swiped. */
const LAKE_GO_NEAR = 22;

/**
 * The home site's bear has swiped and missed a fish waiting off its stream mouth (or beach), as its line says to (AI
 * first-timer round 5: held out of reach for 8-12 s, the player saw the bear warn again every 7 s, with nothing to say it
 * had swiped and no time to get past it). Once the colours are on, the bear rests long enough for the fish to swim from
 * where it waits to past it: `return.bearReact` plus the way at `return.bearGoSpeed`, at least `return.bearRest`, at most
 * `return.bearRestMax`. Said (`return.bearGo`) and marked (lakeGoView), as in the river. `return.lake.bearGo` 0 switches
 * it off. Draws nothing from the rng.
 */
function lakeGoWindow(w: World, s: LakeState, bear: Entity): void {
  const p = w.p;
  const max = p.get('return.bearRestMax');
  if (max <= 0 || p.get('return.lake.bearGo') <= 0 || s.ripe < 1) return;
  const q = lakeBearSite(s.layout, bear);
  if (!q?.home) return;
  const fish = w.body.pos;
  if (distXZ(fish, bear.pos) > LAKE_GO_NEAR || atSite(w, s.layout, q, fish)) return;
  const go = lakeGoPoint(w, s.layout, q, bear);
  // The turn to face the way past it counts too (AI Wild playtest 9; return.bearGoTurn, as in the river).
  const want = Math.atan2(go.z - fish.z, go.x - fish.x);
  const turn = p.get('return.bearGoTurn') > 0 ? Math.abs(Math.atan2(Math.sin(want - w.body.yaw), Math.cos(want - w.body.yaw))) / p.get('swim.turnRate') : 0;
  const rest = Math.min(max, Math.max(p.get('return.bearRest'), p.get('return.bearReact') + turn + distXZ(fish, go) / p.get('return.bearGoSpeed')));
  bear.timer = rest;
  s.bearGo = { id: bear.id, until: w.stageTime + rest, total: rest };
  w.emit('caption', 'return.bearGo');
}

/** The go mark at the lake's home site (null when none is open). Pure; the same shape as return.ts bearGoView. */
export function lakeGoView(w: World): { at: Vec3; left: number } | null {
  const s = lakeState(w);
  const g = s?.bearGo;
  if (!s || !g || w.stageTime >= g.until || w.status !== 'playing') return null;
  const bear = w.entities.find((e) => e.id === g.id && e.alive && e.kind === 'bear');
  if (!bear || bear.state !== 'rest') return null;
  const q = lakeBearSite(s.layout, bear);
  if (!q || atSite(w, s.layout, q, w.body.pos)) return null;
  return { at: lakeGoPoint(w, s.layout, q, bear), left: Math.max(0, Math.min(1, (g.until - w.stageTime) / g.total)) };
}

/**
 * Out of a warning lake bear's reach (AI first-timer round 5: the lake's bears had no out-of-reach mark, so "drop back
 * out of its reach" had nothing to aim at): while a lake bear warns and its swipe, landing now, would reach the fish (or
 * soon, the way it is going), the quickest spot clear of the swipe or deeper than its reach. Pure.
 */
export function lakeEscapeView(w: World): { at: Vec3; time: number; drift: boolean } | null {
  const s = lakeState(w);
  if (!s || w.status !== 'playing' || w.p.get('return.lake.bearGo') <= 0) return null;
  const fish = w.body.pos;
  const p = w.p;
  const radius = bearRadius(w);
  const reach = bearReachDepth(w);
  const margin = p.get('return.escapeMargin');
  const soon = v3(fish.x + w.body.vel.x, 0, fish.z + w.body.vel.z);
  const bear = w.live('bear').find((b) => b.pos.x > s.layout.start && b.state === 'warn' && b.home && Math.min(distXZ(b.home, fish), distXZ(b.home, soon)) < radius + margin && depthOf(w) < reach + margin);
  if (!bear?.home) return null;
  // Where the fish ends up if it lets go now (its way runs off with the water's drag): a fish rushing into a stream mouth
  // was shown a spot just ahead, kept swimming at it and overshot into the swipe, where easing off would have stopped it
  // short (literal player, Wild). If that is out of reach, the mark is there and says to let go.
  const drag = p.get('swim.drag');
  const then = coastTo(w, drag);
  const water = w.arena.surfaceY - w.arena.floor(then.x, then.z);
  if (water >= p.get('return.escapeWater') && (distXZ(bear.home, then) > radius + margin * 0.25 || depthOf(w) > reach + margin)) {
    return { at: v3(then.x, clamp(fish.y, w.arena.floor(then.x, then.z) + 0.7, w.arena.surfaceY - 0.6), then.z), time: COAST_FOR, drift: true };
  }
  return lakeEscapeFrom(w, s, bear.home, fish);
}

/** Seconds a let-go fish is followed as its way runs off (coastTo). */
const COAST_FOR = 1.5;

/** Where the fish is after COAST_FOR s with no thrust: its way running off against the water's drag, the water carrying it. */
function coastTo(w: World, drag: number): Vec3 {
  const at = v3(w.body.pos.x, w.body.pos.y, w.body.pos.z);
  let vx = w.body.vel.x;
  let vz = w.body.vel.z;
  const dt = 0.05;
  for (let t = 0; t < COAST_FOR; t += dt) {
    const c = w.arena.current(at);
    vx += -drag * (vx - c.x) * dt;
    vz += -drag * (vz - c.z) * dt;
    at.x += vx * dt;
    at.z += vz * dt;
  }
  return at;
}

/** The quickest spot out of a lake bear's swipe aimed at `aim`: a turn and a swim, as the river's escapeFrom. Pure. */
function lakeEscapeFrom(w: World, s: LakeState, aim: Vec3, from: Vec3): { at: Vec3; time: number; drift: boolean } | null {
  const p = w.p;
  const lay = s.layout;
  const radius = bearRadius(w);
  const reach = bearReachDepth(w);
  const margin = p.get('return.escapeMargin');
  const speed = p.get('return.escapeSpeed');
  const turn = p.get('swim.turnRate');
  let best: { at: Vec3; time: number; drift: boolean } | null = null;
  let bestT = Infinity;
  for (let ring = 1; ring <= 6; ring++) {
    const r = ring * 1.6;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const x = from.x + Math.cos(a) * r;
      const z = from.z + Math.sin(a) * r;
      // Not onto a beach's shallows, where the bear walks (up a stream past it is as good a way out as back into the lake:
      // a fish already in the mouth is quicker on in than turned round).
      if (x < lay.start + 2 || x > lay.end + lay.inflowLen - 1 || Math.abs(z) > lay.half) continue;
      if (lay.sites.some((q) => q.kind === 'beach' && atSite(w, lay, q, v3(x, 0, z)))) continue;
      const floor = w.arena.floor(x, z);
      const water = w.arena.surfaceY - floor;
      if (water < p.get('return.escapeWater')) continue;
      // Never a spot nearer the swipe than the fish is now: swimming at one, its way carries it on into the swipe.
      const away = distXZ(aim, v3(x, 0, z));
      if (away < distXZ(aim, from)) continue;
      const clear = away > radius + margin;
      const deep = water - 0.6 > reach + margin;
      if (!clear && !deep) continue;
      const off = Math.abs(Math.atan2(Math.sin(a - w.body.yaw), Math.cos(a - w.body.yaw)));
      const time = off / turn + r / speed;
      if (time < bestT) {
        bestT = time;
        const y = deep && !clear ? Math.max(floor + 0.7, w.arena.surfaceY - reach - margin - 0.3) : clamp(from.y, floor + 0.7, w.arena.surfaceY - 0.6);
        best = { at: v3(x, y, z), time, drift: false };
      }
    }
  }
  return best;
}

/**
 * Fellow migrants in the lake: each heads for a site of its own (a third
 * for the player's home), deep, and leaves the scene there. Returns true when
 * it moved the migrant (migrants.ts skips its river behaviour).
 */
export function lakeMigrant(w: World, m: Entity, dt: number): boolean {
  const s = lakeState(w);
  if (!s || m.pos.x < s.layout.start - 1) return false;
  const lay = s.layout;
  const q = lay.sites[m.id % lay.sites.length]!;
  const goal = q.kind === 'inflow' ? v3(lay.end + lay.inflowLen * 0.6, -1.4, q.z) : v3(q.x + ((m.id % 5) - 2) * 2, -1.2, q.z);
  const water = siteWater(q);
  // Pacing stream: each waits in the deep, cool water off its site, milling, while its colours come on with the player's,
  // and goes in once they have come far enough (its own share, `return.lake.millUntil` plus a spread by id).
  const until = w.p.get('return.lake.millUntil') + (1 - w.p.get('return.lake.millUntil')) * ((m.id * 0.618) % 1);
  const milling = s.ripe < until;
  const far = distXZ(m.pos, water) > 6;
  let t = far ? v3(water.x, -4.5 - (m.id % 3), water.z) : goal;
  if (milling) {
    const off = w.p.get('return.lake.millOffset');
    const c = q.kind === 'inflow' ? v3(q.x - 6 - off, 0, q.z) : v3(q.x, 0, q.z - q.side * (4 + off));
    const a = w.stageTime * 0.22 * (m.id % 2 ? 1 : -1) + m.id * 2.1;
    const r = 2.5 + 3 * ((m.id * 0.37) % 1);
    t = v3(c.x + Math.cos(a) * r, -5 - (m.id % 3) * 0.8, c.z + Math.sin(a) * r);
  }
  const dx = t.x - m.pos.x;
  const dy = t.y - m.pos.y;
  const dz = t.z - m.pos.z;
  const d = Math.hypot(dx, dy, dz);
  if (!milling && !far && d < 1.5) {
    m.alive = false;
    return true;
  }
  const sp = w.p.get('return.migrantSpeed') * (milling ? 0.35 : 0.75) * (m.value ?? 1);
  const k = d > 1e-6 ? Math.min(sp, d) / d : 0;
  const a = Math.min(1, 1.5 * dt);
  m.vel.x += (dx * k - m.vel.x) * a;
  m.vel.y += (dy * k - m.vel.y) * a;
  m.vel.z += (dz * k - m.vel.z) * a;
  const nx = m.pos.x + m.vel.x * dt;
  const nz = m.pos.z + m.vel.z * dt;
  // Never onto the shore.
  if (w.arena.floor(nx, nz) < w.arena.surfaceY - 0.8) {
    m.pos.x = nx;
    m.pos.z = nz;
  }
  m.pos.y = clamp(m.pos.y + m.vel.y * dt, w.arena.floor(m.pos.x, m.pos.z) + 0.35, w.arena.surfaceY - 0.35);
  const yaw = Math.atan2(m.vel.z, m.vel.x);
  m.yaw += Math.atan2(Math.sin(yaw - m.yaw), Math.cos(yaw - m.yaw)) * Math.min(1, 3 * dt);
  return true;
}

/** Water in the lake: a warm top layer over cool water below the thermocline; streams run at river temperature. */
export function lakeWater(w: World, lay: LakeLayout, pos: Vec3, riverTemp: number, warmth: number, day: number): number {
  const p = w.p;
  if (pos.x > lay.end) return riverTemp + day;
  // The river's own water in its trough, before it spreads into the lake.
  const u = pos.x - lay.start;
  if (u < INLET_TROUGH) {
    const { t, d, hw } = inletAt(lay, u, pos.z);
    if (d < hw) return riverTemp + day + p.get('return.lake.surfaceWarm') * warmth * smooth(0.5, 1, t);
  }
  const surfaceT = riverTemp + day + p.get('return.lake.surfaceWarm') * warmth;
  const water = Math.max(0.1, w.arena.surfaceY - w.arena.floor(pos.x, pos.z));
  const depth = Math.max(0, w.arena.surfaceY - pos.y);
  const thermo = p.get('return.lake.thermocline');
  const span = p.get('return.lake.thermoSpan');
  const deepT = Math.min(surfaceT, p.get('return.lake.deepTemp'));
  // Shallows warm through: the cool layer is only where the lake is deep enough to hold it.
  const cool = smooth(thermo - span / 2, thermo + span / 2, depth) * smooth(thermo, thermo + span, water);
  const shallow = p.get('return.lake.shallowWarm') * warmth * smooth(p.get('return.lake.beachDepth') + 1, 0.5, water);
  return surfaceT + shallow + (deepT - surfaceT) * cool;
}

export interface LakeView {
  layout: LakeLayout;
  entered: boolean;
  ripe: number;
  /** Seconds the colours still need. */
  ripeLeft: number;
  /** True while the fish is in the lake (or up one of its streams). */
  inside: boolean;
  /** 0..1: how far the wait has sped up while the fish rests deep and still (pacing stream). */
  rest: number;
}

export function lakeView(w: World): LakeView | null {
  const s = lakeState(w);
  if (!s) return null;
  return { layout: s.layout, entered: s.entered, ripe: s.ripe, ripeLeft: (1 - s.ripe) * ripenTime(w), inside: inLake(s.layout, w.body.pos.x), rest: s.rest ?? 0 };
}

/**
 * Where the home water is, for the HUD (AI first-timer round 2: after "Ready: go home" a player saw no specks for
 * 100 s and the home-scent bar had no direction). Once the colours are on and the fish has been off the home plume
 * for `return.lake.pullAfter` seconds, longer for an unclear scent (× 1 + blur × `pullBlurDelay`: a poorly imprinted
 * fish searches longer, but is never left with nothing), `pull` is the plume `return.lake.pullLead` on toward home
 * from its nearest point, at the fish's depth:
 * back on it, the specks lead home. Pure; draws no random numbers.
 */
export interface LakeHomeView {
  /** The colours are on: time to go home. */
  ready: boolean;
  /** Seconds off the plume. */
  lost: number;
  /** Lost long enough to be shown where the plume is. */
  showPull: boolean;
  /** The nearest point of the home plume (at the fish's depth). */
  pull: Vec3;
}

export function lakeHomeView(w: World): LakeHomeView | null {
  const s = lakeState(w);
  if (!s || !s.entered || !inLake(s.layout, w.body.pos.x)) return null;
  const p = w.p;
  const fish = w.body.pos;
  const home = s.layout.sites[s.layout.home]!;
  const near = nearestOnPlume(s.layout, home, fish.x, fish.z);
  // Led along the plume toward home by return.lake.pullLead (AI Wild playtest 3: the nearest point lay right beside,
  // above or behind a fish near the plume, and its mark flipped from one screen edge to the other as the fish turned).
  const lead = near.t + p.get('return.lake.pullLead') / Math.max(1, plumeLen(s.layout, home));
  // At the plume's end (just off the site) the mark goes on into the site itself: up the home stream, or onto the home
  // beach's shallows (AI first-timer round 5: the mark stopped in open water off the mouth, and nothing showed the way in).
  const at = lead >= 1 ? siteInside(s.layout, home) : plumeAt(s.layout, home, lead);
  const blur = scentBlur(w, worldClarity(w));
  const after = p.get('return.lake.pullAfter') * (1 + blur * p.get('return.lake.pullBlurDelay'));
  const ready = s.ripe >= 1;
  const y = clamp(fish.y, w.arena.floor(at.x, at.z) + 0.8, w.arena.surfaceY - 0.8);
  // Shown from the moment the colours are on (AI first-timer round 5: for 8 turns at a time after "Ready: go home"
  // there were no specks in view and no mark, because the mark waited until the fish had been off the plume a while,
  // and a fish on the plume facing away from home saw neither); `return.lake.pullAlways` 0: only once lost, as before.
  const always = p.get('return.lake.pullAlways') > 0;
  return { ready, lost: s.lost, showPull: ready && (always || s.lost >= after), pull: v3(at.x, y, at.z) };
}

/** Which way a lake bear faces the water along z (+1: it stands on the + side). Null for river bears. */
export function lakeBearOut(w: World, bear: Entity): number | null {
  const s = lakeState(w);
  if (!s || bear.pos.x < s.layout.start) return null;
  return bear.size?.z ?? null;
}
