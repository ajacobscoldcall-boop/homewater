/**
 * Life at sea between encounters, drawn (pacing stream, render only): seabirds resting
 * on the surface overhead, seen from below as pale breasts and paddling feet against the
 * bright window. The sim's passing schools of other sockeye and the hunters' passes at the
 * edge of sight are drawn by the Renderer from their entities (oceanLife.ts in the sim).
 * Lives as long as the Renderer; shows only in the ocean. Tuning in pacingConfig.ts.
 *
 * A resting bird's pose never changes (the float pose folds the wings; only the whole bird bobs), so the
 * gull model is baked once in that pose into one geometry and every bird is an instance of one mesh: one
 * draw call for all of them instead of up to five each (performance after the pacing round; same look).
 */
import * as THREE from 'three';
import { oceanView } from '../sim/stages/ocean';
import type { World } from '../sim/world';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createGull } from './animals';
import { PACING } from './pacingConfig';
import { quality } from './quality';
import { MODEL_SCALE } from './scaleConfig';

interface Bird {
  pos: THREE.Vector3;
  yaw: number;
  turn: number;
}

const hash = (n: number) => {
  const x = Math.sin(n * 91.7 + 13.1) * 43758.5453;
  return x - Math.floor(x);
};
const fwd = new THREE.Vector3();
const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const sc = new THREE.Vector3();
const at = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
/** The float pose's own bob of the body (animals.ts createGull, mode 'float'), in model units. */
const FLOAT_BOB = 0.01;

/**
 * The gull in its float pose as one geometry in the model's own frame (unscaled), with the model's material.
 * Mirrored parts (the far wing) get their triangles' winding reversed, so double-sided shading matches the model.
 */
export function floatingGull(): { geometry: THREE.BufferGeometry; material: THREE.Material } {
  const a = createGull();
  a.update({ mode: 'float', t: 0, pitch: 0 });
  a.root.updateMatrixWorld(true);
  const parts: THREE.BufferGeometry[] = [];
  let material: THREE.Material | null = null;
  a.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    material ??= mesh.material as THREE.Material;
    const g = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(mesh.matrixWorld);
    if (mesh.matrixWorld.determinant() < 0) {
      for (const name of Object.keys(g.attributes)) {
        const attr = g.attributes[name] as THREE.BufferAttribute;
        const n = attr.itemSize;
        const arr = attr.array as Float32Array;
        for (let t = 0; t + 2 < attr.count; t += 3) {
          for (let k = 0; k < n; k++) {
            const i1 = (t + 1) * n + k;
            const i2 = (t + 2) * n + k;
            const v = arr[i1]!;
            arr[i1] = arr[i2]!;
            arr[i2] = v;
          }
        }
      }
    }
    parts.push(g);
  });
  const geometry = mergeGeometries(parts);
  if (!geometry || !material) throw new Error('floatingGull: could not merge the gull model');
  for (const g of parts) g.dispose();
  return { geometry, material };
}

export class OceanLife {
  readonly group = new THREE.Group();
  private birds: Bird[] = [];
  private spawned = 0;
  private mesh: THREE.InstancedMesh | null = null;

  /** One instanced mesh for every bird, made the first time birds are wanted (sized for the most any preset draws). */
  private flock(): THREE.InstancedMesh {
    if (!this.mesh) {
      const { geometry, material } = floatingGull();
      this.mesh = new THREE.InstancedMesh(geometry, material, Math.max(...PACING.birds.count));
      this.mesh.name = 'seabirds';
      this.mesh.frustumCulled = false;
      this.mesh.count = 0;
      this.group.add(this.mesh);
    }
    return this.mesh;
  }

  update(w: World, dt: number, camera: THREE.Camera): void {
    const sea = oceanView(w);
    this.group.visible = !!sea;
    if (!sea) return;
    const C = PACING.birds;
    const winter = sea.season?.season === 'winter';
    const want = Math.round((C.count[quality.envDetail] ?? 2) * (winter ? C.winterShare : 1));
    const mesh = this.flock();
    while (this.birds.length < want) {
      const b: Bird = { pos: new THREE.Vector3(), yaw: 0, turn: 0 };
      this.place(b, camera, true);
      this.birds.push(b);
    }
    camera.getWorldDirection(fwd);
    const surface = w.arena.surfaceY;
    const scale = MODEL_SCALE.gullSea;
    mesh.count = Math.min(want, this.birds.length);
    this.birds.forEach((b, i) => {
      if (i >= want) return;
      const dx = b.pos.x - camera.position.x;
      const dz = b.pos.z - camera.position.z;
      const d = Math.hypot(dx, dz);
      // Fallen behind or too far: back ahead of the camera, out where the window is. Not while the scene holds
      // still (photo mode, dt 0): turning the photo camera would make birds jump about (bug hunt 6).
      if (dt > 0 && (d > C.far || (d > C.near * 2 && dx * fwd.x + dz * fwd.z < -C.near))) this.place(b, camera, false);
      b.turn += (hash(this.spawned * 3.1 + i + Math.floor(w.time * 0.2)) - 0.5) * dt * C.turn;
      b.turn *= 1 - Math.min(1, dt * 0.5);
      b.yaw += b.turn * dt;
      b.pos.x += Math.cos(b.yaw) * C.speed * dt;
      b.pos.z += Math.sin(b.yaw) * C.speed * dt;
      b.pos.y = surface - C.sink + C.bob * Math.sin(w.time * 1.3 + i * 2.1);
      // The model's own float bob (its body rises and falls a little), as the model did it, scaled with the bird.
      at.copy(b.pos);
      at.y += FLOAT_BOB * scale * Math.sin((w.time + i) * 2.1);
      q.setFromAxisAngle(UP, -b.yaw);
      mesh.setMatrixAt(i, m4.compose(at, q, sc.setScalar(scale)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** Put a bird somewhere it will be seen: around the camera at first, later ahead of it. */
  private place(b: Bird, camera: THREE.Camera, first: boolean): void {
    const C = PACING.birds;
    const k = ++this.spawned;
    camera.getWorldDirection(fwd);
    const heading = Math.atan2(fwd.z, fwd.x);
    const a = first ? hash(k) * Math.PI * 2 : heading + (hash(k) - 0.5) * 1.4;
    const r = first ? C.near + hash(k + 0.5) * (C.far - C.near) * 0.8 : C.ahead[0] + hash(k + 0.7) * (C.ahead[1] - C.ahead[0]);
    b.pos.set(camera.position.x + Math.cos(a) * r, 0, camera.position.z + Math.sin(a) * r);
    b.yaw = hash(k + 0.9) * Math.PI * 2;
    b.turn = 0;
  }
}
