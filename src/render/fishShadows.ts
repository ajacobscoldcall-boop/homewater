/**
 * Fish shadows on the bed (render only; nothing here reads or writes the simulation's state beyond positions the
 * renderer already draws).
 *
 * The photographic look's first test drew real sun shadows from a shadow map and cost too much (docs/look-test.md), so
 * the default had none and fish seemed to float over a painted floor. Here each fish near the camera lays one soft,
 * fish-shaped patch of shade on the drawn bed below it, all in one instanced draw: a quad laid on the bed (tilted to its
 * slope), shaped and softened in its fragment shader, darkest and tightest where the fish lies close to the bed, wider
 * and fainter higher up (its darkness spread over the wider patch), gone a few body lengths up, a little off to the
 * side away from the sun (the refracted ray), fainter under cloud and in dim light, and fogged like the scenery.
 *
 * It is drawn into the scene with the bed (layer 0, before the water surface and every game aid), so in the
 * photographic look the finish grades and absorbs it like the bed it lies on, and the "this is you" ring and the marks,
 * drawn later, are never darkened by it. Tuning in shadowConfig.ts. docs/shadows.md has the costs.
 */
import * as THREE from 'three';
import { FISH_SHADOW } from './shadowConfig';
import type { QualityLevel } from './quality';
import type { StageId } from '../sim/types';
import { forcedFishShadows } from './shadowSwitch';

type Cfg = typeof FISH_SHADOW;

export { FISH_SHADOW };
export { forceFishShadows, readShadowParam } from './shadowSwitch';

/** How many shadows a preset draws in a stage (0: none). */
export function shadowCount(level: QualityLevel, stage: StageId, cfg: Cfg = FISH_SHADOW): number {
  const forced = forcedFishShadows();
  if (forced === false || !cfg.stages.includes(stage)) return 0;
  const n = cfg.count[level];
  return forced === true ? Math.max(n, cfg.count.high) : n;
}

/**
 * Where a shadow falls under water, per unit of height: the sun's ray (dirToSun points at it) bent toward straight down
 * on entering the water, scaled by `slant`. Straight down for a sun at or below the horizon.
 */
export function underwaterSlant(dirToSun: { x: number; y: number; z: number }, cfg: Cfg = FISH_SHADOW): { x: number; z: number } {
  const len = Math.hypot(dirToSun.x, dirToSun.y, dirToSun.z);
  const h = Math.hypot(dirToSun.x, dirToSun.z);
  if (len < 1e-9 || dirToSun.y <= 0 || h < 1e-9) return { x: 0, z: 0 };
  const sinAir = h / len;
  const sinWater = Math.min(0.999, sinAir / cfg.water);
  const tan = sinWater / Math.sqrt(1 - sinWater * sinWater);
  const k = (tan * cfg.slant) / h;
  return { x: -dirToSun.x * k, z: -dirToSun.z * k };
}

export interface ShadowShape {
  /** Along the fish and across it (world units, the whole patch including its soft edge). */
  length: number;
  width: number;
  /** Darkness at its middle, 0..1. */
  alpha: number;
  /** 0 a crisp outline, 1 all soft falloff. */
  soft: number;
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * One fish's shadow: `outlineLength`/`outlineWidth` its outline seen from above, `bodyLength` its length (heights are
 * counted in it), `height` the gap from its lowest point to the bed, `light` the light's share (0 dark, 1 full sun).
 * null when it would not show (too high, or too faint).
 */
export function shadowShape(outlineLength: number, outlineWidth: number, bodyLength: number, height: number, light: number, cfg: Cfg = FISH_SHADOW): ShadowShape | null {
  if (!(bodyLength > 1e-6) || !(outlineLength > 0) || !(outlineWidth > 0)) return null;
  const hRel = Math.max(0, height) / bodyLength;
  if (hRel >= cfg.maxHeight) return null;
  const grow = cfg.penumbra * hRel * bodyLength;
  const l0 = outlineLength * cfg.lengthScale;
  const w0 = outlineWidth * cfg.widthScale;
  const length = l0 + grow;
  const width = w0 + grow;
  // The same shade spread over the wider patch.
  const spread = ((l0 * w0) / (length * width)) ** cfg.spreadKeep;
  const fade = 1 - smooth(cfg.fadeFrom * cfg.maxHeight, cfg.maxHeight, hRel);
  // Coming in as the light rises past minLight, not switched on at it (review 19).
  const alpha = cfg.opacity * spread * fade * Math.max(0, Math.min(1, light)) * smooth(cfg.minLight, cfg.minLight + cfg.lightFade, light);
  if (alpha < cfg.minAlpha) return null;
  return { length, width, alpha, soft: Math.min(1, cfg.softAtBed + cfg.softPerLength * hRel) };
}

