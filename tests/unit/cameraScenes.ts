/**
 * The home river's camera, measured (AI playtests 7, camera round 8; docs/aiplay/fixes-camera8.md).
 *
 * The real play camera rig (cameraRig.ts) with the real scenery probe (the return's scenery built without a GPU, its
 * ground and its rocks, as the Renderer builds them) follows a real World stepped by a pilot: the two playtests' own
 * river paths (docs/aiplay/playlogs/wg7.json, ft7.json, one position a second, mapped onto this world's home river),
 * a climb through the rapids and over the falls (the test pilot's run-up and leaps), turning in the plunge pool, and
 * hugging the banks and boulders of the rapids. Both views. The aim is the Renderer's own (side-on in the plunge pool
 * and the leap, the nearest threat, the nets' line-up, fellow migrants as capsules).
 *
 * Each frame is judged by what a player would see:
 * - `front`: the camera ahead of the fish, between it and where it is heading (outside framed moments);
 * - `inside`: the camera under the ground, in a wall, in solid rock or inside a boulder the camera may pass through;
 * - `down`: looking more steeply down than the view's own design allows;
 * - `out`: the fish outside the picture (or behind the camera);
 * - `hidden`: the fish behind a bank or rock;
 * - `close`: the camera nearer the fish than 0.9 u (on top of it);
 * - `faces`: the camera ahead of the fish's beam, its head nearer the camera than its tail (round 9, framed moments too).
 * Pure Node: used by tests/unit/aifixCam8.test.ts and the before/after count in scratch.
 */
import * as THREE from 'three';
import playlogWg7 from '../../docs/aiplay/playlogs/wg7.json';
import playlogFt7 from '../../docs/aiplay/playlogs/ft7.json';
import { CameraRig, noseIn, type CameraAim, type CameraProbe, type V3 } from '../../src/render/cameraRig';
import { CAMERA, type CameraView } from '../../src/render/cameraConfig';
import { SceneryProbe } from '../../src/render/sceneryProbe';
import { buildEnvironment } from '../../src/render/env';
import { activeThreats, threatFocus } from '../../src/render/threats';
import { MIGRANT_FX, MIGRANT_LENS } from '../../src/render/migrants';
import { migrantVeil, toSegment } from '../../src/render/lensVeil';
import { fallsView } from '../../src/sim/stages/falls';
import { netLineUp } from '../../src/sim/stages/return';
import { spawnMigrants } from '../../src/sim/stages/migrants';
import { lakeView } from '../../src/sim/stages/returnLake';
import type { Intent } from '../../src/sim/types';
import type { World } from '../../src/sim/world';
import type { Difficulty } from '../../src/sim/params';
import { fallsPilot, intent, newWorld, steer3 } from './helpers';

export type Flag = 'front' | 'inside' | 'down' | 'out' | 'hidden' | 'close' | 'edge' | 'veiled' | 'walled' | 'faces';
export const FLAGS: readonly Flag[] = ['front', 'inside', 'down', 'out', 'hidden', 'close', 'edge', 'veiled', 'walled', 'faces'];

export interface Tally {
  frames: number;
  runs: number;
  counts: Record<Flag, number>;
  /** Runs with at least one frame of each flag. */
  runsWith: Record<Flag, number>;
  /** A few examples of each flag: scene, time, fish and camera. */
  examples: Record<Flag, string[]>;
  /** Frames by flag and what the rig was doing (wide dodge, dodge, lag of its heading, threat swing, short boom). */
  why?: Record<string, number>;
  /**
   * Where a point 12 u straight ahead of the fish (at its depth) is drawn, as a share of the half-width from the middle
   * of the screen: summed over frames with the fish swimming on (first-timer 8 item 1: a mark in the middle of the
   * screen was not ahead of the fish). Mean = aheadSum / aheadN; aheadFar counts frames past a third of the half-width.
   */
  aheadSum?: number;
  aheadN?: number;
  aheadFar?: number;
}

export const emptyTally = (): Tally => ({
  frames: 0,
  runs: 0,
  counts: { front: 0, inside: 0, down: 0, out: 0, hidden: 0, close: 0, edge: 0, veiled: 0, walled: 0, faces: 0 },
  runsWith: { front: 0, inside: 0, down: 0, out: 0, hidden: 0, close: 0, edge: 0, veiled: 0, walled: 0, faces: 0 },
  examples: { front: [], inside: [], down: [], out: [], hidden: [], close: [], edge: [], veiled: [], walled: [], faces: [] },
  why: {},
  aheadSum: 0,
  aheadN: 0,
  aheadFar: 0,
});

/** Where a point 12 u straight ahead of the fish lies across the picture (|x| as a share of the half-width), or null. */
export function aheadOnScreen(rig: CameraRig, w: World): number | null {
  const c = rig.pos;
  const l = rig.look;
  cam3.position.set(c.x, c.y, c.z);
  cam3.lookAt(l.x, l.y, l.z);
  cam3.updateMatrixWorld();
  const b = w.body;
  v.set(b.pos.x + Math.cos(b.yaw) * 12, b.pos.y, b.pos.z + Math.sin(b.yaw) * 12).applyMatrix4(cam3.matrixWorldInverse);
  if (v.z > 0) return null;
  v.set(b.pos.x + Math.cos(b.yaw) * 12, b.pos.y, b.pos.z + Math.sin(b.yaw) * 12).project(cam3);
  return Math.abs(v.x);
}

