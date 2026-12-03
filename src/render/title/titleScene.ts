/**
 * The title backdrop's scripted moment (pure: no three.js, no DOM, no World.rng).
 *
 * - Which place it shows: the default spawning creek, or where the player's line is
 *   (its home grounds by habitat; the nursery lake while the fish is young; the open sea).
 * - Where each fish is at time t: spawners holding over the gravel, a female rolling
 *   onto her side to dig now and then; a school milling in the lake or at sea.
 * - The camera's slow drift.
 *
 * Every motion is periodic in TITLE.loop seconds, so the moment loops without a seam.
 * Nothing here touches the simulation or the save.
 */
import type { Habitat } from '../../sim/types';
import { TITLE } from './titleConfig';

export type TitlePlace = 'creek' | 'river' | 'beach' | 'lake' | 'sea';
export const TITLE_PLACES: readonly TitlePlace[] = ['creek', 'river', 'beach', 'lake', 'sea'];
export const DEFAULT_PLACE: TitlePlace = 'creek';

/** What of the save the backdrop reads (a SaveFile fits). */
export interface TitleSaveInfo {
  lineage: { extinct?: boolean; current: { habitat?: Habitat | null } };
  life: { checkpoint: { stageIndex: number } } | null;
}

const GROUNDS: Record<Habitat, TitlePlace> = { creek: 'creek', river: 'river', beach: 'beach' };

/**
 * Where the line is: no save or an extinct line, the default creek; a life in the egg,
 * fry or smolt stage, the nursery lake; at sea, the sea; otherwise (the return, the
 * grounds, or between lives) the line's home grounds.
 */
export function titlePlaceFor(save: TitleSaveInfo | null): TitlePlace {
  if (!save || save.lineage.extinct) return DEFAULT_PLACE;
  const home = GROUNDS[save.lineage.current.habitat ?? 'creek'] ?? DEFAULT_PLACE;
  const stage = save.life?.checkpoint.stageIndex;
  if (stage === undefined) return home;
  if (stage <= 2) return 'lake';
  if (stage === 3) return 'sea';
  return home;
}

/** `?title=<place>` picks a place for review shots; anything else is ignored. */
export function titlePlaceParam(v: string | null): TitlePlace | null {
  return v && (TITLE_PLACES as readonly string[]).includes(v) ? (v as TitlePlace) : null;
}

export type TitleFishLook = 'spawnMale' | 'spawnFemale' | 'ocean' | 'fry';

export interface TitleFish {
  look: TitleFishLook;
  /** Body: hump and kype for spawning males. */
  hump: number;
  kype: number;
  depth: number;
  scale: number;
  kind: 'hold' | 'dig' | 'school';
  /** Holding place (hold, dig) or the centre of the school's circle (school). */
  x: number;
  y: number;
  z: number;
  /** School: radius of its circle and its own height offset. */
  r: number;
  /** Per-fish phase (0..1) and a second hash. */
  a: number;
  b: number;
}

export interface FishPose {
  x: number;
  y: number;
  z: number;
  /** Heading, as the sim's yaw (atan2(vz, vx)); the renderer turns by -yaw. */
  yaw: number;
  /** Roll onto the side (digging). */
  roll: number;
  pitch: number;
  /** Swim wave: phase and amplitude (fishMesh setSwim). */
  phase: number;
  amp: number;
}

