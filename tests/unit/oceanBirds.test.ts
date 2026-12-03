import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createGull } from '../../src/render/animals';
import { floatingGull } from '../../src/render/oceanLife';

/** Seabirds at sea (performance after the pacing round): the gull baked in its float pose is the same shape, in one draw. */
describe('seabirds baked in the float pose', () => {
  const posed = () => {
    const a = createGull();
    a.update({ mode: 'float', t: 0, pitch: 0 });
    a.root.updateMatrixWorld(true);
    return a;
  };

  it('has every triangle of the posed model and the same bounds', () => {
    const a = posed();
    let tris = 0;
    const box = new THREE.Box3();
    a.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const g = m.geometry;
      tris += (g.index ? g.index.count : g.attributes.position!.count) / 3;
    });
    box.setFromObject(a.root, true);
    const { geometry } = floatingGull();
    expect(geometry.attributes.position!.count / 3).toBe(tris);
    geometry.computeBoundingBox();
    const b = geometry.boundingBox!;
    expect(b.min.distanceTo(box.min)).toBeLessThan(1e-5);
    expect(b.max.distanceTo(box.max)).toBeLessThan(1e-5);
  });

  it('keeps each triangle facing the way the model draws it (mirrored wing included)', () => {
    // A triangle's geometric normal, as the GPU sees it, against the model's own after its transform
    // (three.js flips the front face for mirrored objects): the baked one must agree everywhere.
    const a = posed();
    const want: THREE.Vector3[] = [];
    const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    a.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
      const pos = g.attributes.position!;
      const flip = m.matrixWorld.determinant() < 0 ? -1 : 1;
      for (let t = 0; t < pos.count; t += 3) {
        for (let k = 0; k < 3; k++) p[k]!.fromBufferAttribute(pos, t + k).applyMatrix4(m.matrixWorld);
        want.push(e1.subVectors(p[1]!, p[0]!).cross(e2.subVectors(p[2]!, p[0]!)).multiplyScalar(flip).clone());
      }
    });
    const pos = floatingGull().geometry.attributes.position!;
    let agree = 0;
    for (let t = 0; t < pos.count; t += 3) {
      for (let k = 0; k < 3; k++) p[k]!.fromBufferAttribute(pos, t + k);
      const n = e1.subVectors(p[1]!, p[0]!).cross(e2.subVectors(p[2]!, p[0]!));
      if (n.dot(want[t / 3]!) >= 0) agree++;
    }
    expect(agree).toBe(pos.count / 3);
  });

  it('is one mesh and one material', () => {
    const { geometry, material } = floatingGull();
    expect(geometry.groups.length).toBeLessThanOrEqual(1);
    expect(Array.isArray(material)).toBe(false);
  });
});