let lastGroup: THREE.Object3D | null = null;
/** The build before round 8b drew every migrant (lensVeil.ts): for the before count. */
export let drawAllMigrants = false;
export const setDrawAllMigrants = (on: boolean) => {
  drawAllMigrants = on;
};
/** The probe the Renderer builds for the return (Renderer.cameraProbe), and its scenery. */
export function riverProbe(w: World, detail: 0 | 1 | 2): { probe: CameraProbe; scenery: SceneryProbe } {
  const env = buildEnvironment(w, { detail, fog: new THREE.FogExp2(0x2d5c60, 0.05) });
  lastGroup = env.group;
  const scenery = new SceneryProbe();
  scenery.build(env.group);
  const a = w.arena;
  const probe: CameraProbe = {
    surfaceY: a.surfaceY,
    ground: (x, z) => Math.max(a.floor(x, z), env.ground(x, z)),
    walls: a.walls ?? [],
    rayHit: (from, dir, max) => scenery.rayHit(from, dir, max),
    rayHitHard: (from, dir, max) => scenery.rayHitHard(from, dir, max),
  };
  return { probe, scenery };
}

/** The Renderer's camera aim for the return (Renderer.cameraAim), without drawn hunters' bodies (none on the return). */
export function aimFor(w: World): CameraAim {
  const fish = w.body.pos;
  const a: CameraAim = { side: 0, centre: null, spread: 0, threat: null, threatWeight: 0 };
  a.lineUp = netLineUp(w, CAMERA.netLineUpPast);
  const falls = fallsView(w);
  if (falls && !falls.passed) {
    if (falls.leapT !== null) a.side = 1;
    else if (fish.x > falls.poolStart && fish.x < falls.lipEnd) a.side = 0.6;
  }
  const bodies = [];
  for (const m of w.entities) {
    if (!m.alive || m.kind !== 'migrant' || Math.hypot(m.pos.x - fish.x, m.pos.z - fish.z) > MIGRANT_LENS.near) continue;
    const sz = MIGRANT_FX.scale * (m.value ?? 1);
    const hx = Math.cos(m.yaw) * MIGRANT_LENS.half * sz;
    const hz = Math.sin(m.yaw) * MIGRANT_LENS.half * sz;
    bodies.push({ a: { x: m.pos.x - hx, y: m.pos.y, z: m.pos.z - hz }, b: { x: m.pos.x + hx, y: m.pos.y, z: m.pos.z + hz }, r: MIGRANT_LENS.radius * sz });
  }
  a.hunters = bodies;
  const focus = threatFocus(activeThreats(w), fish);
  if (focus) {
    a.threat = { x: focus.threat.at.x, y: Math.min(focus.threat.at.y, w.arena.surfaceY), z: focus.threat.at.z };
    a.threatWeight = focus.threat.left !== undefined ? CAMERA.clockLook : focus.weight;
    if (focus.threat.left !== undefined) a.threatSwing = CAMERA.clockSwing;
  }
  return a;
}

const cam3 = new THREE.PerspectiveCamera(65, 16 / 9, 0.05, 400);
const v = new THREE.Vector3();
const DIRS: V3[] = (() => {
  const out: V3[] = [];
  for (let i = 0; i < 8; i++) for (const b of [-0.7, 0, 0.7]) {
    const t = (i / 8) * Math.PI * 2;
    out.push({ x: Math.cos(t) * Math.cos(b), y: Math.sin(b), z: Math.sin(t) * Math.cos(b) });
  }
  out.push({ x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 });
  return out;
})();
const ray = new THREE.Raycaster();

/** Inside a closed mesh: crossings of a ray straight up (and one sideways) are odd. */
function insideMesh(meshes: THREE.Mesh[], p: V3): boolean {
  if (!meshes.length) return false;
  let inside = 0;
  for (const d of [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.6, 0.3, 0.74).normalize()]) {
    ray.set(new THREE.Vector3(p.x, p.y, p.z), d);
    ray.near = 0;
    ray.far = 50;
    const hits = ray.intersectObjects(meshes, false).filter((h) => h.face && h.face.normal.clone().transformDirection(h.object.matrixWorld).dot(d) > 0);
    // A ray leaving the mesh crosses a face pointing along it: an exit with no entry before it means inside.
    const enters = ray.intersectObjects(meshes, false).filter((h) => h.face && h.face.normal.clone().transformDirection(h.object.matrixWorld).dot(d) < 0);
    if (hits.length && (!enters.length || hits[0]!.distance < enters[0]!.distance)) inside++;
  }
  return inside === 2;
}

export interface Judge {
  probe: CameraProbe;
  scenery: SceneryProbe;
  /** The scenery the camera may pass through but not rest inside (the rapids' boulders). */
  passing: THREE.Mesh[];
  /** Solid rocks and logs. */
  solids: THREE.Mesh[];
  /** Other opaque scenery the probe leaves out (not terrain, plants or see-through decals): the camera inside one is inside too. */
  others: THREE.Mesh[];
}

