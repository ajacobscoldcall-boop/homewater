/**
 * When the new moments sound (12 Dec): pure triggers, no Web Audio, unit-tested in tests/unit/newCues.test.ts.
 *
 * - Captions the sim already sends say a moment has come: the smolt run's split ahead and the channel taken,
 *   "Nets ahead", a glance off the mesh, the season pass offered and taken (`cueForCaption`). The Field guide's free
 *   touch of the mesh comes as the sim's `net` warning (mood.ts `cueForWarning`).
 * - The HUD's own lists say what is marked (src/render/threats.ts `activeThreats`, src/render/foodMarks.ts): a
 *   hunter's warning clock (`ClockTicks`), and the green ways out, the sea's food marks and the redd sites appearing
 *   (`markKeys`, `AppearWatch`). They are read whether or not the markers are drawn, so Documentary view hears them.
 * - The world, read through the scene: passing through a gap in a net line (`GapWatch`) and the egg's flood swinging
 *   (`SwingWatch`).
 *
 * Each cue has a least time between two of it (`CueGate`, `AUDIO.moments.minGap`).
 */
import { WARN_CLOCK_FULL } from '../render/threats';
import { AUDIO, type Cue } from './config';

/** The cue a caption brings, or null. */
export function cueForCaption(key: string | undefined): Cue | null {
  switch (key) {
    case 'smolt.split':
      return 'splitAhead';
    case 'smolt.mainChannel':
      return 'channelMain';
    case 'smolt.sideChannel':
      return 'channelSide';
    case 'return.netsAhead':
      return 'netsAhead';
    case 'return.netGlance':
      return 'netBrush';
    case 'spawn.seasonPass':
      return 'passOffer';
    case 'spawn.seasonPassed':
      return 'passTaken';
    default:
      return null;
  }
}

/** The least time between two of the same cue (seconds, by the caller's clock). */
export class CueGate {
  private readonly last = new Map<Cue, number>();
  allow(cue: Cue, now: number): boolean {
    const gap = AUDIO.moments.minGap[cue] ?? 0;
    const prev = this.last.get(cue);
    if (prev !== undefined && now >= prev && now - prev < gap) return false;
    this.last.set(cue, now);
    return true;
  }
  reset(): void {
    this.last.clear();
  }
}

/** What the clock needs of a marked threat (threats.ts ActiveThreat). */
export interface ClockedThreat {
  id: number;
  /** 1 full, 0 when it strikes; absent for threats without a clock. */
  left?: number;
}

/**
 * A hunter's warning clock, its last second: soft ticks at `AUDIO.cue.clockTick.at` seconds left, rising, for the
 * hunter whose strike comes soonest (only threats the HUD gives a clock: a hunter warning at this fish). Returns the
 * tick's index, or -1. At most one tick a call: a frame that skips past two only ticks the later.
 */
export class ClockTicks {
  private readonly next = new Map<number, number>();
  private readonly lastLeft = new Map<number, number>();

  step(threats: readonly ClockedThreat[]): number {
    const at = AUDIO.cue.clockTick.at;
    let best: ClockedThreat | null = null;
    for (const t of threats) if (t.left !== undefined && (!best || t.left < (best.left as number))) best = t;
    // Forget threats no longer warning.
    for (const id of [...this.next.keys()]) if (!threats.some((t) => t.id === id && t.left !== undefined)) {
      this.next.delete(id);
      this.lastLeft.delete(id);
    }
    for (const t of threats) {
      if (t.left === undefined) continue;
      // A fresh warning from the same animal (its clock wound back up past the last second) ticks again.
      const prev = this.lastLeft.get(t.id);
      if (prev !== undefined && t.left * WARN_CLOCK_FULL > (at[0] ?? 1) && t.left > prev) this.next.set(t.id, 0);
      this.lastLeft.set(t.id, t.left);
      if (!this.next.has(t.id)) this.next.set(t.id, 0);
    }
    if (!best || best.left === undefined) return -1;
    const remaining = best.left * WARN_CLOCK_FULL;
    if (best.left <= 0) return -1; // the strike itself has its own sound
    const from = this.next.get(best.id) ?? 0;
    let tick = -1;
    for (let i = from; i < at.length; i++) if (remaining <= (at[i] as number)) tick = i;
    if (tick < 0) return -1;
    this.next.set(best.id, tick + 1);
    return tick;
  }

  reset(): void {
    this.next.clear();
    this.lastLeft.clear();
  }
}

/** What a mark needs to be named by (threats.ts ActiveThreat, foodMarks.ts Mark). */
export interface MarkLike {
  kind: string;
  label?: string;
}

