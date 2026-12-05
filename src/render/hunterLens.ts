/**
 * Hunters at the lens (fresh look 2, item 5): pure rules, no three.js, so they can be unit tested.
 *
 * - `lensPress`: how hard a hunter's drawn body presses on where the play camera would be, and which way to swing
 *   away from it. The camera rig (cameraRig.ts) eases its boom longer and aside by it (`LensEase`).
 * - `beatWideSpot`: in a death beat, where the camera goes so a big killer carrying the fish off reads as an animal
 *   rather than a dark shape filling the frame (gore.ts).
 *
 * Render only: nothing here changes what the sim does or when it warns. Tuning: cameraConfig.ts `LENS`.
 */
import { LENS } from './cameraConfig';

export interface P3 {
  x: number;
  y: number;
  z: number;
}

/** A hunter's drawn body as a capsule: the segment a-b, `r` thick. */
export interface Capsule {
  a: P3;
  b: P3;
  r: number;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** The point of segment a-b nearest p. */
export function nearestOnSegment(p: P3, a: P3, b: P3): P3 {
  const ux = b.x - a.x;
  const uy = b.y - a.y;
  const uz = b.z - a.z;
  const l2 = ux * ux + uy * uy + uz * uz;
  const t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((p.x - a.x) * ux + (p.y - a.y) * uy + (p.z - a.z) * uz) / l2)) : 0;
  return { x: a.x + ux * t, y: a.y + uy * t, z: a.z + uz * t };
}

/** How far p is from the surface of a capsule (negative inside it). */
export function capsuleGap(p: P3, c: Capsule): number {
  const q = nearestOnSegment(p, c.a, c.b);
  return Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) - c.r;
}

/** True if a body lies across the line of sight from the camera to the fish (sampled along it, ends left out). */
export function blocksSight(cam: P3, fish: P3, body: Capsule): boolean {
  const n = 10;
  for (let i = 1; i < n; i++) {
    const k = i / n;
    const p = { x: cam.x + (fish.x - cam.x) * k, y: cam.y + (fish.y - cam.y) * k, z: cam.z + (fish.z - cam.z) * k };
    if (capsuleGap(p, body) < 0) return true;
  }
  return false;
}

export interface LensPress {
  /** 0..1: how hard the nearest body presses on the lens. */
  weight: number;
  /** +1 or -1: which way to turn the boom (added to its yaw) to swing the camera away from the body. */
  side: number;
  /** 1 when the body is between the camera and the fish's far side (a longer boom backs away from it), else 0. */
  ahead: number;
}

export const NO_PRESS: LensPress = { weight: 0, side: 1, ahead: 0 };

/**
 * How hard hunters' bodies press on a camera at `cam` (where it would be with no press) on a boom of length
 * `boom` from the fish at `fish`. Bodies whose surface is within `LENS.outer` × boom of the camera press, fully
 * within `LENS.inner` ×. The strongest press wins.
 */
export function lensPress(cam: P3, fish: P3, bodies: readonly Capsule[], boom: number): LensPress {
  let best: LensPress = NO_PRESS;
  const outer = LENS.outer * boom;
  const inner = LENS.inner * boom;
  const cx = cam.x - fish.x;
  const cy = cam.y - fish.y;
  const cz = cam.z - fish.z;
  const c2 = cx * cx + cy * cy + cz * cz;
  for (const body of bodies) {
    const q = nearestOnSegment(cam, body.a, body.b);
    const gap = Math.hypot(cam.x - q.x, cam.y - q.y, cam.z - q.z) - body.r;
    const weight = 1 - smooth(inner, outer, gap);
    if (weight <= best.weight) continue;
    // Which side of the camera's bearing from the fish the body lies on (seen from above): swing the other way.
    // The camera's bearing turns with the boom's yaw, so a positive delta wants a negative turn.
    const delta = wrap(Math.atan2(q.z - fish.z, q.x - fish.x) - Math.atan2(cz, cx));
    const side = delta > 0 ? -1 : 1;
    // Along the line from the fish out to the camera: short of the camera means a longer boom backs away from it,
    // unless the body lies across the line of sight to the fish: backing off would only show it whole in front of
    // the fish (the fade takes care of that), so then the camera only swings.
    const t = c2 > 1e-9 ? ((q.x - fish.x) * cx + (q.y - fish.y) * cy + (q.z - fish.z) * cz) / c2 : 0;
    best = { weight, side, ahead: t < 1 && !blocksSight(cam, fish, body) ? 1 : 0 };
  }
  return best;
}

