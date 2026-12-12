import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { quality, QUALITY_PRESETS } from '../../src/render/quality';
import { TitleBackdrop } from '../../src/render/title/TitleBackdrop';
import { TITLE, TITLE_LEVELS } from '../../src/render/title/titleConfig';
import { digStrength, fishPose, titleCamera, titleFish, titlePlaceFor, titlePlaceParam, TITLE_PLACES, type TitlePlace, type TitleSaveInfo } from '../../src/render/title/titleScene';
import { spawnStage } from '../../src/sim/stages/spawn';
import { fryStage } from '../../src/sim/stages/fry';
import { oceanStage } from '../../src/sim/stages/ocean';
import type { World } from '../../src/sim/world';

/** The title's living backdrop (src/render/title): the scripted moment is pure, loops, and frees what it builds. */

/** Set the live graphics level the way the Graphics controller does. */
const applyPreset = (level: 'low' | 'medium' | 'high') => Object.assign(quality, QUALITY_PRESETS[level]);

const save = (habitat: 'creek' | 'river' | 'beach', stageIndex: number | null, extinct = false): TitleSaveInfo => ({
  lineage: { extinct, current: { habitat } },
  life: stageIndex === null ? null : { checkpoint: { stageIndex } },
});

const arenaOf = (place: TitlePlace) => {
  const habitat = place === 'river' ? 'river' : place === 'beach' ? 'beach' : 'creek';
  const def = place === 'lake' ? fryStage : place === 'sea' ? oceanStage : spawnStage;
  return def.arena({ fish: { habitat } } as unknown as World);
};

describe('title backdrop: where it is', () => {
  it('shows the default creek with no save or an extinct line', () => {
    expect(titlePlaceFor(null)).toBe('creek');
    expect(titlePlaceFor(save('river', 3, true))).toBe('creek');
  });
  it('shows where the line is: the lake while young, the sea, then its home grounds', () => {
    expect(titlePlaceFor(save('river', 0))).toBe('lake');
    expect(titlePlaceFor(save('beach', 2))).toBe('lake');
    expect(titlePlaceFor(save('beach', 3))).toBe('sea');
    expect(titlePlaceFor(save('river', 4))).toBe('river');
    expect(titlePlaceFor(save('beach', 5))).toBe('beach');
    // Between lives (choosing offspring): the home grounds.
    expect(titlePlaceFor(save('river', null))).toBe('river');
  });
  it('takes only known places from the URL', () => {
    expect(titlePlaceParam('sea')).toBe('sea');
    expect(titlePlaceParam('moon')).toBeNull();
    expect(titlePlaceParam(null)).toBeNull();
  });
});

