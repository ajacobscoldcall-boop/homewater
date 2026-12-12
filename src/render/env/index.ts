/**
 * Procedural places, one builder per arena. The renderer calls
 * buildEnvironment() when a stage starts and update() every frame; nothing
 * here writes to the simulation. Gameplay geometry (floors, walls, weed and
 * cover positions, gravel patches, hiding spots) is read from the sim so what
 * the player sees matches what the fish collides with.
 */
import * as THREE from 'three';
import type { EntityKind } from '../../sim/types';
import type { World } from '../../sim/world';
import { buildCoast } from './coast';
import { buildDryCreek } from './dryCreek';
import { buildGrounds } from './grounds';
import { FogCull, type Detail } from './kit';
import { buildLake } from './lake';
import { buildOcean } from './ocean';
import { buildRedd } from './redd';
import { buildRiver } from './river';

export type { Detail } from './kit';
export { buildGravelPatch } from './gravel';

export interface EnvScene {
  readonly group: THREE.Group;
  /** Entity kinds this scene draws itself; the renderer skips them. */
  readonly handles: ReadonlySet<EntityKind>;
  /** Where an animal standing at (x, z) has its feet: banks included. */
  ground(x: number, z: number): number;
  update(w: World, dt: number, camera: THREE.Camera): void;
}

export interface EnvOptions {
  /** 0 = low, 1 = medium, 2 = high. */
  detail: Detail;
  /** The scene fog, whose colour changes with depth and light. */
  fog: THREE.FogExp2;
}

/** What each arena builder fills in. */
export interface EnvParts {
  group: THREE.Group;
  handles?: EntityKind[];
  ground?: (x: number, z: number) => number;
  update?: (w: World, dt: number, camera: THREE.Camera) => void;
  /** How dark the water gets looking straight down, as a share of the fog colour. */
  down?: number;
}

export function buildEnvironment(w: World, opts: EnvOptions): EnvScene {
  const kind = w.arena.kind;
  let parts: EnvParts;
  switch (kind) {
    case 'gravel':
      parts = buildRedd(w, opts.detail);
      break;
    case 'lake':
      parts = buildLake(w, opts.detail);
      break;
    case 'river':
      parts = buildRiver(w, opts.detail);
      break;
    case 'ocean':
      parts = buildOcean(w, opts.detail, opts.fog);
      break;
    case 'bayCreek':
      parts = buildCoast(w, opts.detail);
      break;
    case 'dryCreek':
      parts = buildDryCreek(w, opts.detail);
      break;
    default:
      parts = buildGrounds(w, opts.detail);
  }
  const group = parts.group;
  group.name = `env-${kind}`;
  const dome = kind === 'gravel' ? null : depthDome(opts.fog, parts.down ?? 0.6);
  if (dome) group.add(dome);
  // Everything that can be lost in the fog is skipped when it is.
  const cull = new FogCull();
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (o === group || !mesh.isMesh || !o.frustumCulled || o === dome) return;
    mesh.geometry.computeBoundingSphere();
    cull.add(o);
  });
  const floor = (x: number, z: number) => w.arena.floor(x, z);
  return {
    group,
    handles: new Set(parts.handles ?? []),
    ground: parts.ground ?? floor,
    update(world, dt, camera) {
      if (dome) dome.position.copy(camera.position);
      cull.update(camera, opts.fog.density);
      parts.update?.(world, dt, camera);
    },
  };
}

/**
 * Whether the dome may be drawn last behind a polygon offset (see depthDome). It relies on fragment depth being clamped
 * to [0, 1] after the offset, which the GLES spec requires and which Direct3D (Windows' ANGLE) and software GL were
 * seen or are specified to do; on other back ends (ANGLE's Metal on Apple silicon stores depth as 32-bit float; native
 * Android drivers) it was not checked, and a driver that did not clamp would leave open water a flat fog colour
 * (review 12). There the dome keeps its old way: first, with the depth test off. Tests set it with setLateDome.
 */
let lateDome: boolean | null = null;
export function setLateDome(on: boolean | null): void {
  lateDome = on;
}
function useLateDome(): boolean {
  if (lateDome !== null) return lateDome;
  lateDome = false;
  try {
    if (typeof document === 'undefined') return lateDome;
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return lateDome;
    let name = String(gl.getParameter(gl.RENDERER));
    if (/^webkit webgl$|^mozilla$/i.test(name)) {
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      if (info) name = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    lateDome = /direct3d|d3d1[01]|swiftshader|llvmpipe|softpipe/i.test(name) && !/metal|apple/i.test(name);
  } catch {
    lateDome = false;
  }
  return lateDome;
}

/** The dome's place in the solid things' draw order: last (see depthDome). */
export const DOME_ORDER = 1000;
/** Its polygon offset in depth units: well past the far end of the depth range for 16- and 24-bit and float buffers. */
export const DOME_OFFSET = 1e7;

/**
 * The water around the camera: brighter toward the surface, darker below, the
 * fog colour at the horizon so distant scenery fades into it seamlessly.
 *
 * Drawn last among the solid things with the depth test on, pushed to the far end of the depth range by a polygon
 * offset (depth values are clamped to [0, 1] after the offset), so it is shaded only where nothing solid was drawn
 * (after the third weekend, docs/performance.md). Drawn first with the depth test off, as it was, it shaded every pixel
 * it covered and the scenery then drew over most of them: 1-3 ms a frame on the Low preset under software GL. The
 * picture is the same: it writes no depth either way, every solid material writes depth, the see-through ones (the
 * surface, nets, shafts, particles) are drawn after it as before, and the sphere is still clipped at the far plane
 * where it was (Low and Medium pull the far plane in to where the fog is opaque, often inside the sphere: there the
 * clear colour shows, as before; moving the sphere to the far plane in the vertex shader instead would lose that).
 */
function depthDome(fog: THREE.FogExp2, down: number): THREE.Mesh {
  const late = useLateDome();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    // Late: pushed back to the far end of the depth range (clamped there), so with the depth test on it draws only where
    // nothing solid was drawn; its own place still clips it at the far plane as before. Otherwise as it always was.
    ...(late ? { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: DOME_OFFSET } : { depthTest: false }),
    uniforms: { uFog: { value: fog.color }, uDown: { value: down }, uUp: { value: 1.35 } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uFog; uniform float uDown; uniform float uUp;
      varying vec3 vDir;
      void main() {
        float y = normalize(vDir).y;
        float k = y < 0.0 ? mix(1.0, uDown, smoothstep(0.0, 0.85, -y)) : mix(1.0, uUp, smoothstep(0.05, 0.9, y));
        gl_FragColor = vec4(uFog * k, 1.0);
        // Match the fog on lit materials, which are converted to the output colour space.
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(60, 24, 16), mat);
  // After every other solid thing (they all write depth), before the see-through ones (a separate, later list).
  dome.renderOrder = late ? DOME_ORDER : -100;
  dome.frustumCulled = false;
  dome.name = 'depthDome';
  return dome;
}
