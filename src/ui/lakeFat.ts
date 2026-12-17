/**
 * The lake's wait for the colours (AI Wild playtest 4: a stray came into the lake with 14% fat, swam about through the
 * 45 s wait, which said nothing of fat, and died a few seconds from home). A chip by the rings while the colours come on.
 *
 * AI first-timer round 9 (T708-723): the fish waited "deep and still" as the guide and the chip said, but 3-4 u down, in
 * the warm top layer above the rest depth (`return.lake.restDepth`): the colours came on at the plain rate, the chip
 * kept saying "rest deep and still" and the heat-stress line said "find deeper, cooler water". The chip now says which
 * half of "deep and still" is missing, by the sim's own rest rule (returnLake.ts restRate): too shallow (dive), deep
 * enough but moving (keep still), or resting. With low fat (below VITALS.fat.low) too shallow says low fat first. Pure.
 */
import { lakeView } from '../sim/stages/returnLake';
import type { World } from '../sim/world';
import { LAKE_REST_CHIP, VITALS } from './hudConfig';

export function lakeFatChip(w: World): { id: string; calm: boolean } | null {
  if (w.stageId !== 'return' || w.challenge) return null;
  const v = lakeView(w);
  if (!v || !v.entered || !v.inside || v.ripe >= 1) return null;
  const low = w.progress.fat < VITALS.fat.low;
  if (!LAKE_REST_CHIP.always && !low) return null;
  if (v.rest > 0.5) return { id: 'return.cue.lakeResting', calm: true };
  const surf = w.arena.surfaceY;
  const need = w.p.get('return.lake.restDepth');
  const fish = w.body.pos;
  // Not deep enough: dive, or, where the bed itself is too shallow for the rest depth, out to deeper water.
  if (surf - fish.y < need) {
    if (surf - w.arena.floor(fish.x, fish.z) < need + LAKE_REST_CHIP.bedClear) return { id: 'return.cue.lakeOut', calm: false };
    return { id: low ? 'return.cue.lakeRest' : 'return.cue.lakeDeeper', calm: false };
  }
  return { id: 'return.cue.lakeStill', calm: false };
}
