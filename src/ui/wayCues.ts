/**
 * Where to go, shown on screen (AI first-timer round 2, docs/aiplay/fixes-firsttimer2.md). Pure, given the world and a
 * projection; screens/play.ts adds the marks to the threat markers and vitals.ts the chips.
 *
 * - The fork above the falls: for a clear home scent, a soft blue "home" ring up the home branch (return.ts forkHome).
 * - The lake's home water: once the colours are on and the fish has lost the home plume for a while (longer for an
 *   unclear scent), a soft blue "home" ring on the nearest point of the plume, or an arrow at the edge toward it
 *   (returnLake.ts lakeHomeView). In Documentary view a blue light at the edge instead, as for the magnetic track.
 * - A warning river bear: a green "out of reach" mark on the nearest spot its swipe would not reach (return.ts
 *   bearEscape), so "drop back into the pool below" is findable.
 * - The practice ledge: an "ledge · hop" mark while the Field guide's step about it is up.
 * - Hooked: how many more bursts tear the hook free (return.ts hookView).
 * - Silt in the egg: the nearest stone's open gap, marked "moving water", and a chip by the yolk ring while the alevin
 *   lies in still water (eggThreats.ts gravelFlow), saying whether the stream is higher or lower.
 */
import { alevinView } from '../sim/stages/egg';
import { fallsView } from '../sim/stages/falls';
import { bearEscapeView, forkHome, hookView, returnLayout } from '../sim/stages/return';
import { lakeHomeView } from '../sim/stages/returnLake';
import type { World } from '../sim/world';
import type { ThreatMarker } from './hudView';
import { placeOnScreen } from './vitals';

type Project = (x: number, y: number, z: number) => { x: number; y: number; behind: boolean };

export const WAY_CUES = {
  /** The alevin counts as in still water during the silt below this flow (FLOWING in tutorial.ts is 0.6). */
  stillBelow: 0.5,
  /** The silt has to be this thick before the gap is marked. */
  siltFrom: 0.25,
  /** Above or below the gap's height by more than this (share of the gravel's height), the chip says which way. */
  heightTol: 0.18,
  /** The fork: "up a branch" is this far past the fork; the tried mark shows within `branchNear` of it. */
  branchIn: 6,
  branchNear: 12,
  /** Documentary view: how strong the edge light toward the home water is. */
  homeEdge: 0.55,
} as const;

/** The home water's mark in the lake (null unless the fish has lost it long enough). */
export function homeMark(w: World, project: Project): ThreatMarker | null {
  const at = homePoint(w);
  if (!at) return null;
  return { ...placeOnScreen(project(at.x, at.y, at.z)), label: 'home', hot: false, pull: true };
}

/** Where the home mark points: the home branch at the fork (a clear scent), or the lake's home plume once lost. */
export function homePoint(w: World): { x: number; y: number; z: number } | null {
  const v = lakeHomeView(w);
  if (v?.showPull) return v.pull;
  return forkHome(w);
}

/** Documentary view: the edge light toward the home water while it is off screen. */
export function homeEdgeCue(w: World, project: Project): { angle: number; strength: number } | null {
  const at = homePoint(w);
  if (!at) return null;
  const p = placeOnScreen(project(at.x, at.y, at.z));
  return p.off ? { angle: p.angle, strength: WAY_CUES.homeEdge } : null;
}

/** The out-of-reach mark while a river bear warns (null otherwise). */
export function escapeMark(w: World, project: Project): ThreatMarker | null {
  const e = bearEscapeView(w);
  if (!e) return null;
  // The quickest way out (return.ts escapeFrom): ahead or to one side, or, by letting go, back down with the current,
  // which needs no turn, so its mark says so instead of "turn left" (AI Wild playtest 3).
  const at = e.at;
  return { ...placeOnScreen(project(at.x, at.y, at.z)), label: e.drift ? ESCAPE_LABELS.drift : ESCAPE_LABELS.swim, hot: false, opening: true, ...(e.drift ? { kind: 'drift' as const } : {}) };
}

