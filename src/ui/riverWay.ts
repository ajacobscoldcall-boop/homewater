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
import { seasonPassHeldByBear } from '../sim/stages/spawn/seasonPass';
import type { World } from '../sim/world';
import { fryCharWay, tooShallowToDive, type ActiveThreat } from '../render/threats';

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
  /**
   * Facing back up the river (the heading's cosine below `turnCos`), the way-on mark is not put straight downstream,
   * behind the fish, but `turnAngle` rad off its heading on the side of the shorter turn, `turnAhead` u out (less where
   * the water ends sooner), so it shows at one edge and says one way to turn until the fish faces down the river again
   * (above `turnBackCos`); the side is chosen as it turns away and held (AI first-timer round 5: leaving the estuary the
   * "to the open sea" arrow, behind the fish, read "behind · turn right" and "turn left" by turns, eight times in 5 s).
   */
  turnCos: -0.1,
  turnBackCos: 0.3,
  turnAngle: 1.75,
  turnAhead: 8,
} as const;

/** The smolt run's way: the downstream mark (or null) and whether the fish is pushing into a bank. */
export interface SmoltWay {
  downstream: ActiveThreat | null;
  bank: boolean;
  /** Which way to turn off the bank (bankTurnSide), held while the fish stays against it. */
  bankSide: 1 | -1;
}

export class SmoltWayWatch {
  private key = '';
  private best = -Infinity;
  private upstreamFor = 0;
  private trail: { t: number; x: number }[] = [];
  private shown = false;
  private clearFor = 0;
  private bankFor = 0;
  private bankSide: 1 | -1 = 1;
  private lastTime = 0;
  /** Facing back up the river: the side the way-on mark is put to (held while it stays turned round), or 0. */
  private turnSide: -1 | 0 | 1 = 0;

  /** Call once a frame while the stage is played (`dt` 0 while paused). */
  step(w: World, dt: number): SmoltWay {
    const none: SmoltWay = { downstream: null, bank: false, bankSide: 1 };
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
      this.turnSide = 0;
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
    const was = this.bankFor >= RIVER_WAY.bankAfter;
    this.bankFor = swimming && land ? this.bankFor + dt : 0;
    const bank = this.bankFor >= RIVER_WAY.bankAfter;
    // The side is chosen as the chip comes and held while it stays, so it doesn't flip as the fish slides along.
    if (bank && !was) this.bankSide = bankTurnSide(w, true);
    // Nose-on to a bank the screen shows only the bank: the way on is marked as well (AI first-timer round 4). In the
    // estuary, too, once the salt ring has filled: the way out to the open sea (it had waited for the fish to wander
    // back into fresh water).
    const v = smoltView(w);
    // Not while gulls are over the fish: their mark says dive (AI Wild playtest 5: "to the open sea" beside two gull marks).
    const seaward = estuary && !!v && v.ready >= v.readyDone && !w.live('birdShadow').length;
    // Turned back up the river: the shorter turn round (sin of the heading > 0 is facing to the right of downstream, so
    // the left key brings it back), held until it faces down the river again.
    if (cos > RIVER_WAY.turnBackCos) this.turnSide = 0;
    else if (cos < RIVER_WAY.turnCos && this.turnSide === 0) this.turnSide = Math.sin(b.yaw) > 0 ? -1 : 1;
    // (A merganser coming at this fish had brought this mark too, AI Wild playtest 7; but bursting at "downstream · to the
    // sea" took the fish straight into the bird, AI Wild playtest 8, T270-272. Its own green "past it · burst" mark beside
    // the bird is the way now: threats.ts mergPass.)
    return { downstream: this.shown || bank || seaward ? downstreamMark(w, seaward || estuary, this.turnSide) : null, bank, bankSide: this.bankSide };
  }
}

/**
 * Which way to turn away from a bank the fish is pressed against (AI first-timer round 4: "turn away from it" said
 * neither left nor right, and nose-on to a bank the screen showed only the bank), +1 right (the steerRight key raises
 * the yaw), -1 left. Where the screen marks the way on (`wayOn`: the smolt run's downstream mark, the home river's
 * upstream mark), the turn toward it (+x: downstream on the smolt run, upstream on the return) while the river goes on
 * that way, so the chip and the mark's own turn words name the same key (review 13: nosed into a bank facing a little
 * back the way it came, the chip named the turn back up the smolt river and the downstream mark beside it the other
 * key). Otherwise, and where the river ends that way, the side with more open water within a few lengths; nearly even,
 * the turn toward +x. Pure.
 */
