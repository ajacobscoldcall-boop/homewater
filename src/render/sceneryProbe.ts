/**
 * Solid scenery the camera must not clip into: rocks, logs, roots and other
 * rigid meshes built by the env builders (src/render/env/). Terrain is left
 * out (the camera tests the scenery's ground function for that), and so are
 * swaying plants (passing through a weed is fine), transparent decals and
 * anything drawn without depth, unless flagged `userData.cameraSolid` (a see-through grille the camera must
 * not pass: the intake screen in "Running dry").
 *
 * One ray per frame, only against meshes whose bounds come near the camera's
 * boom, so it stays cheap on Low.
 */
import * as THREE from 'three';
import type { V3 } from './cameraRig';
import { CAMERA } from './cameraConfig';

interface Solid {
  mesh: THREE.Mesh;
  centre: THREE.Vector3;
  radius: number;
}

const ray = new THREE.Raycaster();
const hits: THREE.Intersection[] = [];
const vFrom = new THREE.Vector3();
const vDir = new THREE.Vector3();
const vMid = new THREE.Vector3();

/** True for a material that sways (plants) or does not occlude. */
function soft(m: THREE.Material): boolean {
  const defs = (m as unknown as { defines?: Record<string, string> }).defines;
  if (defs && 'HW_SWAY' in defs) return true;
  return m.transparent || !m.depthWrite || !m.depthTest || m.visible === false;
}

const back = new THREE.Raycaster();
const backHits: THREE.Intersection[] = [];
const vEnd = new THREE.Vector3();
const vBack = new THREE.Vector3();

export class SceneryProbe {
  private solids: Solid[] = [];
  /**
   * Scenery the camera may pass through but must not stop inside (`userData.cameraPass` with `userData.cameraNoRest`:
   * the rapids' boulders. AI phone playtest 4: in the plunge pool the camera came to rest inside one, the whole screen
   * grey round a see-through hole on the fish). Closed meshes only: inside is told by counting faces in and out.
   */
  private passing: Solid[] = [];
  private near: THREE.Mesh[] = [];

  /** Collect the solid meshes of a freshly built scene (its matrices must be up to date). */
  build(group: THREE.Object3D | null): void {
    this.solids = [];
    this.passing = [];
    if (!group) return;
    group.updateMatrixWorld(true);
    group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || o.userData.terrain) return;
      if (o.userData.cameraPass) {
        if (o.userData.cameraNoRest) {
          const s = solidOf(mesh);
          if (s) this.passing.push(s);
        }
        return;
      }
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (!o.userData.cameraSolid && mats.some(soft)) return;
      // Skip anything not lying in world space at a fixed spot (the dome follows the camera).
      if (!o.frustumCulled) return;
      const s = solidOf(mesh);
      if (s) this.solids.push(s);
    });
  }

  get count(): number {
    return this.solids.length;
  }

  /** Distance from `from` along unit `dir` to the first solid mesh within `max`, or Infinity. */
  rayHit(from: V3, dir: V3, max: number): number {
    return Math.min(this.solidHit(from, dir, max), this.restInside(from, dir, max));
  }

  /**
   * Where the boom enters a pass-through boulder it would end inside, or Infinity: faces crossed going out (entries)
   * and coming back from the end (exits) are paired along the ray; an entry with no exit before the end is the one.
   */
  private restInside(from: V3, dir: V3, max: number): number {
    if (!this.passing.length) return Infinity;
    vEnd.set(from.x + dir.x * max, from.y + dir.y * max, from.z + dir.z * max);
    const near: THREE.Mesh[] = [];
    for (const s of this.passing) if (s.mesh.visible && s.centre.distanceTo(vEnd) < s.radius) near.push(s.mesh);
    if (!near.length) return Infinity;
    vFrom.set(from.x, from.y, from.z);
    vDir.set(dir.x, dir.y, dir.z);
    ray.set(vFrom, vDir);
    ray.near = CAMERA.rayNear;
    ray.far = max;
    hits.length = 0;
    ray.intersectObjects(near, false, hits);
    if (!hits.length) return Infinity;
    vBack.copy(vDir).negate();
    back.set(vEnd, vBack);
    back.near = 0;
    back.far = Math.max(0, max - CAMERA.rayNear);
    backHits.length = 0;
    back.intersectObjects(near, false, backHits);
    const events: [number, number][] = [...hits.map((h): [number, number] => [h.distance, 1]), ...backHits.map((h): [number, number] => [max - h.distance, -1])];
    events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let depth = 0;
    let start = Infinity;
    for (const [d, e] of events) {
      if (e > 0 && depth === 0) start = d;
      depth = Math.max(0, depth + e);
      if (depth === 0) start = Infinity;
    }
    return depth > 0 ? start : Infinity;
  }

  private solidHit(from: V3, dir: V3, max: number): number {
    if (!this.solids.length) return Infinity;
    vFrom.set(from.x, from.y, from.z);
    vDir.set(dir.x, dir.y, dir.z);
    vMid.copy(vDir).multiplyScalar(max / 2).add(vFrom);
    this.near.length = 0;
    for (const s of this.solids) {
      if (!s.mesh.visible) continue;
      if (s.centre.distanceTo(vMid) < s.radius + max / 2) this.near.push(s.mesh);
    }
    if (!this.near.length) return Infinity;
    ray.set(vFrom, vDir);
    // A fish nosing into a rock (the sim has no rocks): ignore what is touching it, or the camera would sit inside the fish.
    ray.near = CAMERA.rayNear;
    ray.far = max;
    hits.length = 0;
    ray.intersectObjects(this.near, false, hits);
    return hits.length ? hits[0]!.distance : Infinity;
  }
}

/** A mesh and its bounds in world space (instanced meshes: all their instances). */
function solidOf(mesh: THREE.Mesh): Solid | null {
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  const inst = mesh as THREE.InstancedMesh;
  const bs = inst.isInstancedMesh ? (inst.boundingSphere ?? (inst.computeBoundingSphere(), inst.boundingSphere)) : mesh.geometry.boundingSphere;
  if (!bs) return null;
  const sphere = bs.clone().applyMatrix4(mesh.matrixWorld);
  return { mesh, centre: sphere.center, radius: sphere.radius };
}