export function judgeFor(w: World, detail: 0 | 1 | 2): Judge {
  const { probe, scenery } = riverProbe(w, detail);
  const sp = scenery as unknown as { passing: { mesh: THREE.Mesh }[]; solids: { mesh: THREE.Mesh }[] };
  const known = new Set<THREE.Object3D>([...sp.passing.map((s) => s.mesh), ...sp.solids.map((s) => s.mesh)]);
  const others: THREE.Mesh[] = [];
  lastGroup?.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || o.userData.terrain || known.has(o) || (m as THREE.InstancedMesh).isInstancedMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    if (mats.some((x) => x.transparent || !x.depthWrite || 'HW_SWAY' in ((x as unknown as { defines?: object }).defines ?? {}))) return;
    m.geometry.computeBoundingBox();
    const size = m.geometry.boundingBox!.getSize(new THREE.Vector3());
    if (Math.min(size.x, size.y, size.z) < 0.05 || Math.max(size.x, size.y, size.z) > 60) return;
    others.push(m);
  });
  return { probe, scenery, passing: sp.passing.map((s) => s.mesh), solids: sp.solids.map((s) => s.mesh), others };
}

const wv = new THREE.Vector3();
/** A view ray meets the ground, a wall or solid rock within `max`. */
function viewBlocked(probe: CameraProbe, j: Judge, c: V3, d: THREE.Vector3, max: number): boolean {
  for (let k = 1; k <= 16; k++) {
    const t = (k / 16) * max;
    const x = c.x + d.x * t;
    const y = c.y + d.y * t;
    const z = c.z + d.z * t;
    if (y < probe.ground(x, z)) return true;
    for (const b of probe.walls ?? []) if (x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && y < b.max.y && y > b.min.y) return true;
  }
  if (!j.solids.length) return false;
  ray.set(new THREE.Vector3(c.x, c.y, c.z), d);
  ray.near = 0.05;
  ray.far = max;
  return ray.intersectObjects(j.solids, false).length > 0;
}

/** Why the last frame judged was `inside` (ground, wall, rock, boulder). */
export let insideWhy = '';

/** The view's own steepest look down (rad): the pitch limit, widened only to keep the fish in frame. */
const DOWN_LIMIT: Record<CameraView, number> = { chase: 0.95, high: 1.25 };

