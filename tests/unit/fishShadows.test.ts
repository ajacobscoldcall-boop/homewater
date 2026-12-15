// Fish shadows on the bed (src/render/fishShadows.ts): the pure fade and placement rules, and the layer laying them.
import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FishShadows, forceFishShadows, readShadowParam, shadowCount, shadowShape, underwaterSlant, type ShadowFrame } from '../../src/render/fishShadows';
import { FISH_SHADOW } from '../../src/render/shadowConfig';
import { AID_LAYER } from '../../src/render/look/look';

afterEach(() => forceFishShadows(null));

describe('which stages and presets draw fish shadows', () => {
  it('draws them where there is a bed in sight, never in the egg or at sea', () => {
    for (const s of ['fry', 'smolt', 'return', 'spawn'] as const) expect(shadowCount('high', s)).toBeGreaterThan(0);
    for (const s of ['egg', 'ocean'] as const) expect(shadowCount('high', s)).toBe(0);
  });
  it('is on by default on every preset, fewer on Low', () => {
    expect(shadowCount('low', 'spawn')).toBeGreaterThan(0);
    expect(shadowCount('low', 'spawn')).toBeLessThan(shadowCount('medium', 'spawn'));
    expect(shadowCount('medium', 'spawn')).toBeLessThanOrEqual(shadowCount('high', 'spawn'));
  });
  it('reads ?fishshadows=off|on for measuring, nothing else', () => {
    expect(readShadowParam('?fishshadows=off')).toBe(false);
    expect(readShadowParam('?quality=low&fishshadows=on')).toBe(true);
    expect(readShadowParam('?quality=low')).toBeNull();
  });
  it('can be switched off and on for measuring', () => {
    forceFishShadows(false);
    expect(shadowCount('high', 'spawn')).toBe(0);
    forceFishShadows(true);
    expect(shadowCount('low', 'spawn')).toBe(FISH_SHADOW.count.high);
    expect(shadowCount('low', 'egg')).toBe(0);
  });
});

describe('where the sun puts a shadow under water', () => {
  it('straight down for a sun overhead or below the horizon', () => {
    expect(underwaterSlant({ x: 0, y: 1, z: 0 })).toEqual({ x: 0, z: 0 });
    expect(underwaterSlant({ x: 1, y: -0.2, z: 0 })).toEqual({ x: 0, z: 0 });
  });
  it('away from the sun, and steeper than in air (refraction), scaled by the slant', () => {
    const dir = { x: 1, y: 1, z: 0 }; // 45 degrees in air
    const s = underwaterSlant(dir);
    expect(s.x).toBeLessThan(0);
    expect(s.z).toBeCloseTo(0);
    // tan of the refracted angle: sin 45 / 1.33 = 0.532 → tan 0.628, times the slant
    expect(-s.x).toBeCloseTo(0.628 * FISH_SHADOW.slant, 2);
    expect(-s.x).toBeLessThan(1);
  });
});

describe('a shadow fades and widens with height', () => {
  it('is darkest and tightest at the bed', () => {
    const low = shadowShape(1, 0.15, 1, 0, 1)!;
    const mid = shadowShape(1, 0.15, 1, 1, 1)!;
    const high = shadowShape(1, 0.15, 1, 2.5, 1)!;
    expect(low.alpha).toBeGreaterThan(mid.alpha);
    expect(mid.alpha).toBeGreaterThan(high.alpha);
    expect(low.width).toBeLessThan(mid.width);
    expect(mid.width).toBeLessThan(high.width);
    expect(low.length).toBeLessThan(high.length);
    expect(low.soft).toBeLessThan(high.soft);
    expect(low.alpha).toBeCloseTo(FISH_SHADOW.opacity);
  });
  it('still shows clearly a body length up, as a spawner holds over the gravel', () => {
    expect(shadowShape(1, 0.15, 1, 1, 1)!.alpha).toBeGreaterThan(0.35);
  });
  it('is gone a few body lengths up, and heights count in the fish own length', () => {
    expect(shadowShape(1, 0.15, 1, FISH_SHADOW.maxHeight + 0.01, 1)).toBeNull();
    // A fry a tenth the size fades ten times sooner.
    expect(shadowShape(0.1, 0.015, 0.1, 0.36, 1)).toBeNull();
    expect(shadowShape(0.1, 0.015, 0.1, 0.1, 1)!.alpha).toBeCloseTo(shadowShape(1, 0.15, 1, 1, 1)!.alpha);
  });
  it('fades with the light', () => {
    expect(shadowShape(1, 0.15, 1, 0.2, 0.5)!.alpha).toBeCloseTo(shadowShape(1, 0.15, 1, 0.2, 1)!.alpha / 2);
    expect(shadowShape(1, 0.15, 1, 0.2, 0)).toBeNull();
  });
  it('a fish below the bed line (lying among the stones) shades as one on it', () => {
    expect(shadowShape(1, 0.15, 1, -0.1, 1)).toEqual(shadowShape(1, 0.15, 1, 0, 1));
  });
});

