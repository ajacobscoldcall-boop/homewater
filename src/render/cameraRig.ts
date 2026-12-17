/**
 * The third-person play camera (render only; reads sim state, never writes it).
 *
 * - Two views (cameraConfig.ts `views`): `chase` (default) hangs low near the fish's depth, a little above,
 *   behind and off to one side, so the fish is seen side-on in silhouette with the surface in view; `high`
 *   hangs behind and above, looking down on the back (the feel pass's view).
 * - Side-on framing (`CameraAim.side`, chase only) for the spawning act, fights and leaps at the falls.
 * - A soft look toward a hot threat (`CameraAim.threat`), off with reduced motion.
 * - Hangs on a boom behind the fish. The boom's heading follows the
 *   fish's with a little lag, so a turn swings the fish across the frame and
 *   shows which way it is going; the gaze looks slightly ahead of the fish.
 * - Never clips: the boom is marched against the scenery's ground (banks
 *   included), the sim's walls, and solid scenery (rocks, logs, roots) through
 *   an optional ray probe. It pulls in when blocked (and rises when pulled in
 *   too far), and eases back out slowly.
 * - Stays under the water surface, which is a hard visual line.
 * - A short shake on a near miss, off with reduced motion.
 * - Hunters at the lens (`CameraAim.hunters`): a hunter's body coming close to where the camera would be eases the
 *   boom longer and aside, away from it (hunterLens.ts); with reduced motion it cuts instead of swinging.
 *
 * Plain vector maths so it can be unit tested without WebGL. Tuning: cameraConfig.ts.
 */
import { CAMERA, LENS, type CameraView } from './cameraConfig';
import { LensEase, lensPress, NO_PRESS, type Capsule } from './hunterLens';

export interface V3 {
  x: number;
  y: number;
  z: number;
}

export interface CameraBox {
  min: V3;
  max: V3;
}

/** What the camera must stay clear of. */
export interface CameraProbe {
  surfaceY: number;
  /** Height of the ground at (x, z): riverbed and banks. */
  ground(x: number, z: number): number;
  walls?: readonly CameraBox[];
  /** Distance from `from` along unit `dir` to the first solid scenery, or Infinity (up to `max`). */
  rayHit?(from: V3, dir: V3, max: number): number;
  /**
   * The same ray without the soft keep-out round scenery (the rapids' boulders' reach across the water, sceneryProbe.ts
   * keepOutHit): only solid scenery and ending inside a boulder. Used when the camera, kept out of every soft zone, could
   * only sit against the fish (camera round 8: it went in front of the fish instead).
   */
  rayHitHard?(from: V3, dir: V3, max: number): number;
  /**
   * "Running dry": where the fish lies stranded the bed stands above the falling surface, so no place under the
   * surface is out of the ground there; the camera may then rise above the water to keep the fish in view.
   */
  dryBed?: boolean;
}

/** What the camera should frame besides the fish. All optional; the Renderer fills it from sim views each frame. */
export interface CameraAim {
  /** 0..1: how far to swing round to a side-on view (spawning act, fight, leap). Chase view only. */
  side?: number;
  /** A point to centre the side-on view on (e.g. between the fish and a rival), with `spread` extra boom length. */
  centre?: V3 | null;
  spread?: number;
  /** A hot threat to bring on screen, and how strongly (0..1). Pass null while a cinematic shot plays. */
  threat?: V3 | null;
  threatWeight?: number;
  /** How far the boom may swing toward the threat (rad); `CAMERA.threat.maxSwing` when absent. */
  threatSwing?: number;
  /**
   * The threat charges in a straight line (an orca, a salmon shark): coming down the camera's line of sight it can't be
   * judged until it fills the screen (AI Documentary playtest 6), so the boom swings at least `CAMERA.threat.lineSwing`
   * aside while it lies within `lineCone` of that line, ahead or behind, and its path is seen across the frame.
   */
  threatCharge?: boolean;
  /** Hunters' drawn bodies near the fish (hunterLens.ts): the camera keeps clear of them. */
  hunters?: readonly Capsule[];
  /** 0..1: how far to bring the chase view in behind the fish, off its side (a gillnet line ahead on the return: the
   *  way the fish is heading is then the middle of the screen; AI first-timer fixes). */
  lineUp?: number;
}

