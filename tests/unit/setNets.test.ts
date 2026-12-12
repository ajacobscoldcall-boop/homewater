import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildEnvironment } from '../../src/render/env';
import { buildSetNetMeshes, setNetLayout, setNetSite, type SetNetSite } from '../../src/render/env/setNets';
import { SET_NETS } from '../../src/render/env/setNetsConfig';
import { foundLineage } from '../../src/sim/lineage';
import type { YearConditions } from '../../src/sim/types';
import { World } from '../../src/sim/world';
import { newWorld, params } from './helpers';

/** Design audit item C: set nets by the home mouth on the return, as scenery the sim has no net for. */

const RETURN = 4;
const fog = () => new THREE.FogExp2(0x2d5c60, 0.05);

function returnWorld(seed: number, conditions?: YearConditions): World {
  if (!conditions) return newWorld({ seed, startStage: RETURN }).w;
  const p = params('fieldGuide');
  const lineage = foundLineage(p, { preset: 'quick', sex: 'F', name: 'Test', difficulty: 'fieldGuide', seed });
  const w = new World(p, { fish: lineage.current, conditions, difficulty: 'fieldGuide', siblings: 3, seed, startStage: 0 });
  w.debugJumpTo(RETURN);
  return w;
}

/** Every promise the layout makes, checked against the sim's own geometry. */
function checkSpots(site: SetNetSite): void {
  const C = SET_NETS;
  const spots = setNetLayout(site);
  expect(spots.length).toBeLessThanOrEqual(C.count[site.detail]);
  const outerLine = site.netLineXs.length ? Math.max(...site.netLineXs) : -Infinity;
  for (const n of spots) {
    // Running out from the bank: the inshore end by the coastline.
    expect(n.x1).toBeCloseTo(site.coast - C.shoreGap, 6);
    expect(n.x1 - n.x0).toBeGreaterThanOrEqual(C.minLength);
    expect(n.x1 - n.x0).toBeLessThanOrEqual(C.length[1] + 1e-6);
    // Near the home mouth, and bank all along its width (never across a river mouth).
    expect(Math.abs(n.z - site.homeMouth)).toBeLessThanOrEqual(C.reach);
    for (let dz = -C.mouthClear; dz <= C.mouthClear; dz += 0.25) expect(site.isShore(n.z + dz)).toBe(true);
    for (let x = n.x0; x <= n.x1; x += 0.25) {
      // In shallow water by the shore: the sim's bed is never deeper than maxDepth under it.
      expect(site.floor(x, n.z)).toBeGreaterThanOrEqual(site.surfaceY - C.maxDepth);
      // Off the magnetic track's path.
      expect(Math.abs(site.trackZ(x) - n.z)).toBeGreaterThanOrEqual(C.trackClear);
    }
    // Seaward of every gillnet line, with room for the skiff at its end; clear of every skiff.
    expect(n.x0).toBeGreaterThanOrEqual(outerLine + C.lineClear);
    for (const k of site.skiffs) expect(Math.hypot(Math.max(n.x0 - k.x, 0, k.x - n.x1), k.z - n.z)).toBeGreaterThanOrEqual(C.skiffClear);
  }
  for (let i = 0; i < spots.length; i++) for (let j = 0; j < i; j++) expect(Math.abs(spots[i]!.z - spots[j]!.z)).toBeGreaterThanOrEqual(C.spacing);
}

describe('set nets on the return (design audit item C)', () => {
  it('stand in the shallows by the shore, off the gillnet lines, the skiffs, the track and the mouths', () => {
    let shown = 0;
    let lows = 0;
    let highs = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const w = returnWorld(seed);
      for (const detail of [0, 1, 2] as const) {
        const site = setNetSite(w, detail);
        expect(site).not.toBeNull();
        checkSpots(site!);
      }
      const low = setNetLayout(setNetSite(w, 0)!);
      const high = setNetLayout(setNetSite(w, 2)!);
      // Fewer on Low, and Low's nets are High's nearest ones: the same place, thinned.
      expect(low.length).toBeLessThanOrEqual(high.length);
      expect(high.slice(0, low.length)).toEqual(low);
      lows += low.length;
      highs += high.length;
      if (high.length > 0) shown++;
    }
    // Nearly every life has some to see, and High shows more than Low.
    expect(shown).toBeGreaterThanOrEqual(36);
    expect(highs).toBeGreaterThan(lows);
    expect(highs / 40).toBeGreaterThanOrEqual(2.5);
  });

  it('a changing river with extra set-net lines: the scenery nets still keep off every line', () => {
    const conditions: YearConditions = { flow: 1, temperature: 1, oceanCrowding: 1, runSize: 1.6, harvestRate: 0.6, setNets: 2 };
    for (let seed = 1; seed <= 12; seed++) {
      const w = returnWorld(seed, conditions);
      const plain = returnWorld(seed, { ...conditions, setNets: 0 });
      expect(w.live('netLine').length).toBe(plain.live('netLine').length + 2);
      checkSpots(setNetSite(w, 2)!);
    }
  });

  it('lines reaching close to the shore leave no room: the nets are left out rather than overlap', () => {
    const w = returnWorld(3);
    const site = { ...setNetSite(w, 2)!, netLineXs: [86] };
    expect(setNetLayout(site)).toEqual([]);
  });

  it('are the same on every load and draw nothing from World.rng', () => {
    const w = returnWorld(7);
    const before = w.rng.state;
    const a = setNetLayout(setNetSite(w, 2)!);
    buildEnvironment(w, { detail: 2, fog: fog() });
    expect(w.rng.state).toBe(before);
    expect(setNetLayout(setNetSite(returnWorld(7), 2)!)).toEqual(a);
  });

  it('three draw calls whatever the count, and the coast scene carries them', () => {
    const w = returnWorld(5);
    for (const detail of [0, 2] as const) {
      const site = setNetSite(w, detail)!;
      const spots = setNetLayout(site);
      expect(spots.length).toBeGreaterThan(0);
      const g = buildSetNetMeshes(spots, site.surfaceY, site.floor, site.floor, site.coast)!;
      const draws = g.children.filter((o) => (o as THREE.Mesh).isMesh || (o as THREE.LineSegments).isLineSegments);
      expect(draws.length).toBe(3);
      expect(g.children.length).toBe(3);
      // The mesh is drawn as lines of twine (no filled panel): many more line vertices than nets.
      const lines = g.getObjectByName('setNetLines') as THREE.LineSegments;
      expect(lines.geometry.getAttribute('position').count).toBeGreaterThan(spots.length * 200);
      const floats = g.getObjectByName('setNetFloats') as THREE.InstancedMesh;
      expect(floats.count).toBeGreaterThan(spots.length * 4);
      const env = buildEnvironment(w, { detail, fog: fog() });
      expect(env.group.getObjectByName('setNets')).toBeDefined();
    }
  });

  it('none outside the return', () => {
    const { w } = newWorld({ startStage: 5 });
    expect(setNetSite(w, 2)).toBeNull();
  });
});