/** A fish as the game draws it: about 1 unit long along x, its back toward +y. */
function fish(x: number, y: number, z: number, yaw = 0, scale = 1): THREE.Mesh {
  const g = new THREE.BoxGeometry(1, 0.2, 0.12);
  const m = new THREE.Mesh(g);
  m.position.set(x, y, z);
  m.rotation.y = -yaw;
  m.scale.setScalar(scale);
  m.updateMatrixWorld();
  return m;
}

const frame = (camera: THREE.Camera, over: Partial<ShadowFrame> = {}): ShadowFrame => ({
  max: 40,
  bed: () => 0,
  light: 1,
  slant: { x: 0, z: 0 },
  camera,
  fogDensity: 0,
  ...over,
});

function instance(layer: FishShadows, i: number) {
  const e = layer.mesh.instanceMatrix.array;
  const sh = layer.mesh.geometry.getAttribute('aShade').array;
  const o = i * 16;
  return {
    along: [e[o]!, e[o + 1]!, e[o + 2]!],
    up: [e[o + 4]!, e[o + 5]!, e[o + 6]!],
    across: [e[o + 8]!, e[o + 9]!, e[o + 10]!],
    pos: [e[o + 12]!, e[o + 13]!, e[o + 14]!],
    alpha: sh[i * 2]!,
    soft: sh[i * 2 + 1]!,
  };
}

