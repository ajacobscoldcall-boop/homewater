/**
 * The coast, once the fish has been up the home river and come back out (AI first-timer, round three: a fish told
 * "This is the river" left it, was told "this doesn't feel like the right mouth", and burned 100 -> 38% of its fat
 * along the coast and up a wrong river with nothing showing which mouth was home). A "home river" mark on the home
 * mouth while the fish is out at sea or up a wrong river below the fork. Read from the sim through public helpers.
 */
import { scentLevel, worldClarity } from '../sim/imprint';
import { returnLayout, returnUpstream } from '../sim/stages/return';
import type { World } from '../sim/world';
import type { ThreatMarker } from './hudView';
import { placeOnScreen } from './vitals';
import { WAY_CUES } from './wayCues';

type Project = (x: number, y: number, z: number) => { x: number; y: number; behind: boolean };

/** The mark sits this far up the home river from the coastline (u). */
export const HOME_MOUTH_IN = 4;

/** Where the home river's mouth mark goes, or null (not yet been up it, or in it now). */
export function homeMouthPoint(w: World): { x: number; y: number; z: number } | null {
  const lay = returnLayout(w);
  if (!lay || returnUpstream(w) <= 0) return null;
  const fish = w.body.pos;
  const out = fish.x < lay.coast || (fish.x < lay.fork && Math.abs(fish.z - lay.homeMouth) > lay.riverHalf + 1);
  if (!out) return null;
  const x = lay.coast + HOME_MOUTH_IN;
  const y = Math.max(w.arena.floor(x, lay.homeMouth) + 0.8, Math.min(w.arena.surfaceY - 0.6, fish.y));
  return { x, y, z: lay.homeMouth };
}

/** The "home river" mark (a place to go), or null. */
export function homeMouthMark(w: World, project: Project): ThreatMarker | null {
  const at = homeMouthPoint(w);
  if (!at) return null;
  return { ...placeOnScreen(project(at.x, at.y, at.z)), label: 'home river', hot: false, opening: true };
}

/**
 * Documentary view: the edge light toward the home river's mouth while it is off screen (review 12: "Turn back along the
 * shore to its mouth (marked)" came with no mark in Documentary view, where marks give way to edge light).
 */
export function homeMouthEdgeCue(w: World, project: Project): { angle: number; strength: number } | null {
  const at = homeMouthPoint(w);
  if (!at) return null;
  const p = placeOnScreen(project(at.x, at.y, at.z));
  return p.off ? { angle: p.angle, strength: WAY_CUES.homeEdge } : null;
}

/**
 * Lost among the river mouths (AI Wild playtest 5: past the nets a stray adult turned off the magnetic track and spent
 * about 120 turns at wrong mouths with, for long stretches, no mark on screen, until a "home river" mark came once it
 * had been up the home river). The track's pull is shown only out at sea (return.ts trackView, to `coast - 2`), so
 * past that a fish that has not found its river had nothing to steer by but the scent, which for a faint sense of home
 * smells of every river alike. After `COAST_WAY.after` s among the mouths (by the scent's clarity: soonest for a stray
 * or a faint scent) the home river's mouth is marked, as it is once the fish has been up it; up a wrong river, its way
 * back out first.
 */
export const COAST_WAY = {
  /** Seconds among the mouths before the mark shows, by the coast's words for the scent (stray adults read as faint). */
  after: { weak: 3, fair: 8, strong: 15 },
  /** Up a wrong river, the "back out" mark sits this far out to sea from the coastline, in line with the fish (u). */
  backOut: 3,
  /**
   * Off to the side of the home mouth (further than `inBand` of its half-width), the mark sits `offshore` u out from
   * the coastline in front of it, so the way to it runs along the shore and not into the bank between the mouths.
   */
  offshore: 3,
  inBand: 0.6,
  /** Once shown, the mark stays while the fish is this close out from the coastline in front of the home mouth (u). */
  front: 6,
  /**
   * Nosed into the coastline's bank (wayCues.ts StuckWatch.bank; AI first-timer 9, T610: the whole screen bank and no
   * mark of any kind, the track's pull gone 2 u short of the coastline): beside the home mouth (within `pressBand` u of
   * its banks) the "home river" mark shows at once; elsewhere among the mouths the time to the mark runs `pressRate` ×
   * as fast while it presses.
   */
  pressBand: 3,
  pressRate: 3,
} as const;

/** The coast's way marks' words. */
export const COAST_LABELS = { home: 'home river', back: 'back out' } as const;

export interface CoastWayMark {
  at: { x: number; y: number; z: number };
  /** The way back out of a wrong river (else the home river's mouth). */
  back: boolean;
  /** Shown for the first time for this fish in this stage (for its caption, said once). */
  fresh: boolean;
  /** Shown because the fish has been lost among the mouths (not because it came back out of the home river). */
  lost: boolean;
}

/** Among the river mouths and not in the home river: past where the track is shown, below the fork. Pure. */
export function amongMouths(w: World): boolean {
  const lay = returnLayout(w);
  if (!lay) return false;
  const f = w.body.pos;
  if (f.x < lay.coast - 2 || f.x > lay.fork) return false;
  return Math.abs(f.z - lay.homeMouth) > lay.riverHalf;
}

