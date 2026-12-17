/**
 * The egg's pocket by sight (AI phone playtest 4): the low-oxygen pocket had only the guide's line (the silt, by
 * contrast, was solved at once by its chip and its "moving water" ring). Same pattern as the silt's (wayCues.ts
 * siltMark, siltChipId):
 *
 * - The pocket: a chip by the yolk ring ("still water: crawl out" / "in moving water") while the water round the
 *   alevin is still, and a green "moving water" ring on the nearest spot just outside the pocket it can crawl to.
 * - The sculpin's chip and stone mark are sculpinWay.ts's (AI Wild playtest 4: measured against the cover rule's own
 *   reach); merged there so the nest shows one sculpin chip and one stone mark.
 *
 * Pure, given the world and a projection. Read-only: nothing here draws from the sim's random numbers.
 */
import { alevinView } from '../sim/stages/egg';
import type { World } from '../sim/world';
import { EGG_WAY } from './hudConfig';
import type { ThreatMarker } from './hudView';
import { placeOnScreen } from './vitals';

type Project = (x: number, y: number, z: number) => { x: number; y: number; behind: boolean };

/** The water round the alevin has stopped (the pocket is forming or still) and it lies in it. */
function inPocket(w: World): boolean {
  const a = alevinView(w);
  if (!a || a.phase !== 'alevin' || a.threat !== 'pocket') return false;
  if (a.pocket.phase !== 'forming' && a.pocket.phase !== 'still') return false;
  return a.pocket.level >= EGG_WAY.pocketFrom;
}

/** The nearest spot just outside the pocket the alevin can crawl to (inside the nest's hollow, clear of stones), or null. */
export function pocketWayOut(w: World): { x: number; y: number; z: number } | null {
  const a = alevinView(w);
  if (!a || !inPocket(w)) return null;
  const fish = w.body.pos;
  const reach = w.p.get('alevin.crawlRadius');
  const r = a.pocket.radius + EGG_WAY.pocketOut;
  let best: { x: number; z: number } | null = null;
  let bestD = Infinity;
  for (let i = 0; i < EGG_WAY.pocketTries; i++) {
    const ang = (i / EGG_WAY.pocketTries) * Math.PI * 2;
    const x = a.pocket.x + Math.cos(ang) * r;
    const z = a.pocket.z + Math.sin(ang) * r;
    if (Math.hypot(x, z) > reach) continue;
    if (a.stones.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + EGG_WAY.stoneClear)) continue;
    const d = Math.hypot(x - fish.x, z - fish.z);
    if (d < bestD) {
      bestD = d;
      best = { x, z };
    }
  }
  return best ? { x: best.x, y: fish.y, z: best.z } : null;
}

/** The chip's caption id for the pocket, or '' when it is not under way (the sculpin's chip: sculpinWay.ts). */
export function eggWayChipId(w: World): string {
  if (inPocket(w)) {
    const a = alevinView(w)!;
    // By where the alevin lies, not by how still the water is yet (AI first-timer round 9, T799: "The water here has
    // stopped" beside "in moving water" while the pocket was still forming round it): inside the pocket's edge it is
    // still water from the moment the caption says so; past its edge, moving water.
    const inside = Math.hypot(w.body.pos.x - a.pocket.x, w.body.pos.z - a.pocket.z) < a.pocket.radius * EGG_WAY.pocketEdge;
    return EGG_WAY.byPlace ? (inside ? 'egg.cue.pocketOut' : 'egg.cue.stream') : a.flowHere >= EGG_WAY.stillBelow ? 'egg.cue.stream' : 'egg.cue.pocketOut';
  }
  return '';
}

/** The chip reads as safe (green) rather than as a call to move: in moving water, or hidden against a stone. */
export const eggWayCalm = (id: string): boolean => id === 'egg.cue.stream' || id === 'egg.cue.hidden';

/** The mark: the way out of the pocket while still in it (the sculpin's stone: sculpinWay.ts hideMark). */
export function eggWayMark(w: World, project: Project): ThreatMarker | null {
  const id = eggWayChipId(w);
  if (id === 'egg.cue.pocketOut') {
    const at = pocketWayOut(w);
    return at ? { ...placeOnScreen(project(at.x, at.y, at.z)), label: EGG_WAY.pocketLabel, hot: false, opening: true } : null;
  }
  return null;
}