/** The out-of-reach mark's words. */
export const ESCAPE_LABELS = { swim: 'out of reach', drift: 'out of reach · let go, drift back' } as const;

/** The practice ledge's mark (shown while the guide's step about it is up). */
export function ledgeMark(w: World, project: Project): ThreatMarker | null {
  const f = fallsView(w);
  if (!f || f.practiced || f.passed) return null;
  const x = (f.practiceX[0] + f.practiceX[1]) / 2;
  const z = (f.practiceZ[0] + f.practiceZ[1]) / 2;
  return { ...placeOnScreen(project(x, w.arena.surfaceY - 0.5, z)), label: 'ledge · hop', hot: false, opening: true };
}

/** The hooked chip's caption and vars, or null when not hooked. */
export function hookChip(w: World): { id: string; vars: { left: number } } | null {
  const h = hookView(w);
  if (!h) return null;
  return { id: 'return.cue.hook', vars: { left: Math.max(1, h.need - h.pulls) } };
}

/** The nearest large stone's open gap during the silt: where it is, and how high, or null. */
export function siltGap(w: World): { x: number; y: number; z: number; h: number } | null {
  const a = alevinView(w);
  if (!a || a.threat !== 'silt' || a.silt.level < WAY_CUES.siltFrom || a.phase !== 'alevin') return null;
  const fish = w.body.pos;
  const gw = w.p.get('alevin.gapWidth');
  let best: { x: number; y: number; z: number; h: number } | null = null;
  let bestD = Infinity;
  for (const s of a.stones) {
    const dx = fish.x - s.x;
    const dz = fish.z - s.z;
    const d = Math.hypot(dx, dz) || 1e-6;
    // The side of the stone facing the alevin, a little out from its surface, at its gap's height.
    const out = s.r + gw * 0.4;
    const x = s.x + (dx / d) * out;
    const z = s.z + (dz / d) * out;
    const y = -1.55 + s.gap * 0.5;
    const dist = Math.hypot(x - fish.x, (s.gap - a.height) * 0.5, z - fish.z);
    if (dist < bestD) {
      bestD = dist;
      best = { x, y, z, h: s.gap };
    }
  }
  return best;
}

/** The gap's mark ("moving water") while the alevin is in still water in the silt. */
export function siltMark(w: World, project: Project): ThreatMarker | null {
  const a = alevinView(w);
  const g = siltGap(w);
  if (!a || !g || a.flowHere >= WAY_CUES.stillBelow) return null;
  return { ...placeOnScreen(project(g.x, g.y, g.z)), label: 'moving water', hot: false, opening: true };
}

/** The silt chip beside the yolk ring: still water and which way the stream is, or in moving water. */
export function siltChipId(w: World): string {
  const a = alevinView(w);
  const g = siltGap(w);
  if (!a || !g) return '';
  if (a.flowHere >= WAY_CUES.stillBelow) return 'egg.cue.stream';
  const dh = g.h - a.height;
  return dh > WAY_CUES.heightTol ? 'egg.cue.stillHigher' : dh < -WAY_CUES.heightTol ? 'egg.cue.stillLower' : 'egg.cue.still';
}

/**
 * The fork's branch already tried (AI first-timer round 2b: "This branch is not home" came twice for the same branch,
 * which looks just like the other from inside): once the fish has been up the other branch, a pale "tried · not home"
 * mark at its mouth while the fish is near the fork. Remembered per fish.
 */
export class BranchMemory {
  private fish = '';
  private tried = false;