export interface FishPose {
  pos: V3;
  vel: V3;
  yaw: number;
  pitch: number;
  scale: number;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const follow = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const heading = (yaw: number, pitch: number, out: V3): V3 => {
  // Same convention as the sim's headingVec.
  const c = Math.cos(pitch);
  out.x = Math.cos(yaw) * c;
  out.y = Math.sin(pitch);
  out.z = Math.sin(yaw) * c;
  return out;
};

/** True if a point is inside the ground or a wall (with a margin). */
export function blockedAt(p: V3, probe: CameraProbe, margin: number): boolean {
  if (p.y < probe.ground(p.x, p.z) + margin) return true;
  for (const b of probe.walls ?? []) {
    if (p.x > b.min.x - margin && p.x < b.max.x + margin && p.z > b.min.z - margin && p.z < b.max.z + margin && p.y < b.max.y + margin && p.y > b.min.y - margin) return true;
  }
  return false;
}

/** How far a point is from the ground and the walls (0 if inside). */
export function clearanceAt(p: V3, probe: CameraProbe): number {
  let c = p.y - probe.ground(p.x, p.z);
  for (const b of probe.walls ?? []) {
    if (p.y > b.max.y || p.y < b.min.y) continue;
    const dx = Math.max(b.min.x - p.x, 0, p.x - b.max.x);
    const dz = Math.max(b.min.z - p.z, 0, p.z - b.max.z);
    c = Math.min(c, Math.hypot(dx, dz));
  }
  return Math.max(0, c);
}

/**
 * How far along a boom from `origin` (unit `dir`, length `len`) the camera can
 * go without entering the ground, a wall or solid scenery.
 */
export function clearLength(origin: V3, dir: V3, len: number, probe: CameraProbe, margin: number = CAMERA.margin, samples: number = CAMERA.samples, hard = false): number {
  const at = (t: number, out: V3) => {
    out.x = origin.x + dir.x * t;
    out.y = origin.y + dir.y * t;
    out.z = origin.z + dir.z * t;
    return out;
  };
  const p = { x: 0, y: 0, z: 0 };
  // The fish may be lying right on the bed or against a wall: the margin grows from what it has there,
  // so the start of the boom is never "blocked" just for being next to the fish.
  const start = Math.max(0, Math.min(margin, clearanceAt(origin, probe) - 0.01));
  const marginAt = (t: number) => Math.min(margin, start + 0.3 * t);
  let clear = len;
  let lo = 0;
  for (let i = 1; i <= samples; i++) {
    const t = (i / samples) * len;
    if (blockedAt(at(t, p), probe, marginAt(t))) {
      // Refine between the last clear sample and this one.
      let hi = t;
      for (let k = 0; k < 5; k++) {
        const mid = (lo + hi) / 2;
        if (blockedAt(at(mid, p), probe, marginAt(mid))) hi = mid;
        else lo = mid;
      }
      clear = lo;
      break;
    }
    lo = t;
  }
  const hit = hard && probe.rayHitHard ? probe.rayHitHard : probe.rayHit;
  if (hit) {
    const d = hit(origin, dir, len + margin);
    if (Number.isFinite(d)) clear = Math.min(clear, Math.max(0, d - margin));
  }
  return clear;
}

export class CameraRig {
  readonly pos: V3 = { x: 0, y: 0, z: 0 };
  readonly look: V3 = { x: 0, y: 0, z: 0 };
  private yaw = 0;
  private pitch = 0;
  private pivot: V3 = { x: 0, y: 0, z: 0 };
  private boom = -1;
  private started = false;
  private shakeLeft = 0;
  private shakeAmp = 0;
  private shakeT = 0;
  // Scratch.
  private h: V3 = { x: 0, y: 0, z: 0 };
  private hf: V3 = { x: 0, y: 0, z: 0 };
  private end: V3 = { x: 0, y: 0, z: 0 };
  private end2: V3 = { x: 0, y: 0, z: 0 };
  /** Sideways swing of the boom (rad) around something blocking the view. */
  private dodge = 0;
  /** The boom is marched past soft keep-out zones this frame (cramped everywhere else). */
  private hard = false;
  private dir: V3 = { x: 0, y: 0, z: 0 };
  private lookWant: V3 = { x: 0, y: 0, z: 0 };
  /** Which view the rig shows. */
  view: CameraView = 'chase';
  /** Which side of the fish the chase view sits on (+1 / -1), chosen for open water when it snaps. */
  private sideSign = 1;
  /** Smoothed side-on framing (0..1), threat swing (rad) and threat look (0..1). */
  private sideOn = 0;
  /** Smoothed yaw of the boom off the tail axis (rad), so a change of side swings round rather than jumping. */
  private baseYaw = 0;
  private framing = false;
  private swing = 0;
  private threatLook = 0;
  private lastThreat: V3 = { x: 0, y: 0, z: 0 };
  private centre: V3 = { x: 0, y: 0, z: 0 };
  /** Hunters at the lens: the eased press (hunterLens.ts). */
  private lens = new LensEase();
  private lensCut = 0;
  /** Nosed into a bank (0..1, eased), and the swing round the fish (rad off its tail) chosen for the view (`CAMERA.nose`). */
  private nose = 0;
  private noseYaw = 0;
  private noseScore = -1;
  private noseAge = 0;

