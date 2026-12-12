/**
 * Sliding along a bank instead of sticking to it (AI first-timer, round three: a smolt pressed into the side channel's
 * outer bank, where it curves back toward the river, did not move for 140 s with forward held).
 *
 * The shallows rule in `constrain` (swim.ts) stops a fish at water too shallow for it. It keeps the fish's move along
 * one axis where it can, but where a bank runs at a slant to both axes and the fish pushes into it, both single-axis
 * moves fail and the fish is put back where it was, every step, with the current's drift lost too. This takes such a
 * step and moves the fish along the bank instead: the open way nearest its heading (turning at most a right angle),
 * at `speed` times how much of its push runs that way (at least `minShare`), never onto ground it couldn't swim into.
 * Pure: no randomness.
 */
import type { World } from './world';

/** Directions tried each side of the heading, from straight on to a right angle. */
const SLIDE_STEPS = 9;

export interface BankSlide {
  /** u/s along the bank at full thrust, heading straight along it. */
  speed: number;
  /** The least share of `speed` a fish pushing nearly straight into the bank still slides. */
  minShare: number;
}

/**
 * After a swim step that left the fish exactly where it began (x and z) while it pushed into shallow ground: slide it
 * along the bank. Returns true if it moved.
 */
export function slideAlongBank(w: World, before: { x: number; z: number }, dt: number, o: BankSlide): boolean {
  const b = w.body;
  const a = w.arena;
  if (o.speed <= 0 || b.thrust <= 0.05 || b.pos.x !== before.x || b.pos.z !== before.z) return false;
  const r = 0.3 * b.scale;
  const room = (x: number, z: number): boolean =>
    x >= a.min.x + r && x <= a.max.x - r && z >= a.min.z + r && z <= a.max.z - r && a.floor(x, z) + r <= a.surfaceY - r;
  // The open way nearest the heading, turning up to a right angle either side (the bank's line where it is straight):
  // a fish pushed straight back by the shallows rule faced ground on both axes.
  const step = Math.max(0.05, o.speed * dt * 2);
  for (let k = 1; k <= SLIDE_STEPS; k++) {
    const off = (k / SLIDE_STEPS) * (Math.PI / 2);
    for (const sgn of [1, -1]) {
      const ang = b.yaw + sgn * off;
      const dx = Math.cos(ang);
      const dz = Math.sin(ang);
      if (!room(b.pos.x + dx * step, b.pos.z + dz * step)) continue;
      // The other side may be open too: keep to the side the fish already leans toward (the smaller turn wins first).
      const v = o.speed * b.thrust * Math.max(o.minShare, Math.cos(off));
      b.pos.x += dx * v * dt;
      b.pos.z += dz * v * dt;
      b.vel.x = dx * v;
      b.vel.z = dz * v;
      const floor = a.floor(b.pos.x, b.pos.z) + r;
      if (b.pos.y < floor) b.pos.y = floor;
      return true;
    }
  }
  return false;
}