/** What is wrong with this frame. `framed`: a framed moment (side-on), where the camera is meant to be beside the fish. */
export function judgeFrame(j: Judge, rig: CameraRig, w: World, view: CameraView, framed: boolean): Flag[] {
  const out: Flag[] = [];
  const c = rig.pos;
  const f = w.body.pos;
  const probe = j.probe;
  // Ahead of the fish: the camera's bearing from the fish within 70 degrees of where the fish is heading.
  const hx = c.x - f.x;
  const hz = c.z - f.z;
  const hd = Math.hypot(hx, hz);
  const ang = Math.acos(Math.max(-1, Math.min(1, (hx * Math.cos(w.body.yaw) + hz * Math.sin(w.body.yaw)) / Math.max(1e-6, hd))));
  if (!framed && hd > 0.6 && ang < 1.22) out.push('front');
  // Facing the camera (AI Wild playtest 9: "the fish is seen head-on or side-on more often than from behind"): the
  // camera ahead of the fish's beam, so its head is nearer the camera than its tail; framed moments included.
  if (hd > 0.6 && ang < Math.PI / 2) out.push('faces');
  // Inside: ground, wall, rock, or a pass-through boulder.
  let inside = c.y < probe.ground(c.x, c.z) - 0.02;
  insideWhy = inside ? 'ground' : '';
  if (!inside) for (const b of probe.walls ?? []) if (c.x > b.min.x && c.x < b.max.x && c.z > b.min.z && c.z < b.max.z && c.y < b.max.y && c.y > b.min.y) (inside = true), (insideWhy = 'wall');
  if (!inside) {
    let n = 0;
    for (const d of DIRS) {
      ray.set(new THREE.Vector3(c.x, c.y, c.z), new THREE.Vector3(d.x, d.y, d.z));
      ray.near = 0;
      ray.far = 0.3;
      if (ray.intersectObjects(j.solids, false).length) n++;
    }
    if (n >= 8) (inside = true), (insideWhy = 'rock');
  }
  if (!inside && insideMesh(j.passing, c)) (inside = true), (insideWhy = 'boulder');
  if (!inside && j.others.length) {
    const near = j.others.filter((m) => {
      m.geometry.computeBoundingSphere();
      const bs = m.geometry.boundingSphere!.clone().applyMatrix4(m.matrixWorld);
      return bs.center.distanceTo(new THREE.Vector3(c.x, c.y, c.z)) < bs.radius;
    });
    if (near.length && insideMesh(near, c)) (inside = true), (insideWhy = 'unprobed ' + near.map((m) => m.name || m.parent?.name || '?').join(','));
  }
  if (inside) out.push('inside');
  // Looking down.
  const l = rig.look;
  const pitch = Math.atan2(l.y - c.y, Math.hypot(l.x - c.x, l.z - c.z));
  if (pitch < -DOWN_LIMIT[view]) out.push('down');
  // The fish in the picture.
  cam3.position.set(c.x, c.y, c.z);
  cam3.lookAt(l.x, l.y, l.z);
  cam3.updateMatrixWorld();
  v.set(f.x, f.y, f.z).applyMatrix4(cam3.matrixWorldInverse);
  const behind = v.z > 0;
  v.set(f.x, f.y, f.z).project(cam3);
  const outNow = behind || Math.abs(v.x) > 0.92 || Math.abs(v.y) > 0.92;
  if (outNow) out.push('out');
  // At the edge of the picture: the fish's middle in the outer part of the frame (half of it off screen at the top, AI
  // first-timer 8 item 4).
  else if (Math.abs(v.y) > 0.7 || Math.abs(v.x) > 0.8) out.push('edge');
  // The view filled by scenery: all nine rays across the middle of the picture meet the ground, a wall or rock within
  // the fish's distance plus 1.5 u, so nothing but bank lies round and beyond the fish (AI Wild 8: "the whole screen is
  // brown bank").
  {
    const fd = Math.hypot(f.x - c.x, f.y - c.y, f.z - c.z);
    let n = 0;
    for (const sx of [-0.5, 0, 0.5]) for (const sy of [-0.4, 0, 0.4]) {
      wv.set(sx, sy, 0.5).unproject(cam3).sub(cam3.position).normalize();
      if (viewBlocked(probe, j, c, wv, fd + 1.5)) n++;
    }
    if (n >= 9) out.push('walled');
  }
  // Hidden behind a bank or rock.
  const dx = f.x - c.x;
  const dy = f.y - c.y;
  const dz = f.z - c.z;
  const dist = Math.hypot(dx, dy, dz);
  let hidden = false;
  for (let k = 1; k < 12 && !hidden; k++) {
    const t = k / 12;
    if (c.y + dy * t < probe.ground(c.x + dx * t, c.z + dz * t) - 0.05) hidden = true;
  }
  if (!hidden && dist > 0.5 && j.solids.length) {
    ray.set(new THREE.Vector3(c.x, c.y, c.z), new THREE.Vector3(dx / dist, dy / dist, dz / dist));
    ray.near = 0.05;
    ray.far = dist - 0.45;
    if (ray.intersectObjects(j.solids, false).length) hidden = true;
  }
  if (hidden) out.push('hidden');
  // A fellow migrant drawn across the line of sight to the fish or at the lens (AI Wild 8 T1044; first-timer 8 at the
  // lake's entrance): its body within its own thickness of the line, or right at the lens.
  if (!hidden) {
    const lenP = Math.max(0.05, w.body.scale);
    for (const m of w.entities) {
      if (!m.alive || m.kind !== 'migrant' || Math.hypot(m.pos.x - c.x, m.pos.z - c.z) > 8) continue;
      const size = MIGRANT_FX.scale * (m.value ?? 1);
      const hx = Math.cos(m.yaw) * MIGRANT_LENS.half * size;
      const hz = Math.sin(m.yaw) * MIGRANT_LENS.half * size;
      const a = { x: m.pos.x - hx, y: m.pos.y, z: m.pos.z - hz };
      const b = { x: m.pos.x + hx, y: m.pos.y, z: m.pos.z + hz };
      const k = Math.max(0, 1 - 0.3 / Math.max(1e-3, dist));
      const end = { x: c.x + dx * k, y: c.y + dy * k, z: c.z + dz * k };
      let near = Infinity;
      for (let i = 0; i <= 4; i++) near = Math.min(near, toSegment({ x: a.x + (b.x - a.x) * (i / 4), y: m.pos.y, z: a.z + (b.z - a.z) * (i / 4) }, c, end));
      const atLens = Math.hypot(m.pos.x - c.x, m.pos.y - c.y, m.pos.z - c.z) < 1.1 * lenP;
      if (near > 0.13 * size + 0.05 && !atLens) continue;
      if (drawAllMigrants || migrantVeil(c, f, a, b, lenP) > 0.25) {
        if (!out.includes('veiled')) out.push('veiled');
        break;
      }
    }
  }
  // Veiled: a boulder the camera may pass (it dithers out) between the camera and the fish, so the fish is seen through a
  // screen of rock dots (AI Wild 8, T892/T923).
  if (!hidden && dist > 0.5 && j.passing.length) {
    ray.set(new THREE.Vector3(c.x, c.y, c.z), new THREE.Vector3(dx / dist, dy / dist, dz / dist));
    ray.near = 0;
    ray.far = dist - 0.4;
    if (ray.intersectObjects(j.passing, false).length || insideMesh(j.passing, c)) out.push('veiled');
  }
  if (dist < 0.9) out.push('close');
  return out;
}

/** A river path from a play log, mapped onto a world: x as logged, z about this world's home mouth and side. */
export interface Path {
  name: string;
  /** [t, x, y, z] once a second. */
  pts: [number, number, number, number][];
  /** The home mouth's z and the home side in the life the log came from. */
  hm: number;
  side: 1 | -1;
}

