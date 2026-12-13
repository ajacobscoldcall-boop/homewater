/**
 * Where to go, shown on screen (AI first-timer round 2, docs/aiplay/fixes-firsttimer2.md). Pure, given the world and a
 * projection; screens/play.ts adds the marks to the threat markers and vitals.ts the chips.
 *
 * - The fork above the falls: for a clear home scent (or once the other branch has been tried), a soft blue "home" ring
 *   the fish can swim straight to without meeting the divider: up the home branch, or first round the divider's end
 *   on the home side; up the wrong branch a "back out" ring below the divider instead (return.ts forkWay).
 * - The lake's home water: once the colours are on and the fish has lost the home plume for a while (longer for an
 *   unclear scent), a soft blue "home" ring on the nearest point of the plume, or an arrow at the edge toward it
 *   (returnLake.ts lakeHomeView). In Documentary view a blue light at the edge instead, as for the magnetic track.
 * - A warning river bear: a green "out of reach" mark on the nearest spot its swipe would not reach (return.ts
 *   bearEscape), so "drop back into the pool below" is findable.
 * - A river bear that has swiped and missed (AI first-timer round 4): a green "go now · past the bear" mark past it,
 *   with a pie that empties as its rest runs out (return.ts bearGoView), so "until it swipes" has an end on screen.
 * - The practice ledge: an "ledge · hop" mark while the Field guide's step about it is up.
 * - Hooked: how many more bursts tear the hook free (return.ts hookView).
 * - Silt in the egg: the nearest stone's open gap, marked "moving water", and a chip by the yolk ring while the alevin
 *   lies in still water (eggThreats.ts gravelFlow), saying whether the stream is higher or lower.
 */
import { alevinView } from '../sim/stages/egg';
import { fallsView } from '../sim/stages/falls';
import { bearEscapeView, bearGoView, forkWay, hookView, returnLayout } from '../sim/stages/return';
import { lakeHomeView } from '../sim/stages/returnLake';
import { bankTurnSide } from './riverWay';
import { FALLS_WAY, fallsWayPoint } from './fallsWay';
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

/** The home water's mark: the fork's way home (or back out of the wrong branch), or the lake's home water once lost. */
export function homeMark(w: World, project: Project, known = false): ThreatMarker | null {
  const way = homeWay(w, known);
  if (!way) return null;
  const at = way.at;
  return { ...placeOnScreen(project(at.x, at.y, at.z)), label: way.back ? HOME_LABELS.back : HOME_LABELS.home, hot: false, pull: true };
}

/** The home marks' words (AI Wild playtest 4: up the wrong branch the HOME ring sat across the divider). */
export const HOME_LABELS = { home: 'home', back: 'back out' } as const;

/** Where the home mark points, and whether that is the way back out of the wrong branch at the fork. */
export function homeWay(w: World, known = false): { at: { x: number; y: number; z: number }; back: boolean } | null {
  const v = lakeHomeView(w);
  if (v?.showPull) return { at: v.pull, back: false };
  return forkWay(w, known);
}

/** Where the home mark points (`known`: the fork's other branch has been tried, so home is known by elimination). */
export function homePoint(w: World, known = false): { x: number; y: number; z: number } | null {
  return homeWay(w, known)?.at ?? null;
}

/** Documentary view: the edge light toward the home water while it is off screen. */
export function homeEdgeCue(w: World, project: Project, known = false): { angle: number; strength: number } | null {
  const at = homePoint(w, known);
  if (!at) return null;
  const p = placeOnScreen(project(at.x, at.y, at.z));
  return p.off ? { angle: p.angle, strength: WAY_CUES.homeEdge } : null;
}

/**
 * Documentary view: the smolt run's way on (riverWay.ts downstreamMark: down the river, or out to the open sea once ready
 * in the estuary) as a light at the edge while it is off screen (review 13: `estuary.ready` says "the way marked", and
 * Documentary view drew no mark).
 */
export function wayOnEdgeCue(at: { x: number; y: number; z: number } | null, project: Project): { angle: number; strength: number } | null {
  if (!at) return null;
  const p = placeOnScreen(project(at.x, at.y, at.z));
  return p.off ? { angle: p.angle, strength: WAY_CUES.homeEdge } : null;
}

/** The out-of-reach mark while a river bear warns (null otherwise). */
export function escapeMark(w: World, project: Project, e: ReturnType<typeof bearEscapeView> = bearEscapeView(w)): ThreatMarker | null {
  if (!e) return null;
  // The quickest way out (return.ts escapeFrom): ahead or to one side, or, by letting go, back down with the current,
  // which needs no turn, so its mark says so instead of "turn left" (AI Wild playtest 3).
  const at = e.at;
  return { ...placeOnScreen(project(at.x, at.y, at.z)), label: e.drift ? ESCAPE_LABELS.drift : ESCAPE_LABELS.swim, hot: false, opening: true, ...(e.drift ? { kind: 'drift' as const } : {}) };
}

