/**
 * Baked contact shadows for the photoreal look test (render only): a soft dark patch on the bed under each stone, where
 * the water's light from above can't reach. One instanced draw for a whole scatter, cheaper than a screen-space
 * ambient-occlusion pass (which would also miss the fish's swim wave and the plants' sway).
 */
import * as THREE from 'three';
import type { Placement } from '../env/kit';

let blob: THREE.DataTexture | null = null;

/** A radial falloff, dark in the middle (alpha), made once. */
function blobTexture(): THREE.DataTexture {
  if (blob) return blob;
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = (x + 0.5) / n - 0.5;
      const dy = (y + 0.5) / n - 0.5;
      const r = Math.hypot(dx, dy) * 2;
      const a = Math.max(0, 1 - r) ** 1.6;
      const i = (y * n + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 0;
      data[i + 3] = Math.round(a * 255);
    }
  }
  blob = new THREE.DataTexture(data, n, n);
  blob.magFilter = THREE.LinearFilter;
  blob.minFilter = THREE.LinearFilter;
  blob.needsUpdate = true;
  blob.userData.shared = true;
  return blob;
}

/**
 * Shadows under the given stones: `spread` × the stone's footprint, `strength` at the middle, lying on `ground`.
 * Stones well above the water are left out.
 */
export function contactShadows(items: readonly Placement[], ground: (x: number, z: number) => number, spread = 1.7, strength = 0.55): THREE.InstancedMesh | null {
  const list = items.filter((it) => it.y < 0.2);
  if (!list.length) return null;
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: 0x000000, map: blobTexture(), transparent: true, opacity: strength, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const n = new THREE.Vector3();
  list.forEach((it, i) => {
    const sx = typeof it.s === 'number' ? it.s : it.s[0];
    const sz = typeof it.s === 'number' ? it.s : it.s[2];
    const g = ground(it.x, it.z);
    // Lie along the bed's slope.
    n.set(ground(it.x - 0.3, it.z) - ground(it.x + 0.3, it.z), 0.6, ground(it.x, it.z - 0.3) - ground(it.x, it.z + 0.3)).normalize();
    q.setFromUnitVectors(up, n);
    p.set(it.x, g + 0.015, it.z);
    s.set(sx * 2 * spread, 1, sz * 2 * spread);
    mesh.setMatrixAt(i, m.compose(p, q, s));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.renderOrder = 0;
  return mesh;
}
