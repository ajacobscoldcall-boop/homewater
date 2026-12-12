/**
 * When the Field guide's steps show (pure, unit tested in tests/unit/aifixEgg.test.ts).
 *
 * AI first-timer playtest: a Field guide brood died in the lake, "Continue as the stray" started the next fish at
 * the egg as generation 2, and the guide was gone, although no life had been completed. The guide now stays until
 * a life of the line has ended with a spawn. The simulation's own "first life" (`World.firstLife`: the whole nest,
 * the first-life lake lesson and so on) is unchanged: it is still the line's very first life only, so the stray
 * plays the shorter later-life nest, with the guide's steps showing as its events come (their `when`/`skipIf`).
 */
import type { Lineage } from '../sim/lineage';

/** No life of this line has ended with a spawn yet: the Field guide keeps teaching. */
export function stillLearning(l: Pick<Lineage, 'records'>): boolean {
  return !l.records.some((r) => r.spawned);
}

/**
 * The key a skip of the guide is kept under ("Skip guidance" lasts for a life). While the line is still learning,
 * every life until the first spawn shares the first life's key, so a player who skipped the guide is not shown it
 * again on the stray; after a spawn it is per generation, as before.
 */
export function guideLifeKey(l: Pick<Lineage, 'id' | 'generation' | 'records'>): string {
  const gen = stillLearning(l) ? (l.records[0]?.generation ?? l.generation) : l.generation;
  return `${l.id}:${gen}`;
}
