/**
 * Spoken directions (keyboard-and-voice playtest, ranked 2: "directions are shown, not said"). With Read captions
 * aloud on, what the screen shows by place is also said in a few words: which way to turn in the gravel, which way
 * the lost track, the weeds, the food or a hunter is. The side comes from the same projection the markers use
 * (src/ui/vitals.ts `placeOnScreen`), so the words say what the screen shows.
 *
 * Pure: times in ms of play. PlayHud builds the cues each frame; Messages speaks what this returns.
 */
import { SPEECH } from '../ui/speechConfig';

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
      const next: CueState = { where: c.where, id: c.id, saidId: s?.saidId ?? c.id, saidGroup: s?.saidGroup, saidAt: s?.saidAt ?? -Infinity, saidWhere: s?.saidWhere ?? null, seenAt: now };
      if (say) {
        next.saidAt = now;
        next.saidWhere = c.where;
        next.saidId = c.id;
        next.saidGroup = c.group;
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
    this.last = -Infinity;
  }
}
