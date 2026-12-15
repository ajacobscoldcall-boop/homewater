/**
 * Scanned surfaces for the photoreal look test (render only; look.ts decides when they apply). A scenery material
 * with a `surface` (env/kit.ts, envMaterial) becomes physically based and samples its scan by world position from
 * three sides (triplanar), so the procedural terrain, rocks and roots need no UVs. Colour: the art's own colour with
 * the scan's detail, its hue moved toward the scan's by `own`; normal: the scan's normal map, whiteout-blended onto
 * the geometry's; roughness: the scan's. The bed blends river gravel into the muddy bank by height and steepness and
 * looks the gravel up a second time at a large scale, which breaks the tiling up close and takes over in the distance.
 * Textures are fetched only when a material asks for one, so with the look off nothing is loaded.
 */
import * as THREE from 'three';
import type { ArenaKind } from '../../sim/stages';
import { LOOK_TUNE } from './look';
import { BEDS, FINISH_DEFAULT, PLACE_SURFACES, SURFACE_ANISOTROPY, SURFACE_USE, SURFACES, type BedBlend, type BedName, type SurfaceName, type SurfaceUse } from './lookConfig';

/** The caustics' boost in the real look, shared by every scanned material (the Renderer sets it per place). */
export const realCaustics = { value: FINISH_DEFAULT.caustics };
/** Matte scenery's ambient in the real look: 1 / the share of the hemisphere light kept (the Renderer sets it). */
export const realAmbient = { value: 1 };
/** Beyond this distance a stone or log takes one projection of its scan (shared; set per place). */
export const realFar = { value: PLACE_SURFACES.spawnBed.far };

let place: ArenaKind = 'spawnBed';

/** The place whose scenery is being built (the Renderer sets it before each stage's builder runs). */
export function setSurfacePlace(kind: ArenaKind): void {
  place = kind;
  realFar.value = PLACE_SURFACES[kind].far;
}

/** The place being built (look/extras.ts). */
export const surfacePlace = (): ArenaKind => place;

/** A surface's use in the place being built: the defaults, the place's, then a bed's or the caller's. */
export function surfaceUse(name: SurfaceName, over: Partial<SurfaceUse> = {}): SurfaceUse {
  return { ...SURFACE_USE[name], ...(PLACE_SURFACES[place].use?.[name] ?? {}), ...over };
}

/** What a scenery material asks for: one scan, or a named bed (a terrain that turns from channel to bank). */
export type SurfaceAsk = SurfaceName | { bed: BedName };

interface SurfaceMaps {
  /**
   * One uniform per file, shared by every material that samples it (review 10): it holds a stand-in until the scan
   * has arrived and the scan after, so a load reaches every material at once.
   */
  col: THREE.IUniform<THREE.Texture>;
  nrm: THREE.IUniform<THREE.Texture>;
}

const cache = new Map<SurfaceName, SurfaceMaps>();
let anisotropy = 4;

/** The Renderer passes the GPU's limit once. */
export function setSurfaceAnisotropy(n: number): void {
  anisotropy = Math.max(1, n);
}

/** The filtering the scans take now: the config's, within the GPU's limit (LOOK_TUNE.aniso for measuring). */
const wantAnisotropy = (): number => Math.max(1, Math.min(anisotropy, Number(LOOK_TUNE.aniso ?? SURFACE_ANISOTROPY)));

/** Files are served from public/textures (relative, so the build works under any base path). */
export const textureUrl = (file: string): string => `./textures/${file}`;

/** The stand-in normal map's roughness (its blue channel), as the shader reads far bed without its detail. */
const STAND_IN_ROUGH = 0.85;

/**
 * A one-texel stand-in for a scan that has not arrived (a slow connection, or none: review 10). Before, the sampler
 * read an empty texture, black, so the whole bed and every scanned stone drew black until the files came, and for good
 * if they never did. The stand-in is the scan's mean colour (linear, as the shader divides by it: the art's own colour
 * shows) and a flat normal, so the place draws as the natural look's colours until the detail arrives. Float data,
 * read nearest (a float texture needs no extension then).
 */