  /** Snap to the fish on the next update (a new stage, a teleport). */
  reset(): void {
    this.started = false;
  }

  /** A near miss: shake for a moment (strength 0..1). Ignored with reduced motion by update(). */
  shake(strength: number): void {
    this.shakeLeft = CAMERA.shake.length;
    this.shakeAmp = Math.max(this.shakeLeft > 0 ? this.shakeAmp : 0, Math.min(1, strength));
  }

  get shaking(): boolean {
    return this.shakeLeft > 0;
  }

  /** How far the view is swung round to side-on (0..1), for tests and the debug panel. */
  get sideOnShare(): number {
    return this.sideOn;
  }

  /** How far the boom is pushed back (0..1) and swung aside (-1..1) by a hunter at the lens. */
  get lensShare(): { longer: number; swing: number } {
    return { longer: this.lens.longer, swing: this.lens.swing };
  }

  /** The boom's current swing toward a threat (rad). */
  get threatSwing(): number {
    return this.swing;
  }

  update(f: FishPose, dt: number, probe: CameraProbe, reducedMotion: boolean, aim: CameraAim = {}): void {
    const c = CAMERA;
    const v = c.views[this.view];
    // The pitch the camera follows: the fish's, but no steeper than the way it is actually travelling, so a fish
    // still tilted down (or up) after it has reached the bed (or the surface) doesn't tip the view onto the mud
    // (AI first-timer playtest).
    const ep = travelPitch(f);
    const boomPitch = ep > 0 ? ep * c.viewPitch.riseShare : ep;
    // A time skip (the fry's moments, a resume) moves the fish far in one frame: snap rather than sweep across.
    if (this.started && Math.hypot(f.pos.x - this.pivot.x, f.pos.y - this.pivot.y, f.pos.z - this.pivot.z) > c.jump * Math.max(1, this.boom)) this.started = false;
    const snap = !this.started;
    // Nosed into a bank or rock: the boom swings round to where the view runs on past the fish into open water
    // (round 8b, `CAMERA.nose`; chosen below).
    const nosed = noseIn(f, probe);
    if (snap) this.nose = nosed ? 1 : 0;
    else this.nose += ((nosed ? 1 : 0) - this.nose) * follow(nosed ? c.nose.in : c.nose.out, dt);
    const fh = heading(f.yaw, ep, this.hf);
    // Side-on framing and the threat swing, smoothed.
    const sideWant = this.view === 'chase' ? Math.max(0, Math.min(1, aim.side ?? 0)) : 0;
    let swingWant = 0;
    let lookWant = 0;
    const t = aim.threat;
    if (t && !reducedMotion && (aim.threatWeight ?? 1) > 0) {
      const dist = Math.hypot(t.x - f.pos.x, t.z - f.pos.z);
      if (dist < c.threat.range) {
        const wgt = Math.max(0, Math.min(1, aim.threatWeight ?? 1));
        const bearing = Math.atan2(t.z - f.pos.z, t.x - f.pos.x);
        const delta = wrap(bearing - (this.yaw + this.sideSign * v.side));
        const maxSwing = aim.threatSwing ?? c.threat.maxSwing;
        swingWant = Math.max(-maxSwing, Math.min(maxSwing, delta * c.threat.swingShare)) * wgt;
        if (aim.threatCharge && (Math.abs(delta) < c.threat.lineCone || Math.abs(delta) > Math.PI - c.threat.lineCone)) {
          const sign = Math.abs(this.swing) > 0.05 ? Math.sign(this.swing) : this.sideSign;
          if (Math.abs(swingWant) < c.threat.lineSwing * wgt) swingWant = sign * c.threat.lineSwing * wgt;
        }
        lookWant = wgt;
        this.lastThreat.x = t.x;
        this.lastThreat.y = t.y;
        this.lastThreat.z = t.z;
      }
    }
    if (snap) {
      this.sideOn = sideWant;
      this.swing = 0;
      this.threatLook = 0;
    } else {
      this.sideOn += (sideWant - this.sideOn) * follow(reducedMotion ? c.frame.followReduced : c.frame.follow, dt);
      const k = follow(c.threat.follow, dt);
      this.swing += (swingWant - this.swing) * k;
      this.threatLook += (lookWant - this.threatLook) * k;
    }
    const side = this.sideOn;
    if (snap) {
      this.yaw = f.yaw;
      this.pitch = boomPitch * v.pitchShare;
      this.pivot.x = f.pos.x;
      this.pivot.y = f.pos.y;
      this.pivot.z = f.pos.z;
      this.boom = -1;
      this.shakeLeft = 0;
      this.dodge = 0;
    } else {
      this.yaw += wrap(f.yaw - this.yaw) * follow(reducedMotion ? c.yawFollowReduced : c.yawFollow, dt);
      this.pitch += (boomPitch * v.pitchShare * (1 - side) - this.pitch) * follow(c.pitchFollow, dt);
      const k = follow(c.pivotFollow, dt);
      this.pivot.x += (f.pos.x - this.pivot.x) * k;
      this.pivot.y += (f.pos.y - this.pivot.y) * k;
      this.pivot.z += (f.pos.z - this.pivot.z) * k;
    }
    // The origin of the boom: the (smoothed) fish, kept under the surface line.
    const o = this.pivot;
    const top = probe.dryBed ? Math.max(probe.surfaceY - c.surfaceMargin, probe.ground(o.x, o.z) + c.margin * 2) : probe.surfaceY - c.surfaceMargin;
    // ...and out of the ground: the drawn banks can stand a little above the sim's bed at the edges.
    o.y = Math.min(top, Math.max(o.y, probe.ground(o.x, o.z) + c.margin * 0.5));

    // Where the camera wants to be: behind the fish, off to its side (chase), swung round further for side-on
    // framing and toward a threat, and aside by `dodge` when blocked; under the surface.
    const spread = side * Math.max(0, aim.spread ?? 0);
    let d = (v.boom.perScale * f.scale + v.boom.base) * (1 + c.frame.longer * side) + spread;
    const up = v.boom.up + (c.frame.up - v.boom.up) * side;
    const back = v.boom.back;
    // Which side: open water when the stage starts, and again when a framed moment begins (side-on wants room).
    const trySide = (sign: number, angle: number) => {
      const h = heading(this.yaw + sign * angle, this.pitch, this.h);
      const e = { x: o.x - h.x * d * back, y: Math.min(top, o.y + up * d), z: o.z - h.z * d * back };
      return this.march(o, e, probe).clear;
    };
    if (snap && v.side > 0) this.sideSign = trySide(-1, v.side) > trySide(1, v.side) + 0.05 ? -1 : 1;
    const framing = sideWant > 0;
    if (framing && !this.framing && !snap) {
      const a = c.frame.angle;
      const here = trySide(this.sideSign, a);
      if (trySide(-this.sideSign, a) > here + 0.3) this.sideSign = -this.sideSign;
    }
    this.framing = framing;
    const lineUp = Math.max(0, Math.min(1, aim.lineUp ?? 0)) * (1 - side);
    let baseWant = this.sideSign * (v.side * (1 - lineUp) + (c.frame.angle - v.side) * side);
    // Nosed into a bank: of a few swings round the fish (within `dodge.maxOff` of its tail), the one whose view runs
    // furthest on past the fish before meeting the bank, with room for the boom. Chosen when it begins and looked at again
    // every `nose.every` s, kept unless another is clearly better.
    if (nosed) {
      this.noseAge += dt;
      if (this.nose < 0.05 || snap || this.noseAge >= c.nose.every) {
        this.noseAge = 0;
        const view = (off: number) => this.openView(o, f.pos, off, d, back, up, top, probe);
        let best = -Infinity;
        let bestOff = 0;
        for (const off of c.nose.offsets) {
          const sc = view(off);
          if (sc > best) [best, bestOff] = [sc, off];
        }
        const kept = this.noseScore >= 0 ? view(this.noseYaw) : -Infinity;
        if (best > kept * c.nose.better + c.nose.margin) [this.noseYaw, this.noseScore] = [bestOff, best];
        else this.noseScore = kept;
      }
    } else if (this.nose < 0.05) this.noseScore = -1;
    const nw = this.nose * (1 - side);
    if (nw > 0) baseWant += (this.noseYaw - baseWant) * nw;
    if (snap) this.baseYaw = baseWant;
    else this.baseYaw += (baseWant - this.baseYaw) * follow(reducedMotion ? c.frame.followReduced : nw > 0.05 ? c.nose.follow : c.frame.follow, dt);
    let baseYaw = this.baseYaw + this.swing;
    const boomTo = (yawOffset: number, end: V3): V3 => {
      const h = heading(this.yaw + baseYaw + yawOffset, this.pitch, this.h);
      end.x = o.x - h.x * d * back;
      end.y = o.y - h.y * d * back + up * d;
      end.z = o.z - h.z * d * back;
      end.y = Math.min(top, Math.max(probe.ground(end.x, end.z) + c.margin, end.y));
      return end;
    };
    // Hunters at the lens: where the camera would be with no press, how hard hunters' bodies press on it there, and
    // the eased push (longer, and aside away from the body). Reduced motion: a cut, no swing.
    if (snap) this.lens.reset();
    const press = aim.hunters?.length ? lensPress(boomTo(this.dodge, this.end2), f.pos, aim.hunters, d) : NO_PRESS;
    this.lens.step(press, snap ? 0 : dt, reducedMotion);
    d *= 1 + LENS.longer * this.lens.longer;
    baseYaw += LENS.swing * this.lens.swing;
    const cutNow = reducedMotion && this.lens.longer !== this.lensCut;
    this.lensCut = this.lens.longer;
    // The swing aside never takes the boom further round than `dodge.maxOff` off the fish's tail, whichever way, the
    // boom's lag on a turn included: past that the camera sits ahead of the fish, between it and where it is going
    // (camera round 8: in the rapids the wide swings put it in front of the fish, which then seemed to swim at the camera
    // while upstream lay behind it; turning circles in the plunge pool the lag did the same).
    const lag = wrap(this.yaw - f.yaw);
    const lo = -c.dodge.maxOff - baseYaw - lag;
    const hi = c.dodge.maxOff - baseYaw - lag;
    const inRange = (off: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, off)));
    if (this.dodge < lo || this.dodge > hi) this.dodge = inRange(this.dodge);
    const end = boomTo(this.dodge, this.end);