const follow = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/**
 * The press, eased: `longer` (0..1, share of LENS.longer) and `swing` (-1..1, share of LENS.swing). A stronger
 * press takes over at once; a weaker one waits LENS.hold seconds, so one hunter passing moves the camera once.
 * The side is kept while the camera is swung, so a body crossing the camera's line doesn't swing it through it.
 * Reduced motion: no swing at all, and the boom cuts to its longer length and back (with LENS.cutHold) instead of easing.
 */
export class LensEase {
  longer = 0;
  swing = 0;
  private want: LensPress = NO_PRESS;
  private holdLeft = 0;
  private cut = false;
  private cutLeft = 0;

  reset(): void {
    this.longer = 0;
    this.swing = 0;
    this.want = NO_PRESS;
    this.holdLeft = 0;
    this.cut = false;
    this.cutLeft = 0;
  }

  step(p: LensPress, dt: number, reducedMotion: boolean): void {
    if (p.weight >= this.want.weight - 1e-6) {
      this.want = p;
      if (p.weight > 0) this.holdLeft = LENS.hold;
    } else if (this.holdLeft > 0) this.holdLeft -= dt;
    else this.want = p;
    const want = this.want;
    if (reducedMotion) {
      // Cut, don't swing: the boom jumps to its longer length while pressed and back once clear for a moment.
      this.swing = 0;
      if (want.weight >= LENS.cutAt && want.ahead > 0) {
        this.cut = true;
        this.cutLeft = LENS.cutHold;
      } else if (this.cut && (this.cutLeft -= dt) <= 0) this.cut = false;
      this.longer = this.cut ? 1 : 0;
      return;
    }
    this.cut = false;
    const side = Math.abs(this.swing) > 0.05 ? Math.sign(this.swing) : want.side;
    const swingWant = side * want.weight;
    const longerWant = want.ahead * want.weight;
    this.swing += (swingWant - this.swing) * follow(Math.abs(swingWant) > Math.abs(this.swing) ? LENS.followIn : LENS.followOut, dt);
    this.longer += (longerWant - this.longer) * follow(longerWant > this.longer ? LENS.followIn : LENS.followOut, dt);
  }
}

/** Visibility of a part of a hunter at `dist` from the lens, for a camera `fishDist` from the fish (0 gone .. 1 drawn). */
export function lensFadeAt(dist: number, fishDist: number): number {
  return smooth(LENS.fade.gone * fishDist, LENS.fade.full * fishDist, dist);
}

/**
 * Death beat: where the camera should go so a killer of `size` (half its length plus its thickness) reads whole.
 * `centre` is the middle of the moment (between the fish and the killer), `away` the horizontal way the killer
 * swims off, `cam` the camera now. Returns null when it already fits. `clear(origin, dir, len)` says how far a
 * camera can go from origin along unit dir (scenery, banks, surface); of the two sides, the one with more room wins,
 * the camera's own side on a tie.
 */
export function beatWideSpot(centre: P3, away: { x: number; z: number }, cam: P3, size: number, clear: (o: P3, d: P3, len: number) => number): P3 | null {
  const B = LENS.beat;
  const now = Math.hypot(cam.x - centre.x, cam.y - centre.y, cam.z - centre.z);
  const want = Math.min(B.maxDist, size * B.fit);
  if (want <= now) return null;
  const al = Math.hypot(away.x, away.z) || 1;
  const ax = away.x / al;
  const az = away.z / al;
  // Side-on to the way it swims, a little behind square; up by `rise`.
  const dirFor = (sign: number): P3 => {
    const px = -az * sign;
    const pz = ax * sign;
    const x = px * Math.cos(B.angle) - ax * Math.sin(B.angle);
    const z = pz * Math.cos(B.angle) - az * Math.sin(B.angle);
    const l = Math.hypot(x, B.rise, z);
    return { x: x / l, y: B.rise / l, z: z / l };
  };
  const camSide = (cam.x - centre.x) * -az + (cam.z - centre.z) * ax >= 0 ? 1 : -1;
  const d1 = dirFor(camSide);
  const d2 = dirFor(-camSide);
  const c1 = clear(centre, d1, want);
  const c2 = clear(centre, d2, want);
  const [dir, len] = c2 > c1 + 0.25 ? [d2, c2] : [d1, c1];
  const dist = Math.min(want, len);
  if (dist <= now) return null;
  return { x: centre.x + dir.x * dist, y: centre.y + dir.y * dist, z: centre.z + dir.z * dist };
}
