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
import { foodAhead, oceanView } from '../sim/stages/ocean';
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
  /**
   * Fry: once a kept bite reads "deep food" it keeps the word while it is still at least this far (u) below the fry (AI
   * Wild playtest 8: "food · rise" and "deep food · dive" took turns every half second as the fry climbed and sank
   * round the line `fryBelow` draws).
   */
  fryBelowKeep: 0.15,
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
  /**
   * With the meeting mark (AI playtests 9): the next bite's place shows this soon after a bite (the eaten-this-season
   * chip shows the bite meanwhile), not after `seaHungry`: for 4 s after each bite a fish at the patch had no mark.
   */
  seaHungryMeet: 1.2,
  /**
   * At sea, where to meet the bite rather than the bite (AI first-timer and Wild playtests 9: the bites circle their
   * patch at 2-8 u/s, faster than a short turn read 0.8 s late can follow, so every turn swung the fish past the mark and
   * a season of chasing brought 2-5 bites). The mark sits where a bite will be once the fish can be there: a reader's
   * `seaReact` s, then a turn at the sim's own `swim.turnRate` and a swim at `seaSpeed` u/s to within `seaEat` u of it
   * (the sim eats within 1.1 u), sought `seaFrom`..`seaTo` s ahead in `seaStep` s steps (ocean.ts foodAhead, the bite's
   * own orbit and its patch's drift). The bite and its meeting time are kept (`keepSea`), so the mark holds still in
   * the water; it is chosen again only once the bite is eaten or gone, or `seaMissed` s after the meeting time (dropping
   * a meeting the fish looked too slow for sent the mark hopping on 4 reads in 10). Within `seaWait` u of the place, with
   * the bite still to come, the mark says to wait for it.
   */
  seaReact: 0.9,
  /** A reader turns in short taps: about this share of the sim's full turn rate over a turn. */
  seaTurnShare: 0.5,
  seaSpeed: 4,
  seaEat: 0.9,
  seaFrom: 0.6,
  seaTo: 4,
  seaStep: 0.2,
  seaMissed: 0.6,
  /** The forward model's step (s). */
  seaDt: 0.1,
  seaWait: 1.4,
  seaGlideCone: 0.5,
  /**
   * A meeting above or below the fish costs a climb or a dive at `seaClimb` u/s beyond `seaLevel` u (a rise or dive read
   * late carries the fish well past the place: the screen player's fish went from 12 u down to the surface and back
   * chasing "rise" and "dive" words), so the place chosen is at the fish's own depth where a bite passes there.
   */
  seaLevel: 0.4,
  seaClimb: 0.5,
  /** The bites weighed for the meeting place: the nearest `seaChoose` to the fish. */
  seaChoose: 24,
} as const;

/** Off for before-and-after probes (tests only): the sea's bite marked where it is, as before AI playtests 9. */
export const SEA_MEET = { on: true };

export type MarkKind = 'food' | 'sighting';

export interface Mark {
  x: number;
  y: number;
  z: number;
  label: string;
  kind: MarkKind;
  /** The entity marked (the fry's food; at sea the bite to meet), so the next frame can keep to it. */
  id?: number;
  /** At sea: the stage time the marked bite is met at its place (the next frame keeps it: `keepSea`). */
  meetAt?: number;
  /** At sea: the fish is at the meeting place and the bite is still to come: wait for it. */
  wait?: boolean;
}

/** The sea's kept meeting: the bite and when it is met (foodMarks' `keepSea`). */
export interface SeaMeet {
  id: number;
  at: number;
}

/**
 * Seconds for the fish to be within `seaEat` of a point, as a player reading the mark swims there: for `seaReact` s the
 * fish goes on as it is, then it turns toward the point in taps (`seaTurnShare` of the sim's own `swim.turnRate`) while
 * swimming on at `seaSpeed` u/s, a little forward model in `seaDt` steps out to `seaTo` s (a place close beside the fish
 * takes a loop, not a turn on the spot); a climb or a dive beyond `seaLevel` u runs alongside at `seaClimb` u/s. Infinity
 * if it can't be reached by then. Pure.
 */
export function reachTime(w: World, p: { x: number; y: number; z: number }, within = Infinity): number {
  const F = FOOD_MARKS;
  const b = w.body;
  const climb = Math.max(0, Math.abs(p.y - b.pos.y) - F.seaLevel) / F.seaClimb;
  const flat = Math.hypot(p.x - b.pos.x, p.z - b.pos.z);
  // Already there (waiting for the bite, as the mark says).
  if (flat < F.seaWait) return climb;
  // Not by `within` even in a straight line: no need to model the way (the search below asks many places a frame).
  if (Math.max(climb, F.seaReact + (flat - F.seaEat) / F.seaSpeed) > within) return Infinity;
  let x = b.pos.x + b.vel.x * F.seaReact;
  let z = b.pos.z + b.vel.z * F.seaReact;
  let yaw = b.yaw;
  const rate = w.p.get('swim.turnRate') * F.seaTurnShare;
  for (let t = F.seaReact; t <= F.seaTo + F.seaReact + 1e-9; t += F.seaDt) {
    const dx = p.x - x;
    const dz = p.z - z;
    if (Math.hypot(dx, dz) < F.seaEat) return Math.max(t, F.seaReact + climb);
    const want = Math.atan2(dz, dx) - yaw;
    yaw += Math.max(-rate * F.seaDt, Math.min(rate * F.seaDt, Math.atan2(Math.sin(want), Math.cos(want))));
    x += Math.cos(yaw) * F.seaSpeed * F.seaDt;
    z += Math.sin(yaw) * F.seaSpeed * F.seaDt;
  }
  return Infinity;
}

