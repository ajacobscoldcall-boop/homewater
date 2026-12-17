/**
 * Spoken directions (keyboard-and-voice playtest, ranked 2: "directions are shown, not said"). With Read captions
 * aloud on, what the screen shows by place is also said in a few words: which way to turn in the gravel, which way
 * the lost track, the weeds, the food or a hunter is. The side comes from the same projection the markers use
 * (src/ui/vitals.ts `placeOnScreen`), so the words say what the screen shows.
 *
 * Pure: times in ms of play. PlayHud builds the cues each frame; Messages speaks what this returns.
 */
import { SPEECH } from '../ui/speechConfig';
import { MARK_FRAME, MARK_WORDS } from '../ui/hudConfig';
import { readFromFish, type FishFrameMemo, type MarkFish } from '../ui/vitals';

export type Where = 'ahead' | 'left' | 'right' | 'behind' | 'above' | 'below';

/** Where a projected point (0..1 across and down; `behind` the camera) is, in words relative to the fish. */
export function whereOnScreen(p: { x: number; y: number; behind: boolean }, edge = DIRECTION.edge): Where {
  if (p.behind) return 'behind';
  if (p.x < edge.side) return 'left';
  if (p.x > 1 - edge.side) return 'right';
  if (p.y < edge.top) return 'above';
  if (p.y > 1 - edge.bottom) return 'below';
  return 'ahead';
}

/**
 * Where a place lies from the fish's own nose, as the marks' words say it (review 20; vitals.ts MarkWords, `MARK_FRAME`):
 * since round 8 the marks say "ahead", "turn left/right" and "behind" from the fish's heading, while the chase camera sits
 * beside the fish, so a direction read from the screen said "to your left" of a ring marked "ahead", or "ahead" of one
 * marked "turn left" (about one read in five at a river bear's marks). Each cue keeps its reading between frames as a
 * mark does (vitals.ts readFromFish). Above or below only for a place ahead, as the marks' rise and dive words; nearer
 * than the marks' turn words reach, where the screen shows it.
 */
export class FishWhere {
  private mem = new Map<string, FishFrameMemo>();
  private seen = new Set<string>();

  where(key: string, at: { x: number; y: number; z: number }, fish: MarkFish, screen: Where): Where {
    const r = readFromFish(this.mem.get(key), at, fish);
    this.mem.set(key, r.memo);
    this.seen.add(key);
    if (r.near) return screen;
    if (r.behind) return 'behind';
    if (!r.ahead) return r.side < 0 ? 'left' : 'right';
    const dy = at.y - fish.pos.y;
    if (Math.abs(dy) >= MARK_WORDS.vertical || (Math.abs(dy) >= MARK_FRAME.vMin && Math.abs(Math.atan2(dy, r.flat)) >= MARK_FRAME.elev)) return dy > 0 ? 'above' : 'below';
    return 'ahead';
  }

  /** After a frame's cues: forget the places not asked about this frame. */
  endFrame(): void {
    for (const k of [...this.mem.keys()]) if (!this.seen.has(k)) this.mem.delete(k);
    this.seen.clear();
  }
}

/** Screen shares (presentation tuning) beyond which a point is "to your left" and so on. */
export const DIRECTION = { edge: { side: 0.32, top: 0.28, bottom: 0.3 } } as const;

/** The caption ID for a direction's words ("to your left"). */
export const whereId = (w: Where): string => `hud.cue.where.${w}`;

