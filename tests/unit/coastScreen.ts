/**
 * A literal player for the return's coast who sees only the screen (AI Wild playtest 5, docs/aiplay/fixes-nets-coast5.md).
 *
 * The playtest's stray adult turned off the magnetic track past the nets and spent about 120 turns among the river
 * mouths with, for long stretches, no mark on screen. This player starts there: past the nets, off the track, heading
 * for a wrong mouth. It runs the play camera (cameraRig.ts, the default low chase view) beside the sim and does what
 * the screen says, 0.8 s late:
 *
 * - a way mark on screen or at its edge (the HUD's `wayMark`: "home river", "back out"; out at sea the TRACK ring, or
 *   the track's glows where they show ahead, which lie along the way to it) is steered for;
 * - with none, it follows the scent specks it can see ahead (the brightest within reach of the view, home or not: a fish
 *   with a faint sense of home can't tell them apart, as the captions say);
 * - "This river doesn't smell like home… Turn around." turns it round and swims it back out of that river;
 * - "The pull has faded…" turns it back toward where it last saw the track's pull;
 * - "This is the river…" sends it on upstream (the HUD's "upstream" mark and stuck chip say so if it stalls there).
 *
 * Nothing here reads where home is except through the marks.
 */
import { CameraRig, type CameraProbe } from '../../src/render/cameraRig';
import { amongMouths } from '../../src/ui/coastWay';
import { foundLineage } from '../../src/sim/lineage';
import { returnLayout, trackView, trackZ } from '../../src/sim/stages/return';
import type { Difficulty } from '../../src/sim/params';
import { World } from '../../src/sim/world';
import { wrapAngle } from '../../src/sim/vec';
import { params } from './helpers';
import { Player, SEC } from './player';

type P3 = { x: number; y: number; z: number };

export interface CoastRunOpts {
  /** The HUD's way mark at the coast (the point it marks), or null: what the screen shows besides the specks. */
  wayMark: (w: World, dt: number) => P3 | null;
  /** A stray adult (imprint.strayAdult); else a home-born fish with this imprint. */
  stray?: boolean;
  imprint?: number;
  /** Seconds before a new or moved mark is acted on. */
  reaction?: number;
  /** Seconds to give up. */
  limit?: number;
  /**
   * Where it starts: past the nets heading off the track for the next mouth (default); up a wrong river's mouth,
   * heading in (the playtest's shot 14); or at the coastline beside a wrong mouth, heading along the shore away from home.
   */
  start?: 'offTrack' | 'wrongMouth' | 'shore';
}

export interface CoastRun {
  home: boolean;
  dead: boolean;
  cause: string | null;
  secs: number;
  /** Seconds among the mouths (past the track's end or up a wrong river) with no way mark on screen or at its edge. */
  unmarked: number;
  /** Longest such stretch (s). */
  longestUnmarked: number;
  wrongRivers: number;
  fatUsed: number;
}