    // March the boom; if it has to pull in a long way, try rising instead. `hard`: past soft keep-out zones (below).
    const tryRise = (b: { clear: number; len: number; dir: V3 }, e: V3, hard = false) => {
      if (b.clear >= c.minBoom * b.len) return b;
      const baseY = e.y;
      let best = b;
      for (let i = 1; i <= 3; i++) {
        e.y = Math.min(top, baseY + ((top - baseY) * i) / 3);
        const t = this.march(o, e, probe, hard);
        if (t.clear > best.clear) best = t;
        if (t.clear >= c.minBoom * t.len) break;
      }
      return best;
    };
    let best = tryRise(this.march(o, end, probe), end);
    const usedDodge = this.dodge;
    // Still cramped (a bank or rock right behind): swing the boom aside, smoothly, towards open water.
    let dodgeWant = this.dodge;
    let wantClear = best.clear;
    const cramped = best.clear < c.dodge.snapBelow * best.len;
    // So cramped that only soft zones are left (the rapids' boulders' reach): march past them, to solid scenery only.
    let hard = this.hard && cramped;
    if (best.clear < c.dodge.below * best.len) {
      let bestClear = best.clear;
      // Against the fish, the search goes on round to the side (AI first-timer round 2: in the rapids by a bank the
      // swings behind were all blocked while open water lay beside the fish), but no further than beside it.
      const offs = cramped ? [...c.dodge.offsets, ...c.dodge.wide, lo, hi] : c.dodge.offsets;
      const search = (useHard: boolean) => {
        for (const raw of offs) {
          const off = inRange(raw);
          const e = boomTo(off, this.end2);
          const t = tryRise(this.march(o, e, probe, useHard), e, useHard);
          if (t.clear > bestClear + 0.05) {
            bestClear = t.clear;
            dodgeWant = off;
          }
        }
      };
      search(hard);
      if (cramped && !hard && bestClear < c.dodge.snapBelow * best.len && probe.rayHitHard) {
        // Every way round the side is cramped too: let the camera come up against the soft zones (it may then stand
        // close by a boulder, which dithers out where it is between the camera and the fish) rather than on the fish.
        hard = true;
        bestClear = tryRise(this.march(o, boomTo(this.dodge, this.end2), probe, true), this.end2, true).clear;
        dodgeWant = this.dodge;
        search(true);
      }
      wantClear = bestClear;
    } else if (this.dodge !== 0) {
      // Clear again: come back behind the fish once straight behind is open too.
      const e = boomTo(0, this.end2);
      const t = this.march(o, e, probe);
      if (t.clear >= c.dodge.below * t.len) dodgeWant = 0;
    }
    if (!cramped) hard = false;
    this.hard = hard;
    if (hard) best = tryRise(this.march(o, boomTo(this.dodge, end), probe, true), end, true);
    dodgeWant = inRange(dodgeWant);
    // So cramped the camera would sit against the fish (AI first-timer round 2: in the rapids, by a bank, it was inside
    // the player's own fish), with clear water another way: cut there rather than swing slowly while the fish moves on.
    const cut = !snap && cramped && dodgeWant !== this.dodge && wantClear >= best.clear + c.dodge.cutGain * best.len;
    if (snap || cut) this.dodge = dodgeWant;
    else this.dodge += (dodgeWant - this.dodge) * follow(c.dodge.follow, dt);
    if (Math.abs(this.dodge) < 1e-3 && dodgeWant === 0) this.dodge = 0;
    // The boom as swung this frame (a cut included: its march so far was for the old swing).
    if (this.dodge !== usedDodge) best = tryRise(this.march(o, boomTo(this.dodge, end), probe, hard), end, hard);
    const { clear, len } = best;
    const dir = this.dir;
    dir.x = best.dir.x;
    dir.y = best.dir.y;
    dir.z = best.dir.z;
    // Ease the boom out slowly, pull it in fast, and never past the clear length.
    const soft = Math.max(0, clear - c.margin);
    if (this.boom < 0 || snap) this.boom = clear;
    else if (cutNow || cut) this.boom = Math.min(soft, len);
    else if (soft < this.boom) this.boom += (soft - this.boom) * follow(c.pullIn, dt);
    else this.boom += (Math.min(soft, len) - this.boom) * follow(c.easeOut, dt);
    this.boom = Math.min(this.boom, clear);