/** Repeatable 0..1 from integers (a fixed hash, not the sim's Rng). */
export function hash01(i: number, salt: number): number {
  let h = (i * 374761393 + salt * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Angular frequency of k whole cycles per loop. */
const cyc = (k: number) => (2 * Math.PI * k) / TITLE.loop;
/** A rate in rad/s rounded to whole cycles per loop, so it comes round with everything else. */
const looped = (rate: number) => cyc(Math.max(1, Math.round((rate * TITLE.loop) / (2 * Math.PI))));

/** Spawners on the grounds, pairs first so a short list still has a female and her male. Places relative to the creek. */
const SPAWNERS: { x: number; z: number; f: boolean }[] = [
  // Seen from the camera, the near pair and their neighbours sit right of the menu card, the rest upstream to its left.
  { x: 22.2, z: 0.4, f: true },
  { x: 22.6, z: -0.4, f: false },
  { x: 27.6, z: -2.6, f: true },
  { x: 28.3, z: -3.3, f: false },
  { x: 24.4, z: 1.8, f: true },
  { x: 31.5, z: -1.6, f: false },
  { x: 20.6, z: 1.6, f: false },
  { x: 30.2, z: 0.6, f: true },
  { x: 33.5, z: -3.0, f: false },
  { x: 25.8, z: 2.9, f: false },
]

/** Gravel patches the spawners hold over (x, z, cobble). */
export const TITLE_PATCHES: [number, number, number][] = [
  [22.2, 0.1, 0.2],
  [27.8, -2.8, 0.16],
  [24.4, 2.0, 0.24],
]

/** Weed beds on the lake's shelf (x, z, size). */
export const TITLE_WEEDS: [number, number, number][] = Array.from({ length: 34 }, (_, i) => [-29 + 9.5 * hash01(i, 11), -12 + 24 * hash01(i, 12), 0.5 + 0.5 * hash01(i, 13)]);

/** The fish of a place: n is the graphics level's count; floor(x, z) is the arena's bed. */
export function titleFish(place: TitlePlace, n: number, floor: (x: number, z: number) => number): TitleFish[] {
  if (place === 'lake' || place === 'sea') {
    const sea = place === 'sea';
    const count = Math.round(n * (sea ? 2.4 : 3));
    const c = sea ? { x: 30, y: -7.5, z: 30 } : { x: -15.5, y: -4.2, z: 0 };
    return Array.from({ length: count }, (_, i) => {
      const a = hash01(i, 1);
      const b = hash01(i, 2);
      return {
        look: sea ? 'ocean' : 'fry',
        hump: 0,
        kype: 0,
        depth: sea ? 1 : 0.95,
        scale: sea ? 0.9 + 0.2 * b : 0.42 + 0.1 * b,
        kind: 'school',
        x: c.x,
        y: c.y + (b - 0.5) * (sea ? 2.4 : 1.4),
        z: c.z,
        r: (sea ? 3 : 1.6) + (sea ? 4 : 2.2) * hash01(i, 3),
        a,
        b,
      };
    });
  }
  // The grounds: the same layout in each habitat; the lake beach's fish sit nearer its shore.
  const dz = place === 'beach' ? 1.5 : 0;
  return SPAWNERS.slice(0, n).map((s, i) => {
    const z = s.z + dz;
    const female = s.f;
    return {
      look: female ? 'spawnFemale' : 'spawnMale',
      hump: female ? 0.15 : 0.85 + 0.15 * hash01(i, 4),
      kype: female ? 0 : 0.8 + 0.2 * hash01(i, 5),
      depth: female ? 1.05 : 1.15,
      scale: female ? 0.92 : 1 + 0.12 * hash01(i, 6),
      kind: female && i % 4 === 0 ? 'dig' : 'hold',
      x: s.x,
      y: floor(s.x, z) + (female ? 0.42 : 0.55),
      z,
      r: 0,
      a: hash01(i, 1),
      b: hash01(i, 2),
    };
  });
}

/** Where a fish is at time t (seconds). */
export function fishPose(f: TitleFish, t: number): FishPose {
  const p = f.a * Math.PI * 2;
  const q = f.b * Math.PI * 2;
  if (f.kind === 'school') {
    // Milling round the centre, each on its own circle and height; slow at sea, quicker for fry.
    const sea = f.look === 'ocean';
    const dir = f.b < 0.5 && !sea ? -1 : 1;
    const w = cyc(sea ? 2 : 3) * dir;
    const ang = w * t + p;
    const rr = f.r + 0.3 * Math.sin(cyc(5) * t + q);
    const x = f.x + Math.cos(ang) * rr;
    const z = f.z + Math.sin(ang) * rr * (sea ? 0.7 : 0.85);
    const y = f.y + 0.35 * Math.sin(cyc(4) * t + p);
    const vx = -Math.sin(ang) * w;
    const vz = Math.cos(ang) * w * (sea ? 0.7 : 0.85);
    return { x, y, z, yaw: Math.atan2(vz, vx), roll: 0, pitch: 0.08 * Math.cos(cyc(4) * t + p), phase: looped(sea ? 7 : 11) * t + p, amp: sea ? 0.06 : 0.07 };
  }
  // Holding against the current, heading upstream (+x): small drifts and corrections.
  let x = f.x + 0.22 * Math.sin(cyc(3) * t + p);
  const z = f.z + 0.28 * Math.sin(cyc(2) * t + q);
  let y = f.y + 0.05 * Math.sin(cyc(5) * t + q);
  const yaw = 0.14 * Math.sin(cyc(2) * t + q + 1.2) + 0.06 * Math.sin(cyc(7) * t + p);
  let roll = 0;
  let amp = 0.045;
  // A fixed beat per fish (a beat that changed with time would jump: the phase is rate x t).
  const rate = 5 + 1.6 * f.b + (f.kind === 'dig' ? 2 : 0);
  if (f.kind === 'dig') {
    // Every so often she turns onto her side and beats her tail against the gravel.
    const k = digStrength(t, f.a);
    roll = 1.15 * k;
    amp += 0.13 * k;
    y -= 0.12 * k;
    x -= 0.15 * k;
  }
  // Rate rounded so the phase comes round with the loop.
  return { x, y, z, yaw, roll, pitch: 0.03 * Math.sin(cyc(4) * t + p), phase: looped(rate) * t + p, amp };
}

/** The dig: 0 most of the time, rising to 1 for about two seconds, seven times a loop. */
export function digStrength(t: number, a: number): number {
  const s = Math.sin(cyc(7) * t + a * Math.PI * 2);
  return Math.max(0, (s - 0.86) / 0.14) ** 1.5;
}

export interface TitleCamera {
  pos: [number, number, number];
  look: [number, number, number];
}

/** The camera's frame per place: where it sits and looks, and how far it drifts. */
const FRAMES: Record<TitlePlace, { pos: [number, number, number]; look: [number, number, number]; drift: [number, number, number] }> = {
  // Low beside the gravel, looking up across the spawners at Snell's window and the bank above.
  creek: { pos: [21.0, -1.9, -4.4], look: [22.9, 0.1, 1.6], drift: [1.4, 0.1, 0.4] },
  river: { pos: [21.0, -3.2, -4.2], look: [22.9, -1.0, 1.6], drift: [1.4, 0.14, 0.4] },
  beach: { pos: [21.0, -2.8, -2.1], look: [22.9, -0.8, 3.6], drift: [1.4, 0.12, 0.35] },
  lake: { pos: [-12.0, -5.5, -3.8], look: [-16, -2.5, 0.8], drift: [1.0, 0.2, 0.6] },
  sea: { pos: [31.0, -9.5, 21.5], look: [30, -6.0, 30], drift: [2.0, 0.35, 0.9] },
};

/** The camera at time t: a slow loop around its frame, the look point swaying a little the other way. */
export function titleCamera(place: TitlePlace, t: number): TitleCamera {
  const f = FRAMES[place];
  const s1 = Math.sin(cyc(1) * t);
  const c1 = Math.cos(cyc(1) * t);
  const s2 = Math.sin(cyc(2) * t + 0.7);
  return {
    pos: [f.pos[0] + f.drift[0] * s1, f.pos[1] + f.drift[1] * s2, f.pos[2] + f.drift[2] * c1],
    look: [f.look[0] - 0.4 * f.drift[0] * s1, f.look[1] + 0.5 * f.drift[1] * c1, f.look[2] - 0.3 * f.drift[2] * s2],
  };
}