/** A fish this frame, before its bed is looked up: everything read from its drawn matrix. */
interface Caster {
  x: number;
  y: number;
  z: number;
  /** Its heading on the bed (unit), its outline from above, its length, its lowest point, its distance² to the camera. */
  fx: number;
  fz: number;
  len: number;
  wid: number;
  size: number;
  bottom: number;
  d2: number;
  first: boolean;
}

const box = new THREE.Box3();
const m4 = new THREE.Matrix4();
const e = new Float32Array(16);

/** The geometry's bounds in its own frame (cached): the fish is along x, its back toward +y. */
function boundsOf(geo: THREE.BufferGeometry): THREE.Box3 {
  const b = geo.userData.shadowBox as THREE.Box3 | undefined;
  if (b) return b;
  geo.computeBoundingBox();
  const c = (geo.boundingBox ?? box.makeEmpty()).clone();
  geo.userData.shadowBox = c;
  return c;
}

/** The quad the shadows are laid on: a unit square in the bed's plane, its front (the fish's head) toward +x. */
function quad(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5], 3));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  return g;
}

export function shadowMaterial(cfg: Cfg = FISH_SHADOW): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTint: { value: new THREE.Color(cfg.tint) }, uGain: { value: 1 } }]),
    transparent: true,
    depthWrite: false,
    fog: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    vertexShader: /* glsl */ `
      attribute vec2 aShade;
      varying vec2 vP;
      varying vec2 vShade;
      #ifdef USE_FOG
        #ifdef FOG_EXP2
          uniform float fogDensity;
        #else
          uniform float fogNear;
          uniform float fogFar;
        #endif
      #endif
      void main() {
        vP = position.xz * 2.0;
        vec4 mvPosition = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        // Fogged per corner (a patch is small against the fog's reach): the shade fades as the bed does.
        float seen = 1.0;
        #ifdef USE_FOG
          float d = -mvPosition.z;
          #ifdef FOG_EXP2
            seen = exp(-fogDensity * fogDensity * d * d);
          #else
            seen = 1.0 - smoothstep(fogNear, fogFar, d);
          #endif
        #endif
        vShade = vec2(aShade.x * seen, aShade.y);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTint;
      uniform float uGain;
      varying vec2 vP;
      varying vec2 vShade;
      void main() {
        float soft = vShade.y;
        // A fish seen from above: widest a little ahead of the middle, narrowing to the tail; rounder as it softens.
        float x = vP.x;
        float t = clamp((x - 0.18) / 1.18, -1.0, 1.0);
        float k = 1.0 - t * t;
        float w = mix(0.36 + 0.64 * k * k, 1.0, soft * soft);
        float y = vP.y / w;
        float r2 = x * x + y * y;
        // Outside the outline: nothing to blend (most of a quad's corners).
        if (r2 >= 1.0) discard;
        float a = 1.0 - smoothstep(mix(0.55, 0.0, soft), 1.0, sqrt(r2));
        gl_FragColor = vec4(uTint, min(1.0, a * vShade.x * uGain));
      }
    `,
  });
}

export interface ShadowFrame {
  /** At most this many (the first-added fish first, then the nearest to the camera). */
  max: number;
  /** The drawn bed's top at (x, z). */
  bed: (x: number, z: number) => number;
  /** Darkness against the natural look's (FISH_SHADOW.photographic in the photographic look). */
  gain?: number;
  /** The light's share now (0..1): the water's light times the sun's share under cloud. */
  light: number;
  /** Where the shadow falls per unit of height (underwaterSlant). */
  slant: { x: number; z: number };
  camera: THREE.Camera;
  fogDensity: number;
}

export class FishShadows {
  readonly mesh: THREE.InstancedMesh;
  private readonly shade: THREE.InstancedBufferAttribute;
  private readonly pool: Caster[] = [];
  private used = 0;
  private readonly order: Caster[] = [];
  private camX = 0;
  private camY = 0;
  private camZ = 0;

  constructor(readonly capacity = FISH_SHADOW.count.high, cfg: Cfg = FISH_SHADOW) {
    const geo = quad();
    this.shade = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2);
    this.shade.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aShade', this.shade);
    this.mesh = new THREE.InstancedMesh(geo, shadowMaterial(cfg), capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    // Before every other see-through thing (plankton, rings on the bed, the surface): only the opaque scene is under it.
    this.mesh.renderOrder = -1;
    this.mesh.name = 'fishShadows';
  }

  /** Start a frame: no casters yet. */
  begin(camera: THREE.Camera): void {
    this.used = 0;
    this.camX = camera.position.x;
    this.camY = camera.position.y;
    this.camZ = camera.position.z;
  }

  private next(): Caster {
    let c = this.pool[this.used];
    if (!c) {
      c = { x: 0, y: 0, z: 0, fx: 1, fz: 0, len: 0, wid: 0, size: 0, bottom: 0, d2: 0, first: false };
      this.pool.push(c);
    }
    this.used++;
    return c;
  }

