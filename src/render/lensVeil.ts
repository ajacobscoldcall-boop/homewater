/**
 * Fellow migrants that would hide the player's fish (camera round 8b; AI Wild 8 T1044: "a fellow migrant swimming
 * between the camera and my fish filled a third of the screen"; first-timer 8, the lake's entrance: about 30 s of a
 * dark slab across the view while migrants milled round a resting fish). Render only: the sim's migrants are unchanged.
 *
 * How much of one to draw (0 none .. 1 whole): none right at the lens (its middle nearer than `gone` × the player's
 * length, whole again by `full` ×, as the smolt school-mates, LENS.mates) and none across the line of sight to the fish
 * (any of five points along its body, head to tail `a`-`b`, within `line.inner` × the player's length of the line from
 * the camera to a point `line.short` × that length short of the fish, whole again by `line.outer` ×). Pure.
 */
import { LENS } from './cameraConfig';

export interface P3 {
  x: number;
  y: number;
  z: number;
}

/** Distance from point `p` to the segment a-b. */
export function toSegment(p: P3, a: P3, b: P3): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const vz = b.z - a.z;
  const l2 = vx * vx + vy * vy + vz * vz;
  const t = l2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy + (p.z - a.z) * vz) / l2));
  return Math.hypot(a.x + vx * t - p.x, a.y + vy * t - p.y, a.z + vz * t - p.z);
}

const ramp = (x: number, lo: number, hi: number) => Math.max(0, Math.min(1, (x - lo) / (hi - lo)));

const q: P3 = { x: 0, y: 0, z: 0 };

export function migrantVeil(cam: P3, fish: P3, a: P3, b: P3, len: number): number {
  const v = LENS.migrants;
  const l = Math.max(0.05, len);
  const near = ramp(Math.hypot((a.x + b.x) / 2 - cam.x, (a.y + b.y) / 2 - cam.y, (a.z + b.z) / 2 - cam.z) / l, v.gone, v.full);
  if (near === 0) return 0;
  // The line of sight, stopping short of the fish (one beside or behind the fish is no veil).
  const fd = Math.hypot(fish.x - cam.x, fish.y - cam.y, fish.z - cam.z);
  if (fd < 1e-3) return near;
  const k = Math.max(0, 1 - (v.line.short * l) / fd);
  const end = { x: cam.x + (fish.x - cam.x) * k, y: cam.y + (fish.y - cam.y) * k, z: cam.z + (fish.z - cam.z) * k };
  let d = Infinity;
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    q.x = a.x + (b.x - a.x) * t;
    q.y = a.y + (b.y - a.y) * t;
    q.z = a.z + (b.z - a.z) * t;
    d = Math.min(d, toSegment(q, cam, end));
  }
  const across = ramp(d / l, v.line.inner, v.line.outer);
  return Math.min(near, across);
}

/**
 * Whether the veil applies: the third-person play camera only (not first person, not the egg's fixed views, and not
 * photo mode, whose free camera frames what the player chooses; review 20). Pure.
 */
export function migrantVeilOn(cameraMode: string, photo: boolean, stage: string): boolean {
  return cameraMode === 'third' && !photo && stage !== 'egg';
}
