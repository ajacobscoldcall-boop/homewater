/**
 * Hunters at the lens: a drawn hunter's body as a capsule in world space (hunterLens.ts), from its model's
 * bounding box along its longest side. Render only.
 */
import * as THREE from 'three';
import { LENS } from './cameraConfig';
import type { Capsule } from './hunterLens';

/** Children that are not the animal's body (the merganser's warning ring, the shadows on the bed). */
const NOT_BODY = new Set(['ring', 'shadow']);

const inv = new THREE.Matrix4();
const rel = new THREE.Matrix4();
const box = new THREE.Box3();
const va = new THREE.Vector3();
const vb = new THREE.Vector3();
const vs = new THREE.Vector3();

/** The part of a hunter's object that is the animal (a plunging gull is a child of its shadow's group). */
function bodyFrame(obj: THREE.Object3D): THREE.Object3D {
  const cached = obj.userData.lensFrame as THREE.Object3D | undefined;
  if (cached) return cached;
  const frame = obj.getObjectByName('bird') ?? obj;
  obj.userData.lensFrame = frame;
  return frame;
}

/** The body's box in the frame's own space, measured once (the model's rest pose). */
function bodyBox(frame: THREE.Object3D): THREE.Box3 | null {
  const cached = frame.userData.lensBox as THREE.Box3 | null | undefined;
  if (cached !== undefined) return cached;
  frame.updateMatrixWorld(true);
  inv.copy(frame.matrixWorld).invert();
  const out = new THREE.Box3();
  frame.traverse((o) => {
    if (NOT_BODY.has(o.name)) return;
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    if (!m.geometry.boundingBox) return;
    // A child under a skipped part (none today) would still count; the body parts are all direct meshes.
    let skip = false;
    for (let p = o.parent; p && p !== frame; p = p.parent) if (NOT_BODY.has(p.name)) skip = true;
    if (skip) return;
    out.union(box.copy(m.geometry.boundingBox).applyMatrix4(rel.multiplyMatrices(inv, m.matrixWorld)));
  });
  const result = out.isEmpty() ? null : out;
  frame.userData.lensBox = result;
  return result;
}

/** The hunter's body as a world-space capsule, or null if it is not drawn. Call after its pose is set. */
export function bodyCapsule(obj: THREE.Object3D): Capsule | null {
  const frame = bodyFrame(obj);
  if (!obj.visible || !frame.visible) return null;
  const b = bodyBox(frame);
  if (!b) return null;
  frame.updateWorldMatrix(true, false);
  const size = b.getSize(vs);
  const axis = size.x >= size.y && size.x >= size.z ? 'x' : size.z >= size.y ? 'z' : 'y';
  const others = (['x', 'y', 'z'] as const).filter((k) => k !== axis).map((k) => size[k] / 2);
  const r = Math.max(...others) * LENS.radiusShare;
  b.getCenter(va);
  vb.copy(va);
  const half = Math.max(0, size[axis] / 2 - r);
  va[axis] -= half;
  vb[axis] += half;
  va.applyMatrix4(frame.matrixWorld);
  vb.applyMatrix4(frame.matrixWorld);
  const scale = frame.getWorldScale(vs).x;
  return { a: { x: va.x, y: va.y, z: va.z }, b: { x: vb.x, y: vb.y, z: vb.z }, r: r * scale };
}
