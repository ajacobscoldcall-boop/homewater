import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOOK_PARAM, lookFor, lookRequested, lookUrl, readLookParam, readLookSwitch, realLook, setLookSetting } from '../../src/render/look/look';
import { BEDS, FINISH_BY_PLACE, finishFor, LOOK_DEFAULT, PLACE_SURFACES, SURFACE_USE, SURFACES, TEXTURE_FILES } from '../../src/render/look/lookConfig';
import { parseSettings } from '../../src/app/settings';
import * as THREE from 'three';
import { buildEnvironment } from '../../src/render/env';
import { setSurfacePlace } from '../../src/render/look/surfaces';
import { newWorld } from './helpers';
import { surfacesLoaded } from '../../src/render/look/surfaces';
import { QUALITY_PRESETS, quality } from '../../src/render/quality';
import { BED_FILES, BED_SCANS, PLANT_ASSETS, PLANT_FILES } from '../../src/render/look/extrasConfig';

/** The second round's files (docs/look2.md): the plant atlas and the bed patches' atlas. */
const EXTRA_FILES = [...PLANT_FILES, ...BED_FILES];

/** The photoreal look test (docs/look-test.md): off unless asked for at load, High only, and every scan credited. */
const TEX = join(__dirname, '../../public/textures');

describe('photoreal look switch', () => {
  it('the URL names a look for one load, or says nothing', () => {
    expect(readLookParam('')).toBe(null);
    expect(readLookParam('?quality=high')).toBe(null);
    expect(readLookParam('?look=plain')).toBe('plain');
    expect(readLookParam('?look=natural')).toBe('plain');
    expect(readLookParam('?look=REAL')).toBe(null);
    expect(readLookParam('?quality=high&look=real')).toBe('real');
    expect(readLookSwitch('')).toBe('plain');
    // Read once at load: with no page address (tests, Node) it says nothing.
    expect(LOOK_PARAM).toBe(null);
  });

  it('the setting chooses the look unless the URL names one; the default follows LOOK_DEFAULT', () => {
    expect(lookFor(null, 'photographic')).toBe('real');
    expect(lookFor(null, 'natural')).toBe('plain');
    expect(lookFor('plain', 'photographic')).toBe('plain');
    expect(lookFor('real', 'natural')).toBe('real');
    expect(lookFor(null, undefined)).toBe(LOOK_DEFAULT === 'photographic' ? 'real' : 'plain');
    expect(parseSettings(null).look).toBe(LOOK_DEFAULT);
    expect(parseSettings('{"look":"natural"}').look).toBe('natural');
    expect(parseSettings('{"look":"photographic"}').look).toBe('photographic');
    expect(parseSettings('{"look":"neon"}').look).toBe(LOOK_DEFAULT);
  });

  it('draws only on High: never on Low or Medium, and never with the setting at natural', () => {
    const was = { ...quality };
    try {
      for (const setting of ['natural', 'photographic'] as const) {
        setLookSetting(setting);
        for (const level of ['low', 'medium', 'high'] as const) {
          Object.assign(quality, QUALITY_PRESETS[level]);
          expect(realLook()).toBe(setting === 'photographic' && level === 'high');
        }
      }
    } finally {
      Object.assign(quality, was);
      setLookSetting(LOOK_DEFAULT);
    }
    expect(lookRequested()).toBe(LOOK_DEFAULT === 'photographic' ? 'real' : 'plain');
    // Nothing above built a material, so no scan was fetched.
    expect(surfacesLoaded()).toBe(0);
  });

  it('the debug toggle sets the parameter, keeping the rest', () => {
    expect(lookUrl('http://x/?quality=high&debug=1', true)).toBe('http://x/?quality=high&debug=1&look=real');
    expect(lookUrl('http://x/?quality=high&look=real&debug=1', false)).toBe('http://x/?quality=high&look=plain&debug=1');
  });
});

