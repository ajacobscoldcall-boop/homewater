/**
 * The lake's wait for the colours when fat is low (AI Wild playtest 4: a stray came into the lake with 14% fat, swam
 * about through the 45 s wait, which said nothing of fat, and died a few seconds from home). A chip by the rings:
 * "low fat: rest deep and still" while it is not resting, "resting: least fat, colours faster" while it is. Pure.
 */
import { lakeView } from '../sim/stages/returnLake';
import type { World } from '../sim/world';
import { VITALS } from './hudConfig';

export function lakeFatChip(w: World): { id: string; calm: boolean } | null {
  if (w.stageId !== 'return' || w.challenge) return null;
  const v = lakeView(w);
  if (!v || !v.entered || !v.inside || v.ripe >= 1 || w.progress.fat >= VITALS.fat.low) return null;
  return v.rest > 0.5 ? { id: 'return.cue.lakeResting', calm: true } : { id: 'return.cue.lakeRest', calm: false };
}