/** The go mark while a river bear rests after a swipe that missed (null otherwise). */
export function goMark(w: World, project: Project): ThreatMarker | null {
  const g = bearGoView(w);
  if (!g) return null;
  return { ...placeOnScreen(project(g.at.x, g.at.y, g.at.z)), label: GO_LABEL, hot: false, opening: true, left: g.left, dy: g.at.y - w.body.pos.y };
}

/** The go mark's words. */
export const GO_LABEL = 'go now · past the bear';

/** The out-of-reach mark's words. */
// The drift names what to do with the keys (AI Wild playtest 5: "let go" was read as "hold S", which holds the fish
// against the current, and the bear took it).
export const ESCAPE_LABELS = { swim: 'out of reach', drift: 'out of reach · let go of every key, drift back' } as const;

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
 * which looks just like the other from inside): once the fish has been up the other branch, a pale "wrong branch ·
 * tried" mark at its mouth while the fish is near the fork (AI Wild playtest 4: "tried · not home" read as a target
 * named home). Remembered per fish; once tried, the home mark shows the other branch whatever the scent.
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
    // Not while the fish is up that branch: the "back out" mark leads out of it (AI Wild playtest 4).
    if (f.x > lay.fork && Math.sign(f.z - lay.homeMouth) === -lay.homeSide) return null;
    const x = lay.fork + WAY_CUES.branchIn;
    const z = lay.homeMouth - lay.homeSide * lay.riverHalf * 0.5;
    return { ...placeOnScreen(project(x, Math.min(-0.8, f.y), z)), label: TRIED_LABEL, hot: false, kind: 'sighting' };
  }
}

/** The tried branch's mark. */
export const TRIED_LABEL = 'wrong branch · tried';