export function coastRun(seed: number, d: Difficulty, o: CoastRunOpts): CoastRun {
  const p = params(d);
  const lineage = foundLineage(p, { preset: 'quick', sex: seed % 2 ? 'M' : 'F', name: 'Test', difficulty: d, seed });
  const typical = { flow: 1, temperature: 1, oceanCrowding: 1, runSize: 1 };
  const w = new World(p, { fish: lineage.current, conditions: typical, difficulty: d, siblings: 0, seed, startStage: 0, ...(o.stray ? { strayAdult: true, firstLife: true } : {}) });
  if (!o.stray) w.debugJumpTo(4);
  if (o.imprint !== undefined) w.progress.imprint = o.imprint;
  const lay = returnLayout(w)!;
  // Past the nets, off the track, heading for the next mouth along the shore (as the playtest's fish did).
  const side = seed % 4 < 2 ? 1 : -1;
  const startX = 78;
  const tz = trackZ(w, startX);
  const z0 = Math.max(-30, Math.min(30, tz + side * 16));
  const mouths = [-26, 0, 26].filter((m) => m !== lay.homeMouth);
  const aim = mouths.sort((a, b) => Math.abs(a - z0) - Math.abs(b - z0))[0]!;
  w.body.pos = { x: startX, y: -2.5, z: z0 };
  w.body.yaw = Math.atan2(aim - z0, lay.coast + 6 - startX);
  // A wrong mouth: the one nearer the middle (both wrong mouths when home is the middle one).
  const wrong = mouths.sort((a, b) => Math.abs(a) - Math.abs(b) || (seed % 2 ? a - b : b - a))[0]!;
  if (o.start === 'wrongMouth') {
    w.body.pos = { x: lay.coast + 5, y: -1.6, z: wrong };
    w.body.yaw = 0;
  } else if (o.start === 'shore') {
    w.body.pos = { x: lay.coast - 1.2, y: -1.8, z: wrong };
    w.body.yaw = Math.sign(wrong - lay.homeMouth) * (Math.PI / 2);
  }
  w.body.vel = { x: 0, y: 0, z: 0 };
  const rig = new CameraRig();
  const a = w.arena;
  const probe: CameraProbe = { surfaceY: a.surfaceY, ground: (x, z) => a.floor(x, z), walls: a.walls ?? [] };
  const pl = new Player(w);
  const dt = 1 / SEC;
  const reaction = o.reaction ?? 0.8;
  const fat0 = w.progress.fat;
  let unmarked = 0;
  let run = 0;
  let longest = 0;
  let wrongRivers = 0;
  let seenMark: P3 | null = null;
  let markSince = -1;
  let lastPull: P3 | null = null;
  let mode: { kind: 'back' | 'pull'; until: number; at?: P3 } | null = null;
  let upstream = false;
  let seenEvents = 0;
  let secs = 0;
  const home = () => w.body.pos.x > lay.coast + 8 && Math.abs(w.body.pos.z - lay.homeMouth) <= lay.riverHalf;
  pl.for(o.limit ?? 120, () => {
    if (home()) return true;
    secs = w.stageTime;
    const b = w.body;
    rig.update({ pos: b.pos, vel: b.vel, yaw: b.yaw, pitch: b.pitch, scale: b.scale }, dt, probe, false, {});
    const cam = rig.pos;
    const gaze = Math.atan2(rig.look.z - cam.z, rig.look.x - cam.x);
    const bearing = (q: P3) => wrapAngle(Math.atan2(q.z - cam.z, q.x - cam.x) - gaze);
    // The track's pull is a mark while it is lost or off screen (vitals.ts returnMarkers); remember the last seen.
    const tv = trackView(w);
    if (tv) lastPull = tv.pull;
    // The glows themselves while the track is sensed and its pull is in view: they lie along the way to it.
    const trackMark = tv ? tv.pull : null;
    const mark = o.wayMark(w, dt) ?? trackMark;
    if (amongMouths(w)) {
      if (!mark) {
        unmarked += dt;
        run += dt;
        longest = Math.max(longest, run);
      } else run = 0;
    } else run = 0;
    if (process.env.TRACE_COAST && Math.round(w.stageTime * SEC) % 120 === 0) console.log(`t ${w.stageTime.toFixed(0)} fish ${b.pos.x.toFixed(1)},${b.pos.z.toFixed(1)} yaw ${b.yaw.toFixed(2)} mark ${mark ? mark.x.toFixed(0) + ',' + mark.z.toFixed(0) : '-'} mode ${mode?.kind ?? '-'} home ${lay.homeMouth} track ${tv ? (tv.lost ? 'lost' : 'on') : '-'} fat ${w.progress.fat.toFixed(2)} ev ${pl.seen.slice(seenEvents).map((e) => e.key).join(',')}`);
    // Lines as they come.
    for (; seenEvents < pl.seen.length; seenEvents++) {
      const e = pl.seen[seenEvents]!;
      if (e.key === 'return.wrongRiver') {
        wrongRivers++;
        mode = { kind: 'back', until: w.stageTime + reaction + 4 };
      }
      if (e.key === 'return.rightRiver') upstream = true;
      if (e.key === 'return.lostTrack' && lastPull) mode = { kind: 'pull', until: w.stageTime + reaction + 4, at: { ...lastPull } };
    }
    // A mark: steer for it once noticed.
    if (mark) {
      if (!seenMark || Math.hypot(mark.x - seenMark.x, mark.z - seenMark.z) > 1.5) {
        if (markSince < 0) markSince = w.stageTime;
        if (w.stageTime - markSince >= reaction) {
          seenMark = { ...mark };
          markSince = -1;
        }
      } else seenMark = { ...mark };
    } else {
      seenMark = null;
      markSince = -1;
    }
    if (upstream && b.pos.x > lay.coast && Math.abs(b.pos.z - lay.homeMouth) <= lay.riverHalf) {
      pl.hold('forward');
      return void pl.faceKeys(0, 0.2);
    }
    if (seenMark) {
      mode = null;
      return void pl.toward(seenMark.x, seenMark.z, ['forward'], 0.15);
    }
    if (mode && w.stageTime < mode.until) {
      if (mode.kind === 'back') return void pl.toward(lay.coast - 8, b.pos.z, ['forward'], 0.3);
      if (mode.at) return void pl.toward(mode.at.x, mode.at.z, ['forward'], 0.2);
    }
    mode = null;
    // No mark: the brightest speck in view ahead, within reach.
    let best: P3 | null = null;
    let bestV = 0;
    for (const s of w.entities) {
      if (!s.alive || s.kind !== 'scent') continue;
      const dd = Math.hypot(s.pos.x - b.pos.x, s.pos.z - b.pos.z);
      if (dd > 18 || dd < 1 || Math.abs(bearing(s.pos)) > 0.8) continue;
      const v = (s.value ?? 0) / (1 + dd * 0.08);
      if (v > bestV) {
        bestV = v;
        best = s.pos;
      }
    }
    if (best && bestV > 0.08) return void pl.toward(best.x, best.z, ['forward'], 0.2);
    pl.hold('forward');
  });
  return { home: home(), dead: w.status === "dead", cause: w.deathCause ?? null, secs, unmarked, longestUnmarked: longest, wrongRivers, fatUsed: fat0 - w.progress.fat };
}
