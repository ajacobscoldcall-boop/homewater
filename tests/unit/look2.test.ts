import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildEnvironment } from '../../src/render/env';
import { bladeClumpGeometry, envMaterial, seeded } from '../../src/render/env/kit';
import { loadLookExtras, lookExtras, lookExtrasPending, setLookSetting } from '../../src/render/look/look';
import { BEDS, LOOK_DEFAULT } from '../../src/render/look/lookConfig';
import { BED_OVERLAYS, FILM, PLANT_REGIONS } from '../../src/render/look/extrasConfig';
import { plantsLoaded } from '../../src/render/look/extras';
import { setSurfacePlace } from '../../src/render/look/surfaces';
import { QUALITY_PRESETS, quality } from '../../src/render/quality';
import { newWorld } from './helpers';

/**
 * The photographic look's second round (docs/look2.md): photo plant cutouts, patches over the beds and algae on stones,
 * fetched as a file of their own the first time the look draws. The natural look must not change at all, and the
 * cutouts take the same random draws as the drawn plants, so everything placed after them stays where it was.
 */

const CASES: [number, string | undefined][] = [
  [0, undefined],
  [1, undefined],
  [2, undefined],
  [3, undefined],
  [4, undefined],
  [5, 'creek'],
  [5, 'river'],
  [5, 'beach'],
];

interface Seen {
  defines: Set<string>;
  leaf: number;
  instances: number[][];
  vertices: number;
}

function build(stage: number, habitat: string | undefined, look: 'natural' | 'photographic'): Seen {
  const { w } = newWorld({ startStage: stage, ...(habitat ? { habitat: habitat as never } : {}) });
  setSurfacePlace(w.arena.kind);
  setLookSetting(look);
  const g = buildEnvironment(w, { detail: 2, fog: new THREE.FogExp2(0x335544, 0.03) }).group;
  const seen: Seen = { defines: new Set(), leaf: 0, instances: [], vertices: 0 };
  g.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined;
    const d = m && !Array.isArray(m) ? (m as unknown as { defines?: Record<string, string> }).defines : undefined;
    for (const k of Object.keys(d ?? {})) seen.defines.add(k);
    const geo = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (geo?.attributes.aLeaf) seen.leaf++;
    else if (geo?.attributes.position) seen.vertices += geo.attributes.position.count;
    const im = o as THREE.InstancedMesh;
    if (im.isInstancedMesh) seen.instances.push(Array.from(im.instanceMatrix.array as Float32Array));
  });
  return seen;
}

function withHigh<T>(fn: () => T): T {
  const was = { ...quality };
  try {
    Object.assign(quality, QUALITY_PRESETS.high);
    return fn();
  } finally {
    Object.assign(quality, was);
    setLookSetting(LOOK_DEFAULT);
  }
}

async function withHighAsync(fn: () => Promise<void>): Promise<void> {
  const was = { ...quality };
  try {
    Object.assign(quality, QUALITY_PRESETS.high);
    await fn();
  } finally {
    Object.assign(quality, was);
    setLookSetting(LOOK_DEFAULT);
  }
}

const EXTRA_DEFINES = ['HW_PLANT', 'HW_OVER1', 'HW_OVER2', 'HW_FILM'];

