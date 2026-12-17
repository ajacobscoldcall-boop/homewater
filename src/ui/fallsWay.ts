/**
 * The plunge pool below the falls, read from the screen. Two playtests met here and are merged into one mark:
 *
 * - AI Wild playtest 4: four tries at the falls cost one fish 21% of its fat; the leap ring showed only once the fish
 *   was already in its run-up, so it could not be used to line up, and after a miss the fish was turned round in the
 *   white water with nothing to say where to go. In the pool, before the falls are passed: a "leap here" mark on the
 *   launch spot (the standing wave in front of the low step, where a run-up leaps best: falls.ts leapParts), and while
 *   the fish is up in the pool and not already running (a miss drops it there) or still below it, a "run from here"
 *   mark at the foot of the pool first.
 * - AI phone playtest 4: on a phone held sideways the white water sat under Rise, Dive and Burst, or behind the camera
 *   with the fish facing back down the river, and turning to face it took eight tries. When the launch spot is off
 *   screen, behind the camera or under a control or HUD box, its mark names the falls ("falls · leap"), as an edge
 *   arrow that MarkWords gives its turn words, or moved off the box by the marker layout.
 *
 * - Owner, 13 Dec (item 926): once the misses have opened the side channel along the other bank
 *   (`return.fallsSideAfter`), the marks pointed only at the leap. From then on the mark is "side channel · swim up":
 *   at the channel's way in from the pool, then up it to the top once the fish is in its lane. The leap marks stay only
 *   while the fish is on its run (bursting upstream, or still heading at "leap here" from the foot), so a player who
 *   chooses another leap still sees where to leap; anyone else (and a fish still below the pool) is shown the sure way
 *   past.
 *
 * One mark at a time, never two on the same spot. None while a river bear warns or strikes (then the out-of-reach
 * mark, or the leap ring's "bear: wait for its swipe", says what to do), in the air, or once over. Pure.
 */
import { fallsView, isLipBear } from '../sim/stages/falls';
import { openWay, returnLayout } from '../sim/stages/return';
import type { World } from '../sim/world';
import type { ThreatMarker } from './hudView';
import { placeOnScreen } from './vitals';

type Project = (x: number, y: number, z: number) => { x: number; y: number; behind: boolean };

export const FALLS_WAY = {
  /** The marks show from this far below the pool's foot (u) up to the face. */
  below: 4,
  /** The run's start lies this far into the pool from its foot (u), and the fish has reached it within `reach` u. */
  runIn: 1,
  reach: 1.8,
  /** Both marks lie this far under the surface (u): a leap starts near it (return.leapDepth). */
  depth: 1,
  /** Moving upstream faster than this (u/s) counts as a run-up under way: the mark stays on the launch spot. */
  running: 4,
  /**
   * Once "leap here" has shown at the foot, it stays while the fish keeps heading upstream (cos of its heading above
   * `keepCos`, not carried back faster than `keepBack` u/s), at any speed (review 14: a fish that swam at the ring
   * rather than bursting was told "run from here" after about 2 u, turned back, and the two marks took turns).
   */
  keepCos: 0.5,
  keepBack: -0.5,
  /**
   * A mark, once shown, keeps its words and place at least this long (s of game time) before another takes its place
   * (AI first-timer round 5: "run from here", "leap here" and "falls · leap" changed from one screen read to the next, too
   * fast to follow). A bear's warning, a leap or getting over still take it away at once.
   */
  hold: 1.6,
  /**
   * The side channel (once open): its way-in mark lies `sideIn` u below the channel's first step, in the middle of its
   * lane; within `sideReach` u of it, or anywhere in the lane from `sideLane` u below that step, the mark moves to
   * `sideTop` u above the falls' lip, up the channel.
   */
  sideIn: 0.5,
  sideReach: 1.5,
  sideLane: 2,
  sideTop: 1.5,
} as const;

/**
 * The marks' words: in the pool, and the launch spot's while it can't be seen as it is (off screen, behind the camera
 * or under a control or HUD box; the phone's "falls" mark).
 */
export const FALLS_LABELS = { leap: 'leap here', run: 'run from here', unseen: 'falls · leap', side: 'side channel · swim up' } as const;

export interface FallsPoint {
  at: { x: number; y: number; z: number };
  label: string;
}

/**
 * Where to go in the plunge pool now, or null. `onRun`: "leap here" was shown from the foot and the fish set off
 * toward it (FallsWay keeps this), so it counts as running while it keeps heading upstream.
 */
