/**
 * The smolt run at night: out of the lake through the outlet, down a river
 * channel between earth banks, to the estuary where the banks open out onto
 * mud and sand flats with eelgrass (the sim's estuary: smolt.estuaryStart on).
 * Boulders line the banks; roots, overhanging bank lips and fallen trees
 * (sweepers) hang into the water and show as silhouettes against the
 * moonlit surface. The bank cover the simulation spawns ('cover' entities)
 * is drawn as undercut, root-hung bank.
 *
 * Where the river splits (src/sim/stages/smoltChannels.ts), an island stands
 * between the open main channel, its banks bare, and the slow side channel on
 * the right bank, hung with roots, bank lips and fallen trees (tuning in
 * smoltChannelConfig.ts).
 */
import * as THREE from 'three';
import type { World } from '../../sim/world';
import { channelGeometry, inSplit, islandAt, sideCentre, SMOLT_HALF_WIDTH } from '../../sim/stages/smoltChannels';
import type { EnvParts } from './index';
import { SMOLT_CHANNEL_LOOK as CH } from './smoltChannelConfig';
import { addLog, bladeClumpGeometry, byDetail, envMaterial, fbm, gridLines, hangingRoot, joinLines, instanced, instancedCells, range, rockGeometry, rockLevel, seeded, smoothstep, stoneTint, terrain, TubeBuilder, type Detail, type Placement } from './kit';

