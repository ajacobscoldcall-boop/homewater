/**
 * Read captions aloud in a Field guide life (keyboard-and-voice playtest, ranked 1): the guide's steps are read as
 * they appear, and a caption a step covers (kept off screen because the step says it) is still read when the step
 * on screen was not read with it. Each covered warning is heard once, by the step or by the caption, never both.
 *
 * Pure: times are milliseconds of play (Messages' caption clock); Messages does the speaking.
 */
import { SPEECH } from '../ui/speechConfig';
import type { CaptionTier } from './captionConfig';

export interface CoveredLine {
  id: string;
  vars: Record<string, string | number>;
  tier: CaptionTier;
  /** Play time it came, ms. */
  at: number;
}

export interface GuideVoiceConfig {
  /** A caption within this long of its covering step's reading was heard through the step (ms). */
  coveredByStepMs: number;
  /** How long a covered caption waits for a step about to appear (ms). */
  coverWaitMs: number;
}

export class GuideVoice {
  private stepKey = '';
  /** When the step on screen was read (-Infinity if it was not). */
  private stepAt = -Infinity;
  private stepCovers: readonly string[] = [];
  /** Caption IDs read aloud (shown or covered), with when. */
  private readonly voiced = new Map<string, number>();
  /** Covered captions waiting to be read, unless a step says them first. */
  pending: CoveredLine[] = [];

  constructor(private readonly cfg: GuideVoiceConfig = SPEECH.guide) {}

  /**
   * A step is on screen (`key` names it: fish, stage, role and step). Returns true if it should be read now: it is
   * new, and none of the captions it covers was just read (then the caption said it already).
   */
  step(key: string, covers: readonly string[], now: number): boolean {
    if (key === this.stepKey) return false;
    this.stepKey = key;
    this.stepCovers = covers;
    this.stepAt = -Infinity;
    // Captions waiting that this step says: the step's reading carries them.
    const before = this.pending.length;
    this.pending = this.pending.filter((p) => !covers.includes(p.id));
    const recent = covers.some((id) => now - (this.voiced.get(id) ?? -Infinity) < this.cfg.coveredByStepMs);
    if (recent && before === this.pending.length) return false;
    this.stepAt = now;
    return true;
  }

  /** A caption was read aloud (on screen, or covered and read here). */
  voicedCaption(id: string, now: number): void {
    this.voiced.set(id, now);
  }

  /**
   * A caption the guide covers came. `byStepNow`: the step on screen covers it (a later step that covers it will
   * say it when it comes, so nothing is queued then).
   */
  covered(line: CoveredLine, byStepNow: boolean): void {
    if (!byStepNow) return;
    if (this.stepCovers.includes(line.id) && line.at - this.stepAt < this.cfg.coveredByStepMs) return; // the step was just read
    if (this.pending.some((p) => p.id === line.id)) return;
    this.pending.push(line);
  }

  /** Covered captions to read now: they waited `coverWaitMs` and no step read them. */
  due(now: number): CoveredLine[] {
    const out: CoveredLine[] = [];
    this.pending = this.pending.filter((p) => {
      if (now - p.at < this.cfg.coverWaitMs) return true;
      out.push(p);
      return false;
    });
    return out;
  }

  /** A new life: nothing read yet. */
  reset(): void {
    this.stepKey = '';
    this.stepAt = -Infinity;
    this.stepCovers = [];
    this.voiced.clear();
    this.pending = [];
  }
}
