/**
 * Set nets by the home river's mouth on the return (render only; design audit item C). Shore-based set nets
 * and subsistence nets are part of the landscape here, not a threat: a line of floats running out to sea
 * from the bank with its mesh hanging below, a lead line, a rope up to a stake at the water's edge, and a red
 * buoy at the outer end with its anchor line down to the bed.
 *
 * The simulation has no net here, so a fish can't be caught in them. To keep what is drawn honest they stand
 * only in the shallows next to the shore, never across a gillnet line or near the skiff at its end (on a
 * changing river's extra set-net lines too: those are `netLine` entities like the rest), never on the
 * magnetic track's path and never across a river mouth. The layout is pure (`setNetLayout`, unit tested) and
 * the same for every load of a life: no `Math.random`, and nothing read from `World.rng`.
 *
 * Three draw calls whatever the count: one set of lines for the mesh's twine and the ropes, one instanced
 * draw for floats and buoys and one merged mesh for stakes and anchors. Fewer nets on Low (`SET_NETS.count`).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Box } from '../../sim/stages';
import { returnLayout, trackZ } from '../../sim/stages/return';
import type { World } from '../../sim/world';
import { MODEL_SCALE } from '../scaleConfig';
import { skiffLayout } from '../skiffLayout';
import { envMaterial, type Detail } from './kit';
import { SET_NETS } from './setNetsConfig';

/** What the layout needs to know about the place: all read from the sim (or the drawn skiffs, which follow it). */
export interface SetNetSite {
  /** The coastline's x and the arena's half-width in z. */
  coast: number;
  halfZ: number;
  homeMouth: number;
  surfaceY: number;
  /** True where there is land (a bank) at the coastline at this z, i.e. not a river mouth. */
  isShore(z: number): boolean;
  /** The sim's bed. */
  floor(x: number, z: number): number;
  /** The magnetic track's z at this x. */
  trackZ(x: number): number;
  /** The gillnet lines' x (netLine entities), and the skiffs drawn at their ends. */
  netLineXs: readonly number[];
  skiffs: readonly { x: number; z: number }[];
  detail: Detail;
}

/** One set net: across the shelf at z, from its seaward end x0 to its inshore end x1 by the bank. */
export interface SetNetSpot {
  z: number;
  x0: number;
  x1: number;
}