export function playlogPaths(): Path[] {
  const out: Path[] = [];
  for (const [tag, file] of [['wg7', playlogWg7], ['ft7', playlogFt7]] as const) {
    for (const life of (file as { lives: { attempts: { stage: string; fish: string; trace: number[][] }[] }[] }).lives) {
      for (const a of life.attempts) {
        if (a.stage !== 'return') continue;
        const river = a.trace.filter((p) => p[1]! > 92 && p[1]! < 175);
        if (river.length < 5) continue;
        const zs = river.map((p) => p[3]!).sort((p, q) => p - q);
        const hm = Math.round(zs[Math.floor(zs.length / 2)]!);
        const above = a.trace.filter((p) => p[1]! > 180);
        const side = above.length ? (Math.sign(above.reduce((s, p) => s + p[3]! - hm, 0)) || 1) as 1 | -1 : 1;
        const pts = a.trace.filter((p) => p[1]! > 92 && p[1]! < 260).map((p) => [p[0]!, p[1]!, p[2]!, p[3]!] as [number, number, number, number]);
        out.push({ name: `${tag}-${a.fish}`, pts, hm, side });
      }
    }
  }
  return out;
}

export interface SceneOpts {
  view: CameraView;
  detail?: 0 | 1 | 2;
  difficulty?: Difficulty;
  seed?: number;
  /** Seconds to run at most. */
  seconds?: number;
  /** Another rig to measure (the build before a change, for before-and-after counts). */
  rig?: () => CameraRig;
  /** Called every camera frame with the world, the time and the aim (to record a path for review shots). */
  onFrame?: (w: World, t: number, aim: CameraAim) => void;
}

/** Run a pilot for a world and judge every camera frame (30 fps, two sim steps a frame). */
export function runScene(name: string, w: World, j: Judge, pilot: (w: World, t: number) => Intent, opts: SceneOpts, tally: Tally, warm = 0.7): void {
  const rig = opts.rig ? opts.rig() : new CameraRig();
  rig.view = opts.view;
  const seen = new Set<Flag>();
  const frames = Math.round((opts.seconds ?? 60) * 30);
  let t = 0;
  for (let i = 0; i < frames && w.status === 'playing'; i++) {
    for (let k = 0; k < 2 && w.status === 'playing'; k++) w.step(pilot(w, t));
    t += 1 / 30;
    w.progress.fat = Math.max(w.progress.fat, 0.5);
    const aim = aimFor(w);
    rig.update(w.body, 1 / 30, j.probe, false, aim);
    opts.onFrame?.(w, t, aim);
    if (t < warm) continue;
    tally.frames++;
    if (Math.hypot(w.body.vel.x, w.body.vel.z) > 0.6 && !aim.threat && (aim.side ?? 0) < 0.3 && !noseIn(w.body, j.probe)) {
      const ax = aheadOnScreen(rig, w);
      if (ax !== null) {
        tally.aheadSum = (tally.aheadSum ?? 0) + ax;
        tally.aheadN = (tally.aheadN ?? 0) + 1;
        if (ax > 1 / 3) tally.aheadFar = (tally.aheadFar ?? 0) + 1;
      }
    }
    for (const flag of judgeFrame(j, rig, w, opts.view, (aim.side ?? 0) > 0.3)) {
      tally.counts[flag]++;
      if (tally.why) {
        const r = rig as unknown as { yaw: number; dodge: number; boom: number; baseYaw: number; swing: number };
        const lag = Math.abs(Math.atan2(Math.sin(r.yaw - w.body.yaw), Math.cos(r.yaw - w.body.yaw)));
        const key = `${flag}:${Math.abs(r.dodge) > 1.05 ? 'wideDodge' : Math.abs(r.dodge) > 0.3 ? 'dodge' : lag > 0.8 ? 'lag' : Math.abs(r.swing) > 0.3 ? 'threat' : r.boom < 1.2 ? 'short' : 'other'}`;
        tally.why[key] = (tally.why[key] ?? 0) + 1;
      }
      seen.add(flag);
      if (tally.examples[flag].length < 6 && tally.counts[flag] % 7 === 1) {
        const r = (n: number) => n.toFixed(2);
        tally.examples[flag].push(`${name} ${opts.view} t=${t.toFixed(1)} fish ${r(w.body.pos.x)},${r(w.body.pos.y)},${r(w.body.pos.z)} yaw ${r(w.body.yaw)} cam ${r(rig.pos.x)},${r(rig.pos.y)},${r(rig.pos.z)} ${rigState(rig)}${flag === 'inside' ? ' ' + insideWhy : ''}`);
      }
    }
  }
  tally.runs++;
  for (const f of seen) tally.runsWith[f]++;
}

/** The rig's internals for an example line: lag of the boom's heading, its swing aside, its length. */
function rigState(rig: CameraRig): string {
  const r = rig as unknown as { yaw: number; dodge: number; boom: number; baseYaw: number; swing: number };
  return `nose ${((rig as unknown as { nose: number }).nose ?? 0).toFixed(2)} side ${rig.sideOnShare.toFixed(2)} rigYaw ${r.yaw.toFixed(2)} dodge ${r.dodge.toFixed(2)} base ${r.baseYaw.toFixed(2)} swing ${r.swing.toFixed(2)} boom ${r.boom.toFixed(2)}`;
}