  /** Note this frame; returns whether the wrong branch has been tried. */
  note(w: World): boolean {
    const lay = returnLayout(w);
    if (w.fish.id !== this.fish) {
      this.fish = w.fish.id;
      this.tried = false;
    }
    if (!lay) return this.tried;
    const f = w.body.pos;
    if (f.x > lay.fork + WAY_CUES.branchIn && f.x < lay.riverEnd && Math.sign(f.z - lay.homeMouth) === -lay.homeSide) this.tried = true;
    return this.tried;
  }

  /** The mark, while near the fork after the wrong branch was tried. */
  mark(w: World, project: Project): ThreatMarker | null {
    if (!this.note(w)) return null;
    const lay = returnLayout(w);
    if (!lay) return null;
    const f = w.body.pos;
    if (f.x < lay.fork - WAY_CUES.branchNear || f.x > lay.fork + WAY_CUES.branchNear || Math.abs(f.z - lay.homeMouth) > lay.riverHalf) return null;
    const x = lay.fork + WAY_CUES.branchIn;
    const z = lay.homeMouth - lay.homeSide * lay.riverHalf * 0.5;
    return { ...placeOnScreen(project(x, Math.min(-0.8, f.y), z)), label: 'tried · not home', hot: false, kind: 'sighting' };
  }
}

/** Tuning for the stuck and upstream cues (AI Wild playtest 3). */
export const STUCK = {
  /** Pushing forward at least this much (0..1 thrust)... */
  pushing: 0.5,
  /** ...while moving over the ground slower than this (u/s)... */
  speed: 0.7,
  /** ...for this long (s) is stuck. */
  after: 2,
  /** Moving faster than this (u/s) is free again at once. */
  free: 1.2,
  /** Swimming downstream in the home river (facing within this cosine of straight down) this long (s) shows "upstream". */
  downCos: -0.35,
  downAfter: 3,
  /** Facing upstream again (cosine above this) this long (s) takes it away. */
  upCos: 0.35,
  upAfter: 1,
  /** The bank: within this many units ahead of the nose (u)... */
  ahead: 1.5,
  /** ...water shallower than this (u, × the fish's size). */
  bankWater: 0.9,
  /** The upstream mark lies this far (u) up the river from the fish. */
  lead: 9,
} as const;

/**
 * Stuck and lost on the return (AI Wild playtest 3: a fish pushed its nose into a bank for 70 s, fat falling from 87%
 * to 25% with nothing on screen, the chase camera showing only the bank; another turned round below the falls with
 * no track and a faint scent, swam back out to sea and into a net). Per fish:
 * - stuck: swimming forward but not getting anywhere for `STUCK.after` s (a chip says so, and in the home river the
 *   upstream mark shows);
 * - heading down the home river for `STUCK.downAfter` s, not dropping back from a bear: the upstream mark shows;
 * - out at the coast again after having been up the home river: its mouth is marked "home river" (by coastWay.ts).
 */
export class StuckWatch {
  private fish = '';
  private stuckT = 0;
  private downT = 0;
  private upT = 0;
  private lostWay = false;
  /** Swimming on the spot (the chip). */
  stuck = false;