/** The marks that sound when they appear: the lake's ways out (and the smolt run's way past a merganser), the sea's food marks (one for the pair), the redd sites (one for the pair). */
export function markKeys(threats: readonly MarkLike[], marks: readonly MarkLike[]): string[] {
  const out: string[] = [];
  for (const t of threats) {
    if ((t.kind === 'deep' || t.kind === 'weeds' || t.kind === 'pass') && !out.includes(t.kind)) out.push(t.kind);
    if (t.kind === 'site' && !out.includes('sites')) out.push('sites');
  }
  for (const m of marks) if (m.kind === 'food' && (m.label === 'thick food' || m.label === 'thin food') && !out.includes('seaFood')) out.push('seaFood');
  return out;
}

/** The cue for a mark key. */
export function cueForMark(key: string): Cue | null {
  if (key === 'deep' || key === 'weeds' || key === 'pass') return 'wayOut';
  if (key === 'seaFood') return 'foodMark';
  if (key === 'sites') return 'sitesMark';
  return null;
}

/**
 * Marks appearing: a key present now that was not present within the last `AUDIO.moments.rearm` seconds is a new
 * appearance (a mark that blinks off for a moment and back is the same one). A clock that runs backwards (a new fish,
 * a resume) starts afresh.
 */
export class AppearWatch {
  private readonly seen = new Map<string, number>();
  private last = -Infinity;

  step(now: number, keys: readonly string[]): string[] {
    if (now < this.last) this.seen.clear();
    this.last = now;
    const out: string[] = [];
    for (const k of keys) {
      const prev = this.seen.get(k);
      if (prev === undefined || now - prev > AUDIO.moments.rearm) out.push(k);
      this.seen.set(k, now);
    }
    return out;
  }

  reset(): void {
    this.seen.clear();
    this.last = -Infinity;
  }
}

/**
 * Through a gap in a net line: the fish's x passes a line's x going upstream (the mesh stops a fish elsewhere; a
 * glance or a free touch sets it back on its own side). A jump larger than `AUDIO.moments.jump` is a resume, not a
 * swim; `squeezed` (a graze on the mesh just now) means it slipped through the mesh, not a gap.
 */
export class GapWatch {
  private key = '';
  private prevX: number | null = null;

  step(key: string, x: number, lines: readonly number[], squeezed = false): boolean {
    if (key !== this.key) {
      this.key = key;
      this.prevX = x;
      return false;
    }
    const prev = this.prevX;
    this.prevX = x;
    if (prev === null || Math.abs(x - prev) > AUDIO.moments.jump || squeezed) return false;
    return lines.some((l) => prev < l && x >= l);
  }

  reset(): void {
    this.key = '';
    this.prevX = null;
  }
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * The egg's flood swinging (its gusts come with no warning, unlike the flow's swings before it, which have the surge
 * cue): the flow's angle turning faster than `AUDIO.moments.swingSpeed` rad/s is a swing, heard once as it comes to rest
 * (a few tenths of a second in), not for one that starts in the first `floodSettle` s of the flood. Returns the side to turn to (1 right, -1 left, from `err`, upstream minus
 * heading as the flow cue reads it; 0 when it is straight ahead or behind), or null for no swing.
 */
export class SwingWatch {
  private prevAngle: number | null = null;
  private prevNow = 0;
  private floodFrom: number | null = null;
  private swinging = false;
  private counted = false;

  step(now: number, flooding: boolean, angle: number, err: number): number | null {
    const m = AUDIO.moments;
    if (!flooding) {
      this.floodFrom = null;
      this.prevAngle = null;
      this.swinging = false;
      this.counted = false;
      return null;
    }
    if (this.floodFrom === null || now < this.prevNow) {
      this.floodFrom = now;
      this.prevAngle = angle;
      this.prevNow = now;
      this.swinging = false;
      return null;
    }
    const dt = now - this.prevNow;
    if (dt <= 0) return null;
    const speed = Math.abs(wrap(angle - (this.prevAngle as number))) / dt;
    this.prevAngle = angle;
    this.prevNow = now;
    const was = this.swinging;
    this.swinging = speed > m.swingSpeed;
    // A swing that starts once the flood has settled is heard as it comes to rest, when `err` says where upstream now lies.
    if (this.swinging && !was) this.counted = now - this.floodFrom >= m.floodSettle;
    if (this.swinging || !was || !this.counted) return null;
    this.counted = false;
    const e = wrap(err);
    // Within a few degrees of straight ahead or behind, no side is meant: the sound sits in the middle.
    return Math.abs(e) < 0.1 || Math.abs(e) > Math.PI - 0.1 ? 0 : e > 0 ? 1 : -1;
  }

  reset(): void {
    this.prevAngle = null;
    this.floodFrom = null;
    this.swinging = false;
    this.counted = false;
  }
}