    this.pos.x = o.x + dir.x * this.boom;
    this.pos.y = o.y + dir.y * this.boom;
    this.pos.z = o.z + dir.z * this.boom;

    // Shake (never with reduced motion), then the hard lines again.
    if (this.shakeLeft > 0) {
      this.shakeLeft = Math.max(0, this.shakeLeft - dt);
      this.shakeT += dt;
      if (!reducedMotion) {
        const decay = this.shakeLeft / c.shake.length;
        const a = c.shake.amp * (f.scale + 0.5) * this.shakeAmp * decay * decay;
        const w = c.shake.freq * Math.PI * 2 * this.shakeT;
        this.pos.x += a * Math.sin(w);
        this.pos.y += a * Math.sin(w * 1.31 + 1.7);
        this.pos.z += a * Math.sin(w * 0.87 + 0.6);
      }
    }
    this.pos.y = Math.min(top, Math.max(this.pos.y, probe.ground(this.pos.x, this.pos.z) + c.margin * 0.5));

    // Gaze: a little ahead of the fish, along its own heading and its travel.
    const la = { ...v.look, ...c.lookLead };
    // The chase view looks further ahead along the heading (`aimAhead`), so the middle of the screen is ahead of the fish.
    const aimAhead = this.view === 'chase' ? c.aimAhead * Math.max(0, this.boom) : 0;
    const ahead = (la.perScale * f.scale + la.base + aimAhead * (1 - this.nose)) * (1 - 0.6 * side);
    let lx = f.vel.x * la.velLead;
    let ly = f.vel.y * la.velLead;
    let lz = f.vel.z * la.velLead;
    const lead = Math.hypot(lx, ly, lz);
    if (lead > la.maxLead) {
      const s = la.maxLead / lead;
      lx *= s;
      ly *= s;
      lz *= s;
    }
    const lw = this.lookWant;
    const vp = c.viewPitch;
    lw.x = f.pos.x + fh.x * ahead + lx;
    lw.y = f.pos.y + (fh.y * ahead + ly) * vp.lookPitchShare - la.down * (la.perScale * f.scale + la.base) * (1 - 0.6 * side);
    lw.z = f.pos.z + fh.z * ahead + lz;
    // Side-on framing: centre on what is framed (the fish and a rival, say).
    const cen = aim.centre;
    if (cen && side > 0) {
      this.centre.x = cen.x;
      this.centre.y = cen.y;
      this.centre.z = cen.z;
    }
    if (side > 1e-3) {
      const ce = cen ? this.centre : f.pos;
      lw.x += (ce.x - lw.x) * side;
      lw.y += (ce.y - lw.y) * side;
      lw.z += (ce.z - lw.z) * side;
    }
    // Threat: look part of the way toward it.
    if (this.threatLook > 1e-3) {
      const th = this.lastThreat;
      const dx = th.x - lw.x;
      const dy = th.y - lw.y;
      const dz = th.z - lw.z;
      const dl = Math.hypot(dx, dy, dz);
      const m = Math.min(c.threat.lookShare * dl, c.threat.maxLook * Math.max(this.boom, 0)) * this.threatLook;
      if (dl > 1e-6) {
        lw.x += (dx / dl) * m;
        lw.y += (dy / dl) * m;
        lw.z += (dz / dl) * m;
      }
    }
    // A bank rising ahead (the lake's shelf, a channel's side): lift the gaze over it rather than fill the screen with
    // sand (AI Wild playtest 2b). Then the pitch limits, which keep the fish in frame.
    liftOverSlope(this.pos, lw, probe.ground, c.slopeLift, f.pos);
    // Never tip the view onto the bed or up at the sky (but always keep the fish itself in frame).
    clampViewPitch(this.pos, lw, f.pos, vp[this.view], vp.fishMargin);
    if (snap) {
      this.look.x = lw.x;
      this.look.y = lw.y;
      this.look.z = lw.z;
    } else {
      const k = follow(c.lookFollow, dt);
      this.look.x += (lw.x - this.look.x) * k;
      this.look.y += (lw.y - this.look.y) * k;
      this.look.z += (lw.z - this.look.z) * k;
    }
    // Whatever else moved the gaze (its lag on a quick climb, the pitch limits, a threat), the fish stays in the picture.
    keepInFrame(this.pos, this.look, f.pos, c.keep);
    this.started = true;
  }

  /**
   * How good a view a swing of the boom `off` rad off the fish's tail gives of where the fish can go: how far the line
   * from that camera through the fish runs on past the fish before it meets the ground, a wall or rock (to
   * `nose.reach`), plus `nose.room` × the share of the boom that is clear. Round 8b.
   */
  private openView(o: V3, fish: V3, off: number, d: number, back: number, up: number, top: number, probe: CameraProbe): number {
    const n = CAMERA.nose;
    const h = heading(this.yaw + off, this.pitch, this.h);
    const e = { x: o.x - h.x * d * back, y: 0, z: o.z - h.z * d * back };
    e.y = Math.min(top, Math.max(probe.ground(e.x, e.z) + CAMERA.margin, o.y - h.y * d * back + up * d));
    const b = this.march(o, e, probe);
    const cl = Math.max(0.3, b.clear - CAMERA.margin);
    const cx = o.x + b.dir.x * cl;
    const cz = o.z + b.dir.z * cl;
    // Level, at the fish's depth: how far the water runs on beyond the fish as seen from this side (a view looking down
    // at the bed, as the high one does, would otherwise count the bed under the fish as a bank).
    const dx = fish.x - cx;
    const dz = fish.z - cz;
    const fd = Math.max(1e-3, Math.hypot(dx, dz));
    const u = { x: dx / fd, y: 0, z: dz / fd };
    let open = 0;
    const p = { x: 0, y: fish.y, z: 0 };
    const steps = Math.ceil(n.reach / 0.5);
    for (let i = 1; i <= steps; i++) {
      const t = (n.reach * i) / steps;
      p.x = fish.x + u.x * t;
      p.z = fish.z + u.z * t;
      if (blockedAt(p, probe, 0.05)) break;
      open = t;
    }
    const hit = probe.rayHitHard ?? probe.rayHit;
    if (hit) {
      const r = hit(fish, u, n.reach);
      if (Number.isFinite(r)) open = Math.min(open, r);
    }
    return open + n.room * Math.min(1, b.clear / b.len);
  }

  private march(o: V3, end: V3, probe: CameraProbe, hard = false): { clear: number; len: number; dir: V3 } {
    const dx = end.x - o.x;
    const dy = end.y - o.y;
    const dz = end.z - o.z;
    const len = Math.max(1e-6, Math.hypot(dx, dy, dz));
    const dir = { x: dx / len, y: dy / len, z: dz / len };
    return { clear: clearLength(o, dir, len, probe, CAMERA.margin, CAMERA.samples, hard), len, dir };
  }
}