/** A river world for a scene, with its judge. */
export function riverScene(opts: SceneOpts): { w: World; j: Judge } {
  const { w } = newWorld({ startStage: 4, seed: opts.seed ?? 7, difficulty: opts.difficulty ?? 'fieldGuide' });
  return { w, j: judgeFor(w, opts.detail ?? 0) };
}

const home = (w: World) => (w.stage as unknown as { homeMouth: number; homeSide: 1 | -1 });

/** Place the fish (and the camera's start) at a point of the river. */
function place(w: World, x: number, y: number, z: number, yaw: number): void {
  const b = w.body;
  b.pos.x = x;
  b.pos.y = Math.min(-0.5, Math.max(w.arena.floor(x, z) + 0.45, y));
  b.pos.z = z;
  b.yaw = yaw;
  b.pitch = 0;
  b.vel.x = b.vel.y = b.vel.z = 0;
}

/** Follow a play log's river path: steer at where the logged fish was 1.5 s later, as fast as it went. */
export function replayPath(p: Path, opts: SceneOpts, tally: Tally): void {
  const { w, j } = riverScene(opts);
  const H = home(w);
  const flip = H.homeSide === p.side ? 1 : -1;
  const map = (q: [number, number, number, number]) => ({ x: q[1], y: q[2], z: H.homeMouth + (q[3] - p.hm) * flip });
  const first = map(p.pts[0]!);
  const next = map(p.pts[Math.min(2, p.pts.length - 1)]!);
  place(w, first.x, first.y, first.z, Math.atan2(next.z - first.z, next.x - first.x));
  const t0 = p.pts[0]![0];
  const pilot = (ww: World, t: number): Intent => {
    const k = p.pts.findIndex((q) => q[0] - t0 > t + 1.5);
    if (k < 0) return intent();
    const g = map(p.pts[k]!);
    const d = Math.hypot(g.x - ww.body.pos.x, g.z - ww.body.pos.z);
    if (d < 0.6) return intent();
    return steer3(ww, g.x, g.y, g.z, { forward: Math.min(1, 0.3 + d / 4), burst: d > 7 && ww.body.energy > 0.4 });
  };
  runScene(p.name, w, j, pilot, { ...opts, seconds: Math.min(opts.seconds ?? 200, p.pts[p.pts.length - 1]![0] - t0) }, tally);
}

/** Climb the rapids and leap the falls with the test pilot (its run-up, its leaps), then on up the river a little. */
export function climbFalls(opts: SceneOpts, tally: Tally, lane = 0): void {
  const { w, j } = riverScene(opts);
  const H = home(w);
  place(w, 128, -1.5, H.homeMouth + lane, 0);
  const pilot = (ww: World): Intent => fallsPilot(ww) ?? steer3(ww, ww.body.pos.x + 8, -1.2, H.homeMouth + lane * 0.3);
  runScene(`climb lane ${lane}`, w, j, pilot, { ...opts, seconds: opts.seconds ?? 45 }, tally);
}

/** Turn circles in the plunge pool (an orbit round a point, at a few depths, both ways), then swim at the face. */
export function turnInPool(opts: SceneOpts, tally: Tally, dir: 1 | -1, lane: number): void {
  const { w, j } = riverScene(opts);
  const H = home(w);
  const f = fallsView(w)!;
  const cx = (f.poolStart + f.face) / 2;
  const cz = H.homeMouth + lane;
  place(w, cx, -1.6, cz - dir * 1.8, 0);
  const pilot = (ww: World, t: number): Intent => {
    if (t > 16) return steer3(ww, f.face, -1.2, cz);
    const a = dir * 1.3 * t + 0.6 * dir - Math.PI / 2 * dir;
    return steer3(ww, cx + Math.cos(a) * 2, -1.0 - Math.sin(t * 0.8) * 0.8, cz + Math.sin(a) * 2, { forward: 0.8 });
  };
  runScene(`pool turn ${dir} lane ${lane}`, w, j, pilot, { ...opts, seconds: opts.seconds ?? 20 }, tally);
}

/** Swim up the rapids along a bank and among the boulders, weaving, as a lost player does. */
export function hugRapids(opts: SceneOpts, tally: Tally, lane: number, weave: number): void {
  const { w, j } = riverScene(opts);
  const H = home(w);
  place(w, 132, -1.2, H.homeMouth + lane, 0);
  const pilot = (ww: World, t: number): Intent => {
    const z = H.homeMouth + lane + Math.sin(t * weave) * 2.5;
    return steer3(ww, ww.body.pos.x + 4 + Math.cos(t * 0.7) * 3, -1.2, z, { burst: t % 6 < 1.2 && ww.body.energy > 0.4 });
  };
  runScene(`rapids lane ${lane} weave ${weave}`, w, j, pilot, { ...opts, seconds: opts.seconds ?? 25 }, tally);
}

