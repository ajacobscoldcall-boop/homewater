import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ANIMALS } from '../../src/render/animals';
import { CrowdLayer } from '../../src/render/crowd';
import { createFish, fishMaterial, schoolSkin } from '../../src/render/fishMesh';
import { loadLookExtras, lookSkin, setLookSetting } from '../../src/render/look/look';
import { LOOK_DEFAULT } from '../../src/render/look/lookConfig';
import { COAT_LOOKS, SKIN_LOOKS } from '../../src/render/look/skinConfig';
import { MigrantLayer } from '../../src/render/migrants';
import { QUALITY_PRESETS, quality } from '../../src/render/quality';

/**
 * The photographic look's third round (docs/look3.md): the fish's skin, the hunters' coats and the schools' sheen,
 * in the lazily fetched look/skin.ts. The natural look must not change at all; every kind of fish of one material type
 * must share one shader program (so a hunter's first appearance compiles nothing new); nothing new is downloaded.
 */

type Shader = { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> };

/** What a material's shader becomes (its onBeforeCompile run over three's own standard shader). */
function compiled(m: THREE.Material): Shader {
  const lib = THREE.ShaderLib.standard;
  const s: Shader = { vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader, uniforms: {} };
  m.onBeforeCompile(s as never, undefined as never);
  return s;
}

const defines = (m: THREE.Material): Record<string, string> => ({ ...((m as unknown as { defines?: Record<string, string> }).defines ?? {}) });
const key = (m: THREE.Material): string => `${m.customProgramCacheKey()}|${JSON.stringify(defines(m))}`;

/** Everything one way of building a fish, a hunter, a school and a crowd gives: defines, program key and shader text. */
function sample(): Record<string, { key: string; defines: Record<string, string>; frag: string; vert: string; uniforms: string[] }> {
  const out: ReturnType<typeof sample> = {};
  const take = (name: string, m: THREE.Material) => {
    const s = compiled(m);
    out[name] = { key: key(m), defines: defines(m), frag: s.fragmentShader, vert: s.vertexShader, uniforms: Object.keys(s.uniforms).sort() };
  };
  take('spawnFemale', createFish({ depth: 1, hump: 0, kype: 0, yolk: 0 }, 'spawnFemale').material as THREE.Material);
  take('ocean', createFish({ depth: 1, hump: 0, kype: 0, yolk: 0 }, 'ocean').material as THREE.Material);
  take('fry', createFish({ depth: 1, hump: 0, kype: 0, yolk: 0 }, 'fry').material as THREE.Material);
  take('seal', fishMaterial({ transparent: true, skin: 'seal' }));
  take('shark', fishMaterial({ skin: 'shark' }));
  take('orca', fishMaterial({ vertical: true, skin: 'orca' }));
  const crowd = new CrowdLayer();
  take('crowdFemale', crowd.make('crowdFemale').mat);
  take('crowdMale', crowd.make('crowdMale').mat);
  take('migrant', new MigrantLayer().make().mat);
  take('school', schoolSkin(new THREE.MeshStandardMaterial({ vertexColors: true }), 'smolt'));
  const bear = ANIMALS.bear!();
  const gull = ANIMALS.gull!();
  const first = (a: { root: THREE.Object3D }): THREE.Material => {
    let m: THREE.Material | null = null;
    a.root.traverse((o) => (m ??= ((o as THREE.Mesh).material as THREE.Material | undefined) ?? null));
    return m!;
  };
  take('bear', first(bear));
  take('gull', first(gull));
  return out;
}

async function withLook<T>(look: 'natural' | 'photographic', level: 'high' | 'medium' | 'low', fn: () => T | Promise<T>): Promise<T> {
  const was = { ...quality };
  try {
    Object.assign(quality, QUALITY_PRESETS[level]);
    setLookSetting(look);
    return await fn();
  } finally {
    Object.assign(quality, was);
    setLookSetting(LOOK_DEFAULT);
  }
}

