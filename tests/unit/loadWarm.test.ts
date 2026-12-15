import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setLookSetting } from '../../src/render/look/look';
import { LOOK_DEFAULT } from '../../src/render/look/lookConfig';
import { StagePrep } from '../../src/app/stagePrep';
import type { App } from '../../src/app/App';
import { warmScene } from '../../src/render/shaderWarm';
import type { World } from '../../src/sim/world';

/**
 * The load work (docs/performance.md, "Load"): shaders warmed a few a frame before a scene's first draw
 * (src/render/shaderWarm.ts), and a stage made behind its card before it is drawn (src/app/stagePrep.ts).
 */

/** A renderer that records what it is asked to do: one program per material, ready on its first use. */
function fakeRenderer(opts: { parallel?: boolean; readyAfterPolls?: number } = {}) {
  const programs = new Map<THREE.Material, { uses: number; polls: number; isReady(): boolean; getUniforms(): unknown }>();
  const log = { compiled: [] as THREE.Object3D[], scissoredDraws: [] as string[][], plainDraws: 0 };
  let scissor = false;
  const rect = new THREE.Vector4(0, 0, 1280, 720);
  const gl = {
    extensions: { has: (n: string) => n === 'KHR_parallel_shader_compile' && !!opts.parallel },
    properties: { get: (m: THREE.Material) => ({ currentProgram: programs.get(m) }) },
    compile(o: THREE.Object3D) {
      log.compiled.push(o);
      const mats = new Set<THREE.Material>();
      o.traverse((x) => {
        const m = (x as THREE.Mesh).material as THREE.Material | undefined;
        if (!m) return;
        mats.add(m);
        if (!programs.has(m)) {
          const p = {
            uses: 0,
            polls: 0,
            isReady: () => ++p.polls > (opts.readyAfterPolls ?? 0),
            getUniforms: () => (p.uses++, {}),
          };
          programs.set(m, p);
        }
      });
      return mats;
    },
    getScissorTest: () => scissor,
    setScissorTest: (on: boolean) => (scissor = on),
    getScissor: (v: THREE.Vector4) => v.copy(rect),
    setScissor: (v: THREE.Vector4 | number, y?: number, w?: number, h?: number) => (typeof v === 'number' ? rect.set(v, y!, w!, h!) : rect.copy(v)),
    render(scene: THREE.Scene) {
      if (!scissor) {
        log.plainDraws++;
        return;
      }
      const drawn: string[] = [];
      scene.traverseVisible((o) => {
        if ((o as THREE.Mesh).isMesh) drawn.push(o.name);
      });
      log.scissoredDraws.push(drawn);
    },
  };
  return { gl: gl as unknown as THREE.WebGLRenderer, programs, log, rect: () => rect.clone(), scissor: () => scissor };
}

/** A scene of meshes in four materials, one of them hidden, one off-camera (frustum culled). */
function scene(): { scene: THREE.Scene; meshes: THREE.Mesh[] } {
  const s = new THREE.Scene();
  const geo = new THREE.BoxGeometry();
  const mats = [0, 1, 2, 3].map(() => new THREE.MeshLambertMaterial());
  const meshes: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(geo, mats[i % 4]);
    m.name = `m${i}`;
    meshes.push(m);
    s.add(m);
  }
  meshes[3]!.visible = false;
  meshes[5]!.frustumCulled = true;
  return { scene: s, meshes };
}

const cam = new THREE.PerspectiveCamera();