/**
 * Lift the look point so the line of sight from the camera clears ground that rises at least `lift.rise` above the bed
 * under it, for a stretch beyond it (`lift.reach` ×
 * the distance to the look point, sampled `lift.samples` times) by `lift.margin`: looking at a bank that rises ahead,
 * the view tips up over it instead of filling with the slope (AI Wild playtest 2b). Changes `look.y` only. Pure.
 */
export function liftOverSlope(cam: V3, look: V3, ground: (x: number, z: number) => number, lift: { reach: number; samples: number; margin: number; rise: number; overFish: number }, fish?: V3): void {
  const dx = look.x - cam.x;
  const dz = look.z - cam.z;
  const hd = Math.hypot(dx, dz);
  if (hd < 0.3) return;
  // Only ground that rises ahead (a bank, a shelf): looking down at a level bed is what the view is for.
  const here = ground(look.x, look.z);
  let need = -Infinity;
  for (let i = 1; i <= lift.samples; i++) {
    const k = 1 + ((lift.reach - 1) * i) / lift.samples;
    const gr = ground(cam.x + dx * k, cam.z + dz * k);
    if (gr < here + lift.rise) continue;
    const g = gr + lift.margin;
    // The look height that puts the line of sight at g at this distance.
    need = Math.max(need, cam.y + (g - cam.y) / k);
  }
  // No higher than `overFish` rad above the line to the fish: the fish stays well inside the frame.
  if (fish) {
    const hf = Math.max(0.3, Math.hypot(fish.x - cam.x, fish.z - cam.z));
    const cap = cam.y + Math.tan(Math.atan2(fish.y - cam.y, hf) + lift.overFish) * hd;
    need = Math.min(need, cap);
  }
  if (need > look.y) look.y = need;
}