  /** A fish from its world matrix elements (column-major) and its geometry's bounds. */
  private addMatrix(el: ArrayLike<number>, b: THREE.Box3, first: boolean): void {
    const L = b.max.x - b.min.x;
    const H = b.max.y - b.min.y;
    const W = b.max.z - b.min.z;
    if (!(L > 0)) return;
    // The fish's own axes in the world (scaled): along, up its back, across.
    const ax = el[0]!, ay = el[1]!, az = el[2]!;
    const bx = el[4]!, by = el[5]!, bz = el[6]!;
    const cx_ = el[8]!, cy_ = el[9]!, cz_ = el[10]!;
    const size = L * Math.hypot(ax, ay, az);
    if (!(size > 1e-5)) return;
    const mx = (b.min.x + b.max.x) / 2;
    const my = (b.min.y + b.max.y) / 2;
    const mz = (b.min.z + b.max.z) / 2;
    const x = el[12]! + ax * mx + bx * my + cx_ * mz;
    const y = el[13]! + ay * mx + by * my + cy_ * mz;
    const z = el[14]! + az * mx + bz * my + cz_ * mz;
    const along = Math.hypot(ax, az);
    const c = this.next();
    c.x = x;
    c.y = y;
    c.z = z;
    c.fx = along > 1e-9 ? ax / along : 1;
    c.fz = along > 1e-9 ? az / along : 0;
    c.len = Math.max(L * along, 0.25 * size);
    // Seen from above, a fish rolled onto its side shows its depth, not its width.
    c.wid = Math.hypot(W * Math.hypot(cx_, cz_), H * Math.hypot(bx, bz));
    c.size = size;
    c.bottom = y - 0.5 * (L * Math.abs(ay) + H * Math.abs(by) + W * Math.abs(cy_));
    c.d2 = (x - this.camX) ** 2 + (y - this.camY) ** 2 + (z - this.camZ) ** 2;
    c.first = first;
  }

  /** A drawn fish mesh (its matrixWorld current). `first`: always among those drawn (the player's own). */
  addMesh(mesh: THREE.Mesh, first = false): void {
    this.addMatrix(mesh.matrixWorld.elements, boundsOf(mesh.geometry), first);
  }

  /** Every drawn instance of an instanced fish kind. */
  addInstances(mesh: THREE.InstancedMesh): void {
    const n = mesh.count;
    if (n <= 0) return;
    const b = boundsOf(mesh.geometry);
    const arr = mesh.instanceMatrix.array;
    const world = mesh.matrixWorld;
    const plain = isIdentity(world);
    for (let i = 0; i < n; i++) {
      if (plain) {
        for (let k = 0; k < 16; k++) e[k] = arr[i * 16 + k]!;
      } else {
        m4.fromArray(arr, i * 16).premultiply(world);
        for (let k = 0; k < 16; k++) e[k] = m4.elements[k]!;
      }
      this.addMatrix(e, b, false);
    }
  }

