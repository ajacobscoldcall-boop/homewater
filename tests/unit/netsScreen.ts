/**
 * A literal player for the return's gillnets who sees only the screen (crowded nets, docs/aiplay/fixes-nets-crowded.md).
 *
 * It runs the play camera (src/render/cameraRig.ts, the default low chase view) and the HUD's gap pointer
 * (src/ui/markerLayout.ts NetGapPointer, routed as play.ts routes it) beside the sim, and steers with the keys the way
 * the AI playtester did: hold swim, and turn until the GAP ring (or, with no line in reach, the TRACK pull) sits in the
 * middle of the screen. When the ring jumps to a new place it swims straight on for `reaction` s before it notices
 * and steers for the new one. Nothing here reads where the gaps are except through the pointer.
 */
import { CameraRig, type CameraProbe } from '../../src/render/cameraRig';
import { CAMERA } from '../../src/render/cameraConfig';
import { NetGapPointer, type NetGapTune } from '../../src/ui/markerLayout';
import { NET_GAP } from '../../src/ui/hudConfig';
import { netLines } from '../../src/app/screens/play';
import { netAhead, netLineUp, trackView } from '../../src/sim/stages/return';
import { foundLineage } from '../../src/sim/lineage';
import { targetCatch } from '../../src/sim/population';
import { params } from './helpers';
import type { Difficulty } from '../../src/sim/params';
import { World } from '../../src/sim/world';
import { wrapAngle } from '../../src/sim/vec';
import { Player, SEC } from './player';

/** The year's nets: typical (2 lines), a big run (3), a changing river's big run with set nets (5), a very big one (6). */
export type NetYear = 'typical' | 'big' | 'changing' | 'crowded';

export interface ScreenRunOpts {
  /** The old rules and pointer (before the crowded-nets fixes), for comparison. */
  old?: boolean;
  /** Seconds before a moved ring is noticed. */
  reaction?: number;
  /** Param overrides. */
  set?: Record<string, number>;
  /** Pointer tuning overrides. */
  tune?: Partial<NetGapTune>;
  /** Old camera rule only (lineUp from netAhead). */
  oldCamera?: boolean;
}

export interface ScreenRun {
  lines: number;
  dead: boolean;
  cause: string | null;
  through: boolean;
  /** Seconds from the first line in warning range to past the last. */
  secs: number;
  glances: number;
}

/** Old values of the rules and the pointer. */
export const OLD_RULES = { 'return.netLineSpacing': 0, 'return.netGlanceTurning': 0.5, 'return.netHeadFirst': 0 } as const;
export const OLD_TUNE: Partial<NetGapTune> = { through: 0.6, behind: -0.6, prevClear: -Infinity, nextWithin: 0, routeWithin: Infinity, switchHold: 0 };

export function yearFor(p: ReturnType<typeof params>, year: NetYear) {
  const run = year === 'typical' ? 1 : year === 'crowded' ? 2.6 : 1.6;
  const base = { flow: 1, temperature: 1, oceanCrowding: 1, runSize: run };
  if (year === 'typical') return base;
  return { ...base, harvestRate: targetCatch(p, run) / run, ...(year === 'changing' || year === 'crowded' ? { setNets: 2 } : {}) };
}

