/**
 * Best challenge results, kept per browser in localStorage (`homewater.challenges`), never in the save.
 * Pure parsing and comparison (unit tested); every read and write is wrapped so a blocked store just
 * means no best is kept.
 */
import type { ChallengeId } from '../sim/challenges';
import type { Difficulty } from '../sim/params';

export const CHALLENGE_KEY = 'homewater.challenges';

/** One finished try. */
export interface ChallengeResult {
  won: boolean;
  /** Seconds of stage time. */
  time: number;
  closeCalls: number;
  strands: number;
  fat: number;
  energy: number;
  /** 0..1 of the way up the creek. */
  progress: number;
}

export type ChallengeBests = Partial<Record<ChallengeId, Partial<Record<Difficulty, ChallengeResult>>>>;

const isResult = (r: unknown): r is ChallengeResult => {
  if (!r || typeof r !== 'object') return false;
  const o = r as Record<string, unknown>;
  return typeof o.won === 'boolean' && ['time', 'closeCalls', 'strands', 'fat', 'energy', 'progress'].every((k) => typeof o[k] === 'number' && Number.isFinite(o[k] as number));
};

/** Read stored bests from text; anything malformed is dropped. */
export function parseBests(text: string | null): ChallengeBests {
  if (!text) return {};
  try {
    const raw = JSON.parse(text) as Record<string, Record<string, unknown>>;
    const out: ChallengeBests = {};
    for (const [id, byD] of Object.entries(raw ?? {})) {
      if (id !== 'dryRun' || !byD || typeof byD !== 'object') continue;
      for (const d of ['fieldGuide', 'wild'] as Difficulty[]) {
        const r = byD[d];
        if (isResult(r)) (out[id] ??= {})[d] = r;
      }
    }
    return out;
  } catch {
    return {};
  }
}

/** Is `a` better than `b`? A win beats a loss; faster wins beat slower; a loss that got farther beats one that didn't. */
export function better(a: ChallengeResult, b: ChallengeResult | undefined): boolean {
  if (!b) return true;
  if (a.won !== b.won) return a.won;
  if (a.won) return a.time < b.time;
  return a.progress > b.progress;
}

export function loadBests(): ChallengeBests {
  try {
    return parseBests(localStorage.getItem(CHALLENGE_KEY));
  } catch {
    return {};
  }
}

/** Keep `r` if it beats the stored best. Returns whether it is the new best. */
export function recordResult(id: ChallengeId, d: Difficulty, r: ChallengeResult): boolean {
  const bests = loadBests();
  const prev = bests[id]?.[d];
  if (!better(r, prev)) return false;
  (bests[id] ??= {})[d] = r;
  try {
    localStorage.setItem(CHALLENGE_KEY, JSON.stringify(bests));
  } catch {
    // No storage: the best isn't kept, the result still shows.
  }
  return true;
}

/** "3:05" from seconds. */
export const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
