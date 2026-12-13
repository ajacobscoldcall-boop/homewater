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
import { warmWater } from '../sim/stages/fry';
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
  /** Fry: "deep food" only for food at least this far (u) below the fry; above it, it is just "food" (AI first-timer 7). */
  fryBelow: 0.6,
  /** Fry: the marked bite is kept while it lives and is no more than `fryKeep` × as far as the nearest (no hopping). */
  fryKeep: 1.6,
  /**
   * Fry, every life and difficulty (AI Wild playtest 7: on Wild no food was ever marked, and growth read 0 by winter):
   * in a lived summer day, out of the night, after `fryHungry` s without a bite the nearest food is marked too.
   */
  fryHungry: 8,
  /**
   * Fry: a Dolly Varden patrolling within `charNear` u that has not seen the fry (fry.ts: it warns with rings the moment
   * it does) gets a pale "not hunting yet" mark (AI first-timer 7: a big char swam right beside the fry with nothing
   * said; by the sim's rules it was no danger until its rings came).
   */
  charNear: 7,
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
  /** The entity marked (the fry's food), so the next frame can keep to it. */
  id?: number;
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

/**
 * The nearest fry food to the fish (by day, the nearest deep one when there is one). With `keep` (the id marked last
 * frame), that bite stays marked while it lives, is in the pool and is no more than FOOD_MARKS.fryKeep × as far as the
 * nearest: the mark had hopped between swarms as the fish turned and climbed (AI first-timer 7).
 */
export function nearestFryFood(food: readonly Entity[], fish: { x: number; y: number; z: number }, surfaceY: number, day: boolean, keep?: number, cold: (e: Entity) => boolean = () => true): Entity | null {
  const live = food.filter((e) => e.alive && e.state !== 'winter');
  const deep = day ? live.filter((e) => surfaceY - e.pos.y >= FOOD_MARKS.fryDayDepth && cold(e)) : [];
  const pool = deep.length ? deep : live;
  let best: Entity | null = null;
  let bd = Infinity;
  const dist = (e: Entity) => Math.hypot(e.pos.x - fish.x, e.pos.y - fish.y, e.pos.z - fish.z);
  for (const e of pool) {
    const d = dist(e);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  const kept = keep === undefined ? undefined : pool.find((e) => e.id === keep);
  if (kept && dist(kept) <= bd * FOOD_MARKS.fryKeep) return kept;
  return best;
}

const HUNTER_LABEL: Record<string, string> = { seal: 'seal passing', orca: 'orca passing', shark: 'shark passing' };

/** The words on a Dolly Varden near the fry that has not seen it. */
export const CHAR_SIGHTING = 'dolly varden · not hunting yet';

/** Dolly Varden patrolling near the fry, not hunting it (FOOD_MARKS.charNear): the nearest one, pale. */
export function charSightings(w: World): Mark[] {
  const fish = w.body.pos;
  if (w.live('trout').some((t) => t.state === 'warn' || t.state === 'chase')) return [];
  let best: Entity | null = null;
  let bd: number = FOOD_MARKS.charNear;
  for (const t of w.live('trout')) {
    if (t.state !== 'patrol') continue;
    const d = Math.hypot(t.pos.x - fish.x, t.pos.y - fish.y, t.pos.z - fish.z);
    if (d < bd) {
      bd = d;
      best = t;
    }
  }
  return best ? [{ x: best.pos.x, y: best.pos.y, z: best.pos.z, label: CHAR_SIGHTING, kind: 'sighting', id: best.id }] : [];
}

/**
 * The marks to show now. `pointFood`: the guide's step asks to feed (fry). `seasonAge`: seconds since this season at
 * sea began (Infinity outside a season).
 */
export function foodMarks(w: World, o: { pointFood: boolean; day: boolean; seasonAge: number; sinceBite?: number; keepFood?: number }): Mark[] {
  const out: Mark[] = [];
  const fish = w.body.pos;
  // Not while a hunter is after the fry (AI Wild playtest 7: "deep food · dive" beside "merganser · out to deep water"
  // and the chip's "too shallow here"): the way out is the one thing to do then.
  const hunted = w.stageId === 'fry' && (w.live('trout').some((t) => t.state === 'warn' || t.state === 'chase') || w.live('merganser').some((m) => m.state === 'warn' || m.state === 'dive' || m.state === 'chase'));
  if (w.stageId === 'fry' && o.pointFood && !hunted) {
    // Down in the cold by day: not over the weed shelf, which is warm however deep (fry.ts warmWater).
    const cold = (e: Entity) => !warmWater(w.p, e.pos.x, w.arena.surfaceY - e.pos.y);
    const f = nearestFryFood(w.live('plankton'), fish, w.arena.surfaceY, o.day, o.keepFood, cold);
    // By day it is the nearest food down in the cold, not always the swarm in view: its label says so (AI first-timer,
    // round three: the mark pointed away from gold swarms on screen, which were shallow, in a bird's reach). "Deep" only
    // when it is below the fry (AI first-timer 7: "deep food · rise" pointed up at swarms over a fry on the bottom).
    const deep = !!f && o.day && w.arena.surfaceY - f.pos.y >= FOOD_MARKS.fryDayDepth && cold(f) && f.pos.y < fish.y - FOOD_MARKS.fryBelow;
    if (f) out.push({ x: f.pos.x, y: f.pos.y, z: f.pos.z, label: deep ? 'deep food' : 'food', kind: 'food', id: f.id });
  }
  if (w.stageId === 'fry') out.push(...charSightings(w));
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