export function bankTurnSide(w: World, wayOn = false): 1 | -1 {
  const b = w.body;
  const len = Math.max(0.6, b.scale);
  const onWay: 1 | -1 = Math.cos(b.yaw + 1) >= Math.cos(b.yaw - 1) ? 1 : -1;
  if (wayOn && BANK_TURN.reach.some((d) => waterDepth(w, b.pos.x + d * len, b.pos.z) > 0)) return onWay;
  let right = 0;
  let left = 0;
  for (const a of BANK_TURN.angles) {
    for (const d of BANK_TURN.reach) {
      right += waterDepth(w, b.pos.x + Math.cos(b.yaw + a) * d * len, b.pos.z + Math.sin(b.yaw + a) * d * len);
      left += waterDepth(w, b.pos.x + Math.cos(b.yaw - a) * d * len, b.pos.z + Math.sin(b.yaw - a) * d * len);
    }
  }
  const total = right + left;
  if (total > 0 && Math.abs(right - left) > BANK_TURN.even * total) return right > left ? 1 : -1;
  return onWay;
}

/** bankTurnSide's probes: angles off the heading (rad) and distances (× the fish's length, at least 0.6 u). */
export const BANK_TURN = { angles: [0.6, 1.1, 1.6], reach: [1.2, 2.5, 4], even: 0.15 } as const;

/** Water depth at a point (0 on land, in a wall or out of the arena). */
function waterDepth(w: World, x: number, z: number): number {
  const a = w.arena;
  if (x < a.min.x || x > a.max.x || z < a.min.z || z > a.max.z) return 0;
  if (a.walls?.some((q) => x >= q.min.x && x <= q.max.x && z >= q.min.z && z <= q.max.z)) return 0;
  return Math.max(0, a.surfaceY - a.floor(x, z));
}

/** The bank chip's caption: which way to turn. */
export const bankChipId = (side: 1 | -1, stuck: boolean): string => (stuck ? (side > 0 ? 'return.cue.stuckRight' : 'return.cue.stuckLeft') : side > 0 ? 'smolt.cue.bankRight' : 'smolt.cue.bankLeft');

/**
 * The "downstream" mark: down the channel the fish is in, at its depth. `turn` (SmoltWayWatch): the fish faces back up
 * the river, so the mark is put off its heading on that side (-1 left, +1 right), where the turn round begins.
 */
export function downstreamMark(w: World, sea = false, turn: -1 | 0 | 1 = 0): ActiveThreat {
  const fish = w.body.pos;
  const label = sea ? RIVER_WAY_LABELS.sea : RIVER_WAY_LABELS.downstream;
  if (turn !== 0) {
    const a = w.body.yaw + turn * RIVER_WAY.turnAngle;
    let d: number = RIVER_WAY.turnAhead;
    // Not over the bank: only as far out as the water goes that way (at least a few lengths).
    for (let k = 1; k <= RIVER_WAY.turnAhead; k++) {
      if (waterDepth(w, fish.x + Math.cos(a) * k, fish.z + Math.sin(a) * k) < 0.6) {
        d = Math.max(3, k - 1);
        break;
      }
    }
    const x = fish.x + Math.cos(a) * d;
    const z = fish.z + Math.sin(a) * d;
    const at = { x, y: Math.max(w.arena.floor(x, z) + 0.6, Math.min(w.arena.surfaceY - 0.4, fish.y)), z };
    return { id: -12, kind: 'downstream', marker: at, at, label, hot: false, opening: true };
  }
  const x = Math.min(w.arena.max.x - 1, fish.x + RIVER_WAY.ahead);
  const c = smoltView(w)?.channel;
  const side = !!c && c.at === 'side' && x > c.x0 && x < c.x1;
  const z = side ? c!.sideZ(x) : 0;
  const at = { x, y: Math.max(w.arena.floor(x, z) + 0.6, Math.min(w.arena.surfaceY - 0.4, fish.y)), z };
  return { id: -12, kind: 'downstream', marker: at, at, label, hot: false, opening: true };
}