describe('shader warm-up', () => {
  it('compiles every object once and uses each program once, then is done', () => {
    const f = fakeRenderer();
    const { scene: s } = scene();
    const job = warmScene(f.gl, s, cam, { budgetMs: 1e9 });
    expect(job.done).toBe(false);
    for (let i = 0; i < 20 && !job.done; i++) job.step();
    expect(job.done).toBe(true);
    expect(f.log.compiled).toHaveLength(12);
    for (const p of f.programs.values()) expect(p.uses).toBe(1);
    expect(f.log.scissoredDraws).toHaveLength(0); // no first draws unless asked
    expect(f.log.plainDraws).toBe(0);
  });

  it('with parallel compiling, waits for programs by polling and never blocks on one', () => {
    const f = fakeRenderer({ parallel: true, readyAfterPolls: 3 });
    const job = warmScene(f.gl, scene().scene, cam, { budgetMs: 1e9 });
    job.step();
    for (const p of f.programs.values()) expect(p.uses).toBe(0); // issued, not yet used
    for (let i = 0; i < 10 && !job.done; i++) job.step();
    expect(job.done).toBe(true);
    for (const p of f.programs.values()) expect(p.uses).toBe(1);
  });

  it('first draws: a pixel at a time, a program group per batch, and everything put back', () => {
    const f = fakeRenderer();
    const { scene: s, meshes } = scene();
    const before = f.rect();
    const job = warmScene(f.gl, s, cam, { budgetMs: 1e9, draw: true, drawPerStep: 1, adaptive: false });
    for (let i = 0; i < 50 && !job.done; i++) job.step();
    expect(job.done).toBe(true);
    // One scissored draw per material (program), each showing only that program's visible meshes.
    expect(f.log.scissoredDraws).toHaveLength(4);
    const drawn = f.log.scissoredDraws.flat();
    expect(drawn).not.toContain('m3'); // hidden at the start: not drawn
    expect(new Set(drawn).size).toBe(11);
    for (const batch of f.log.scissoredDraws) {
      const mats = new Set(batch.map((n) => meshes.find((m) => m.name === n)!.material));
      expect(mats.size).toBe(1);
    }
    expect(f.log.plainDraws).toBe(0);
    // Put back: visibility, culling, the scissor test and rectangle.
    expect(meshes.filter((m) => !m.visible).map((m) => m.name)).toEqual(['m3']);
    expect(meshes.every((m) => m.frustumCulled)).toBe(true);
    expect(f.scissor()).toBe(false);
    expect(f.rect().equals(before)).toBe(true);
  });

  it('quick frames draw more programs a step (a fast GPU gets through in a few frames)', () => {
    const f = fakeRenderer();
    const job = warmScene(f.gl, scene().scene, cam, { budgetMs: 1e9, draw: true, drawPerStep: 1 });
    for (let i = 0; i < 50 && !job.done; i++) job.step();
    expect(job.done).toBe(true);
    expect(f.log.scissoredDraws.length).toBeLessThan(4);
    expect(new Set(f.log.scissoredDraws.flat()).size).toBe(11);
  });

  it('an empty scene is done at once', () => {
    const job = warmScene(fakeRenderer().gl, new THREE.Scene(), cam, { draw: true });
    job.step();
    expect(job.done).toBe(true);
  });
});

describe('a stage made behind its card', () => {
  // The natural look: with the photographic one the card first waits for the look's extras (look2.test.ts).
  beforeAll(() => setLookSetting('natural'));
  afterAll(() => setLookSetting(LOOK_DEFAULT));
  /** An App with a renderer that needs one build per world, and a backdrop that is up or not. */
  function fakeApp(mode: App['mode'], backdropUp = true) {
    const f = fakeRenderer();
    const built = new Set<World>();
    const s = scene().scene;
    const calls: string[] = [];
    const app = {
      mode,
      titleView: { backdrop: { active: backdropUp } },
      renderer: {
        renderer: f.gl,
        scene: s,
        camera: cam,
        needsBuild: (w: World) => !built.has(w),
        prepare: (w: World) => {
          calls.push('prepare');
          built.add(w);
        },
      },
    } as unknown as App;
    return { app, f, calls };
  }
  const world = {} as World;

  it('paints the card first, builds the next frame, warms, then draws', () => {
    const { app, f, calls } = fakeApp('menu');
    const prep = new StagePrep();
    expect(prep.frame(app, world)).toBe(false); // the card is painted this frame
    expect(prep.holding).toBe(true);
    expect(calls).toEqual([]);
    expect(prep.frame(app, world)).toBe(false); // built, not drawn
    expect(calls).toEqual(['prepare']);
    let frames = 0;
    while (!prep.frame(app, world) && frames < 100) frames++;
    expect(frames).toBeLessThan(100);
    expect(prep.holding).toBe(false);
    expect(f.log.compiled.length).toBeGreaterThan(0);
    // With the title's backdrop drawn over the canvas each frame, the first draws are warmed too.
    expect(f.log.scissoredDraws.length).toBeGreaterThan(0);
    expect(prep.frame(app, world)).toBe(true); // and from then on drawn every frame
    expect(calls).toEqual(['prepare']);
  });

  it('between stages (no backdrop) warms only the programs, so the last picture stays on the canvas', () => {
    const { app, f } = fakeApp('menu', false);
    const prep = new StagePrep();
    for (let i = 0; i < 100 && !prep.frame(app, world); i++);
    expect(f.log.compiled.length).toBeGreaterThan(0);
    expect(f.log.scissoredDraws).toHaveLength(0);
  });

  it('in play the world is always drawn at once (Begin before the stage is ready)', () => {
    const { app } = fakeApp('menu');
    const prep = new StagePrep();
    prep.frame(app, world);
    prep.frame(app, world);
    (app as { mode: string }).mode = 'playing';
    expect(prep.frame(app, world)).toBe(true);
    expect(prep.holding).toBe(false);
  });
});