describe('the look extras (second round)', () => {
  it('nothing is asked for before they arrive, and nothing at all with the natural look', () => {
    withHigh(() => {
      setLookSetting('natural');
      expect(lookExtrasPending()).toBe(false);
      expect(lookExtras()).toBe(null);
      setLookSetting('photographic');
      expect(lookExtrasPending()).toBe(true);
      for (const [stage, habitat] of CASES) {
        for (const look of ['natural', 'photographic'] as const) {
          const s = build(stage, habitat, look);
          for (const d of EXTRA_DEFINES) expect(s.defines.has(d), `${stage} ${look} ${d}`).toBe(false);
          expect(s.leaf).toBe(0);
        }
      }
      expect(plantsLoaded()).toBe(false);
    });
  });

  it('once fetched: the natural look builds exactly as before; the photographic look takes cutouts at the same places', async () => {
    const before = withHigh(() => CASES.map(([s, h]) => ({ natural: build(s, h, 'natural'), plain: build(s, h, 'photographic') })));
    expect(await loadLookExtras()).toBe(true);
    withHigh(() => {
      CASES.forEach(([stage, habitat], i) => {
        const natural = build(stage, habitat, 'natural');
        // Natural: no extra defines, no cutouts, the same scenery and instance places as before the fetch.
        for (const d of EXTRA_DEFINES) expect(natural.defines.has(d)).toBe(false);
        expect(natural.leaf).toBe(0);
        expect(natural.vertices).toBe(before[i]!.natural.vertices);
        expect(natural.instances).toEqual(before[i]!.natural.instances);
        // Photographic: plants are cutouts (every stage here has some), placed where the drawn ones were.
        const real = build(stage, habitat, 'photographic');
        if (stage !== 0) {
          expect(real.defines.has('HW_PLANT'), `stage ${stage}`).toBe(true);
          expect(real.leaf, `stage ${stage}`).toBeGreaterThan(0);
        }
        expect(real.instances).toEqual(before[i]!.plain.instances);
      });
      // The beds' patches and the algae on stones where they are set.
      expect(build(5, 'creek', 'photographic').defines.has('HW_OVER2')).toBe(true);
      expect(build(5, 'creek', 'photographic').defines.has('HW_FILM')).toBe(true);
      expect(build(1, undefined, 'photographic').defines.has('HW_OVER1')).toBe(true);
      expect(build(3, undefined, 'photographic').defines.has('HW_FILM')).toBe(false);
    });
  });

  it('a cutout clump takes the same random draws as the drawn one', async () => {
    await loadLookExtras();
    withHigh(() => {
      const opts = { blades: 6, width: 0.08, segs: 5, spread: 0.35, bend: 0.5, base: 0x2b4420, tip: 0x5b7a30, leafy: true };
      setLookSetting('natural');
      const r1 = seeded(7);
      bladeClumpGeometry(r1, opts);
      setLookSetting('photographic');
      const r2 = seeded(7);
      const g = bladeClumpGeometry(r2, opts);
      expect(r2()).toBe(r1());
      // Leafy: a card per blade (leafy stems and long leaves in turn), each within an atlas cutout.
      const leaf = g.attributes.aLeaf!;
      expect(leaf.count).toBe(opts.blades * (Math.max(8, opts.segs) + 1) * 2);
      for (let i = 0; i < leaf.count; i++) {
        const u = leaf.getX(i);
        const v = leaf.getY(i);
        const inside = [...PLANT_REGIONS.blade, ...PLANT_REGIONS.leafy, ...PLANT_REGIONS.tuft].some((r) => u >= r[0] - 1e-6 && u <= r[2] + 1e-6 && v >= r[1] - 1e-6 && v <= r[3] + 1e-6);
        expect(inside).toBe(true);
      }
      // A plant material is the matte scenery material with the cutout's defines; a plain one has none.
      expect((envMaterial({ plant: 0.3 }) as unknown as { defines: Record<string, string> }).defines.HW_PLANT).toBe('');
      expect((envMaterial({}) as unknown as { defines: Record<string, string> }).defines.HW_PLANT).toBeUndefined();
    });
  });

  it('a stage card holds the build while the extras are on their way, then builds once with them', async () => {
    const { StagePrep } = await import('../../src/app/stagePrep');
    const calls: string[] = [];
    const app = {
      mode: 'menu',
      titleView: { backdrop: { active: false } },
      renderer: { renderer: { extensions: { has: () => false } }, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), needsBuild: () => calls.length === 0, prepare: () => calls.push('prepare') },
    } as never;
    await withHighAsync(async () => {
      setLookSetting('photographic');
      const prep = new StagePrep();
      for (let i = 0; i < 6; i++) {
        prep.frame(app, {} as never);
        if (lookExtrasPending()) expect(calls).toEqual([]);
        await loadLookExtras();
      }
      expect(lookExtrasPending()).toBe(false);
      expect(calls).toEqual(['prepare']);
    });
  });

  it('every patch names a bed and a scan the game has, and fades as configured', () => {
    for (const [bed, list] of Object.entries(BED_OVERLAYS)) {
      expect(BEDS[bed as keyof typeof BEDS], bed).toBeTruthy();
      expect(list!.length).toBeLessThanOrEqual(2);
      for (const o of list!) {
        expect(o.cover[1]).toBeGreaterThan(o.cover[0]);
        expect(o.band[1]).not.toBe(o.band[0]);
        expect(o.freq).toBeGreaterThan(0);
      }
    }
    for (const f of Object.values(FILM)) expect(f!.amount).toBeLessThanOrEqual(1);
  });
});