export function screenRun(seed: number, d: Difficulty, year: NetYear, o: ScreenRunOpts = {}): ScreenRun {
  const p = params(d);
  for (const [id, v] of Object.entries({ ...(o.old ? OLD_RULES : {}), ...(o.set ?? {}) })) p.set(id, v);
  const lineage = foundLineage(p, { preset: 'quick', sex: seed % 2 ? 'M' : 'F', name: 'Test', difficulty: d, seed });
  const w = new World(p, { fish: lineage.current, conditions: yearFor(p, year), difficulty: d, siblings: 0, seed, startStage: 0 });
  w.debugJumpTo(4);
  const tune = { ...NET_GAP, ...(o.old ? OLD_TUNE : {}), ...(o.tune ?? {}) } as NetGapTune;
  const ptr = new NetGapPointer(tune);
  const rig = new CameraRig();
  const a = w.arena;
  const probe: CameraProbe = { surfaceY: a.surfaceY, ground: (x, z) => a.floor(x, z), walls: a.walls ?? [] };
  const pl = new Player(w);
  const xs = w.live('netLine').map((n) => n.pos.x).sort((x, y) => x - y);
  const last = xs[xs.length - 1] ?? 0;
  const reaction = o.reaction ?? 0.8;
  let seen: { x: number; y: number; z: number } | null = null;
  let last0: { x: number; y: number; z: number } | null = null;
  let faint: { x: number; y: number; z: number } | null = null;
  let pending: { at: { x: number; y: number; z: number }; t: number } | null = null;
  let startT = -1;
  const dt = 1 / SEC;
  pl.for(90, () => {
    const b = w.body;
    if (b.pos.x > last + 4) return true;
    const lines = netLines(w);
    const nets = ptr.step(lines, dt);
    const track = ptr.routeTrack(trackView(w), lines);
    const target = nets.gap ?? track?.pull ?? null;
    if (startT < 0 && xs.length && xs[0]! - b.pos.x <= p.get('return.netWarnDistance')) startT = w.stageTime;
    // The camera, as the Renderer drives it (chase view).
    const lineUp = o.old || o.oldCamera ? (netAhead(w) ? 1 : 0) : netLineUp(w, CAMERA.netLineUpPast);
    rig.update({ pos: b.pos, vel: b.vel, yaw: b.yaw, pitch: b.pitch, scale: b.scale }, dt, probe, false, { lineUp });
    // A ring that jumps somewhere new is noticed after the reaction time, unless the faint "next gap" ring was already
    // there (the player has seen it coming); one that slides is followed as it goes.
    if (target && last0 && Math.hypot(target.x - last0.x, target.z - last0.z) > 1.5) {
      const foreseen = !!faint && Math.hypot(target.x - faint.x, target.z - faint.z) < 1.5;
      pending = foreseen ? null : { at: target, t: w.stageTime };
    }
    if (pending && w.stageTime - pending.t >= reaction) pending = null;
    if (!pending) seen = target;
    last0 = target;
    faint = nets.next ?? null;
    // Until a moved ring is noticed (or with none on screen), swim straight on: steering at a ring that has gone from
    // where it was is not something a player can do.
    if (!seen || pending) return void pl.hold('forward');
    // Where the ring is on screen, left or right of the middle: its bearing from the camera against the camera's gaze.
    const cam = rig.pos;
    const gaze = Math.atan2(rig.look.z - cam.z, rig.look.x - cam.x);
    const off = wrapAngle(Math.atan2(seen.z - cam.z, seen.x - cam.x) - gaze);
    if (process.env.TRACE_NETS && Math.round(w.stageTime * 60) % 15 === 0) console.log(`t ${w.stageTime.toFixed(2)} fish ${b.pos.x.toFixed(1)},${b.pos.z.toFixed(1)} yaw ${(b.yaw).toFixed(2)} vel ${b.vel.x.toFixed(1)},${b.vel.z.toFixed(1)} tgt ${seen.x.toFixed(1)},${seen.z.toFixed(1)}${nets.gapVia ? ' via' : ''} off ${off.toFixed(2)} lineUp ${lineUp} camYaw ${(Math.atan2(b.pos.z - cam.z, b.pos.x - cam.x)).toFixed(2)} gaps ${JSON.stringify(lines.gaps.map((g) => [g.x, +g.z.toFixed(1)]))}`);
    pl.hold('forward');
    if (Math.abs(off) > 0.06) pl.hold('forward', off > 0 ? 'right' : 'left');
  });
  return {
    lines: xs.length,
    dead: w.status === 'dead',
    cause: w.deathCause ?? null,
    through: w.status !== 'dead' && w.body.pos.x > last,
    secs: startT < 0 ? 0 : w.stageTime - startT,
    glances: pl.count('return.netGlance'),
  };
}