describe('laying the shadows on the bed', () => {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 3, -6);

  it('lays one under a fish, on the bed, along its heading', () => {
    const layer = new FishShadows();
    layer.begin(camera);
    layer.addMesh(fish(2, 0.6, 1, Math.PI / 2), true);
    layer.end(frame(camera));
    expect(layer.mesh.count).toBe(1);
    const s = instance(layer, 0);
    expect(s.pos[0]).toBeCloseTo(2);
    expect(s.pos[2]).toBeCloseTo(1);
    expect(s.pos[1]).toBeGreaterThanOrEqual(0);
    expect(s.pos[1]).toBeLessThan(0.05);
    // Heading +z (yaw 90 degrees): the patch's long axis lies along z, its normal straight up.
    expect(Math.abs(s.along[2]!)).toBeGreaterThan(0.9);
    expect(s.up[1]).toBeCloseTo(1);
    expect(Math.hypot(...s.along)).toBeGreaterThan(Math.hypot(...s.across));
    expect(s.alpha).toBeGreaterThan(0.3);
  });

  it('shifts away from the sun by the height', () => {
    const layer = new FishShadows();
    layer.begin(camera);
    layer.addMesh(fish(0, 1, 0), true);
    layer.end(frame(camera, { slant: { x: -0.2, z: 0.1 } }));
    const s = instance(layer, 0);
    expect(s.pos[0]).toBeCloseTo(-0.2 * 1);
    expect(s.pos[2]).toBeCloseTo(0.1 * 1);
  });

  it('keeps the first-added fish (the player) and then the nearest, up to the count', () => {
    const layer = new FishShadows();
    layer.begin(camera);
    layer.addMesh(fish(0, 0.5, 30), true); // far, but the player's
    for (let i = 0; i < 10; i++) layer.addMesh(fish(i * 2, 0.5, 0));
    layer.end(frame(camera, { max: 4 }));
    expect(layer.mesh.count).toBe(4);
    expect(instance(layer, 0).pos[2]).toBeCloseTo(30);
    const xs = [1, 2, 3].map((i) => instance(layer, i).pos[0]!);
    expect(xs).toEqual([0, 2, 4]);
  });

  it('draws none too high up, beyond the fog, in the dark, or with a count of 0', () => {
    const cases: [THREE.Mesh, Partial<ShadowFrame>][] = [
      [fish(0, FISH_SHADOW.maxHeight + 0.5, 0), {}],
      [fish(0, 0.5, 200), { fogDensity: 0.05 }],
      [fish(0, 0.5, 0), { light: FISH_SHADOW.minLight - 0.01 }],
      [fish(0, 0.5, 0), { max: 0 }],
    ];
    for (const [m, over] of cases) {
      const layer = new FishShadows();
      layer.begin(camera);
      layer.addMesh(m);
      layer.end(frame(camera, over));
      expect(layer.mesh.count).toBe(0);
    }
  });

  it('never lies above a fish lying among the stones (it would cut through it)', () => {
    const layer = new FishShadows();
    layer.begin(camera);
    const m = fish(0, 0.05, 0); // lowest point at -0.05, below the drawn bed top at 0
    layer.addMesh(m, true);
    layer.end(frame(camera));
    expect(instance(layer, 0).pos[1]).toBeLessThan(-0.05);
  });

  it('lies on a slope, tilted with it', () => {
    const layer = new FishShadows();
    layer.begin(camera);
    layer.addMesh(fish(0, 0.6, 0), true);
    layer.end(frame(camera, { bed: (x) => 0.3 * x }));
    const s = instance(layer, 0);
    // The normal leans back against the slope (−x), its patch lies along the rising bed.
    expect(s.up[0]).toBeLessThan(-0.2);
    expect(s.along[1]).toBeGreaterThan(0);
    // Laid at the bed (with the slope's sample under it), not floating at the fish.
    expect(s.pos[1]).toBeLessThan(0.05);
  });

  it('reads an instanced school, skipping members drawn at zero size', () => {
    const geo = new THREE.BoxGeometry(1, 0.2, 0.12);
    const inst = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), 3);
    const m = new THREE.Matrix4();
    inst.setMatrixAt(0, m.compose(new THREE.Vector3(0, 0.5, 0), new THREE.Quaternion(), new THREE.Vector3(0.5, 0.5, 0.5)));
    inst.setMatrixAt(1, m.compose(new THREE.Vector3(1, 0.5, 0), new THREE.Quaternion(), new THREE.Vector3(0, 0, 0)));
    inst.setMatrixAt(2, m.compose(new THREE.Vector3(2, 0.5, 0), new THREE.Quaternion(), new THREE.Vector3(0.5, 0.5, 0.5)));
    inst.count = 3;
    inst.updateMatrixWorld();
    const layer = new FishShadows();
    layer.begin(camera);
    layer.addInstances(inst);
    layer.end(frame(camera));
    expect(layer.mesh.count).toBe(2);
  });

  it('is drawn with the scene, under the game aids: not on the aid layer, before every other see-through thing', () => {
    const layer = new FishShadows();
    expect(layer.mesh.layers.isEnabled(0)).toBe(true);
    expect(layer.mesh.layers.mask & (1 << AID_LAYER)).toBe(0);
    expect(layer.mesh.renderOrder).toBeLessThan(0);
    const mat = layer.mesh.material as THREE.ShaderMaterial;
    expect(mat.transparent).toBe(true);
    expect(mat.depthWrite).toBe(false);
    expect(mat.userData.aid).toBeUndefined();
  });
});