function standIn(data: readonly [number, number, number, number]): THREE.DataTexture {
  const t = new THREE.DataTexture(new Float32Array(data), 1, 1, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  t.userData.shared = true;
  t.userData.standIn = true;
  return t;
}

/** Loaded once per session and kept (a stage change reuses them; they are never disposed with a stage). */
export function surfaceMaps(name: SurfaceName): SurfaceMaps {
  let m = cache.get(name);
  if (m) {
    const a = wantAnisotropy();
    for (const u of [m.col, m.nrm]) {
      const t = u.value;
      if (t.userData.standIn || t.anisotropy === a) continue;
      t.anisotropy = a;
      t.needsUpdate = true;
    }
    return m;
  }
  const mean = SURFACES[name].mean;
  const col: THREE.IUniform<THREE.Texture> = { value: standIn([mean[0], mean[1], mean[2], 1]) };
  const nrm: THREE.IUniform<THREE.Texture> = { value: standIn([0.5, 0.5, STAND_IN_ROUGH, 1]) };
  // Without a page (unit tests building scenery in Node) there is nothing to fetch: the stand-ins stay.
  if (typeof document !== 'undefined') {
    const loader = new THREE.TextureLoader();
    const load = (u: THREE.IUniform<THREE.Texture>, file: string, srgb: boolean) =>
      loader.load(textureUrl(file), (t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.anisotropy = wantAnisotropy();
        t.userData.shared = true;
        u.value = t;
      });
    load(col, `${name}_col.jpg`, true);
    load(nrm, `${name}_nrm.jpg`, false);
  }
  m = { col, nrm };
  cache.set(name, m);
  return m;
}

/** How many surfaces have been fetched this session (tests: none with the look off). */
export const surfacesLoaded = (): number => cache.size;

/** x: 1 / tile, y: own colour share, z: normal strength, w: roughness scale. */
const useVec = (u: SurfaceUse): THREE.Vector4 => new THREE.Vector4(1 / u.tile, u.own, u.bump, u.rough);

const slot = (k: 'A' | 'B' | 'C', name: SurfaceName, use: SurfaceUse): Record<string, THREE.IUniform> => {
  const m = surfaceMaps(name);
  return {
    [`tCol${k}`]: m.col,
    [`tNrm${k}`]: m.nrm,
    [`uUse${k}`]: { value: useVec(use) },
    [`uMean${k}`]: { value: new THREE.Vector4(...SURFACES[name].mean, use.sat ?? 1) },
  };
};

/** The bed named, with its surfaces' uses. */
export const bedOf = (ask: SurfaceAsk): BedBlend | null => (typeof ask === 'string' ? null : BEDS[ask.bed]);

/** Uniforms for one surface, or for a bed (its channel, bank and, along the stage, a third surface). */
export function surfaceUniforms(ask: SurfaceAsk, use: Partial<SurfaceUse> = {}): Record<string, THREE.IUniform> {
  const bed = bedOf(ask);
  if (!bed) return slot('A', ask as SurfaceName, surfaceUse(ask as SurfaceName, use));
  const u = {
    ...slot('A', bed.a, surfaceUse(bed.a, bed.use?.[bed.a])),
    ...slot('B', bed.b, surfaceUse(bed.b, bed.use?.[bed.b])),
    uBed: { value: new THREE.Vector4(bed.from, bed.to, bed.steepFrom, bed.steepTo) },
    uMacro: { value: new THREE.Vector4(bed.macro, bed.macroNear, bed.macroFar, bed.macroShare) },
  };
  if (bed.c && bed.zone) Object.assign(u, slot('C', bed.c, surfaceUse(bed.c, bed.use?.[bed.c])), { uZone: { value: new THREE.Vector2(bed.zone[0], bed.zone[1]) } });
  return u;
}

/** Vertex: the world normal (instancing included). After `#include <project_vertex>`. */
export const REAL_VERTEX_PARS = /* glsl */ `
#ifdef HW_REAL
varying vec3 vHwN;
#endif`;
export const REAL_VERTEX = /* glsl */ `
#ifdef HW_REAL
vHwN = inverseTransformDirection(transformedNormal, viewMatrix);
#endif`;

/** Fragment declarations and the triplanar look-up. */
export const REAL_FRAGMENT_PARS = /* glsl */ `
#ifdef HW_REAL
varying vec3 vHwN;
uniform sampler2D tColA; uniform sampler2D tNrmA; uniform vec4 uUseA; uniform vec4 uMeanA;
uniform float uRealFar;
#ifdef HW_BED
uniform sampler2D tColB; uniform sampler2D tNrmB; uniform vec4 uUseB; uniform vec4 uMeanB;
uniform vec4 uBed; uniform vec4 uMacro;
#endif
#ifdef HW_BED3
uniform sampler2D tColC; uniform sampler2D tNrmC; uniform vec4 uUseC; uniform vec4 uMeanC;
uniform vec2 uZone;
#endif
float hwLum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
// Triplanar: colour, world normal (whiteout blend) and roughness from three projections; faint ones are skipped.
void hwTri(sampler2D tc, sampler2D tn, vec3 p, vec3 n, vec3 w, float bump, out vec3 col, out vec3 nW, out float rough) {
  vec3 s = vec3(n.x < 0.0 ? -1.0 : 1.0, n.y < 0.0 ? -1.0 : 1.0, n.z < 0.0 ? -1.0 : 1.0);
  col = vec3(0.0); rough = 0.0;
  vec3 acc = vec3(0.0);
  float ws = 0.0;
  if (w.x > 0.06) {
    vec2 uv = vec2(p.z * s.x, p.y);
    vec3 t = texture2D(tn, uv).rgb;
    vec2 d = (t.xy * 2.0 - 1.0) * bump; d.x *= s.x;
    vec3 tn3 = vec3(d + n.zy, sqrt(max(0.0, 1.0 - dot(d, d))) * n.x);
    acc += tn3.zyx * w.x; col += texture2D(tc, uv).rgb * w.x; rough += t.b * w.x; ws += w.x;
  }
  if (w.y > 0.06) {
    vec2 uv = vec2(p.x * s.y, p.z);
    vec3 t = texture2D(tn, uv).rgb;
    vec2 d = (t.xy * 2.0 - 1.0) * bump; d.x *= s.y;
    vec3 tn3 = vec3(d + n.xz, sqrt(max(0.0, 1.0 - dot(d, d))) * n.y);
    acc += tn3.xzy * w.y; col += texture2D(tc, uv).rgb * w.y; rough += t.b * w.y; ws += w.y;
  }
  if (w.z > 0.06) {
    vec2 uv = vec2(-p.x * s.z, p.y);
    vec3 t = texture2D(tn, uv).rgb;
    vec2 d = (t.xy * 2.0 - 1.0) * bump; d.x *= -s.z;
    vec3 tn3 = vec3(d + n.xy, sqrt(max(0.0, 1.0 - dot(d, d))) * n.z);
    acc += tn3.xyz * w.z; col += texture2D(tc, uv).rgb * w.z; rough += t.b * w.z; ws += w.z;
  }
  ws = max(ws, 1e-4);
  col /= ws; rough /= ws;
  nW = normalize(acc + n * 1e-4);
}
// The art's colour (its brightness kept, its hue moved toward the scan's by own) times the scan's detail, whose own
// colour is kept by mean.w (a scan with leaves and rust in it reads as confetti at full colour).
vec3 hwAlbedo(vec3 art, vec3 scan, vec4 mean, float own) {
  vec3 base = mix(art, mean.rgb * (hwLum(art) / max(1e-4, hwLum(mean.rgb))), own);
  vec3 dt = scan / mean.rgb;
  return base * mix(vec3(hwLum(dt)), dt, mean.w);
}
#ifdef HW_BED
// One channel surface of a bed: the near look-up from three sides, and a second, large look-up from above that breaks
// the repeat and takes over in the distance. Past the far edge (plus a margin) only the large look-up is read: the
// detail is under a pixel there, and that saves most of the bed's texture reads (the cost was mostly far bed).
void hwChannel(sampler2D tc, sampler2D tn, vec4 use, vec4 mean, vec3 art, vec3 rn, vec3 w, float dist, out vec3 alb, out vec3 nW, out float rough) {
  vec3 mac = texture2D(tc, vHwWorld.xz * use.x * uMacro.x + vec2(0.37, 0.61)).rgb;
  vec3 scan;
  if (dist > uMacro.z * 1.25) {
    scan = mac; nW = rn; rough = 0.85 * use.w;
  } else {
    vec3 col;
    hwTri(tc, tn, vHwWorld * use.x, rn, w, use.z, col, nW, rough);
    scan = mix(col, mac, smoothstep(uMacro.y, uMacro.z, dist) * uMacro.w);
    rough *= use.w;
  }
  scan *= mix(1.0, hwLum(mac) / hwLum(mean.rgb), 0.45);
  alb = hwAlbedo(art, scan, mean, use.y);
}
#endif
#endif`;

/** After `#include <color_fragment>`: sample once, keep the normal and roughness for later in main(). */
export const REAL_COLOR = /* glsl */ `
#ifdef HW_REAL
vec3 hwNW = normalize(vHwN);
float hwRough = 1.0;
{
  vec3 hwRN = normalize(vHwN);
  // Sharp blend weights: most pixels take one or two projections, few all three (each is two texture reads).
  vec3 hwW = pow(abs(hwRN), vec3(6.0));
  hwW /= hwW.x + hwW.y + hwW.z + 1e-5;
  float hwDist = length(vHwWorld - cameraPosition);
  vec3 hwCol; vec3 hwN; float hwR;
  #ifdef HW_BED
  float hwK = max(smoothstep(uBed.x, uBed.y, vHwWorld.y), smoothstep(uBed.z, uBed.w, 1.0 - hwRN.y));
  float hwZ = 0.0;
  #ifdef HW_BED3
  hwZ = smoothstep(0.0, 1.0, (vHwWorld.x - uZone.x) / (uZone.y - uZone.x));
  #endif
  vec3 hwAlb = vec3(0.0); vec3 hwNs = vec3(0.0); float hwRs = 0.0;
  float hwWa = (1.0 - hwK) * (1.0 - hwZ);
  if (hwWa > 0.01) {
    hwChannel(tColA, tNrmA, uUseA, uMeanA, diffuseColor.rgb, hwRN, hwW, hwDist, hwCol, hwN, hwR);
    hwAlb += hwCol * hwWa; hwNs += hwN * hwWa; hwRs += hwR * hwWa;
  }
  #ifdef HW_BED3
  float hwWc = (1.0 - hwK) * hwZ;
  if (hwWc > 0.01) {
    hwChannel(tColC, tNrmC, uUseC, uMeanC, diffuseColor.rgb, hwRN, hwW, hwDist, hwCol, hwN, hwR);
    hwAlb += hwCol * hwWc; hwNs += hwN * hwWc; hwRs += hwR * hwWc;
  }
  #endif
  if (hwK > 0.01) {
    if (hwDist > uMacro.z * 1.25) {
      hwCol = texture2D(tColB, vHwWorld.xz * uUseB.x * uMacro.x * 2.0).rgb; hwN = hwRN; hwR = 0.85;
    } else {
      hwTri(tColB, tNrmB, vHwWorld * uUseB.x, hwRN, hwW, uUseB.z, hwCol, hwN, hwR);
    }
    hwAlb += hwAlbedo(diffuseColor.rgb, hwCol, uMeanB, uUseB.y) * hwK;
    hwNs += hwN * hwK; hwRs += hwR * uUseB.w * hwK;
  }
  float hwSum = max(1e-4, hwWa + hwK
  #ifdef HW_BED3
    + hwWc
  #endif
  );
  diffuseColor.rgb = hwAlb / hwSum;
  hwNW = normalize(hwNs);
  hwRough = hwRs / hwSum;
  #else
  // Far off, one projection (the strongest) instead of three.
  if (hwDist > uRealFar) {
    hwW = step(max(hwW.x, max(hwW.y, hwW.z)) - 1e-4, hwW);
    hwW /= hwW.x + hwW.y + hwW.z;
  }
  hwTri(tColA, tNrmA, vHwWorld * uUseA.x, hwRN, hwW, uUseA.z, hwCol, hwN, hwR);
  diffuseColor.rgb = hwAlbedo(diffuseColor.rgb, hwCol, uMeanA, uUseA.y);
  hwNW = hwN;
  hwRough = hwR * uUseA.w;
  #endif
}
#endif`;

/** After `#include <roughnessmap_fragment>`. */
export const REAL_ROUGH = /* glsl */ `
#ifdef HW_REAL
roughnessFactor = clamp(hwRough, 0.06, 1.0);
#endif`;

/** After `#include <normal_fragment_maps>`: the scan's normal, in view space. */
export const REAL_NORMAL = /* glsl */ `
#ifdef HW_REAL
normal = normalize((viewMatrix * vec4(hwNW, 0.0)).xyz);
#endif`;
