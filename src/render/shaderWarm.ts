/**
 * Shader warm-up: get a scene's shaders ready a few at a time, frame by frame, before it is first drawn, so the
 * page keeps painting and answering meanwhile (docs/performance.md, "Load").
 *
 * Drawing a new scene for the first time compiles every shader program it needs inside that one frame, and the
 * graphics driver finishes its own work on each program the first time it draws with it. On a laptop with
 * Windows' shader compiler, or in software GL, that is one frozen frame of seconds: nothing on the page paints
 * and a click waits. Here the work is spread out instead (`step`, called once a frame):
 *
 *  1. programs: each object's materials are compiled (three.js `compile`) and linked, for about `budgetMs` a
 *     frame. Where the browser has KHR_parallel_shader_compile they compile off the main thread and are only
 *     polled; without it each one is waited for in its own slice.
 *  2. first draws (when `draw` is set): the scene is drawn into one pixel of the canvas with only the objects of
 *     a couple of programs showing, a few programs a frame, so the driver's own first-draw work is spread out
 *     too. This clears what the canvas shows (a canvas that is drawn on starts the frame empty), so it is used
 *     only where nothing else is on screen yet or another picture is drawn over it in the same frame.
 *
 * Render only: it reads the scene and the renderer's program cache and changes no material; visibility and
 * culling flags it touches are put back within the step.
 */
import { Vector4, type Material, type Object3D, type Camera, type Scene, type WebGLRenderer } from 'three';

/** A program as three.js keeps it (WebGLProgram): `getUniforms` waits for the link the first time. */
interface ProgramLike {
  isReady(): boolean;
  getUniforms(): unknown;
}

export interface WarmJob {
  /** The scene's programs are compiled and linked (and, with `draw`, each has been drawn with once). */
  readonly done: boolean;
  /** Do the next slice of the work. Call once a frame. */
  step(): void;
}

export interface WarmOptions {
  /** How long a step may go on compiling once it has compiled one object (ms). */
  budgetMs?: number;
  /** Also draw with each program once, into one pixel (see above). */
  draw?: boolean;
  /**
   * Programs given their first draw in the first step. The number doubles while frames stay quick (a fast GPU
   * gets through in a few frames) and halves when a frame takes long (software GL, a slow driver).
   */
  drawPerStep?: number;
  /** Let `drawPerStep` follow the frame time (default); off keeps it fixed (tests). */
  adaptive?: boolean;
}

/** A frame shorter than this lets the next step draw with twice as many programs; longer than SLOW halves it. */
const FAST_FRAME_MS = 100;
const SLOW_FRAME_MS = 400;
const MAX_PER_STEP = 64;

type Drawable = Object3D & { material: Material | Material[] };

/** Objects that draw (three.js's own test in `compile`). */
function drawable(o: Object3D): o is Drawable {
  const any = o as Object3D & { isMesh?: boolean; isPoints?: boolean; isLine?: boolean; isSprite?: boolean; material?: unknown };
  return !!any.material && !!(any.isMesh || any.isPoints || any.isLine || any.isSprite);
}

/**
 * Start warming `scene`'s shaders for `camera`. Nothing happens until `step`; the scene's lights and fog must be
 * set, and its objects in place (their visibility at the start decides which get a first draw).
 */
export function warmScene(gl: WebGLRenderer, scene: Scene, camera: Camera, opts: WarmOptions = {}): WarmJob {
  const budgetMs = opts.budgetMs ?? 12;
  let drawPerStep = opts.drawPerStep ?? 2;
  let lastStep = 0;
  const objects: Drawable[] = [];
  scene.traverse((o) => {
    if (drawable(o)) objects.push(o);
  });
  const parallel = gl.extensions.has('KHR_parallel_shader_compile');
  const pending = new Set<ProgramLike>();
  const seen = new Set<ProgramLike>();
  let next = 0;
  /** Phase 2: the objects that showed at the start, grouped by their program, in the order first met. */
  let groups: Drawable[][] | null = opts.draw ? null : [];
  let nextGroup = 0;
  let done = false;
  const programOf = (m: Material): ProgramLike | undefined => (gl.properties.get(m) as { currentProgram?: ProgramLike }).currentProgram;
  const firstMaterial = (o: Drawable): Material | undefined => (Array.isArray(o.material) ? o.material[0] : o.material);
  const shows = (o: Object3D): boolean => {
    for (let p: Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  };

  function compileSome(): void {
    const t0 = performance.now();
    while (next < objects.length) {
      const o = objects[next++]!;
      // compile() with the scene as its target: the scene's lights and fog, only this object's materials.
      for (const m of gl.compile(o, camera, scene)) {
        const p = programOf(m);
        if (!p || seen.has(p)) continue;
        seen.add(p);
        if (parallel) pending.add(p);
        else p.getUniforms(); // waits for this program to link, and reads its uniforms (its first use)
      }
      if (performance.now() - t0 > budgetMs) break;
    }
    // Off the main thread: poll, and use each program once it says it is ready (no wait then).
    for (const p of pending) {
      if (p.isReady()) {
        p.getUniforms();
        pending.delete(p);
      }
    }
  }

  function group(): Drawable[][] {
    const byProgram = new Map<unknown, Drawable[]>();
    for (const o of objects) {
      if (!shows(o)) continue;
      const m = firstMaterial(o);
      const key = m ? (programOf(m) ?? m) : o;
      const list = byProgram.get(key);
      if (list) list.push(o);
      else byProgram.set(key, [o]);
    }
    return [...byProgram.values()];
  }

  /** Draw the scene into one pixel with only the next groups' objects showing (and not culled). */
  function drawSome(gs: Drawable[][]): void {
    const batch = gs.slice(nextGroup, nextGroup + drawPerStep).flat();
    nextGroup += drawPerStep;
    if (!batch.length) return;
    const inBatch = new Set<Object3D>(batch);
    const hidden: Drawable[] = [];
    const culled: Drawable[] = [];
    for (const o of objects) {
      if (inBatch.has(o)) {
        if (o.frustumCulled) {
          o.frustumCulled = false;
          culled.push(o);
        }
      } else if (o.visible) {
        o.visible = false;
        hidden.push(o);
      }
    }
    const scissor = gl.getScissorTest();
    const rect = gl.getScissor(new Vector4());
    try {
      gl.setScissorTest(true);
      gl.setScissor(0, 0, 1, 1);
      gl.render(scene, camera);
    } finally {
      gl.setScissor(rect);
      gl.setScissorTest(scissor);
      for (const o of hidden) o.visible = true;
      for (const o of culled) o.frustumCulled = true;
    }
  }

  return {
    get done() {
      return done;
    },
    step() {
      if (done) return;
      if (next < objects.length || pending.size) {
        compileSome();
        return;
      }
      groups ??= group();
      // The time since the last step is the last frame's length, the driver's work for the last batch included.
      const now = performance.now();
      if (lastStep && opts.adaptive !== false) {
        const frame = now - lastStep;
        if (frame < FAST_FRAME_MS) drawPerStep = Math.min(MAX_PER_STEP, drawPerStep * 2);
        else if (frame > SLOW_FRAME_MS) drawPerStep = Math.max(1, drawPerStep >> 1);
      }
      lastStep = now;
      if (nextGroup < groups.length) drawSome(groups);
      done = nextGroup >= groups.length;
    },
  };
}
