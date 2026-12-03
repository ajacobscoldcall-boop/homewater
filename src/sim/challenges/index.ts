/**
 * Stand-alone challenge levels: played from the title, outside the lineage. A challenge runs in an
 * ordinary World (its StageDef replaces the life's stages), is never saved and never ends a bloodline.
 */
import type { StageDef } from '../stages';
import { dryRunStage } from './dryRun';

export const CHALLENGE_IDS = ['dryRun'] as const;
export type ChallengeId = (typeof CHALLENGE_IDS)[number];

export const CHALLENGES: Record<ChallengeId, StageDef> = {
  dryRun: dryRunStage,
};

import type { Difficulty } from '../params';
import { TRAIT_IDS, type FishIdentity, type TraitValues, type YearConditions } from '../types';
import type { LifeSetup } from '../world';

/** The challenge's fish: an average female from a creek, in an ordinary year (nothing inherited, nothing saved). */
export function challengeSetup(challenge: ChallengeId, difficulty: Difficulty, seed: number): LifeSetup {
  const zero = Object.fromEntries(TRAIT_IDS.map((t) => [t, 0])) as TraitValues;
  const fish: FishIdentity = { id: `challenge-${challenge}-${seed}`, name: 'The fish', sex: 'F', generation: 1, bv: { ...zero }, z: { ...zero }, habitat: 'creek', lockedJack: false, isStray: false };
  const conditions: YearConditions = { flow: 1, temperature: 1, oceanCrowding: 1, runSize: 1 };
  return { fish, conditions, difficulty, siblings: 0, seed, challenge };
}
