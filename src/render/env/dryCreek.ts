/**
 * "Running dry": a small creek in late summer (render only; the bed is the sim's `dryFloor`, the banks start
 * at the creek's edge, ±DRY_HALF). Pools and riffles in turn, cobble thick on the riffles so the stones break
 * the surface as the level falls, spawning gravel at the top, and on the +z bank the intake: concrete
 * headwalls where the sim's walls are, a deck, and the screen across the bay between them. The data center
 * itself stands back from the bank, above the water, and is drawn through Snell's window (dryLook.ts).
 * Stones and banks use the wet-band material (kit.ts `wetBand`): dark just above a falling waterline, paler
 * once dry.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DRY_END, DRY_GRAVEL, DRY_HALF, DRY_REACHES, INTAKE_X0, INTAKE_X1 } from '../../sim/challenges/dryRun';
import type { World } from '../../sim/world';
import { DRY_LOOK } from '../dryConfig';
import type { EnvParts } from './index';
import { addLog, bladeClumpGeometry, byDetail, envMaterial, fbm, gridLines, joinLines, instancedCells, range, rockGeometry, rockLevel, seeded, smoothstep, stoneTint, terrain, TubeBuilder, type Detail, type Placement } from './kit';

const reachKind = (x: number) => DRY_REACHES.find((r) => x < r.x1)?.kind ?? 'gravel';

export function buildDryCreek(w: World, detail: Detail): EnvParts {
  const group = new THREE.Group();
  const rand = seeded(4407);
  const a = w.arena;
  const half = DRY_HALF;
  const L = DRY_END;
  const top = DRY_LOOK.bankTop;
  const wobble = (x: number, side: number) => 0.7 * Math.max(0, fbm(x * 0.07, side * 5.3, 2, 2) + 0.2);
  const ground = (x: number, z: number): number => {
    const cx = Math.max(0, Math.min(L, x));
    if (Math.abs(z) <= half) return a.floor(cx, z) + 0.03 * fbm(x * 0.9, z * 0.9, 2, 1);
    // The intake's bay behind the screen: as deep as the pool's edge, between the headwalls.
    if (z > half && z < half + 2.2 && x > INTAKE_X0 - 0.4 && x < INTAKE_X1 + 0.4) return Math.min(a.floor(cx, half), -2.4);
    const side = Math.sign(z);
    const edge = a.floor(cx, side * half);
    const d = Math.abs(z) - half - wobble(x, side);
    if (d < 0) return edge + 0.05 * fbm(x * 0.5, z * 0.5, 2, 3);
    const land = top + 0.35 * fbm(x * 0.05, z * 0.15, 2, 5);
    return edge + (land - edge) * smoothstep(0, 2.2, d) + 0.2 * fbm(x * 0.4, z * 0.4, 2, 6) * smoothstep(0.4, 2.4, d);
  };

  const sx = detail === 2 ? 0.6 : detail === 1 ? 0.9 : 1.4;
  const sz = detail === 2 ? 0.35 : detail === 1 ? 0.5 : 0.75;
  const xs = gridLines(-30, L + 30, sx);
  const zs = joinLines(gridLines(-30, -half - 4, sz * 3), gridLines(-half - 4, half + 4, sz, [-half, half]), gridLines(half + 4, 30, sz * 3));
  const deep = new THREE.Color(0x4f4a3a);
  const cobble = new THREE.Color(DRY_LOOK.cobble);
  const gravel = new THREE.Color(DRY_LOOK.gravel);
  const earth = new THREE.Color(0x4a3c2a);
  const grass = new THREE.Color(0x6b6a34);
  const land = terrain(xs, zs, ground, (x, z, h, out) => {
    out.copy(cobble).lerp(deep, smoothstep(1.2, 2.4, -h));
    if (x > DRY_GRAVEL - 6) out.lerp(gravel, smoothstep(DRY_GRAVEL - 6, DRY_GRAVEL + 2, x) * 0.8);
    out.multiplyScalar((0.78 + 0.4 * (fbm(x * 0.08, z * 0.2, 3, 12) + 0.5)) * (0.85 + 0.25 * fbm(x * 2.1, z * 2.1, 2, 4)));
    const bank = smoothstep(half + 0.2, half + 1.4, Math.abs(z));
    if (bank > 0) out.lerp(earth, bank * 0.8);
    // Late-summer grass, browned, on the land above the full-water mark.
    if (h > 0.3) out.lerp(grass, smoothstep(0.3, 1.0, h) * 0.85);
  }, envMaterial({ caustics: 1, grain: { amount: 0.5, scale: 3 }, wet: true, surface: { bed: 'dryCreek' } }), 30, 3);
  group.add(...land);

  // Stones: thick on the riffles (they break the surface as it falls), scattered in pools, boulders on the banks.
  const rockMat = envMaterial({ caustics: 1, roughness: 0.92, grain: { amount: 0.3, scale: 5 }, wet: true, surface: 'rock' });
  const cobbleGeo = rockGeometry(17, rockLevel(detail, false), { base: 0xffffff, flat: 0.62, rough: 0.16 });
  const boulderGeo = rockGeometry(9, rockLevel(detail, true), { base: 0xffffff, flat: 0.7, rough: 0.26, moss: 0.4 });
  const tint = (l: number) => stoneTint(rand, l * 0.62);
  const cobbles: Placement[] = [];
  for (const r of DRY_REACHES) {
    const riffle = r.kind === 'riffle';
    const n = byDetail(Math.round((r.x1 - r.x0) * (riffle ? 26 : r.kind === 'gravel' ? 30 : 6)), detail);
    for (let i = 0; i < n; i++) {
      const x = range(rand, r.x0 - (riffle ? 3 : 0), r.x1 + (riffle ? 3 : 0));
      const z = range(rand, -half - 0.6, half + 0.6);
      const s = r.kind === 'gravel' ? range(rand, 0.06, 0.13) : riffle ? range(rand, 0.14, 0.34) : range(rand, 0.12, 0.28);
      cobbles.push({ x, y: ground(x, z) - s * 0.28, z, s: [s * range(rand, 1, 1.4), s * 0.7, s], yaw: rand() * 6, tilt: rand() * 0.25, colour: tint(r.kind === 'gravel' ? 0.34 : 0.28) });
    }
  }
  group.add(...instancedCells(cobbleGeo, rockMat, cobbles, 30));
  const boulders: Placement[] = [];
  for (let i = 0; i < byDetail(150, detail); i++) {
    const x = range(rand, -10, L + 20);
    if (x > INTAKE_X0 - 4 && x < INTAKE_X1 + 4) continue;
    const side = rand() < 0.5 ? -1 : 1;
    const out = range(rand, -0.5, 2.5);
    const z = side * (half + wobble(x, side) + out);
    const s = range(rand, 0.4, 1.2);
    boulders.push({ x, y: ground(x, z) - s * 0.3, z, s: [s * range(rand, 1, 1.5), s * 0.8, s], yaw: rand() * 6, tilt: rand() * 0.3, colour: tint(0.3) });
  }
  // A few in the pools, low enough to pass over.
  for (let i = 0; i < byDetail(40, detail); i++) {
    const x = range(rand, 4, DRY_GRAVEL - 4);
    if (reachKind(x) !== 'pool') continue;
    const z = range(rand, -half * 0.7, half * 0.7);
    const s = range(rand, 0.4, 0.75);
    boulders.push({ x, y: a.floor(x, z) - s * 0.35, z, s: [s * 1.3, s * 0.65, s], yaw: rand() * 6, colour: tint(0.32) });
  }
  group.add(...instancedCells(boulderGeo, rockMat, boulders, 30));

  // A few logs and branches fallen into the pools (shade, and something to read the level against).
  const tb = new TubeBuilder();
  const bark = new THREE.Color(0x4a3e30);
  const m = new THREE.Matrix4();
  DRY_REACHES.forEach((r, i) => {
    if (r.kind !== 'pool' || i % 3 !== 1) return;
    const side = i % 2 ? 1 : -1;
    const x = range(rand, r.x0 + 4, r.x1 - 4);
    m.makeRotationY(side * range(rand, 0.4, 0.9));
    m.setPosition(x, -0.25, side * (half - 0.6));
    addLog(tb, rand, m, range(rand, 4, 6.5), range(rand, 0.15, 0.24), bark.clone().multiplyScalar(range(rand, 0.85, 1.15)), 3);
  });
  group.add(new THREE.Mesh(tb.build(), envMaterial({ caustics: 0.5, roughness: 1, wet: true, surface: 'bark' })));

  // Dry grass leaning over the banks, and a little algae on the riffle stones.
  const grassGeo = bladeClumpGeometry(rand, { blades: 7, width: 0.03, segs: 4, spread: 0.3, bend: 1.1, base: 0x6a6334, tip: 0x9a8f52 });
  const tufts: Placement[] = [];
  for (let i = 0; i < byDetail(300, detail); i++) {
    const x = range(rand, -5, L + 5);
    if (x > INTAKE_X0 - 4 && x < INTAKE_X1 + 4) continue;
    const side = rand() < 0.5 ? -1 : 1;
    const z = side * (half + wobble(x, side) + range(rand, 0.4, 1.6));
    tufts.push({ x, y: ground(x, z) - 0.02, z, s: [1, range(rand, 0.5, 1.1), 1], yaw: rand() * 6 });
  }
  group.add(...instancedCells(grassGeo, envMaterial({ sway: { amp: 0.06, freq: 1.2 }, side: THREE.DoubleSide, plant: 0.3 }), tufts, 30));

  // Staff gauges at the head of each pool: striped posts the falling waterline can be read against.
  const G = DRY_LOOK.gauge;
  const posts: THREE.BufferGeometry[] = [];
  DRY_REACHES.forEach((r, i) => {
    if (r.kind !== 'pool' || i === 0) return;
    const side = i % 4 === 2 ? 1 : -1;
    const x = r.x1 - 3;
    const z = side * (half - 0.9);
    const y0 = a.floor(x, z) - 0.1;
    const y1 = top - 0.5 + G.above;
    const n = Math.ceil((y1 - y0) / G.stripe);
    const g = new THREE.CylinderGeometry(G.radius, G.radius, y1 - y0, 8, n, false);
    const col = new Float32Array(g.attributes.position!.count * 3);
    const light = new THREE.Color(G.light);
    const dark = new THREE.Color(G.dark);
    const pos = g.attributes.position!;
    for (let k = 0; k < pos.count; k++) {
      // Stripes counted down from full water (0), so the marks mean the same on every post.
      const yy = pos.getY(k) + (y0 + y1) / 2;
      const c = Math.floor((-yy + 1e-3) / G.stripe) % 2 === 0 ? light : dark;
      col.set([c.r, c.g, c.b], k * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.translate(x, (y0 + y1) / 2, z);
    posts.push(g);
  });
  if (posts.length) {
    const merged = mergeGeometries(posts);
    if (merged) group.add(new THREE.Mesh(merged, envMaterial({ caustics: 0.4, flatShading: true })));
  }

  // The intake: two concrete headwalls (the sim's walls), a deck over the bay, a dark bay behind the screen.
  const concrete = envMaterial({ caustics: 0.6, grain: { amount: 0.25, scale: 4 }, wet: true, surface: 'concrete' });
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, colour: number) => {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, 2, 2, 2);
    const c = new THREE.Color(colour);
    const n = g.attributes.position!.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const k = 0.9 + 0.12 * Math.sin(i * 12.9898);
      col[i * 3] = c.r * k;
      col[i * 3 + 1] = c.g * k;
      col[i * 3 + 2] = c.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // Placed in the geometry, not by transform: the env's fog culling reads geometry bounds only.
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return new THREE.Mesh(g, concrete);
  };
  for (const wall of a.walls ?? []) group.add(box(wall.min.x, wall.max.x, -3.2, top + 0.4, wall.min.z, wall.max.z, DRY_LOOK.concrete));
  group.add(box(INTAKE_X0 - 0.4, INTAKE_X1 + 0.4, 0.9, top + 0.4, half - 0.1, half + 2.2, DRY_LOOK.concrete));
  group.add(box(INTAKE_X0 - 0.4, INTAKE_X1 + 0.4, -3.2, -2.4, half - 0.1, half + 2.2, 0x6a675e));
  group.add(box(INTAKE_X0 - 0.4, INTAKE_X1 + 0.4, -3.2, top, half + 1.8, half + 2.4, 0x2a2a28));
  // The screen: a steel mesh across the bay, see-through between its bars.
  // Set back into the bay a little: a fish pinned there keeps its centre a few tenths in from the bank line, and its
  // head poked through a screen drawn on that line (Running dry bug hunt).
  group.add(intakeScreen(INTAKE_X0 - 0.4, INTAKE_X1 + 0.4, -2.4, 0.9, half + DRY_LOOK.screen.setBack));

  return { group, handles: ['intake'], ground, down: 0.66 };
}

/** The intake screen: a bar-and-mesh panel drawn with a canvas texture, cut out between its bars. */
function intakeScreen(x0: number, x1: number, y0: number, y1: number, z: number): THREE.Mesh {
  const S = DRY_LOOK.screen;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  if (g) {
    g.clearRect(0, 0, 64, 64);
    g.fillStyle = '#ffffff';
    const bar = Math.max(2, Math.round(64 * S.bar));
    g.fillRect(0, 0, bar, 64);
    g.fillRect(0, 0, 64, Math.max(2, Math.round(bar * 0.5)));
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set((x1 - x0) * S.barsPerUnit, (y1 - y0) * S.barsPerUnit);
  tex.magFilter = THREE.LinearFilter;
  const mat = new THREE.MeshLambertMaterial({ color: S.colour, alphaMap: tex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
  const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, z);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'intakeScreen';
  // See-through, but the camera must not pass it into the bay behind (Running dry bug hunt: a fish pinned at the
  // screen was seen from inside the intake, through the bars).
  mesh.userData.cameraSolid = true;
  return mesh;
}