/** Tuning for the stuck and upstream cues (AI Wild playtest 3). */
export const STUCK = {
  /** Pushing forward at least this much (0..1 thrust)... */
  pushing: 0.5,
  /** ...while moving over the ground slower than this (u/s)... */
  speed: 0.7,
  /** ...for this long (s) is stuck. */
  after: 2,
  /**
   * Still stuck this long (s) after the chip named a side: it names the other (AI first-timer round 5: the chip said
   * "turn right" for 16 screen reads in a row while turning right kept the fish against the bank or a boulder).
   */
  retry: 2.5,
  /** With a way-on mark showing, the chip's side follows the turn toward it, changing only past this much (rad). */
  sideHold: 0.3,
  /** Seconds after a bear's warning, strike or go time during which dropping back down the river says nothing. */
  bearAfter: 6,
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
  /**
   * Sooner (AI Wild playtest 4: after a bear wait or a missed leap the current had turned the fish round, and one swam
   * back down the whole river and out into the coast's nets with nothing on screen): facing downstream in the home
   * river for `turnedAfter` s, swimming or not, or carried or swimming back `driftBack` u below the furthest it had
   * reached (moving or facing downstream), also shows the upstream mark. Not in the plunge pool below the falls, whose
   * own marks say where to go (fallsWay.ts).
   */
  turnedAfter: 1.5,
  driftBack: 6,
  forkClear: 12,
  /** Heading down the home river within `mouthWarn` u of its mouth, after having been further up: a line says so. */
  mouthWarn: 18,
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
  private furthest = -Infinity;
  private turnedT = 0;
  private leaveSaid = false;
  /** stuckT when the chip's side was last chosen. */
  private sideAt = 0;
  /** Stage time a river bear last warned, struck or rested with a go time open. */
  private bearAt = -Infinity;
  /** Swimming on the spot (the chip). */
  stuck = false;
  /** Which way to turn off the bank (riverWay.ts bankTurnSide), chosen as the chip comes and held while it stays. */
  side: 1 | -1 = 1;
  /** Heading back out of the home river's mouth: true for one frame, when its line should be said. */
  leaving = false;

  /** `known`: the fork's other branch has been tried (BranchMemory), as the home mark is given it. */
  step(w: World, dt: number, playing: boolean, known = false, coast: { x: number; z: number } | null = null): void {
    const key = `${w.fish.id}|${w.stageIndex}`;
    if (key !== this.fish || w.stageId !== 'return' || w.challenge) {
      this.fish = key;
      this.stuckT = this.downT = this.upT = 0;
      this.lostWay = false;
      this.stuck = false;
      this.furthest = -Infinity;
      this.turnedT = 0;
      this.leaveSaid = false;
      this.bearAt = -Infinity;
    }
    this.leaving = false;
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
    const was = this.stuck;
    this.stuck = this.stuckT >= STUCK.after;
    // Where the upstream mark shows (point), the chip names the turn toward it (review 13: the two named opposite keys).
    // Where a way-on mark shows (the falls' mark, the fork's, or "upstream"), the chip keeps naming the turn toward it as
    // the fish turns, so the two never name opposite keys (AI Wild playtest 5: "stuck: turn right (D)" beside "upstream ·
    // turn left (A)"); it changes side only once the other turn is clearly shorter (STUCK.sideHold rad).
    const mark = this.stuck ? (stuckMarkPoint(w, known, this) ?? coast) : null;
    if (this.stuck && mark) {
      const d = turnNeeded(w, mark.x, mark.z);
      // (At both ends: nearly straight ahead, and nearly straight behind, where the shorter turn swaps sides with every
      // wobble of the heading; review 15.)
      if (!was || ((d > 0 ? 1 : -1) !== this.side && Math.abs(d) > STUCK.sideHold && Math.abs(d) < Math.PI - STUCK.sideHold)) this.side = d >= 0 ? 1 : -1;
      this.sideAt = this.stuckT;
    } else if (this.stuck && !was) {
      this.side = stuckTurnSide(w, known, coast);
      this.sideAt = this.stuckT;
    } else if (this.stuck && this.stuckT - this.sideAt >= STUCK.retry) {
      // No mark to turn toward, and the named turn has not freed it: the other way.
      this.side = this.side > 0 ? -1 : 1;
      this.sideAt = this.stuckT;
    }
    // Heading down the home river (not letting go to drop back from a bear, which the out-of-reach mark shows).
    const lay = returnLayout(w);
    const inRiver = !!lay && b.pos.x > lay.coast && b.pos.x < lay.riverEnd && Math.abs(b.pos.z - lay.homeMouth) <= lay.riverHalf + 1;
    const c = Math.cos(b.yaw);
    // A bear warning, striking, or resting after it swiped (its go time): dropping back from it, as its marks say, is on
    // purpose, and so for a few seconds after (AI Wild playtest 5: following "out of reach · let go, drift back" brought
    // "You are swimming back down the home river toward the sea").
    const bearNow = w.live('bear').some((e) => e.state === 'warn' || e.state === 'strike') || !!bearGoView(w);
    if (bearNow) this.bearAt = w.stageTime;
    const fleeing = bearNow || w.stageTime - this.bearAt < STUCK.bearAfter;
    if (inRiver && c < STUCK.downCos && b.thrust > 0.2 && !fleeing) this.downT += dt;
    else if (c > STUCK.upCos) this.upT += dt;
    if (this.downT >= STUCK.downAfter) this.lostWay = true;
    // Sooner, outside the plunge pool (whose marks say where to go): turned downstream a moment, or carried back.
    // Not in the plunge pool, nor by the fork, where the fork's marks say which way (a fish backing out of the wrong
    // branch, as its line says, is going downstream on purpose).
    const pool = inPlungePool(w) || (!!lay && b.pos.x > lay.fork - STUCK.forkClear);
    if (inRiver) this.furthest = Math.max(this.furthest, b.pos.x);
    if (inRiver && !pool && !fleeing && c < STUCK.downCos) this.turnedT += dt;
    else this.turnedT = 0;
    const carried = inRiver && !pool && !fleeing && b.pos.x < this.furthest - STUCK.driftBack && (b.vel.x < -0.3 || c < 0);
    if (this.turnedT >= STUCK.turnedAfter || carried) this.lostWay = true;
    // Heading back out of the home river's mouth after having been further up: say so once (again after turning back up).
    const nearMouth = !!lay && inRiver && b.pos.x < lay.coast + STUCK.mouthWarn && this.furthest > lay.coast + STUCK.mouthWarn + 4;
    if (nearMouth && !fleeing && (c < STUCK.downCos || b.vel.x < -1) && !this.leaveSaid) {
      this.leaveSaid = true;
      this.leaving = true;
      this.lostWay = true;
    }
    if (lay && b.pos.x > lay.coast + STUCK.mouthWarn + 4) this.leaveSaid = false;
    if (this.upT >= STUCK.upAfter) {
      this.lostWay = false;
      this.downT = 0;
      this.upT = 0;
    }
    if (c <= STUCK.upCos) this.upT = 0;
  }

  /**
   * Where "upstream" points, or null (world units). `known`: the fork's other branch has been tried (BranchMemory), as
   * the home mark is given it.
   */
  point(w: World, known = false): { at: { x: number; y: number; z: number }; label: string } | null {
    const lay = returnLayout(w);
    if (!lay) return null;
    const f = w.body.pos;
    const inRiver = f.x > lay.coast && f.x < lay.riverEnd && Math.abs(f.z - lay.homeMouth) <= lay.riverHalf + 1;
    if (inRiver && (this.stuck || this.lostWay)) {
      // One mark per place (merge of the phone, first-timer and Wild fixes of 13 Dec): in the plunge pool the falls'
      // own mark leads (fallsWay.ts), and by the fork its HOME or "back out" mark does (forkWay), so "upstream" never
      // sits on or beside them.
      if (inPlungePool(w) || forkWay(w, known)) return null;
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
  mark(w: World, project: Project, known = false): ThreatMarker | null {
    const u = this.point(w, known);
    if (!u) return null;
    return { ...placeOnScreen(project(u.at.x, u.at.y, u.at.z)), label: u.label, hot: false, pull: true, dy: u.at.y - w.body.pos.y };
  }
}

/**
 * In the plunge pool below the falls, or just below it, not yet over them: wherever the falls' own marks show
 * (fallsWay.ts, from `FALLS_WAY.below` u below the pool's foot). Review 14: from 1 u below it, so a fish carried out
 * of the pool after a miss had "upstream" and "run from here" both on screen for a second or so.
 */
function inPlungePool(w: World): boolean {
  const f = fallsView(w);
  const x = w.body.pos.x;
  return !!f && !f.passed && x > f.poolStart - FALLS_WAY.below && x < f.lipEnd;
}

/**
 * Documentary view: the edge light toward the upstream mark while it is off screen (review 14: `return.leavingHome`
 * says "home is upstream (marked)", and Documentary view draws no marks). Null when the mark would not show.
 */
export function upstreamEdgeCue(watch: StuckWatch, w: World, project: Project, known = false): { angle: number; strength: number } | null {
  const u = watch.point(w, known);
  if (!u) return null;
  const p = placeOnScreen(project(u.at.x, u.at.y, u.at.z));
  return p.off ? { angle: p.angle, strength: WAY_CUES.homeEdge } : null;
}

/**
 * Which way the stuck chip says to turn (review 13's rule with the Wild round-four marks): toward whichever way-on mark
 * shows, so the chip and the mark's own turn words name the same key. In the plunge pool the falls' mark ("run from
 * here" / "leap here": fallsWay.ts), by the fork its HOME or "back out" mark (forkWay), elsewhere in the home river the
 * upstream mark (bankTurnSide with the way on); where none shows, the side with open water. Pure.
 */
export function stuckTurnSide(w: World, known = false, coast: { x: number; z: number } | null = null): 1 | -1 {
  const lay = returnLayout(w);
  const f = w.body.pos;
  const inRiver = !!lay && f.x > lay.coast && f.x < lay.riverEnd && Math.abs(f.z - lay.homeMouth) <= lay.riverHalf + 1;
  if (inRiver) {
    const at = (inPlungePool(w) ? fallsWayPoint(w)?.at : null) ?? forkWay(w, known)?.at;
    if (at) return turnToward(w, at.x, at.z);
  } else if (coast) return turnToward(w, coast.x, coast.z); // the coast's way mark (AI Wild playtest 5: the chip named the other key)
  return bankTurnSide(w, upstreamMarked(w));
}

/** The signed turn (rad, + right) that brings the heading round toward a point. */
function turnNeeded(w: World, x: number, z: number): number {
  const b = w.body;
  const want = Math.atan2(z - b.pos.z, x - b.pos.x);
  return Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
}

/** The way-on mark a stuck fish sees: the falls' (in the plunge pool), the fork's, or the upstream mark; else null. */
function stuckMarkPoint(w: World, known: boolean, watch: StuckWatch): { x: number; z: number } | null {
  const lay = returnLayout(w);
  const f = w.body.pos;
  const inRiver = !!lay && f.x > lay.coast && f.x < lay.riverEnd && Math.abs(f.z - lay.homeMouth) <= lay.riverHalf + 1;
  if (!inRiver) return null;
  return (inPlungePool(w) ? fallsWayPoint(w)?.at : null) ?? forkWay(w, known)?.at ?? watch.point(w, known)?.at ?? null;
}

/** The turn (+1 right: the steerRight key raises the yaw; -1 left) that brings the heading round toward a point. */
function turnToward(w: World, x: number, z: number): 1 | -1 {
  const b = w.body;
  const want = Math.atan2(z - b.pos.z, x - b.pos.x);
  const d = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
  return d >= 0 ? 1 : -1;
}

/**
 * Whether a stuck fish here gets the upstream mark (StuckWatch.point): in the home river, not up its wrong branch, and
 * not in the plunge pool, where the falls' mark leads (stuckTurnSide asks the fork's mark first).
 */
function upstreamMarked(w: World): boolean {
  const lay = returnLayout(w);
  if (!lay || inPlungePool(w)) return false;
  const f = w.body.pos;
  const inRiver = f.x > lay.coast && f.x < lay.riverEnd && Math.abs(f.z - lay.homeMouth) <= lay.riverHalf + 1;
  return inRiver && !(f.x > lay.fork && Math.sign(f.z - lay.homeMouth) !== lay.homeSide);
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