describe('title backdrop: the scripted moment', () => {
  for (const place of TITLE_PLACES) {
    it(`${place}: fish stay in the water, clear of the camera, and the moment loops`, () => {
      const a = arenaOf(place);
      const fish = titleFish(place, TITLE_LEVELS.high.fish, (x, z) => a.floor(x, z));
      expect(fish.length).toBeGreaterThan(0);
      for (let t = 0; t < TITLE.loop; t += 0.5) {
        const cam = titleCamera(place, t);
        expect(cam.pos[1]).toBeLessThan(a.surfaceY);
        for (const f of fish) {
          const p = fishPose(f, t);
          expect(p.y).toBeLessThan(a.surfaceY - 0.2);
          expect(p.y).toBeGreaterThan(a.floor(p.x, p.z) + 0.1);
          // Never through the lens: every fish keeps a few of its own body lengths away.
          expect(Math.hypot(p.x - cam.pos[0], p.y - cam.pos[1], p.z - cam.pos[2]) / f.scale).toBeGreaterThan(2.5);
        }
      }
      // Periodic: the end of the loop is its start (positions, headings and the swim wave's phase, mod 2π).
      for (const f of fish) {
        const p0 = fishPose(f, 3);
        const p1 = fishPose(f, 3 + TITLE.loop);
        for (const k of ['x', 'y', 'z', 'yaw', 'roll', 'amp'] as const) expect(p1[k]).toBeCloseTo(p0[k], 6);
        expect(Math.cos(p1.phase)).toBeCloseTo(Math.cos(p0.phase), 4);
      }
      const c0 = titleCamera(place, 3);
      const c1 = titleCamera(place, 3 + TITLE.loop);
      for (let i = 0; i < 3; i++) expect(c1.pos[i]).toBeCloseTo(c0.pos[i]!, 6);
    });
  }
  it('fewer fish at lower graphics levels, and the grounds keep a pair first', () => {
    const a = arenaOf('creek');
    const low = titleFish('creek', TITLE_LEVELS.low.fish, (x, z) => a.floor(x, z));
    const high = titleFish('creek', TITLE_LEVELS.high.fish, (x, z) => a.floor(x, z));
    expect(low.length).toBeLessThan(high.length);
    expect(low.slice(0, 2).map((f) => f.look).sort()).toEqual(['spawnFemale', 'spawnMale']);
    expect(TITLE_LEVELS.low.shafts).toBe(0);
  });
  it('a digging female rolls only now and then', () => {
    let on = 0;
    for (let t = 0; t < TITLE.loop; t += 0.1) {
      const k = digStrength(t, 0.3);
      expect(k).toBeGreaterThanOrEqual(0);
      expect(k).toBeLessThanOrEqual(1);
      if (k > 0.5) on++;
    }
    expect(on).toBeGreaterThan(0);
    expect(on / (TITLE.loop / 0.1)).toBeLessThan(0.15);
  });
  it('is pure: no three.js, DOM or the simulation’s random numbers', () => {
    // Code only: the files' comments name what they avoid.
    const code = (f: string) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    const src = code('src/render/title/titleScene.ts');
    expect(src).not.toMatch(/from 'three'|document\.|window\.|\.rng\b|Math\.random/);
    const backdrop = code('src/render/title/TitleBackdrop.ts');
    expect(backdrop).not.toMatch(/\.rng\b|new World\(|writeSave/);
  });
});

/** A WebGL renderer stand-in: the backdrop only asks it for its size and to draw. */
function fakeGl(): THREE.WebGLRenderer & { renders: number } {
  const gl = {
    renders: 0,
    getSize: (v: THREE.Vector2) => v.set(1280, 720),
    ratio: 1,
    getPixelRatio: () => gl.ratio,
    setPixelRatio: (r: number) => {
      gl.ratio = r;
    },
    // The shader warm-up (src/render/shaderWarm.ts) compiles and draws into one pixel, scissored, before the first
    // real frame: those draws are not counted.
    scissor: false,
    extensions: { has: () => false },
    properties: { get: () => ({}) },
    compile: () => new Set<THREE.Material>(),
    getScissorTest: () => gl.scissor,
    setScissorTest: (on: boolean) => {
      gl.scissor = on;
    },
    getScissor: (v: THREE.Vector4) => v.set(0, 0, 1280, 720),
    setScissor: () => {},
    render: () => {
      if (!gl.scissor) gl.renders++;
    },
  };
  return gl as unknown as THREE.WebGLRenderer & { renders: number };
}

/**
 * Frames until the backdrop draws: a new place waits one frame (the menu paints first) and warms its shaders a few
 * a frame (docs/performance.md, "Load"). Returns how many frames that took.
 */
function untilDrawn(b: TitleBackdrop, place: (typeof TITLE_PLACES)[number], opts: { still: boolean; phone: boolean }): number {
  for (let i = 1; i <= 500; i++) if (b.frame(1 / 60, place, opts)) return i;
  return Infinity;
}

describe('title backdrop: building and freeing', () => {
  for (const level of ['low', 'high'] as const) {
    it(`builds every place at ${level} and frees every geometry and material it made`, () => {
      applyPreset(level);
      const disposedGeo = new Set<THREE.BufferGeometry>();
      const released = new Set<THREE.Material>();
      const orig = THREE.BufferGeometry.prototype.dispose;
      THREE.BufferGeometry.prototype.dispose = function (this: THREE.BufferGeometry) {
        disposedGeo.add(this);
        orig.call(this);
      };
      try {
        const gl = fakeGl();
        const b = new TitleBackdrop(gl, (m) => released.add(m));
        for (const place of TITLE_PLACES) {
          // Not on the first frame (the menu is painted first), and drawn within a few frames.
          expect(b.frame(1 / 60, place, { still: false, phone: false })).toBe(false);
          expect(untilDrawn(b, place, { still: false, phone: false })).toBeLessThan(500);
          expect(b.place).toBe(place);
          const scene = (b as unknown as { built: { scene: THREE.Scene } }).built.scene;
          const geos = new Set<THREE.BufferGeometry>();
          const mats = new Set<THREE.Material>();
          let fish = 0;
          scene.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.geometry) geos.add(m.geometry);
            if (m.material) mats.add(m.material as THREE.Material);
            if (m.material && (m.material as THREE.Material).userData.uniforms) fish++;
          });
          expect(fish).toBeGreaterThan(0);
          b.dispose();
          expect(b.active).toBe(false);
          for (const g of geos) expect(disposedGeo.has(g)).toBe(true);
          for (const m of mats) expect(released.has(m)).toBe(true);
        }
        expect(gl.renders).toBe(TITLE_PLACES.length);
      } finally {
        THREE.BufferGeometry.prototype.dispose = orig;
        applyPreset('high');
      }
    });
  }
  it('a phone draws the Low look; reduced motion draws one still frame', () => {
    applyPreset('high');
    const gl = fakeGl();
    const b = new TitleBackdrop(gl, () => {});
    untilDrawn(b, 'creek', { still: false, phone: true });
    expect((b as unknown as { built: { level: string } }).built.level).toBe('low');
    const n = gl.renders;
    for (let i = 0; i < 10; i++) b.frame(0.016, 'creek', { still: true, phone: true });
    expect(gl.renders).toBe(n + 1);
    // A change of graphics level builds it again and draws the still frame anew.
    b.invalidate();
    untilDrawn(b, 'creek', { still: true, phone: true });
    expect(gl.renders).toBe(n + 2);
    b.dispose();
  });
});
