/**
 * Which way, and whether it can help to dive, on the smolt run and in the lake (AI first-timer, round three;
 * docs/aiplay/fixes-firsttimer3.md). Read from the sim through public helpers only; pure but for `SmoltWayWatch`,
 * which remembers a few seconds of the fish's way.
 *
 * - The smolt run: a "downstream" mark on the channel ahead while the fish has turned upstream, slipped back or made no
 *   way for a while (a smolt pressed against a bank went nowhere for 140 s, and when it turned free could not tell
 *   which way the sea was), and "against the bank" while it pushes into one.
 * - The smolt run's bird chip, as the lake's merganser chip: deep enough, dive, or too shallow here (out to the deep
 *   water mark first), over the main channel's shallow edges where diving only noses the fish into the bed.
 * - The lake: "in the weeds: hidden" while a Dolly Varden hunts and the fry has reached the weeds (the only sign it had
 *   arrived was its ring going away).
 */
import { fryView } from '../sim/stages/fry';
import { smoltBirdCover, smoltSection, smoltView } from '../sim/stages/smolt';
import type { World } from '../sim/world';
import { tooShallowToDive, type ActiveThreat } from '../render/threats';

export const RIVER_WAY = {
  /** Seconds heading upstream (swimming) before the downstream mark shows. */
  upstreamAfter: 1.5,
  /** A heading counts as upstream below this cosine (x is downstream on the smolt run). */
  upstreamCos: -0.35,
  /** Seconds swimming with less than `stallGain` u of way downstream over `stallWindow` s before it shows. */
  stallWindow: 3,
  stallGain: 1,
  /** u back up the river from the farthest point reached before it shows. */
  backAfter: 6,
  /** It goes once the fish has faced downstream (this cosine) for `clearAfter` s and is within `backClear` u of its farthest point. */
  clearCos: 0.6,
  clearAfter: 1,
  backClear: 3,
  /** The mark sits this far down the channel from the fish (u). */
  ahead: 14,
  /** Land within this many u ahead of the fish's nose, pushed into for `bankAfter` s while swimming, is "against the bank". */
  bankProbe: 0.9,
  bankAfter: 0.8,
  /** The lake: a Dolly Varden this close (u) to a fry in the weeds keeps "in the weeds: hidden" up. */
  charNear: 10,
} as const;

/** The smolt run's way: the downstream mark (or null) and whether the fish is pushing into a bank. */
export interface SmoltWay {
  downstream: ActiveThreat | null;
  bank: boolean;
}

export class SmoltWayWatch {
  private key = '';
  private best = -Infinity;
  private upstreamFor = 0;
  private trail: { t: number; x: number }[] = [];
  private shown = false;
  private clearFor = 0;
  private bankFor = 0;
  private lastTime = 0;

