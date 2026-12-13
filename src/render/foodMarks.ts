/**
 * Marks that are not threats (AI first-timer playtest, items 4 and 10): where the food is, and a hunter making its
 * pass at the edge of sight. Pure (no three.js, no DOM): App's HUD turns them into markers (screens/play.ts, the
 * threat marker layer with its own classes) and the renderer reads the food patches for their glows (krill.ts).
 *
 * - Fry: on Field guide, while the guide's step asks the fry to feed, a "food" mark on the nearest swarm (by day,
 *   the nearest one down in the cold water if there is one, so it never points the fry up into a bird's reach).
 * - Ocean: "thick food" and "thin food" marks on the season's two patches for the first seconds of each season, and
 *   again whenever the fish is far from both (the stage's one decision, which a first-timer never saw).
 * - Ocean: "<hunter> passing" on a hunter's pass (oceanLife.ts state `pass`), which the caption names.
 *
 * Tuning in `FOOD_MARKS`. Off in Documentary view (the HUD shows no markers there).
 */
import type { Entity } from '../sim/types';
import { oceanView } from '../sim/stages/ocean';
import type { World } from '../sim/world';

export const FOOD_MARKS = {
  /** Seconds of a season at sea the patch marks show from its start. */
  seaShow: 9,
  /** Past this distance (world units) from both patches, the marks show again. */
  seaFar: 16,
  /** A patch with more than this share of the other's food is "thick" (one patch alone is thick). */
  thickOver: 1.15,
  /** Fry: by day, food above this depth (u below the surface) is passed over if there is deeper food. */
  fryDayDepth: 3.5,
  /**
   * At sea (AI first-timer round 4: a fish that swam to the marked patch and stayed at its middle ate nothing in a
   * season, 0.4 bites against 4-5 for one that chased them, because the food circles the patch's middle): within
   * `seaNear` u of a patch, while the guide asks to feed or the fish has eaten nothing for `seaHungry` s, the nearest
   * bite there is marked "food".
   */
  seaNear: 12,
  seaHungry: 4,
} as const;

export type MarkKind = 'food' | 'sighting';

export interface Mark {
  x: number;
  y: number;
  z: number;
  label: string;
  kind: MarkKind;
}

/** A food patch at sea: its centre (the food's shared `home`) and its live food. */
export interface Patch {
  x: number;
  y: number;
  z: number;
  count: number;
  thick: boolean;
}

/** The season's patches from the live food, at most two, thickest first. */
export function foodPatches(food: readonly Entity[]): Patch[] {
  const by = new Map<object, Patch>();
  for (const e of food) {
    if (!e.alive || !e.home) continue;
    const p = by.get(e.home);
    if (p) p.count++;
    else by.set(e.home, { x: e.home.x, y: e.home.y, z: e.home.z, count: 1, thick: false });
  }
  const list = [...by.values()].sort((a, b) => b.count - a.count).slice(0, 2);
  if (list[0]) list[0].thick = list.length < 2 || list[0].count > list[1]!.count * FOOD_MARKS.thickOver;
  return list;
}

/** The nearest fry food to the fish (by day, the nearest deep one when there is one). */
export function nearestFryFood(food: readonly Entity[], fish: { x: number; y: number; z: number }, surfaceY: number, day: boolean): Entity | null {
  const live = food.filter((e) => e.alive && e.state !== 'winter');
  const deep = day ? live.filter((e) => surfaceY - e.pos.y >= FOOD_MARKS.fryDayDepth) : [];
  const pool = deep.length ? deep : live;
  let best: Entity | null = null;
  let bd = Infinity;
  for (const e of pool) {
    const d = Math.hypot(e.pos.x - fish.x, e.pos.y - fish.y, e.pos.z - fish.z);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

const HUNTER_LABEL: Record<string, string> = { seal: 'seal passing', orca: 'orca passing', shark: 'shark passing' };

/**
 * The marks to show now. `pointFood`: the guide's step asks to feed (fry). `seasonAge`: seconds since this season at
 * sea began (Infinity outside a season).
 */
export function foodMarks(w: World, o: { pointFood: boolean; day: boolean; seasonAge: number; sinceBite?: number }): Mark[] {
  const out: Mark[] = [];
  const fish = w.body.pos;
  if (w.stageId === 'fry' && o.pointFood) {
    const f = nearestFryFood(w.live('plankton'), fish, w.arena.surfaceY, o.day);
    // By day it is the nearest food down in the cold, not always the swarm in view: its label says so (AI first-timer,
    // round three: the mark pointed away from gold swarms on screen, which were shallow, in a bird's reach).
    if (f) out.push({ x: f.pos.x, y: f.pos.y, z: f.pos.z, label: o.day && w.arena.surfaceY - f.pos.y >= FOOD_MARKS.fryDayDepth ? 'deep food' : 'food', kind: 'food' });
  }
  if (w.stageId === 'ocean') {
    for (const e of w.entities) {
      if (e.alive && e.state === 'pass' && HUNTER_LABEL[e.kind]) out.push({ x: e.pos.x, y: e.pos.y, z: e.pos.z, label: HUNTER_LABEL[e.kind]!, kind: 'sighting' });
    }
    // The sim's own patches: the rich one is where the season's hunter comes (ocean.ts richPatch).
    const v = oceanView(w);
    const patches = v && v.phase === 'season' && w.live('herring').length ? v.patches : [];
    const far = patches.every((p) => Math.hypot(p.x - fish.x, p.y - fish.y, p.z - fish.z) > FOOD_MARKS.seaFar);
    if (patches.length && (o.seasonAge < FOOD_MARKS.seaShow || far)) {
      for (const p of patches) out.push({ x: p.x, y: p.y, z: p.z, label: p.rich ? 'thick food' : 'thin food', kind: 'food' });
    }
    // At a patch: the nearest bite, while the guide asks to feed or the fish has gone a while without one.
    const near = patches.find((p) => Math.hypot(p.x - fish.x, p.y - fish.y, p.z - fish.z) < FOOD_MARKS.seaNear);
    if (near && (o.pointFood || (o.sinceBite ?? 0) >= FOOD_MARKS.seaHungry)) {
      const bite = nearestFryFood(w.live('herring').filter((e) => e.home && Math.hypot(e.home.x - near.x, e.home.z - near.z) < 0.01), fish, w.arena.surfaceY, false);
      if (bite) out.push({ x: bite.pos.x, y: bite.pos.y, z: bite.pos.z, label: 'food', kind: 'food' });
    }
  }
  return out;
}