export function fallsWayPoint(w: World, onRun = false): FallsPoint | null {
  const f = fallsView(w);
  const lay = returnLayout(w);
  if (!f || !lay || f.passed || f.leapT !== null || w.status !== 'playing') return null;
  // Not while a river bear warns or strikes: then the out-of-reach mark, or the leap ring's "bear: wait for its swipe", says what to do.
  if (w.live('bear').some((e) => (e.state === 'warn' || e.state === 'strike') && (isLipBear(e) || Math.abs(e.pos.x - w.body.pos.x) < 20))) return null;
  const b = w.body;
  const lane = f.sideOpen && inSideLane(w, f);
  if (b.pos.x < f.poolStart - FALLS_WAY.below || b.pos.x > (lane ? f.lipEnd : f.face) || Math.abs(b.pos.z - lay.homeMouth) > lay.riverHalf) return null;
  const y = w.arena.surfaceY - FALLS_WAY.depth;
  const runX = f.poolStart + FALLS_WAY.runIn;
  // Away from the foot of the pool and not running (after a miss the falling water drops the fish up in the pool, or
  // the current carries it below): to the foot first; a run from mid-pool is too short to leap ("too slow", "too close").
  const running = b.vel.x > FALLS_WAY.running || (onRun && Math.cos(b.yaw) > FALLS_WAY.keepCos && b.vel.x > FALLS_WAY.keepBack);
  // The side channel, once open: its way in, then up it (owner, 13 Dec). The leap marks only while on a run in the
  // pool itself (a fish swimming fast back up the rapids is not yet running at the falls).
  if (f.sideOpen && (lane || !running || b.pos.x < f.poolStart)) {
    const sz = (f.chute[0] + f.chute[1]) / 2;
    const inX = f.chuteX[0] - FALLS_WAY.sideIn;
    const up = lane || Math.hypot(b.pos.x - inX, b.pos.z - sz) < FALLS_WAY.sideReach;
    return { at: { x: up ? f.lipEnd + FALLS_WAY.sideTop : inX, y, z: sz }, label: FALLS_LABELS.side };
  }
  if (Math.abs(b.pos.x - runX) > FALLS_WAY.reach && !running) {
    // Below the pool, only where the way to the foot is open water (AI Wild playtest 8: from the bank by the practice
    // ledge "run from here" led into the bank; there the upstream mark, rock to rock, leads instead).
    if (b.pos.x < f.poolStart && !openWay(w, b.pos, runX, f.notchZ)) return null;
    return { at: { x: runX, y, z: f.notchZ }, label: FALLS_LABELS.run };
  }
  return { at: { x: f.waveX, y, z: f.notchZ }, label: FALLS_LABELS.leap };
}

/** In the side channel's lane: along its bank, from `FALLS_WAY.sideLane` u below its first step. Pure. */
export function inSideLane(w: World, f = fallsView(w)): boolean {
  if (!f) return false;
  const b = w.body.pos;
  return b.x > f.chuteX[0] - FALLS_WAY.sideLane && b.z >= f.chute[0] && b.z <= f.chute[1];
}

/**
 * The one falls mark, or null. `covered` says whether a point on screen (shares of the window) lies under a control or
 * HUD box; the launch spot there, off screen or behind the camera reads "falls · leap" (pointing to it) instead of
 * "leap here", so the player turns to the falls rather than looking for a ring that can't be seen.
 */
export function fallsMark(w: World, project: Project, covered: (x: number, y: number) => boolean = () => false, u: FallsPoint | null = fallsWayPoint(w)): ThreatMarker | null {
  if (!u) return null;
  const place = placeOnScreen(project(u.at.x, u.at.y, u.at.z));
  const unseen = place.off || covered(place.x, place.y);
  const label = u.label === FALLS_LABELS.leap && unseen ? FALLS_LABELS.unseen : u.label;
  return { ...place, label, hot: false, opening: true, dy: u.at.y - w.body.pos.y };
}

/**
 * The same, as the play HUD and the Wild tests hold it, remembering a run begun from the foot (review 14): "leap here"
 * stays on the launch spot while the fish keeps heading upstream toward it, whether it bursts or swims.
 */
export class FallsWay {
  private fish = '';
  private onRun = false;
  /** The mark on screen: its words, where it points and since when (game time), held FALLS_WAY.hold s (round 5). */
  private held: { label: string; at: FallsPoint['at']; since: number } | null = null;

  point(w: World): FallsPoint | null {
    if (w.fish.id !== this.fish) ((this.fish = w.fish.id), (this.onRun = false), (this.held = null));
    const u = fallsWayPoint(w, this.onRun);
    this.onRun = u?.label === FALLS_LABELS.leap;
    return u;
  }

  mark(w: World, project: Project, covered?: (x: number, y: number) => boolean): ThreatMarker | null {
    const u = this.point(w);
    const m = fallsMark(w, project, covered, u);
    if (!m || !u) {
      this.held = null;
      return null;
    }
    const h = this.held;
    // Except when the fish has done what the held mark said and it now lies behind it (review 15: reaching the foot's
    // "run from here" and setting off at once, the held ring stayed there behind the fish, as an edge arrow saying to
    // turn round, until 1.6 s had passed; the next step, "leap here", shows at once).
    // The same when a fish shown the side channel sets off on a run at the falls instead (owner, 13 Dec): "leap here"
    // shows at once.
    const done =
      !!h &&
      u.label === FALLS_LABELS.leap &&
      ((h.label === FALLS_LABELS.run && (h.at.x - w.body.pos.x) * Math.cos(w.body.yaw) + (h.at.z - w.body.pos.z) * Math.sin(w.body.yaw) < 0) || h.label === FALLS_LABELS.side);
    if (h && h.label !== m.label && !done && w.time - h.since < FALLS_WAY.hold) {
      // Another mark would take its place too soon to read: the one on screen stays where it was, with its words.
      return { ...placeOnScreen(project(h.at.x, h.at.y, h.at.z)), label: h.label, hot: false, opening: true, dy: h.at.y - w.body.pos.y };
    }
    if (!h || h.label !== m.label) this.held = { label: m.label, at: u.at, since: w.time };
    else h.at = u.at;
    return m;
  }

  /** The mark shown last: its words and the point it marks (spoken directions, review 15), or null. */
  shown(): { label: string; at: FallsPoint['at'] } | null {
    return this.held ? { label: this.held.label, at: this.held.at } : null;
  }

  /** The words of the mark shown last (for the Field guide's step and tests), or null. */
  label(): string | null {
    return this.held?.label ?? null;
  }
}