/**
 * Keep the look point within `lim.down`/`lim.up` rad of level as seen from the camera, widened as far as needed to
 * keep the fish `margin` rad inside that range. Changes `look.y` only. Pure.
 */
export function clampViewPitch(cam: V3, look: V3, fish: V3, lim: { down: number; up: number }, margin: number): void {
  const hd = Math.hypot(look.x - cam.x, look.z - cam.z);
  if (hd < 0.3) return;
  const hf = Math.max(0.3, Math.hypot(fish.x - cam.x, fish.z - cam.z));
  const fishPitch = Math.atan2(fish.y - cam.y, hf);
  const down = Math.min(1.45, Math.max(lim.down, -fishPitch + margin));
  const up = Math.min(1.45, Math.max(lim.up, fishPitch + margin));
  const pitch = Math.atan2(look.y - cam.y, hd);
  if (pitch < -down) look.y = cam.y - Math.tan(down) * hd;
  else if (pitch > up) look.y = cam.y + Math.tan(up) * hd;
}

/**
 * The fish's pitch, limited to the pitch of its travel: diving at the bed (or rising into the surface) it is tilted
 * but no longer moving that way, so the camera levels. Below `CAMERA.viewPitch.travelSpeed` the fish is treated as
 * not travelling (level). Pure.
 */