  step(w: World, dt: number, playing: boolean): void {
    const key = `${w.fish.id}|${w.stageIndex}`;
    if (key !== this.fish || w.stageId !== 'return' || w.challenge) {
      this.fish = key;
      this.stuckT = this.downT = this.upT = 0;
      this.lostWay = false;
      this.stuck = false;
    }
    if (w.stageId !== 'return' || w.challenge || !playing) return;
    const b = w.body;
    const ground = Math.hypot(b.vel.x, b.vel.z);
    // Getting nowhere the way it faces: held against the bank (perhaps sliding along it with the current) or wedged.
    const along = b.vel.x * Math.cos(b.yaw) + b.vel.z * Math.sin(b.yaw);
    const bankAhead = shallowAhead(w);
    // Not at the falls' face, where pressing on is the leap's business (falls.ts says why a burst did not leap).
    const atFalls = fallsView(w)?.leapPower != null;
    const nowhere = along < STUCK.speed && (bankAhead || ground < STUCK.speed);
    if (b.thrust >= STUCK.pushing && nowhere && !atFalls) this.stuckT += dt;
    else if (along > STUCK.free || b.thrust < STUCK.pushing) this.stuckT = 0;
    this.stuck = this.stuckT >= STUCK.after;
    // Heading down the home river (not letting go to drop back from a bear, which the out-of-reach mark shows).
    const lay = returnLayout(w);
    const inRiver = !!lay && b.pos.x > lay.coast && b.pos.x < lay.riverEnd && Math.abs(b.pos.z - lay.homeMouth) <= lay.riverHalf + 1;
    const c = Math.cos(b.yaw);
    const fleeing = w.live('bear').some((e) => e.state === 'warn' || e.state === 'strike');
    if (inRiver && c < STUCK.downCos && b.thrust > 0.2 && !fleeing) this.downT += dt;
    else if (c > STUCK.upCos) this.upT += dt;
    if (this.downT >= STUCK.downAfter) this.lostWay = true;
    if (this.upT >= STUCK.upAfter) {
      this.lostWay = false;
      this.downT = 0;
      this.upT = 0;
    }
    if (c <= STUCK.upCos) this.upT = 0;
  }

  /** Where "upstream" points, or null (world units). */
  point(w: World): { at: { x: number; y: number; z: number }; label: string } | null {
    const lay = returnLayout(w);
    if (!lay) return null;
    const f = w.body.pos;
    const inRiver = f.x > lay.coast && f.x < lay.riverEnd && Math.abs(f.z - lay.homeMouth) <= lay.riverHalf + 1;
    if (inRiver && (this.stuck || this.lostWay)) {
      // Up the wrong branch past the fork there is no upstream to point to: it dead-ends, and "back out and try the
      // other" is what its line says (review 12: the mark pointed on up the wrong branch while the fish backed out as
      // told, and into the dead end's wall while it was pressed against it).
      if (f.x > lay.fork && Math.sign(f.z - lay.homeMouth) !== lay.homeSide) return null;
      let x = Math.min(lay.riverEnd - 1, f.x + STUCK.lead);
      // Below the fork, up to the fork itself, not into a branch: which branch is home is the scent's to say.
      if (f.x <= lay.fork) x = Math.min(x, lay.fork);
      const z = x > lay.fork ? lay.homeMouth + lay.homeSide * lay.riverHalf * 0.5 : lay.homeMouth;
      return { at: { x, y: Math.min(-0.8, f.y), z }, label: STUCK_LABELS.upstream };
    }
    // Back out at the coast the home river's mouth is marked by coastWay.ts (homeMouthMark), one mark for both (review 12:
    // this watch and coastWay each drew a "home river" ring there).
    return null;
  }

  /** The mark (soft blue, as the track's pull), or null. */
  mark(w: World, project: Project): ThreatMarker | null {
    const u = this.point(w);
    if (!u) return null;
    return { ...placeOnScreen(project(u.at.x, u.at.y, u.at.z)), label: u.label, hot: false, pull: true, dy: u.at.y - w.body.pos.y };
  }
}

/** Water too shallow for the fish (or out of the arena) just ahead of its nose: the bank. */
function shallowAhead(w: World): boolean {
  const b = w.body;
  const a = w.arena;
  const x = b.pos.x + Math.cos(b.yaw) * STUCK.ahead;
  const z = b.pos.z + Math.sin(b.yaw) * STUCK.ahead;
  if (x < a.min.x || x > a.max.x || z < a.min.z || z > a.max.z) return true;
  if (a.walls?.some((q) => x >= q.min.x && x <= q.max.x && z >= q.min.z && z <= q.max.z)) return true;
  return a.surfaceY - a.floor(x, z) < STUCK.bankWater * Math.max(0.5, b.scale);
}

/** The stuck and upstream cues' words. */
export const STUCK_LABELS = { upstream: 'upstream' } as const;