export function buildRiver(w: World, detail: Detail): EnvParts {
  const group = new THREE.Group();
  const rand = seeded(3301);
  const a = w.arena;
  // The river's own half-width: the arena reaches further on the right where the river splits round an island.
  const half = SMOLT_HALF_WIDTH;
  const g = channelGeometry(w.p);
  const L = a.max.x;
  const outlet = w.p.get('smolt.outletEnd');
  const mouth = w.p.get('smolt.mouthStart');
  const lakeEnd = 14;
  const salt = w.p.get('smolt.estuaryStart');
  const estuary = Math.min(mouth + 20, salt - 10);

  // How far the banks stand back from the arena edge: wide at the lake outlet and the estuary.
  const widen = (x: number) => Math.max(0, lakeEnd - x) * 1.4 + Math.max(0, x - estuary) * 0.45;
  // The bank line wanders, but only ever away from the water the fish can use.
  const wobble = (x: number, side: number) => 0.9 * Math.max(0, fbm(x * 0.06, side * 7.1, 2, 2) + 0.15);
  const edgeFloor = (x: number) => a.floor(x, half);
  /** The ground through the split on the right bank: the side channel's bed, the island and the land beyond. */
  const splitGround = (x: number, z: number): number => {
    const gg = g!;
    const c = sideCentre(gg, x);
    const across = Math.abs(z - c) - gg.hw;
    const island = z < c;
    // The channels' water (the sim's bed), including where they run together before the island's nose.
    if (z <= half || (inSplit(gg, x) && across < 0) || (island && inSplit(gg, x) && !islandAt(gg, x))) return a.floor(x, z) + 0.04 * fbm(x * 0.8, z * 0.8, 2, 1);
    // Distance from the nearest water: the island has water on both sides.
    const d = island ? Math.min(z - half, across) : across - wobble(x, 1) * (inSplit(gg, x) ? 0.5 : 1);
    const shelf = -1.65;
    if (d < 0) return shelf + 0.06 * fbm(x * 0.5, z * 0.5, 2, 3);
    const top = (island ? CH.islandTop : CH.farTop) + 0.4 * fbm(x * 0.07, z * 0.2, 2, 5);
    return shelf + (top - shelf) * smoothstep(0, CH.slope, d) + 0.25 * fbm(x * 0.4, z * 0.4, 2, 6) * smoothstep(0.3, 2, d);
  };
  const ground = (x: number, z: number): number => {
    if (g && z > half - 0.01 && x > g.x0 - 0.5 && x < g.x1 + 0.5) return splitGround(x, z);
    if (Math.abs(z) <= half) return a.floor(Math.max(a.min.x, Math.min(L, x)), z) + 0.04 * fbm(x * 0.8, z * 0.8, 2, 1);
    const side = Math.sign(z);
    const d = Math.abs(z) - half - widen(x) - wobble(x, side);
    const shelf = edgeFloor(Math.max(0, Math.min(L, x))) - 0.25 - 1.6 * smoothstep(0, 10, widen(x)) * (x < lakeEnd ? 1 : 0.35);
    if (d < 0) return shelf + 0.06 * fbm(x * 0.5, z * 0.5, 2, 3);
    const top = 1.3 + 0.5 * fbm(x * 0.07, z * 0.2, 2, 5);
    return shelf + (top - shelf) * smoothstep(0, 1.7, d) + 0.25 * fbm(x * 0.4, z * 0.4, 2, 6) * smoothstep(0.3, 2, d);
  };

  const sx = detail === 2 ? 0.7 : detail === 1 ? 1.0 : 1.5;
  const sz = detail === 2 ? 0.4 : detail === 1 ? 0.55 : 0.8;
  const xs = gridLines(-30, L + 40, sx);
  const right = g ? g.maxZ : half;
  const zs = joinLines(gridLines(-34, -half - 5, sz * 3), gridLines(-half - 5, right + 5, sz, [-half, half]), gridLines(right + 5, Math.max(34, right + 22), sz * 3));
  const gravel = new THREE.Color(0x6f6754);
  const deep = new THREE.Color(0x4d4a3c);
  const mud = new THREE.Color(0x6b6553);
  const earth = new THREE.Color(0x3a3024);
  const moss = new THREE.Color(0x3f4a26);
  const turf = new THREE.Color(0x4f5a2e);
  const sand = new THREE.Color(0x7a7258);
  const sideBed = new THREE.Color(CH.bed);
  const land = terrain(xs, zs, ground, (x, z, h, out) => {
    out.copy(gravel).lerp(deep, smoothstep(2.5, 6, -h));
    if (x > mouth) out.lerp(mud, smoothstep(mouth, estuary + 20, x) * 0.8);
    // Seaward: paler sand, rippled.
    if (x > salt) out.lerp(sand, smoothstep(salt, salt + 60, x) * (0.55 + 0.25 * Math.sin(x * 1.7 + z * 0.4)));
    // Bars of cleaner gravel and darker, algae-covered stretches; fine mottling.
    out.multiplyScalar((0.75 + 0.45 * (fbm(x * 0.07, z * 0.18, 3, 12) + 0.5)) * (0.85 + 0.25 * fbm(x * 2.3, z * 2.3, 2, 4)));
    const sideWater = !!g && z > half && inSplit(g, x) && Math.abs(z - sideCentre(g, x)) < g.hw;
    // The side channel's bed: darker, with leaf litter under the roots.
    if (sideWater) out.lerp(sideBed, 0.6 * (0.7 + 0.3 * fbm(x * 0.5, z * 0.5, 2, 9)));
    const bank = sideWater ? 0 : smoothstep(half + 0.2, half + 1.2, Math.abs(z) - widen(x));
    if (bank > 0) out.lerp(earth, bank * 0.85).lerp(moss, bank * 0.3 * (0.5 + fbm(x * 0.3, z, 2, 8)));
    if (h > -0.2) out.lerp(turf, smoothstep(-0.2, 0.4, h));
  }, envMaterial({ caustics: 1, grain: { amount: 0.45, scale: 3 }, surface: { bed: 'river' } }), 34);
  group.add(...land);

  // Boulders along the bank toes; scattered cobble on the bed.
  const rockMat = envMaterial({ caustics: 1, roughness: 0.92, grain: { amount: 0.3, scale: 5 }, surface: 'rock' });
  const boulderGeo = rockGeometry(7, rockLevel(detail, true), { base: 0xffffff, flat: 0.7, rough: 0.28, moss: 0.5 });
  const cobbleGeo = rockGeometry(13, rockLevel(detail, false), { base: 0xffffff, flat: 0.72, rough: 0.15 });
  const tint = (l = 0.3) => stoneTint(rand, l * 0.62);
  const boulders: Placement[] = [];
  for (let i = 0; i < byDetail(170, detail); i++) {
    const x = range(rand, -10, L + 30);
    const side = rand() < 0.5 ? -1 : 1;
    const out = range(rand, -0.6, 2.2);
    const z = side * (half + widen(x) + wobble(x, side) + out);
    const s = out < 0 ? range(rand, 0.3, 0.6) : range(rand, 0.45, 1.3);
    // Not in the side channel where it leaves the river.
    if (g && side > 0 && inSplit(g, x) && Math.abs(z - sideCentre(g, x)) < g.hw + s) continue;
    boulders.push({ x, y: ground(x, z) - s * 0.25, z, s: [s * range(rand, 1, 1.5), s * 0.8, s], yaw: rand() * 6, tilt: rand() * 0.3, colour: tint() });
  }
  // A few big ones mid-channel in the upper river, low enough to pass over.
  for (let i = 0; i < byDetail(60, detail); i++) {
    const x = range(rand, outlet * 0.4, mouth + 20);
    const z = range(rand, -half * 0.75, half * 0.75);
    const s = range(rand, 0.5, 0.9);
    boulders.push({ x, y: a.floor(x, z) - s * 0.35, z, s: [s * 1.3, s * 0.7, s], yaw: rand() * 6, colour: tint(0.35) });
  }
  group.add(...instancedCells(boulderGeo, rockMat, boulders));
  const cobbles: Placement[] = [];
  for (let i = 0; i < byDetail(700, detail); i++) {
    const x = range(rand, -5, L + 25);
    const z = range(rand, -half - 2, half + 2);
    const s = range(rand, 0.1, x > mouth ? 0.18 : 0.32);
    // Bedded into the gravel and close to its colour: pale, fully exposed stones read as floating from above at night.
    cobbles.push({ x, y: ground(x, z) - s * 0.34, z, s: [s * 1.2, s * 0.7, s], yaw: rand() * 6, colour: tint(0.24) });
  }
  group.add(...instancedCells(cobbleGeo, rockMat, cobbles));
  // Filled by sideChannelScenery (below) where the river splits.
  const sideRocks: Placement[] = [];
  const sideCobbles: Placement[] = [];

  // Roots, sweepers and driftwood: one swaying tube mesh.
  const tb = new TubeBuilder();
  const root = new THREE.Color(0x3b2e22);
  const bark = new THREE.Color(0x40352a);
  const flow = new THREE.Vector2(0.5, 0);
  const lipSlabs: Placement[] = [];
  const covers = w.live('cover');
  covers.forEach((c, ci) => {
    const len = c.size?.x ?? 6;
    const side = Math.sign(c.pos.z) || 1;
    // The overhanging lip of the bank: an earth slab at the surface.
    for (let k = 0; k < Math.ceil(len / 2.2); k++) {
      const x = c.pos.x - len / 2 + 1.1 + k * 2.2 + range(rand, -0.3, 0.3);
      lipSlabs.push({ x, y: -0.12, z: side * (half + 0.15), s: [range(rand, 1.4, 1.9), range(rand, 0.35, 0.5), range(rand, 1.2, 1.5)], yaw: range(rand, -0.2, 0.2), colour: new THREE.Color(0x4a3d2c).multiplyScalar(range(rand, 0.75, 1.1)) });
    }
    // Roots hanging from under the lip.
    const n = byDetail(Math.round(len * 3), detail);
    for (let i = 0; i < n; i++) {
      const x = c.pos.x + range(rand, -len / 2, len / 2);
      const z = side * range(rand, half - 1.0, half + 0.2);
      hangingRoot(tb, rand, new THREE.Vector3(x, -0.3, z), range(rand, 0.6, 1.7), range(rand, 0.025, 0.06), root.clone().multiplyScalar(range(rand, 0.8, 1.2)), flow, 6);
    }
    // Every third cover: a fallen tree leaning out from the bank into the water.
    if (ci % 3 === 1) {
      const base = new THREE.Vector3(c.pos.x - 2, 1.4, side * (half + 3.5));
      const tip = new THREE.Vector3(c.pos.x + 3.5, -1.1, side * (half - 2.2));
      const pts: THREE.Vector3[] = [];
      const radii: number[] = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        pts.push(base.clone().lerp(tip, t).add(new THREE.Vector3(0, -0.5 * Math.sin(t * Math.PI) * 0.4, 0)));
        radii.push(0.28 * (1 - 0.7 * t));
      }
      tb.tube(pts, radii, bark, null, 7, true);
      for (let b = 0; b < 7; b++) {
        const t = 0.35 + 0.6 * rand();
        const from = base.clone().lerp(tip, t);
        const dir = new THREE.Vector3(range(rand, 0.2, 1), range(rand, -1, 0.3), range(rand, -1, 1) * 0.8).normalize();
        const l = range(rand, 0.8, 2.0);
        const mid = from.clone().addScaledVector(dir, l * 0.5).add(new THREE.Vector3(0, -0.15, 0));
        const end = from.clone().addScaledVector(dir, l);
        end.y = Math.min(end.y, -0.05);
        tb.tube([from, mid, end], [0.07, 0.045, 0.015], bark, [0, 0.5, 1], 4);
      }
    }
  });
  // Rootlets all along both banks of the river: the whole bank edge is cover in the sim.
  for (let i = 0; i < byDetail(120, detail); i++) {
    const x = range(rand, 0, salt);
    const side = rand() < 0.5 ? -1 : 1;
    const z = side * (half + widen(x) + range(rand, 0.0, 0.5));
    // Through the split the main channel's banks are bare: it is the open way (smoltChannels.ts).
    if (g && x > g.x0 - 2 && x < g.x1 + 2) continue;
    hangingRoot(tb, rand, new THREE.Vector3(x, -0.15, z), range(rand, 0.3, 1.0), range(rand, 0.015, 0.035), root, flow, 4);
  }
  if (g) sideChannelScenery(g);
  // Driftwood in the estuary.
  const m = new THREE.Matrix4();
  for (let i = 0; i < 9; i++) {
    const x = range(rand, mouth, L + 10);
    const z = range(rand, -half + 1, half - 1) * (i % 2 ? 1 : 1.6);
    m.makeRotationY(rand() * 6);
    m.setPosition(x, ground(x, z) + 0.15, z);
    addLog(tb, rand, m, range(rand, 3, 6), range(rand, 0.18, 0.3), bark.clone().multiplyScalar(1.25), 2);
  }
  /** The side channel: roots, bank lips and fallen trees along it, cobble on its bed, bare rock on the island's open shore. */
  function sideChannelScenery(gg: NonNullable<typeof g>): void {
    const span = gg.x1 - gg.x0;
    const rootCol = new THREE.Color(CH.root);
    const lip = new THREE.Color(0x4a3d2c);
    const lipSlope = (x: number) => (sideCentre(gg, x + 0.5) - sideCentre(gg, x - 0.5));
    const n = Math.round(CH.rootsPerUnit[detail] * span);
    for (let i = 0; i < n; i++) {
      const x = range(rand, gg.x0 + 2, gg.x1 - 2);
      const c = sideCentre(gg, x);
      const outer = rand() < 0.6 || !islandAt(gg, x);
      const edge = outer ? c + gg.hw : c - gg.hw;
      const into = outer ? -1 : 1;
      const z = edge + into * range(rand, -0.2, 0.9);
      hangingRoot(tb, rand, new THREE.Vector3(x, -0.2, z), range(rand, CH.rootLength[0], CH.rootLength[1]), range(rand, CH.rootRadius[0], CH.rootRadius[1]), rootCol.clone().multiplyScalar(range(rand, 0.8, 1.2)), flow, 6);
    }
    // Overhanging lips of earth along both banks, where there is a bank.
    for (let x = gg.x0 + 3; x < gg.x1 - 3; x += CH.lipEvery) {
      const c = sideCentre(gg, x);
      const yaw = -Math.atan(lipSlope(x));
      for (const outer of [true, false]) {
        if (!outer && !islandAt(gg, x)) continue;
        const z = outer ? c + gg.hw + 0.15 : c - gg.hw - 0.15;
        lipSlabs.push({ x: x + range(rand, -0.3, 0.3), y: -0.12, z, s: [range(rand, 1.4, 2.0), range(rand, 0.35, 0.5), range(rand, 1.2, 1.6)], yaw: yaw + range(rand, -0.2, 0.2), colour: lip.clone().multiplyScalar(range(rand, 0.75, 1.1)) });
      }
    }
    // Fallen trees leaning from the outer bank out over the water, their tips in it.
    const trees = CH.sweepers[detail];
    for (let k = 0; k < trees; k++) {
      const x = gg.x0 + span * (0.25 + (0.55 * (k + 0.5)) / trees);
      const c = sideCentre(gg, x);
      const base = new THREE.Vector3(x - 2, 1.5, c + gg.hw + 3.2);
      const tip = new THREE.Vector3(x + 3, -0.9, c - gg.hw * 0.4);
      const pts: THREE.Vector3[] = [];
      const radii: number[] = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        pts.push(base.clone().lerp(tip, t).add(new THREE.Vector3(0, -0.2 * Math.sin(t * Math.PI), 0)));
        radii.push(0.26 * (1 - 0.7 * t));
      }
      tb.tube(pts, radii, bark, null, 7, true);
      for (let b = 0; b < 6; b++) {
        const from = base.clone().lerp(tip, 0.35 + 0.6 * rand());
        const dir = new THREE.Vector3(range(rand, 0.2, 1), range(rand, -1, 0.3), range(rand, -1, 1) * 0.8).normalize();
        const l = range(rand, 0.8, 1.8);
        const end = from.clone().addScaledVector(dir, l);
        end.y = Math.min(end.y, -0.05);
        tb.tube([from, from.clone().addScaledVector(dir, l * 0.5), end], [0.07, 0.045, 0.015], bark, [0, 0.5, 1], 4);
      }
    }
    // Driftwood piled on the island's upstream nose, where the river parts.
    let nose = gg.x0;
    while (nose < gg.x1 && !islandAt(gg, nose)) nose += 0.5;
    const m = new THREE.Matrix4();
    for (let i = 0; i < 3; i++) {
      m.makeRotationY(range(rand, -0.5, 0.5) + (i - 1) * 0.6);
      const z = half + 0.6 + i * 0.5;
      m.setPosition(nose + range(rand, -1.5, 1.5), ground(nose, z) + 0.2, z);
      addLog(tb, rand, m, range(rand, 3, 5), range(rand, 0.18, 0.28), bark.clone().multiplyScalar(1.15), 2);
    }
    // Cobble on the side channel's bed; bare boulders on the island's open (main channel) shore.
    for (let i = 0; i < CH.cobbles[detail]; i++) {
      const x = range(rand, gg.x0 + 1, gg.x1 - 1);
      const z = sideCentre(gg, x) + range(rand, -gg.hw, gg.hw) * 0.9;
      const sc = range(rand, 0.1, 0.28);
      sideCobbles.push({ x, y: ground(x, z) - sc * 0.34, z, s: [sc * 1.2, sc * 0.7, sc], yaw: rand() * 6, colour: tint(0.24) });
    }
    for (let i = 0; i < CH.shoreRocks[detail]; i++) {
      const x = range(rand, gg.x0 + 6, gg.x1 - 6);
      if (!islandAt(gg, x)) continue;
      const z = half + range(rand, 0.2, 1.4);
      const sc = range(rand, 0.4, 1.0);
      sideRocks.push({ x, y: ground(x, z) - sc * 0.25, z, s: [sc * range(rand, 1, 1.5), sc * 0.8, sc], yaw: rand() * 6, tilt: rand() * 0.3, colour: tint() });
    }
  }
  if (sideRocks.length) group.add(...instancedCells(boulderGeo, rockMat, sideRocks));
  if (sideCobbles.length) group.add(...instancedCells(cobbleGeo, rockMat, sideCobbles));
  const roots = new THREE.Mesh(tb.build(), envMaterial({ sway: { amp: 0.05, freq: 1.6, flowX: 0.06 }, caustics: 0.5, roughness: 1, surface: 'bark' }));
  group.add(roots);

  const slabGeo = rockGeometry(21, rockLevel(detail, false), { base: 0xffffff, flat: 0.5, rough: 0.3 });
  const slabs = instanced(slabGeo, envMaterial({ roughness: 1, surface: 'bank' }), lipSlabs);
  if (slabs) group.add(slabs);

  // Grass trailing from the bank lip, and eelgrass in the estuary.
  const grassGeo = bladeClumpGeometry(rand, { blades: 7, width: 0.03, segs: 4, spread: 0.3, bend: 1.2, base: 0x4a5528, tip: 0x6d7a3a });
  const grass: Placement[] = [];
  for (let i = 0; i < byDetail(320, detail); i++) {
    const x = range(rand, -5, salt + 30);
    const side = rand() < 0.5 ? -1 : 1;
    const z = side * (half + widen(x) + wobble(x, side) * 0.5 + range(rand, -0.1, 0.4));
    // Hanging: negative height flips the clump to trail down into the water.
    grass.push({ x, y: 0.05, z, s: [1, -range(rand, 0.4, 1.0), 1], yaw: rand() * 6 });
  }
  for (let i = 0; i < byDetail(260, detail); i++) {
    const x = range(rand, mouth + 15, L + 20);
    const z = range(rand, -half - 6, half + 6);
    if (Math.abs(z) < half - 2.5) continue;
    const h = ground(x, z);
    if (h > -0.6) continue;
    grass.push({ x, y: h - 0.03, z, s: [1.3, Math.min(-h * 0.7, range(rand, 0.6, 1.4)), 1.3], yaw: rand() * 6 });
  }
  group.add(...instancedCells(grassGeo, envMaterial({ sway: { amp: 0.12, freq: 1.4, flowX: 0.15 }, caustics: 0.4, side: THREE.DoubleSide, plant: 0.35 }), grass, 34));

  return { group, handles: ['cover'], ground, down: 0.7 };
}