/** The way-on mark's words: down the river, or out of the estuary. */
export const RIVER_WAY_LABELS = { downstream: 'downstream · to the sea', sea: 'to the open sea' } as const;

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
  // Out in open water, a Dolly Varden hunting the fry (AI first-timer round 4: in the deep by day the guide's step
  // covered the char's line, and nothing said one had begun to hunt): swim on away from it.
  if (fryCharWay(w) === 'away') return { id: 'fry.cue.charAway', calm: false };
  const v = fryView(w);
  if (!v || !v.inWeeds || (v.phase !== 'lesson' && v.phase !== 'summer' && v.phase !== 'second')) return null;
  const fish = w.body.pos;
  const near = w.live('trout').some((t) => t.state === 'warn' || t.state === 'chase' || Math.hypot(t.pos.x - fish.x, t.pos.y - fish.y, t.pos.z - fish.z) < RIVER_WAY.charNear);
  return near ? { id: 'fry.cue.hidden', calm: true } : null;
}

/** The lake's warm-water chip: after this many seconds without a bite in warm water (FOOD_MARKS-style tuning). */
export const FRY_WARM_CHIP = { quietFor: 6 } as const;

/**
 * Why the fry's growth is going down (AI first-timer 7: "grown 20%" fell to 18% through a day of chasing marks with
 * nothing on screen saying why). In a lived summer day, while the fry is in warm water (fry.ts warmWater: near the
 * surface, or anywhere over the weed shelf), where `fry.warmCost` burns growth every second, and it has gone
 * FRY_WARM_CHIP.quietFor s without a bite: over the weeds, out and deep; at dusk and dawn, when the swarms are up in the
 * warm water, feed or go deeper; otherwise deeper is colder. Pure; null otherwise.
 */
export function fryWarmChip(w: World, sinceBite: number): { id: string; calm: boolean } | null {
  const v = fryView(w);
  if (!v || !v.warm || !v.tod || (v.phase !== 'summer' && v.phase !== 'second') || sinceBite < FRY_WARM_CHIP.quietFor) return null;
  if (w.body.pos.x < v.weedEdge) return { id: 'fry.cue.warmWeeds', calm: false };
  if (v.tod === 'dusk' || v.tod === 'dawn') return { id: 'fry.cue.warmFeed', calm: false };
  return { id: 'fry.cue.warm', calm: false };
}

/**
 * Where "out past the weeds and deep" is (AI first-timer round 9, T107-111: over the weed shelf the warm-water chip said
 * "Out past them and deep" and nothing showed which way out was; the fry wandered there for half a minute). While that
 * chip would show and no hunter is after the fry: a mark `FRY_COOL.out` u past the weed edge, out from the shore, below
 * the warm top layer (`fry.warmDepth` + `FRY_COOL.below`) but clear of the bed. Pure.
 */
export function fryCoolMark(w: World, sinceBite: number): ActiveThreat | null {
  const chip = fryWarmChip(w, sinceBite);
  if (chip?.id !== 'fry.cue.warmWeeds') return null;
  if (w.live('merganser').some((m) => m.state === 'warn' || m.state === 'dive' || m.state === 'chase')) return null;
  if (w.live('trout').some((t) => t.state === 'warn' || t.state === 'chase' || t.state === 'strike')) return null;
  // Hidden in the weeds with a Dolly Varden about, the weeds are the place to be (fryCoverChip says so): no call out.
  if (fryCoverChip(w)) return null;
  const v = fryView(w)!;
  const a = w.arena;
  const x = Math.min(a.max.x - 1, v.weedEdge + FRY_COOL.out);
  const z = Math.max(a.min.z + 1, Math.min(a.max.z - 1, w.body.pos.z));
  const y = Math.max(a.floor(x, z) + FRY_COOL.bedClear, a.surfaceY - w.p.get('fry.warmDepth') - FRY_COOL.below);
  const at = { x, y, z };
  return { id: -21, kind: 'cool', marker: at, at, label: FRY_COOL.label, hot: false, opening: true };
}

/** fryCoolMark: `out` u past the weed edge, `below` u under the warm layer, at least `bedClear` u off the bed. */
export const FRY_COOL = { out: 5, below: 1, bedClear: 0.8, label: 'cool water · out past the weeds' } as const;

/**
 * The season pass held by a bear (AI first-timer round 9, item 8: guarding after the eggs were covered, the pass the
 * guide had named never came while a bear was about, and nothing said why). Touch showed it on the Pass button
 * (leftovers 18); every screen now says it by the rings.
 */
export function passBearChip(w: World): { id: string; calm: boolean } | null {
  return w.stageId === 'spawn' && seasonPassHeldByBear(w) ? { id: 'spawn.cue.passBear', calm: false } : null;
}
