/**
 * A screen-only player for the return's gillnets who steers by taps, as the AI playtester did (AI Wild playtest 5,
 * docs/aiplay/fixes-nets-coast5.md): every 0.4 s it looks at the screen and, if the GAP ring is off the middle, taps
 * A or D toward it for a short time. A tap is `tap` s, lengthened at random up to twice that (a key held across a slow
 * frame or two, as in the playtest's software-rendered browser). It runs the real play camera (cameraRig.ts, the low
 * chase view, lined up for the nets as the Renderer does it) and the HUD's gap pointer (markerLayout.ts NetGapPointer,
 * routed as play.ts routes it); while the ring says "gap · on course" (`readsOnCourse`) it keeps straight.
 */
import { CameraRig, type CameraProbe } from '../../src/render/cameraRig';
import { CAMERA } from '../../src/render/cameraConfig';
import { NetGapPointer, type NetGapTune } from '../../src/ui/markerLayout';
import { NET_GAP } from '../../src/ui/hudConfig';
import { netLines } from '../../src/app/screens/play';
import { netLineUp, trackView } from '../../src/sim/stages/return';
import { foundLineage } from '../../src/sim/lineage';
import { World } from '../../src/sim/world';
import { wrapAngle } from '../../src/sim/vec';
import { params } from './helpers';
import { Player, SEC } from './player';
import { yearFor, type NetYear } from './netsScreen';

/** The screen the playtest used (px) and the play camera's vertical field of view. */
const VW = 1280;
const VH = 720;
const FOV = (65 * Math.PI) / 180;

/** Where a point lands across the screen (px from the left), for the camera as the rig places it. */
export function screenX(rig: CameraRig, p: { x: number; y: number; z: number }): number {
  const c = rig.pos;
  const l = rig.look;
  const fx = l.x - c.x;
  const fy = l.y - c.y;
  const fz = l.z - c.z;
  const fl = Math.hypot(fx, fy, fz);
  const rl = Math.hypot(fx, fz);
  const rx = -fz / rl;
  const rz = fx / rl;
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  const dz = p.z - c.z;
  const xc = dx * rx + dz * rz;
  const zc = (dx * fx + dy * fy + dz * fz) / fl;
  return ((xc / (zc * Math.tan(FOV / 2) * (VW / VH)) + 1) / 2) * VW;
}

export interface TapRunOpts {
  /** Seconds a tap is held (lengthened at random up to twice this). */
  tap: number;
  /** Pointer tuning overrides (the old pointer: `{ switchHold: 0 }`). */
  tune?: Partial<NetGapTune>;
  /** Keeps straight while the ring says "gap · on course". */
  readsOnCourse?: boolean;
}

export interface TapRun {
  dead: boolean;
  cause: string | null;
  /** Times the ring moved to another gap of the line it was on. */
  switches: number;
  /** How far the ring moved across the screen from one look to the next (px), while on screen and over 4 u ahead. */
  moves: number[];
}

export function tapRun(seed: number, year: NetYear, o: TapRunOpts): TapRun {
  const p = params('wild');
  const lineage = foundLineage(p, { preset: 'quick', sex: seed % 2 ? 'M' : 'F', name: 'Test', difficulty: 'wild', seed });
  const w = new World(p, { fish: lineage.current, conditions: yearFor(p, year), difficulty: 'wild', siblings: 0, seed, startStage: 0 });
  w.debugJumpTo(4);
  const xs = w.live('netLine').map((n) => n.pos.x).sort((a, b) => a - b);
  const ptr = new NetGapPointer({ ...NET_GAP, ...(o.tune ?? {}) } as NetGapTune);
  const rig = new CameraRig();
  const a = w.arena;
  const probe: CameraProbe = { surfaceY: a.surfaceY, ground: (x, z) => a.floor(x, z), walls: a.walls ?? [] };
  const pl = new Player(w);
  const look = Math.round(0.4 * SEC);
  let k = 0;
  let tapLeft = 0;
  let key: 'left' | 'right' = 'left';
  let lastX: number | null = null;
  let lastLine = -1;
  let prev: { x: number; z: number } | null = null;
  let switches = 0;
  const moves: number[] = [];
  let r = seed * 9301 + 49297;
  const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  pl.for(90, () => {
    const b = w.body.pos;
    if (b.x > xs[xs.length - 1]! + 4) return true;
    const lines = netLines(w);
    const nets = ptr.step(lines, 1 / SEC);
    const track = ptr.routeTrack(trackView(w), lines);
    const target = nets.gap ?? track?.pull ?? null;
    if (target && prev && Math.abs(target.x - prev.x) < 0.5 && Math.abs(target.z - prev.z) > 1) switches++;
    prev = target ? { x: target.x, z: target.z } : null;
    rig.update({ pos: b, vel: w.body.vel, yaw: w.body.yaw, pitch: w.body.pitch, scale: w.body.scale }, 1 / SEC, probe, false, { lineUp: netLineUp(w, CAMERA.netLineUpPast) });
    if (k++ % look === 0 && target) {
      const sx = screenX(rig, target);
      const near = xs[0]! - b.x < 20;
      const onScreen = sx > 0 && sx < VW && target.x - b.x > 4;
      if (near && onScreen && lastX !== null && lastLine === target.x) moves.push(Math.abs(sx - lastX));
      lastX = near && onScreen ? sx : null;
      lastLine = target.x;
      // Left or right of the middle: its bearing from the camera against the camera's gaze (behind the camera, the
      // edge arrow says which side).
      const cam = rig.pos;
      const gaze = Math.atan2(rig.look.z - cam.z, rig.look.x - cam.x);
      const off = wrapAngle(Math.atan2(target.z - cam.z, target.x - cam.x) - gaze);
      if (Math.abs(off) > 0.07 && !(o.readsOnCourse && nets.onCourse)) {
        key = off < 0 ? 'left' : 'right';
        tapLeft = Math.round(o.tap * (1 + rand()) * SEC);
      }
    }
    if (tapLeft > 0) {
      tapLeft--;
      pl.hold('forward', key);
    } else pl.hold('forward');
  });
  return { dead: w.status === 'dead', cause: w.deathCause ?? null, switches, moves };
}