describe('scanned textures', () => {
  const credits = readFileSync(join(TEX, 'CREDITS.md'), 'utf8');

  it('every file the look fetches is in public/textures and named in CREDITS.md', () => {
    for (const f of [...TEXTURE_FILES, ...EXTRA_FILES]) {
      expect(existsSync(join(TEX, f)), f).toBe(true);
      expect(credits, f).toContain(`\`${f}\``);
    }
  });

  it('every asset is credited with its Poly Haven page and CC0, and CREDITS.md lists nothing else', () => {
    for (const asset of [...Object.values(SURFACES).map((s) => s.asset), ...PLANT_ASSETS, ...Object.values(BED_SCANS).map((s) => s.asset)]) {
      const row = credits.split('\n').find((l) => l.includes(`https://polyhaven.com/a/${asset}`));
      expect(row, asset).toBeTruthy();
      expect(row).toContain('CC0');
    }
    const listed = [...credits.matchAll(/`(\w+_(?:col|nrm|alpha)\.jpg)`/g)].map((m) => m[1]);
    expect(new Set(listed)).toEqual(new Set([...TEXTURE_FILES, ...EXTRA_FILES]));
  });

  it('every place has its surfaces and finish, and every bed names scans the game has', () => {
    const places = Object.keys(PLACE_SURFACES);
    expect(places.sort()).toEqual(['bayCreek', 'dryCreek', 'gravel', 'lake', 'lakeBeach', 'ocean', 'river', 'spawnBed', 'spawnRiver']);
    for (const p of places) {
      expect(FINISH_BY_PLACE[p as keyof typeof FINISH_BY_PLACE], p).toBeTruthy();
      const f = finishFor(p as never);
      expect(f.exposure).toBeGreaterThan(0.5);
      expect(f.resolution).toBeGreaterThan(0.4);
      expect(f.resolution).toBeLessThanOrEqual(1);
      expect(f.adaptRange[0]).toBeLessThanOrEqual(1);
      for (const k of Object.keys(PLACE_SURFACES[p as keyof typeof PLACE_SURFACES].use ?? {})) expect(SURFACES[k as keyof typeof SURFACES], k).toBeTruthy();
    }
    for (const [name, b] of Object.entries(BEDS)) {
      for (const s of [b.a, b.b, b.c].filter(Boolean)) expect(SURFACES[s!], `${name}: ${s}`).toBeTruthy();
      if (b.c) expect(b.zone, name).toBeTruthy();
    }
    for (const u of Object.values(SURFACE_USE)) expect(u.tile).toBeGreaterThan(0);
  });

  it('the whole download stays small (under 10 MB for the ten scans and the second round\'s two atlases)', () => {
    const bytes = [...TEXTURE_FILES, ...EXTRA_FILES].reduce((n, f) => n + statSync(join(TEX, f)).size, 0);
    expect(bytes).toBeLessThan(10 * 1024 * 1024);
  });
});

describe('every place takes the scans with the photographic look, and none with the natural one', () => {
  const scanned = (g: THREE.Object3D): Set<string> => {
    const out = new Set<string>();
    g.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      const s = m && !Array.isArray(m) ? (m.userData.surface as string | undefined) : undefined;
      if (s) out.add(s);
    });
    return out;
  };
  const cases: [number, string | undefined, string[]][] = [
    [0, undefined, ['bed', 'rock']],
    [1, undefined, ['bed', 'moss', 'bark']],
    [2, undefined, ['bed', 'rock', 'bark', 'bank']],
    [4, undefined, ['bed', 'moss', 'wetrock', 'bark']],
    [5, 'creek', ['bed', 'rock', 'bark', 'bank']],
    [5, 'river', ['bed', 'rock']],
    [5, 'beach', ['bed', 'rock']],
  ];
  it.each(cases)('stage %i (%s)', (stage, habitat, want) => {
    const was = { ...quality };
    try {
      Object.assign(quality, QUALITY_PRESETS.high);
      const { w } = newWorld({ startStage: stage, ...(habitat ? { habitat: habitat as never } : {}) });
      const fog = new THREE.FogExp2(0x335544, 0.03);
      setSurfacePlace(w.arena.kind);
      setLookSetting('natural');
      expect(scanned(buildEnvironment(w, { detail: 2, fog }).group).size).toBe(0);
      setLookSetting('photographic');
      const got = scanned(buildEnvironment(w, { detail: 2, fog }).group);
      for (const s of want) expect(got, `${s} in ${[...got].join(', ')}`).toContain(s);
    } finally {
      Object.assign(quality, was);
      setLookSetting(LOOK_DEFAULT);
    }
  });
});