/**
 * Climb from deep in the lake to the surface and dive again, as a player does looking for the home plume (AI Wild
 * playtest 7: "lost when climbing: the fish leaves the top of the frame in the lake").
 */
export function climbLake(opts: SceneOpts, tally: Tally, lane: number): void {
  const { w, j } = riverScene(opts);
  const lay = lakeView(w)?.layout;
  if (!lay) return;
  const x0 = lay.start + 32;
  const z0 = lane * lay.half * 0.4;
  if (w.arena.floor(x0, z0) > -7) return;
  place(w, x0, -6.5, z0, lane >= 0 ? 0.4 : -0.4);
  const pilot = (ww: World, t: number): Intent => {
    const up = Math.floor(t / 5) % 2 === 0;
    const b = ww.body.pos;
    return steer3(ww, b.x + 5 * Math.cos(ww.body.yaw), up ? 0.5 : Math.max(-8, ww.arena.floor(b.x, b.z) + 1), b.z + 5 * Math.sin(ww.body.yaw) + Math.sin(t) * 2, { burst: up && t % 5 < 1.5 && ww.body.energy > 0.4 });
  };
  runScene(`lake climb ${lane}`, w, j, pilot, { ...opts, seconds: opts.seconds ?? 20 }, tally);
}

// ---------- Round 8b: the scenes of the AI playtests of 15 Dec (docs/aiplay/wildgamer8.md, firsttimer8.md) ----------
// The turn logs of round 8 carry no positions, so each scene is set where the logs and shots place the fish and played
// as the player did: nosed into a bank at the coast and at the fork, resting at the lake's entrance, side-on to an
// estuary seal near a bank, climbing and diving in the fry's lake. docs/aiplay/fixes-camera8b.md.

const kill = (w: World, kinds: readonly string[]) => {
  for (const e of w.entities) if (e.alive && kinds.includes(e.kind)) e.alive = false;
};

/** Nosed into the coastline's bank between two river mouths (wild T640-644), then turning along it. */
export function coastBank(opts: SceneOpts, tally: Tally, z: number, yawOff: number): void {
  const { w, j } = riverScene(opts);
  place(w, 85, -2.5, z, yawOff);
  const pilot = (ww: World, t: number): Intent => {
    kill(ww, ['netLine', 'lure']);
    // Pushing on into the bank for 6 s (the player held W with "stuck" showing), then turning away along it.
    if (t < 6) return steer3(ww, ww.body.pos.x + 6, -2.5 + Math.sin(t) * 0.8, z + Math.tan(yawOff) * 6);
    return steer3(ww, 84, -2.6, ww.body.pos.z + (yawOff >= 0 ? -6 : 6), { forward: 0.7 });
  };
  runScene(`coast bank z ${z} yaw ${yawOff}`, w, j, pilot, { ...opts, seconds: opts.seconds ?? 12 }, tally);
}

/** Nosed into a bank at the fork (first-timer 8, turns 1691-1716): the outer bank, the divider's end, the wrong branch. */
export function forkBank(opts: SceneOpts, tally: Tally, where: 'outer' | 'divider' | 'wrong'): void {
  const { w, j } = riverScene(opts);
  const H = home(w);
  const s = H.homeSide;
  const x0 = where === 'divider' ? 170 : 178;
  const z0 = where === 'outer' ? H.homeMouth + s * 4.5 : where === 'wrong' ? H.homeMouth - s * 4.5 : H.homeMouth + 0.6 * s;
  const aim = where === 'outer' ? { x: x0 + 3, z: H.homeMouth + s * 12 } : where === 'wrong' ? { x: x0 + 3, z: H.homeMouth - s * 12 } : { x: 180, z: H.homeMouth };
  place(w, x0, -1.4, z0, Math.atan2(aim.z - z0, aim.x - x0));
  kill(w, ['bear', 'lure']);
  const pilot = (ww: World, t: number): Intent => {
    kill(ww, ['bear', 'lure']);
    // Swimming forward into the bank with small turns, as the player did for some 25 s.
    const wob = Math.sin(t * 0.9) * 0.35;
    const yaw = Math.atan2(aim.z - ww.body.pos.z, aim.x - ww.body.pos.x) + wob;
    return steer3(ww, ww.body.pos.x + Math.cos(yaw) * 5, -1.2, ww.body.pos.z + Math.sin(yaw) * 5, { forward: 0.8 });
  };
  runScene(`fork ${where}`, w, j, pilot, { ...opts, seconds: opts.seconds ?? 16 }, tally);
}

