import type { ChallengeId } from '../sim/challenges';

/** Each challenge's own Field journal entry: the only one it can unlock (the game's file; the challenge's screens load later). */
export const CHALLENGE_ENTRY: Record<ChallengeId, string> = { dryRun: 'dry.runningDry' };