export interface DirCue {
  /** Names the cue across frames (e.g. `threat:trout:12`, `flow`, `track`). */
  key: string;
  /** The caption to say (hud.cue.threat, egg.cue.left, …). */
  id: string;
  /** What it is, for lines that name it ("Bear", "Thick food"). */
  what?: string;
  where: Where | null;
  /** Food is said more slowly (it changes side as the fish turns). */
  slow?: boolean;
  /** 0.5: a hunter's direction (before a guide step waiting to be read); 1.5: food, weeds, the track. */
  rank: number;
  /** Cut in on the line speaking once it has been heard this long (ms): the egg's turn cue (speech.ts SayOptions). */
  cutAfterMs?: number;
  /** Go before a caption that has only just begun (speech.ts SayOptions.leadInMs): a hunter's side, before its warning. */
  leadInMs?: number;
  /** Said again this often while it holds, in place of the config's (the egg's turn cue: SPEECH.direction.turnRepeatMs). */
  repeatMs?: number;
  /** Said when it starts (or its words change) and never again while it holds ("Facing upstream", "Burst now!"). */
  once?: boolean;
  /** Cut in at once on whatever is speaking (speech.ts SayOptions.now): "Burst now!" as a hunter lunges. */
  now?: boolean;
  /**
   * Words of the same group replace each other at once ("turn left" to "turn right": review 9); a change to another
   * group's words waits until `minGapMs` after the last was said ("turn right" and "Facing upstream" had chattered as
   * the flood swung, each cutting the other: keyboard-and-voice playtest 5).
   */
  group?: string;
  minGapMs?: number;
  /** Not said while the line speaking already says this (a Field guide step that ends "…turn right."). */
  skipIfSaying?: string;
  /**
   * Not said again within this long (ms) of last saying these same words under this key, even after the cue went away
   * and came back (the lake's chips, which come and go as the fry moves: SPEECH.chip.againMs).
   */
  againAfterMs?: number;
}

export interface DirSay {
  key: string;
  id: string;
  what?: string;
  where: Where | null;
  rank: number;
  cutAfterMs?: number;
  leadInMs?: number;
  now?: boolean;
  skipIfSaying?: string;
}

interface CueState {
  where: Where | null;
  /** The caption the cue shows now, and the one last said (the egg's turn cue keeps its key while left becomes right). */
  id: string;
  saidId: string;
  saidGroup?: string;
  saidAt: number;
  saidWhere: Where | null;
  seenAt: number;
}

export interface DirectionConfig {
  changeGapMs: number;
  repeatMs: number;
  foodChangeGapMs: number;
  foodRepeatMs: number;
  holdMs: number;
}

export class DirectionVoice {
  private readonly state = new Map<string, CueState>();
  /** When each key's words were last said (`key|id`), for `againAfterMs`. */
  private readonly said = new Map<string, number>();
  /** The time of the last update. */
  private last = -Infinity;

  constructor(private readonly cfg: DirectionConfig = SPEECH.direction) {}

  /**
   * This frame's cues. A cue is said when it starts (or comes back after `holdMs` away), again when its direction
   * changes (at most every `changeGapMs`), and again every `repeatMs` while it holds.
   */
  update(cues: readonly DirCue[], now: number): DirSay[] {
    const out: DirSay[] = [];
    this.last = now;
    for (const c of cues) {
      const s = this.state.get(c.key);
      const change = c.slow ? this.cfg.foodChangeGapMs : this.cfg.changeGapMs;
      const repeat = c.once ? Infinity : (c.repeatMs ?? (c.slow ? this.cfg.foodRepeatMs : this.cfg.repeatMs));
      let say = false;
      if (!s) say = true;
      // A different instruction under the same cue ("turn left" became "turn right" as the flood swung across) is
      // said at once: the old words are now wrong (review 9).
      else if (c.id !== s.saidId) say = !c.minGapMs || (c.group !== undefined && c.group === s.saidGroup) || now - s.saidAt >= c.minGapMs;
      else if (!c.once && c.where !== s.saidWhere && now - s.saidAt >= change) say = true;
      else if (now - s.saidAt >= repeat) say = true;
      if (say && c.againAfterMs !== undefined && now - (this.said.get(`${c.key}|${c.id}`) ?? -Infinity) < c.againAfterMs) say = false;
      const next: CueState = { where: c.where, id: c.id, saidId: s?.saidId ?? c.id, saidGroup: s?.saidGroup, saidAt: s?.saidAt ?? -Infinity, saidWhere: s?.saidWhere ?? null, seenAt: now };
      if (say) {
        next.saidAt = now;
        next.saidWhere = c.where;
        next.saidId = c.id;
        next.saidGroup = c.group;
        if (c.againAfterMs !== undefined) this.said.set(`${c.key}|${c.id}`, now);
        out.push({ key: c.key, id: c.id, what: c.what, where: c.where, rank: c.rank, cutAfterMs: c.cutAfterMs, leadInMs: c.leadInMs, ...(c.now ? { now: true } : {}), ...(c.skipIfSaying ? { skipIfSaying: c.skipIfSaying } : {}) });
      }
      this.state.set(c.key, next);
    }
    for (const [k, s] of this.state) if (now - s.seenAt > this.cfg.holdMs) this.state.delete(k);
    return out;
  }