describe('the look third round: fish skin and coats', () => {
  it('draws nothing new with the natural look or below High, whether or not the file has arrived', async () => {
    // Before the file has arrived, the natural look at each preset; then the same with it here.
    const before = {
      high: await withLook('natural', 'high', () => sample()),
      medium: await withLook('natural', 'medium', () => sample()),
      low: await withLook('natural', 'low', () => sample()),
    };
    expect(await withLook('photographic', 'high', () => loadLookExtras())).toBe(true);
    for (const [look, level] of [
      ['natural', 'high'],
      ['natural', 'medium'],
      ['natural', 'low'],
      ['photographic', 'medium'],
      ['photographic', 'low'],
    ] as const) {
      const after = await withLook(look, level, () => {
        expect(lookSkin()).toBeNull();
        return sample();
      });
      for (const name of Object.keys(before[level])) {
        expect(after[name], `${name} ${look} ${level}`).toEqual(before[level][name]);
        expect(after[name]!.frag).not.toContain('hwSkEnv');
        expect(Object.keys(after[name]!.defines).some((d) => d.startsWith('HW_SKIN3') || d === 'HW_COAT3' || d === 'HW_REAL_SKIN')).toBe(false);
      }
    }
  });

  it('puts the skin on every fish, hunter, school and crowd fish, and a coat on the bear and the birds, in the photographic look', async () => {
    expect(await withLook('photographic', 'high', () => loadLookExtras())).toBe(true);
    const on = await withLook('photographic', 'high', () => sample());
    for (const name of ['spawnFemale', 'ocean', 'fry', 'seal', 'shark', 'orca', 'crowdFemale', 'crowdMale', 'migrant', 'school']) {
      const s = on[name]!;
      expect(s.defines.HW_SKIN3, name).toBe('');
      // Every replacement found its place in three's shader (a missing include would drop the effect silently).
      for (const mark of ['vSkObj = position', 'aFin']) expect(s.vert, name).toContain(mark);
      for (const mark of ['hwSkDors', 'roughnessFactor = mix(roughnessFactor, uSkD.x', 'hwSkBump(', 'hwSkEnv(reflect', 'hwSkCaustic(hwPw.xz']) expect(s.frag, `${name}: ${mark}`).toContain(mark);
      expect(s.uniforms, name).toEqual(expect.arrayContaining(['uSkA', 'uSkB', 'uSkC', 'uSkD', 'uSkEye', 'uSkClock', 'uSkLight', 'uSkSun', 'uSkSurf']));
    }
    // The schools and crowds declare their own fin attribute; the fish material has it already (and the gore layer).
    for (const name of ['crowdFemale', 'migrant', 'school']) expect(on[name]!.defines.HW_SKIN3_OWNFIN).toBe('');
    for (const name of ['spawnFemale', 'seal', 'orca']) expect(on[name]!.defines.HW_SKIN3_GORE).toBe('');
    for (const name of ['bear', 'gull']) {
      expect(on[name]!.defines.HW_COAT3, name).toBe('');
      for (const mark of ['hwCoWet', 'roughnessFactor = mix(roughnessFactor', 'hwCoBelow']) expect(on[name]!.frag, `${name}: ${mark}`).toContain(mark.replace('hwCoBelow', 'hwBelow'));
    }
  });

  it('shares one program among every kind of one material type (a hunter appearing compiles nothing new)', async () => {
    expect(await withLook('photographic', 'high', () => loadLookExtras())).toBe(true);
    const on = await withLook('photographic', 'high', () => sample());
    // Fish drawn with the fish material: the player in any dress, the seal and the shark (the orca bends the other way).
    for (const name of ['ocean', 'fry', 'seal', 'shark']) {
      expect(on[name]!.key, name).toBe(on.spawnFemale!.key);
      expect(on[name]!.frag, name).toBe(on.spawnFemale!.frag);
      expect(on[name]!.vert, name).toBe(on.spawnFemale!.vert);
    }
    expect(on.crowdMale!.key).toBe(on.crowdFemale!.key);
    expect(on.crowdMale!.frag).toBe(on.crowdFemale!.frag);
    expect(on.gull!.key).toBe(on.bear!.key);
    expect(on.gull!.frag).toBe(on.bear!.frag);
    // The kinds differ only by uniform values.
    const u = (m: THREE.Material) => (m.userData.uniforms as Record<string, THREE.IUniform<THREE.Vector4>>).uSkA!.value.toArray();
    const sea = await withLook('photographic', 'high', () => [u(fishMaterial({ skin: 'ocean' })), u(fishMaterial({ skin: 'seal' }))]);
    expect(sea[0]).not.toEqual(sea[1]);
  });

  it('has a look for every fish the game draws with a skin, and a coat for the bear', () => {
    for (const look of ['alevin', 'fry', 'smolt', 'ocean', 'returnSilver', 'returnBlush', 'spawnFemale', 'spawnMale', 'spawnJack', 'char', 'herring', 'pink', 'seal', 'orca', 'shark']) expect(SKIN_LOOKS[look], look).toBeDefined();
    expect(Object.keys(COAT_LOOKS)).toEqual(['bear']);
  });

  it('downloads nothing new: the skin is procedural, in the look extras file, and the textures stay under the cap', () => {
    const src = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? src(join(dir, f)) : [join(dir, f)]));
    const importers = src('src').filter((f) => f.endsWith('.ts') && /from '\.\/skin(Config)?'|look\/skin(Config)?'/.test(readFileSync(f, 'utf8')));
    expect(importers.map((f) => f.replace(/\\/g, '/')).sort()).toEqual(['src/render/look/extras.ts', 'src/render/look/skin.ts']);
    const tex = 'public/textures';
    const bytes = readdirSync(tex)
      .filter((f) => f.endsWith('.jpg'))
      .reduce((n, f) => n + statSync(join(tex, f)).size, 0);
    expect(bytes).toBeLessThan(10 * 1024 * 1024);
  });
});