/**
 * Is the fish at the meeting place, or will it glide there once it lets go (the sim's drag slows a fish swimming at
 * 4 u/s over about 2.5 u: told to wait only at the place, the screen player coasted past every one)? Within `seaWait` u,
 * or, heading for it within `seaGlideCone` rad, within the glide plus `seaEat` u; and within `seaWait` u up or down.
 * Pure.
 */
export function waitHere(w: World, p: { x: number; y: number; z: number }): boolean {
  const F = FOOD_MARKS;
  const b = w.body;
  if (Math.abs(p.y - b.pos.y) > F.seaWait) return false;
  const dx = p.x - b.pos.x;
  const dz = p.z - b.pos.z;
  const d = Math.hypot(dx, dz);
  if (d < F.seaWait) return true;
  const speed = Math.hypot(b.vel.x, b.vel.z);
  const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dz, dx) - b.yaw), Math.cos(Math.atan2(dz, dx) - b.yaw)));
  return off < F.seaGlideCone && d < speed / w.p.get('swim.drag') + F.seaEat;
}

/**
 * The place to meet a bite at sea, and the bite (AI playtests 9): the kept meeting until it is missed, else the
 * earliest meeting the fish can make among the nearest bites. Null when none can be made within `seaTo` s. Pure.
 */
export function seaMeeting(w: World, bites: readonly Entity[], keep?: SeaMeet | null): { bite: Entity; x: number; y: number; z: number; meetAt: number } | null {
  const F = FOOD_MARKS;
  const now = w.stageTime;
  if (keep) {
    const h = bites.find((e) => e.id === keep.id && e.alive);
    if (h && now <= keep.at + F.seaMissed) {
      const p = foodAhead(w, h, Math.max(0, keep.at - now));
      if (p) return { bite: h, ...p, meetAt: keep.at };
    }
  }
  const fish = w.body.pos;
  const near = [...bites].filter((e) => e.alive).sort((a, b) => Math.hypot(a.pos.x - fish.x, a.pos.y - fish.y, a.pos.z - fish.z) - Math.hypot(b.pos.x - fish.x, b.pos.y - fish.y, b.pos.z - fish.z)).slice(0, F.seaChoose);
  let best: { bite: Entity; x: number; y: number; z: number; meetAt: number } | null = null;
  for (const h of near) {
    for (let t = F.seaFrom; t <= F.seaTo + 1e-9 && (!best || now + t < best.meetAt); t += F.seaStep) {
      const p = foodAhead(w, h, t);
      if (!p) break;
      if (reachTime(w, p, t) <= t) {
        best = { bite: h, ...p, meetAt: now + t };
        break;
      }
    }
  }
  return best;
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
export function foodMarks(w: World, o: { pointFood: boolean; day: boolean; seasonAge: number; sinceBite?: number; keepFood?: number; keepDeep?: boolean; keepSea?: SeaMeet | null }): Mark[] {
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
    // (`keepDeep`: the same bite read "deep food" last frame, so it keeps the word a little longer: fryBelowKeep.)
    const below = o.keepDeep && f?.id === o.keepFood ? FOOD_MARKS.fryBelowKeep : FOOD_MARKS.fryBelow;
    const deep = !!f && o.day && w.arena.surfaceY - f.pos.y >= FOOD_MARKS.fryDayDepth && cold(f) && f.pos.y < fish.y - below;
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
    // Far from both, or between the two distances that once left a fish 12-16 u from a patch with no mark of any kind
    // (AI playtests 9: the screen player drifted 14 s there): the patch marks show whenever no bite can be marked.
    const far = patches.every((p) => Math.hypot(p.x - fish.x, p.y - fish.y, p.z - fish.z) > Math.min(FOOD_MARKS.seaFar, SEA_MEET.on ? FOOD_MARKS.seaNear : Infinity));
    if (patches.length && (o.seasonAge < FOOD_MARKS.seaShow || far)) {
      for (const p of patches) out.push({ x: p.x, y: p.y, z: p.z, label: p.rich ? 'thick food' : 'thin food', kind: 'food' });
    }
    // At a patch: the nearest bite, while the guide asks to feed or the fish has gone a while without one.
    const near = patches.find((p) => Math.hypot(p.x - fish.x, p.y - fish.y, p.z - fish.z) < FOOD_MARKS.seaNear);
    if (near && (o.pointFood || (o.sinceBite ?? 0) >= (SEA_MEET.on ? FOOD_MARKS.seaHungryMeet : FOOD_MARKS.seaHungry))) {
      const here = w.live('herring').filter((e) => e.home && Math.hypot(e.home.x - near.x, e.home.z - near.z) < 0.01);
      const meet = SEA_MEET.on ? seaMeeting(w, here, o.keepSea) : null;
      if (meet) {
        const wait = waitHere(w, meet) && meet.meetAt > w.stageTime;
        out.push({ x: meet.x, y: meet.y, z: meet.z, label: 'food', kind: 'food', id: meet.bite.id, meetAt: meet.meetAt, ...(wait ? { wait } : {}) });
      } else {
        const bite = nearestFryFood(here, fish, w.arena.surfaceY, false);
        if (bite) out.push({ x: bite.pos.x, y: bite.pos.y, z: bite.pos.z, label: 'food', kind: 'food' });
      }
    }
  }
  return out;
}