  /**
   * True while the cue is shown this frame with this direction (a line that waited is said only if it still holds).
   * With `id`, also only while the cue still says that (a waiting "turn left" is not read once it says turn right).
   */
  holds(key: string, where: Where | null, now: number, id?: string): boolean {
    const s = this.state.get(key);
    return !!s && s.where === where && (id === undefined || s.id === id) && s.seenAt === this.last && now - this.last < this.cfg.holdMs;
  }

  reset(): void {
    this.state.clear();
    this.said.clear();
    this.last = -Infinity;
  }
}

/** A food mark as the HUD draws it (world place and words). */
export interface FoodMarkLike {
  x: number;
  y: number;
  z: number;
  label: string;
  kind: string;
}

/**
 * Which food marks to read aloud, and under which key (review 18: with the lake's food mark shown after 8 s without a
 * bite, "Food ahead" had been said every 9-20 s through much of each lake day). Food marks fall in groups by their
 * words ("food" and "deep food" are one; the sea's "thick food" and "thin food" each its own). A group's mark is said
 * when it appears (after being gone `holdMs`) or moves on to food more than `newPlace` u from where it was last said,
 * never sooner than `gapMs` after the group was last said; between those it keeps its key, so DirectionVoice (with
 * `once`) says nothing more. A mark wanting to be said within the gap is left out, so nothing is said for it.
 *
 * Pure but for its own memory; times in ms of play.
 */
export class FoodVoice {
  private readonly groups = new Map<string, { n: number; x: number; z: number; saidAt: number; seenAt: number; want: boolean }>();
  private last = -Infinity;

  constructor(private readonly cfg: { gapMs: number; newPlace: number } = SPEECH.food, private readonly holdMs: number = SPEECH.direction.holdMs) {}

  /** This frame's food marks to say, each with its key (`food:<group>:<n>`). */
  step(marks: readonly FoodMarkLike[], now: number): { mark: FoodMarkLike; key: string }[] {
    // A clock that went back (a new fish, a new world) starts afresh.
    if (now < this.last) this.groups.clear();
    this.last = now;
    const out: { mark: FoodMarkLike; key: string }[] = [];
    const seen = new Set<string>();
    for (const m of marks) {
      if (m.kind !== 'food') continue;
      const g = foodGroup(m.label);
      if (seen.has(g)) continue;
      seen.add(g);
      let s = this.groups.get(g);
      if (!s) {
        s = { n: 0, x: m.x, z: m.z, saidAt: -Infinity, seenAt: now, want: true };
        this.groups.set(g, s);
      } else if (now - s.seenAt > this.holdMs || Math.hypot(m.x - s.x, m.z - s.z) > this.cfg.newPlace) s.want = true;
      s.seenAt = now;
      if (s.want) {
        if (now - s.saidAt < this.cfg.gapMs) continue;
        s.n++;
        s.x = m.x;
        s.z = m.z;
        s.saidAt = now;
        s.want = false;
      }
      out.push({ mark: m, key: `food:${g}:${s.n}` });
    }
    return out;
  }

  reset(): void {
    this.groups.clear();
    this.last = -Infinity;
  }
}

/** A food mark's group: "food" and "deep food" are the same food; the sea's patch marks each their own. */
export const foodGroup = (label: string): string => (label === 'deep food' ? 'food' : label);