/** At the entrance of the home lake (first-timer 8, turns 1746-1761): resting still and deep in the inlet, then nosing about. */
export function lakeEntrance(opts: SceneOpts, tally: Tally, u: number, lane: number): void {
  const { w, j } = riverScene(opts);
  const lay = lakeView(w)?.layout;
  if (!lay) return;
  const x0 = lay.start + u;
  // The trough bends: its deepest line at this x, then a lane to one side while the water stays over 1.6 u deep.
  const g = (z: number) => j.probe.ground(x0, z);
  let zc = (lay.inletZ0 + lay.inletZ1) / 2;
  for (let z = lay.inletZ0 - 8; z <= lay.inletZ1 + 8; z += 0.25) if (g(z) < g(zc)) zc = z;
  let z0 = zc;
  for (let k = 0; k < 12 && lane !== 0; k++) if (g(z0 + lane * 0.25) < -1.6) z0 += lane * 0.25;
  place(w, x0, w.arena.floor(x0, z0) + 0.8, z0, lane >= 0 ? 0.3 : -0.3);
  // The fellow migrants came across too and mill round the resting fish (first-timer 8: a dark slab across the view).
  const fallsState = (w.stage as unknown as { falls?: { passed?: boolean } }).falls;
  if (fallsState) fallsState.passed = true;
  spawnMigrants(w);
  let i = 0;
  for (const m of w.live('migrant')) {
    const a = i * 2.399;
    const r = 1.2 + (i % 5) * 0.8;
    const mz = z0 + Math.sin(a) * Math.min(r, 2.5);
    m.pos = { x: x0 + Math.cos(a) * r, y: Math.max(w.arena.floor(x0, mz) + 0.6, -2.2), z: mz };
    i++;
  }
  const pilot = (ww: World, t: number): Intent => {
    kill(ww, ['bear', 'lure']);
    const b = ww.body.pos;
    // Resting deep and still, as the guide says, then a slow look round, then rest again.
    if (t % 12 < 7) return steer3(ww, b.x + Math.cos(ww.body.yaw) * 4, ww.arena.floor(b.x, b.z) + 0.7, b.z + Math.sin(ww.body.yaw) * 4, { forward: 0, hold: true });
    return steer3(ww, b.x + Math.cos(ww.body.yaw + 0.8) * 4, ww.arena.floor(b.x, b.z) + 1, b.z + Math.sin(ww.body.yaw + 0.8) * 4, { forward: 0.5 });
  };
  runScene(`lake entrance u ${u} lane ${lane}`, w, j, pilot, { ...opts, seconds: opts.seconds ?? 24 }, tally);
}

/** An estuary seal near a bank (wild T321): side-on to it and still, a burst on the lunge; a fish nosed into a bank between. */
export function estuarySeal(opts: SceneOpts, tally: Tally, side: 1 | -1, nose: boolean): void {
  const { w } = newWorld({ startStage: 2, seed: opts.seed ?? 7, difficulty: opts.difficulty ?? 'wild' });
  const j = judgeFor(w, opts.detail ?? 0);
  const S = w.stage as unknown as { sealTimer: number };
  const zb = side * 5.5;
  place(w, 262, -2.5, zb, nose ? side * 0.9 : 0);
  const pilot = (ww: World, t: number): Intent => {
    kill(ww, ['gull', 'bird', 'merganser', 'trout']);
    if (ww.live('seal').length === 0 && t > 1) S.sealTimer = 0;
    const b = ww.body.pos;
    const seal = ww.live('seal')[0];
    if (seal && seal.state === 'lunge') return steer3(ww, b.x + 6, -2.5, b.z - side * 2, { forward: 1, burst: true });
    if (seal) {
      // Side-on: the seal abeam. Turn till its bearing is a right angle off the heading, then keep still.
      const bear = Math.atan2(seal.pos.z - b.z, seal.pos.x - b.x);
      const want = bear - Math.PI / 2 * side;
      return steer3(ww, b.x + Math.cos(want) * 4, -2.5, b.z + Math.sin(want) * 4, { forward: 0.15 });
    }
    // Between seals: on down the estuary along the bank, nosing into it now and then (the player held W into a bank).
    const into = nose && t % 8 < 3;
    return steer3(ww, b.x + 5, -2.2, into ? side * 9 : zb, { forward: 0.7 });
  };
  runScene(`estuary seal side ${side}${nose ? ' nose' : ''}`, w, j, pilot, { ...opts, seconds: opts.seconds ?? 30 }, tally);
}

/** Climbing to the surface and diving to the bed in the fry's lake (first-timer 8, turns 182, 201, 384). */
export function fryClimb(opts: SceneOpts, tally: Tally, lane: number): void {
  const { w } = newWorld({ startStage: 1, seed: opts.seed ?? 7, difficulty: opts.difficulty ?? 'fieldGuide' });
  const j = judgeFor(w, opts.detail ?? 0);
  place(w, -8 + lane * 4, -6, lane * 5, 0.3 * lane);
  const pilot = (ww: World, t: number): Intent => {
    kill(ww, ['trout', 'merganser']);
    const b = ww.body.pos;
    const up = Math.floor(t / 4) % 2 === 0;
    const ty = up ? -0.2 : ww.arena.floor(b.x, b.z) + 0.3;
    // Steep: aim at a point only 1.5 u ahead, at the surface or the bed (steer3 caps the pitch at 0.9 rad).
    const yaw = ww.body.yaw + Math.sin(t * 0.7) * 0.3;
    return steer3(ww, b.x + Math.cos(yaw) * 1.5, ty, b.z + Math.sin(yaw) * 1.5, { forward: 1, burst: t % 4 < 0.8 && ww.body.energy > 0.4 });
  };
  runScene(`fry climb ${lane}`, w, j, pilot, { ...opts, seconds: opts.seconds ?? 24 }, tally);
}