  /** Lay the shadows of the nearest casters on the bed. With max 0, draws none. */
  end(f: ShadowFrame, cfg: Cfg = FISH_SHADOW): void {
    const mesh = this.mesh;
    const max = Math.min(f.max, this.capacity);
    if (max <= 0 || this.used === 0 || f.light < cfg.minLight) {
      mesh.count = 0;
      return;
    }
    const order = this.order;
    order.length = 0;
    // Beyond the fog the bed is fog: no shadow there.
    const far = f.fogDensity > 0 ? cfg.fogCut / f.fogDensity : Infinity;
    const far2 = far * far;
    for (let i = 0; i < this.used; i++) {
      const c = this.pool[i]!;
      if (c.first || c.d2 < far2) order.push(c);
    }
    order.sort((a, b) => (a.first !== b.first ? (a.first ? -1 : 1) : a.d2 - b.d2));
    const el = mesh.instanceMatrix.array as Float32Array;
    const sh = this.shade.array as Float32Array;
    let n = 0;
    for (const c of order) {
      if (n >= max) break;
      const under = f.bed(c.x, c.z);
      const height = c.bottom - under;
      // Under the bed (an alevin in the gravel) or its centre high above: skip before the further look-ups.
      if (height < -0.5 * c.size || height > cfg.maxHeight * c.size) continue;
      const s = shadowShape(c.len, c.wid, c.size, height, f.light, cfg);
      if (!s) continue;
      // Off to the side away from the sun, by the height of the fish's middle above the bed.
      const up = Math.max(0, c.y - under);
      const px = c.x + f.slant.x * up;
      const pz = c.z + f.slant.z * up;
      // Never above the fish's own lowest point (a fish lying among the stones is not cut through by its shade).
      const y0 = Math.min(px === c.x && pz === c.z ? under : f.bed(px, pz), c.bottom - cfg.belowFish * c.size);
      // The bed's slope there, for laying the patch on it.
      const d = Math.max(1e-3, cfg.slopeStep * c.size);
      const gx = (f.bed(px + d, pz) - y0) / d;
      const gz = (f.bed(px, pz + d) - y0) / d;
      let nx = -gx;
      let ny = 1;
      let nz = -gz;
      const tilt = Math.atan(Math.hypot(gx, gz));
      if (tilt > cfg.maxTilt) {
        const k = Math.tan(cfg.maxTilt) / Math.hypot(gx, gz);
        nx *= k;
        nz *= k;
      }
      const nl = Math.hypot(nx, ny, nz);
      nx /= nl;
      ny /= nl;
      nz /= nl;
      // The heading laid in the bed's plane, and across it.
      const dot = c.fx * nx + c.fz * nz;
      let ux = c.fx - nx * dot;
      let uy = -ny * dot;
      let uz = c.fz - nz * dot;
      const ul = Math.hypot(ux, uy, uz) || 1;
      ux /= ul;
      uy /= ul;
      uz /= ul;
      // across = along × normal
      const sx = uy * nz - uz * ny;
      const sy = uz * nx - ux * nz;
      const sz = ux * ny - uy * nx;
      const lift = Math.max(0, Math.min(cfg.lift * c.size, c.bottom - cfg.belowFish * c.size - y0));
      const o = n * 16;
      el[o] = ux * s.length;
      el[o + 1] = uy * s.length;
      el[o + 2] = uz * s.length;
      el[o + 3] = 0;
      el[o + 4] = nx;
      el[o + 5] = ny;
      el[o + 6] = nz;
      el[o + 7] = 0;
      el[o + 8] = sx * s.width;
      el[o + 9] = sy * s.width;
      el[o + 10] = sz * s.width;
      el[o + 11] = 0;
      el[o + 12] = px + nx * lift;
      el[o + 13] = y0 + ny * lift;
      el[o + 14] = pz + nz * lift;
      el[o + 15] = 1;
      sh[n * 2] = s.alpha;
      sh[n * 2 + 1] = s.soft;
      n++;
    }
    mesh.count = n;
    (mesh.material as THREE.ShaderMaterial).uniforms.uGain!.value = f.gain ?? 1;
    mesh.instanceMatrix.needsUpdate = true;
    this.shade.needsUpdate = true;
  }

  /**
   * The whole frame for the Renderer: the player's fish first, then the drawn fish of the kinds that cast one (objects
   * by `userData.entityKind`, instanced kinds by name), laid with the frame's light (the water's light, and the sun's
   * share under cloud) and the sun's direction.
   */
  lay(o: {
    level: QualityLevel;
    stage: StageId;
    real: boolean;
    shadowMap: boolean;
    player: THREE.Mesh | null;
    objects: Iterable<THREE.Object3D>;
    instanced: (kind: string) => THREE.InstancedMesh | undefined;
    bed: (x: number, z: number) => number;
    water: number;
    sun: number;
    sunDir: { x: number; y: number; z: number };
    camera: THREE.Camera;
    fogDensity: number;
  }, cfg: Cfg = FISH_SHADOW): void {
    const max = o.shadowMap ? 0 : shadowCount(o.level, o.stage, cfg);
    if (max <= 0) {
      this.clear();
      return;
    }
    this.begin(o.camera);
    if (o.player) {
      o.player.updateMatrixWorld();
      this.addMesh(o.player, true);
    }
    for (const obj of o.objects) {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !obj.visible || !cfg.objectKinds.includes(obj.userData.entityKind as string)) continue;
      obj.updateMatrixWorld();
      this.addMesh(mesh);
    }
    for (const kind of cfg.instancedKinds) {
      const inst = o.instanced(kind);
      if (inst?.visible) this.addInstances(inst);
    }
    this.end(
      {
        max,
        bed: o.bed,
        light: Math.min(1, o.water) * (cfg.overcastShade + (1 - cfg.overcastShade) * o.sun),
        slant: underwaterSlant(o.sunDir, cfg),
        camera: o.camera,
        fogDensity: o.fogDensity,
        gain: o.real ? cfg.photographic : 1,
      },
      cfg,
    );
  }

  /** None this frame (a stage without a bed, or switched off). */
  clear(): void {
    this.used = 0;
    this.mesh.count = 0;
  }
}

function isIdentity(m: THREE.Matrix4): boolean {
  const a = m.elements;
  return a[0] === 1 && a[5] === 1 && a[10] === 1 && a[15] === 1 && a[12] === 0 && a[13] === 0 && a[14] === 0 && a[1] === 0 && a[2] === 0 && a[4] === 0 && a[6] === 0 && a[8] === 0 && a[9] === 0;
}