/** Up a wrong river (its channel past the coastline). Pure. */
export function inWrongRiver(w: World): boolean {
  const lay = returnLayout(w);
  if (!lay) return false;
  const f = w.body.pos;
  return f.x > lay.coast + 2 && f.x < lay.fork && Math.abs(f.z - lay.homeMouth) > lay.riverHalf + 1;
}

/** Seconds among the mouths before the mark shows for this fish (COAST_WAY.after). */
export function coastLostAfter(w: World): number {
  const level = w.strayAdult ? 'weak' : scentLevel(w.p, worldClarity(w));
  return COAST_WAY.after[level];
}

/**
 * The coast's way mark: the home river's mouth once the fish has been up it and come back out (homeMouthPoint), and
 * now also once it has been lost among the mouths for a while (COAST_WAY), the way out of a wrong river first. Call
 * once a frame (`dt` 0 while paused).
 */
export class CoastWay {
  private key = '';
  private lost = 0;
  private lastTime = 0;
  private said = false;

  /** `pressing`: the fish is nosed into a bank (wayCues.ts StuckWatch.bank), as last seen. */
  step(w: World, dt: number, pressing = false): CoastWayMark | null {
    const lay = returnLayout(w);
    if (!lay || w.status !== 'playing') return null;
    const key = `${w.fish.id}|${w.stageIndex}`;
    // A new fish or stage, or the stage begun again (its clock went back: a playtest jump, a sibling).
    if (key !== this.key || w.stageTime < this.lastTime) {
      this.key = key;
      this.lost = 0;
      this.said = false;
    }
    this.lastTime = w.stageTime;
    const out = homeMouthPoint(w);
    if (out) return this.show({ at: this.approach(w, out), back: false, lost: false });
    if (returnUpstream(w) > 0) return null;
    const f = w.body.pos;
    const among = amongMouths(w);
    // Once shown, it stays while the fish is in front of the home mouth, until it is in (the mark then points in).
    const front = f.x >= lay.coast - COAST_WAY.front && Math.abs(f.z - lay.homeMouth) <= lay.riverHalf;
    if (among) this.lost += pressing ? dt * COAST_WAY.pressRate : dt;
    // Pressed into the bank beside the home mouth, out at the coast (not up a river's channel).
    const atMouth = pressing && f.x < lay.coast + 1 && f.x >= lay.coast - COAST_WAY.front && Math.abs(f.z - lay.homeMouth) <= lay.riverHalf + COAST_WAY.pressBand;
    if (atMouth) this.lost = Math.max(this.lost, coastLostAfter(w));
    if (this.lost < coastLostAfter(w) || !(among || front)) return null;
    if (inWrongRiver(w)) {
      const x = lay.coast - COAST_WAY.backOut;
      const y = Math.max(w.arena.floor(x, f.z) + 0.8, Math.min(w.arena.surfaceY - 0.6, f.y));
      return this.show({ at: { x, y, z: f.z }, back: true, lost: true });
    }
    const x = lay.coast + HOME_MOUTH_IN;
    const y = Math.max(w.arena.floor(x, lay.homeMouth) + 0.8, Math.min(w.arena.surfaceY - 0.6, f.y));
    return this.show({ at: this.approach(w, { x, y, z: lay.homeMouth }), back: false, lost: true });
  }

  /**
   * The mouth is reached from the sea: while the fish is off to the side of it, the mark sits out from the coastline in
   * front of the mouth (`COAST_WAY.offshore`), so steering at it runs along the shore, not into the bank between the
   * mouths (a fish at a wrong mouth steering straight for the home mouth's point wedged in that river's corner).
   */
  private approach(w: World, mouth: { x: number; y: number; z: number }): { x: number; y: number; z: number } {
    const lay = returnLayout(w)!;
    const f = w.body.pos;
    if (f.x > lay.coast + 1 || Math.abs(f.z - lay.homeMouth) < lay.riverHalf * COAST_WAY.inBand) return mouth;
    const x = lay.coast - COAST_WAY.offshore;
    return { x, y: Math.max(w.arena.floor(x, mouth.z) + 0.8, Math.min(w.arena.surfaceY - 0.6, f.y)), z: mouth.z };
  }

  private show(m: { at: { x: number; y: number; z: number }; back: boolean; lost: boolean }): CoastWayMark {
    const fresh = m.lost && !this.said;
    if (fresh) this.said = true;
    return { ...m, fresh };
  }
}

/** The coast's way mark on screen (a place to go). */
export function coastWayMark(m: CoastWayMark | null, project: Project): ThreatMarker | null {
  if (!m) return null;
  return { ...placeOnScreen(project(m.at.x, m.at.y, m.at.z)), label: m.back ? COAST_LABELS.back : COAST_LABELS.home, hot: false, opening: true };
}

/** Documentary view: the edge light toward the coast's way mark while it is off screen. */
export function coastWayEdgeCue(m: CoastWayMark | null, project: Project): { angle: number; strength: number } | null {
  if (!m) return null;
  const p = placeOnScreen(project(m.at.x, m.at.y, m.at.z));
  return p.off ? { angle: p.angle, strength: WAY_CUES.homeEdge } : null;
}