/** A repeatable 0..1 from a number (no Math.random: the same life draws the same nets on every load). */
export function hash01(v: number, seed = 0): number {
  const s = Math.sin(v * 12.9898 + seed * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** True where there is land at the coastline at z, from the sim's wall boxes. */
export function shoreFromWalls(walls: readonly Box[], coast: number): (z: number) => boolean {
  const x = coast + 0.25;
  return (z) => walls.some((b) => x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z);
}

/** Where the set nets go: nearest the home mouth first, up to the detail level's count. */
export function setNetLayout(site: SetNetSite): SetNetSpot[] {
  const C = SET_NETS;
  const x1 = site.coast - C.shoreGap;
  const outerLine = site.netLineXs.length ? Math.max(...site.netLineXs) : -Infinity;
  const minX0 = outerLine + C.lineClear;
  const step = 0.5;
  const candidates: SetNetSpot[] = [];
  for (let z = -site.halfZ + C.edgeClear; z <= site.halfZ - C.edgeClear + 1e-6; z += step) {
    if (Math.abs(z - site.homeMouth) > C.reach) continue;
    // Bank all along the net's width and a margin either side: never across or beside a river mouth.
    let shore = true;
    for (let dz = -C.mouthClear; dz <= C.mouthClear + 1e-6; dz += 0.25) if (!site.isShore(z + dz)) shore = false;
    if (!shore) continue;
    const len = C.length[0] + (C.length[1] - C.length[0]) * hash01(z, site.homeMouth);
    let x0 = Math.max(x1 - len, minX0);
    // Only over the shallows by the shore.
    while (x0 < x1 && site.floor(x0, z) < site.surfaceY - C.maxDepth) x0 += step;
    if (x1 - x0 < C.minLength) continue;
    // Clear of the magnetic track at every point along the net and a little past its seaward end.
    let clear = true;
    for (let x = x0 - C.trackPast; x <= x1 + 1e-6 && clear; x += step) if (Math.abs(site.trackZ(x) - z) < C.trackClear) clear = false;
    if (!clear) continue;
    // Clear of every skiff.
    if (site.skiffs.some((k) => Math.hypot(Math.max(x0 - k.x, 0, k.x - x1), k.z - z) < C.skiffClear)) continue;
    candidates.push({ z, x0, x1 });
  }
  candidates.sort((a, b) => Math.abs(a.z - site.homeMouth) - Math.abs(b.z - site.homeMouth) || a.z - b.z);
  const want = C.count[site.detail];
  const out: SetNetSpot[] = [];
  for (const c of candidates) {
    if (out.length >= want) break;
    if (out.some((o) => Math.abs(o.z - c.z) < C.spacing)) continue;
    out.push(c);
  }
  return out;
}

/** The site for this world's return, or null outside the return (and in Running dry). */
export function setNetSite(w: World, detail: Detail): SetNetSite | null {
  const lay = returnLayout(w);
  if (!lay) return null;
  const a = w.arena;
  const s = a.surfaceY;
  const lines = w.live('netLine');
  const skiffs = skiffLayout(lines.map((l) => ({ x: l.pos.x, halfWidth: (l.size?.z ?? 80) / 2 })), (x, z) => a.floor(x, z), s);
  return {
    coast: lay.coast,
    halfZ: a.max.z,
    homeMouth: lay.homeMouth,
    surfaceY: s,
    isShore: shoreFromWalls(a.walls ?? [], lay.coast),
    floor: (x, z) => a.floor(x, z),
    trackZ: (x) => trackZ(w, x),
    netLineXs: lines.map((l) => l.pos.x),
    skiffs,
    detail,
  };
}

const tmpM = new THREE.Matrix4();
const tmpC = new THREE.Color();

function coloured(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const flat = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(hex);
  const n = flat.getAttribute('position').count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  flat.setAttribute('color', new THREE.BufferAttribute(col, 3));
  flat.deleteAttribute('uv');
  if (flat !== g) g.dispose();
  return flat;
}

/**
 * Draw the nets. `ground` is the scenery's ground (banks included), used to plant each net's stake at the
 * water's edge; `floor` the sim's bed. Returns null when there are none.
 */
export function buildSetNetMeshes(spots: readonly SetNetSpot[], surfaceY: number, floor: (x: number, z: number) => number, ground: (x: number, z: number) => number, coast: number): THREE.Group | null {
  if (!spots.length) return null;
  const C = SET_NETS;
  const s = surfaceY;
  const group = new THREE.Group();
  group.name = 'setNets';

  const rope: number[] = [];
  const twine: number[] = [];
  const floats: { x: number; y: number; z: number; r: number; colour: number }[] = [];
  const solids: THREE.BufferGeometry[] = [];

  spots.forEach((n, i) => {
    const { z, x0, x1 } = n;
    const segs = Math.max(2, Math.round((x1 - x0) / (C.floatGap / 2)));
    const xs: number[] = [];
    const tops: number[] = [];
    const bottoms: number[] = [];
    let prevBottom: [number, number] | null = null;
    for (let k = 0; k <= segs; k++) {
      const x = x0 + ((x1 - x0) * k) / segs;
      // The float line sags between floats; the lead line wanders a little and never touches the bed.
      const top = s - 0.03 - (k % 2 === 1 ? C.sag : 0);
      const wander = C.leadWander * Math.sin(x * 0.8 + z * 1.7) * Math.sin(x * 0.31 + z);
      const bottom = Math.max(top - C.hang + wander, floor(x, z) + C.bedClear);
      xs.push(x);
      tops.push(top);
      bottoms.push(bottom);
      if (prevBottom) rope.push(prevBottom[0], prevBottom[1], z, x, bottom, z);
      prevBottom = [x, bottom];
      if (k % 2 === 0) floats.push({ x, y: s - 0.02, z, r: 1, colour: C.floatColours[Math.floor(hash01(i + 0.5, z) * C.floatColours.length)]! });
    }
    // The mesh as fine lines of twine, one square every MODEL_SCALE.netMesh: as lines it costs only the pixels
    // the twine covers (a textured panel filled every pixel behind it, twice over, and was the nets' main cost).
    const at = (x: number): [number, number] => {
      const f = Math.min(segs - 1e-6, Math.max(0, ((x - x0) / (x1 - x0)) * segs));
      const k = Math.floor(f);
      const t = f - k;
      return [tops[k]! + (tops[k + 1]! - tops[k]!) * t, bottoms[k]! + (bottoms[k + 1]! - bottoms[k]!) * t];
    };
    const mesh = MODEL_SCALE.netMesh;
    for (let x = x0 + mesh; x < x1 - mesh / 2; x += mesh) {
      const [t, b] = at(x);
      twine.push(x, t, z, x, b, z);
    }
    const rows = Math.max(2, Math.round(C.hang / mesh));
    for (let r = 1; r < rows; r++) {
      const f = r / rows;
      for (let k = 0; k < segs; k++) {
        twine.push(xs[k]!, tops[k]! + (bottoms[k]! - tops[k]!) * f, z, xs[k + 1]!, tops[k + 1]! + (bottoms[k + 1]! - tops[k + 1]!) * f, z);
      }
    }
    // End ropes down each end of the mesh.
    rope.push(x0, s - 0.03, z, x0, bottoms[0]!, z, x1, s - 0.03, z, x1, bottoms[segs]!, z);
    // The outer buoy and its anchor line down to an anchor stone on the bed.
    const bx = x0 - 0.5;
    floats.push({ x: bx, y: s - 0.04, z, r: C.buoy, colour: C.buoyColour });
    rope.push(x0, s - 0.03, z, bx, s - 0.04, z);
    const ax = x0 - C.anchorRun;
    const ay = floor(ax, z);
    rope.push(bx, s - 0.04, z, ax, ay + 0.2, z);
    const anchor = new THREE.DodecahedronGeometry(0.28, 0);
    anchor.applyMatrix4(tmpM.makeScale(1.2, 0.7, 1).setPosition(ax, ay + 0.12, z));
    solids.push(coloured(anchor, C.anchorColour));
    // The running line up the bank to a stake at the water's edge.
    let xw = x1;
    while (xw < coast + 4 && ground(xw, z) < s - 0.25) xw += 0.1;
    const gy = ground(xw, z);
    rope.push(x1, s - 0.03, z, xw, Math.min(gy + 0.35, s + 0.1), z);
    const stake = new THREE.CylinderGeometry(0.055, 0.075, s + 0.9 - gy, 6, 1);
    const lean = (hash01(z, 3) - 0.5) * 0.25;
    stake.applyMatrix4(tmpM.makeRotationZ(lean).setPosition(xw, (gy - 0.3 + s + 0.6) / 2, z));
    solids.push(coloured(stake, C.stakeColour));
  });

  // Floats and buoys: one instanced draw, each with its own colour.
  const floatMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(MODEL_SCALE.netFloat, 8, 6), new THREE.MeshLambertMaterial({ color: 0xffffff }), floats.length);
  floats.forEach((f, i) => {
    floatMesh.setMatrixAt(i, tmpM.makeScale(f.r, f.r * (f.r > 1 ? 1 : 0.8), f.r).setPosition(f.x, f.y, f.z));
    floatMesh.setColorAt(i, tmpC.setHex(f.colour));
  });
  floatMesh.instanceMatrix.needsUpdate = true;
  if (floatMesh.instanceColor) floatMesh.instanceColor.needsUpdate = true;
  floatMesh.computeBoundingSphere();
  floatMesh.name = 'setNetFloats';
  // Small things at the surface: the camera may pass them (sceneryProbe.ts).
  floatMesh.userData.cameraPass = true;
  group.add(floatMesh);

  // The twine, lead lines, end ropes, running lines and anchor lines: one draw, coloured per vertex.
  const lineGeo = new THREE.BufferGeometry();
  const all = [...twine, ...rope];
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(all, 3));
  const cols = new Float32Array(all.length);
  const tw = new THREE.Color(C.twine);
  const rp = new THREE.Color(C.rope);
  for (let i = 0; i < all.length / 3; i++) cols.set(i < twine.length / 3 ? [tw.r, tw.g, tw.b] : [rp.r, rp.g, rp.b], i * 3);
  lineGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: C.lineOpacity, depthWrite: false }));
  lines.name = 'setNetLines';
  group.add(lines);

  // Stakes and anchor stones: one merged mesh in the scenery's own material.
  const solid = new THREE.Mesh(mergeGeometries(solids)!, envMaterial({ caustics: 0.3 }));
  solids.forEach((g) => g.dispose());
  solid.name = 'setNetStakes';
  solid.userData.cameraPass = true;
  group.add(solid);
  return group;
}

/** The set nets for this world's return at a detail level, or null (env/coast.ts adds them to the scene). */
export function buildSetNets(w: World, detail: Detail, ground: (x: number, z: number) => number): THREE.Group | null {
  const site = setNetSite(w, detail);
  if (!site) return null;
  return buildSetNetMeshes(setNetLayout(site), site.surfaceY, site.floor, ground, site.coast);
}