  /** Call once a frame while the stage is played (`dt` 0 while paused). */
  step(w: World, dt: number): SmoltWay {
    const none: SmoltWay = { downstream: null, bank: false };
    if (w.stageId !== 'smolt' || w.status !== 'playing') return none;
    const key = `${w.fish.id}|${w.stageIndex}`;
    // A new fish or stage, or the stage begun again (its clock went back: a playtest jump).
    if (key !== this.key || w.stageTime < this.lastTime) {
      this.key = key;
      this.best = -Infinity;
      this.upstreamFor = 0;
      this.trail = [];
      this.shown = false;
      this.clearFor = 0;
      this.bankFor = 0;
    }
    this.lastTime = w.stageTime;
    const b = w.body;
    const fish = b.pos;
    this.best = Math.max(this.best, fish.x);
    const cos = Math.cos(b.yaw);
    const swimming = b.thrust > 0.2;
    this.upstreamFor = swimming && cos < RIVER_WAY.upstreamCos ? this.upstreamFor + dt : cos > 0 ? 0 : this.upstreamFor;
    this.trail.push({ t: w.stageTime, x: fish.x });
    while (this.trail.length > 2 && this.trail[0]!.t < w.stageTime - RIVER_WAY.stallWindow) this.trail.shift();
    const first = this.trail[0]!;
    const stalled = swimming && w.stageTime - first.t >= RIVER_WAY.stallWindow - 0.05 && fish.x - first.x < RIVER_WAY.stallGain;
    const back = this.best - fish.x;
    // In the estuary the fish holds on purpose, waiting for its salt ring: no nagging there.
    const estuary = smoltSection(w) === 'estuary';
    if (!estuary && (this.upstreamFor >= RIVER_WAY.upstreamAfter || stalled || back >= RIVER_WAY.backAfter)) {
      this.shown = true;
      this.clearFor = 0;
    } else if (this.shown) {
      this.clearFor = cos > RIVER_WAY.clearCos && back < RIVER_WAY.backClear && !stalled ? this.clearFor + dt : 0;
      if (this.clearFor >= RIVER_WAY.clearAfter || estuary) this.shown = false;
    }
    // Pushing into a bank: shallow ground just ahead of the nose.
    const r = 0.3 * b.scale;
    const ax = fish.x + Math.cos(b.yaw) * RIVER_WAY.bankProbe;
    const az = fish.z + Math.sin(b.yaw) * RIVER_WAY.bankProbe;
    const a = w.arena;
    const land = az < a.min.z + r || az > a.max.z - r || a.floor(ax, az) + r > a.surfaceY - r;
    this.bankFor = swimming && land ? this.bankFor + dt : 0;
    return { downstream: this.shown ? downstreamMark(w) : null, bank: this.bankFor >= RIVER_WAY.bankAfter };
  }
}

/** The "downstream" mark: down the channel the fish is in, at its depth. */
export function downstreamMark(w: World): ActiveThreat {
  const fish = w.body.pos;
  const x = Math.min(w.arena.max.x - 1, fish.x + RIVER_WAY.ahead);
  const c = smoltView(w)?.channel;
  const side = !!c && c.at === 'side' && x > c.x0 && x < c.x1;
  const z = side ? c!.sideZ(x) : 0;
  const at = { x, y: Math.max(w.arena.floor(x, z) + 0.6, Math.min(w.arena.surfaceY - 0.4, fish.y)), z };
  return { id: -12, kind: 'downstream', marker: at, at, label: 'downstream · to the sea', hot: false, opening: true };
}

/**
 * The smolt run's bird chip while a bird's shadow warns (null otherwise, and under cover): below its reach, within it
 * where diving gets clear, or over water too shallow to get clear (out to the deep water mark first).
 */
export function smoltBirdChip(w: World): { id: string; calm: boolean } | null {
  if (w.stageId !== 'smolt' || !w.live('birdShadow').some((s) => s.state === 'warn')) return null;
  if (smoltView(w)?.section === 'estuary' || smoltBirdCover(w, w.body.pos)) return null;
  if (w.arena.surfaceY - w.body.pos.y >= w.p.get('smolt.birdReachDepth')) return { id: 'smolt.cue.deep', calm: true };
  return tooShallowToDive(w) ? { id: 'smolt.cue.shallow', calm: false } : { id: 'smolt.cue.dive', calm: false };
}

/**
 * The lake: "in the weeds: hidden" while the fry is in the weeds and a Dolly Varden is hunting it or still close by
 * (a char that loses a fry in the weeds turns back at once, so "while it chases" would show for a frame).
 */
export function fryCoverChip(w: World): { id: string; calm: boolean } | null {
  const v = fryView(w);
  if (!v || !v.inWeeds || (v.phase !== 'lesson' && v.phase !== 'summer' && v.phase !== 'second')) return null;
  const fish = w.body.pos;
  const near = w.live('trout').some((t) => t.state === 'warn' || t.state === 'chase' || Math.hypot(t.pos.x - fish.x, t.pos.y - fish.y, t.pos.z - fish.z) < RIVER_WAY.charNear);
  return near ? { id: 'fry.cue.hidden', calm: true } : null;
}