export function travelPitch(f: { pitch: number; vel: V3 }): number {
  const h = Math.hypot(f.vel.x, f.vel.z);
  const speed = Math.hypot(h, f.vel.y);
  const tp = speed < CAMERA.viewPitch.travelSpeed ? 0 : Math.atan2(f.vel.y, h);
  if (Math.sign(tp) !== Math.sign(f.pitch)) return 0;
  return Math.abs(tp) < Math.abs(f.pitch) ? tp : f.pitch;
}

/**
 * True when the fish is pushing into a bank, a wall or rock: ground, a wall or solid scenery lies within
 * `CAMERA.nose.base + perScale × scale` straight ahead at its own depth, and it makes little headway (round 8b).
 */
export function noseIn(f: FishPose, probe: CameraProbe): boolean {
  const n = CAMERA.nose;
  const hx = Math.cos(f.yaw);
  const hz = Math.sin(f.yaw);
  if (f.vel.x * hx + f.vel.z * hz > n.slow * Math.max(0.4, f.scale)) return false;
  const reach = n.base + n.perScale * f.scale;
  const p = { x: 0, y: f.pos.y, z: 0 };
  for (let i = 1; i <= n.samples; i++) {
    const t = (reach * i) / n.samples;
    p.x = f.pos.x + hx * t;
    p.z = f.pos.z + hz * t;
    if (blockedAt(p, probe, 0.05)) return true;
  }
  const hit = probe.rayHitHard ?? probe.rayHit;
  return !!hit && Number.isFinite(hit(f.pos, { x: hx, y: 0, z: hz }, reach));
}

/**
 * Turn the gaze (about the camera, keeping its distance) just far enough that the fish lies within `keep.yaw` rad across
 * and `keep.pitch` rad up or down of it. Changes `look` only. Pure.
 */
export function keepInFrame(cam: V3, look: V3, fish: V3, keep: { yaw: number; pitch: number }): void {
  const lx = look.x - cam.x;
  const ly = look.y - cam.y;
  const lz = look.z - cam.z;
  const ld = Math.hypot(lx, ly, lz);
  const fx = fish.x - cam.x;
  const fy = fish.y - cam.y;
  const fz = fish.z - cam.z;
  if (ld < 1e-3 || Math.hypot(fx, fy, fz) < 0.3) return;
  let yaw = Math.atan2(lz, lx);
  let pitch = Math.atan2(ly, Math.hypot(lx, lz));
  const fyaw = Math.atan2(fz, fx);
  const fpitch = Math.atan2(fy, Math.hypot(fx, fz));
  const dy = Math.atan2(Math.sin(fyaw - yaw), Math.cos(fyaw - yaw));
  // Across: the angle seen on screen shrinks with the cosine of the pitch, so a steep look needs a wider yaw.
  const yawLim = keep.yaw / Math.max(0.35, Math.cos(pitch));
  let moved = false;
  if (Math.abs(dy) > yawLim) {
    yaw = fyaw - Math.sign(dy) * yawLim;
    moved = true;
  }
  if (fpitch - pitch > keep.pitch) {
    pitch = fpitch - keep.pitch;
    moved = true;
  } else if (pitch - fpitch > keep.pitch) {
    pitch = fpitch + keep.pitch;
    moved = true;
  }
  if (!moved) return;
  look.x = cam.x + Math.cos(yaw) * Math.cos(pitch) * ld;
  look.y = cam.y + Math.sin(pitch) * ld;
  look.z = cam.z + Math.sin(yaw) * Math.cos(pitch) * ld;
}
