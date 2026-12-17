/**
 * The photographic look's second round (docs/look2.md; render only, High only, fetched the first time the look draws so
 * the title's download is unchanged). Three things make plants and the bed look less made:
 *
 * - Plants: every blade clump (weeds, grass, sedge, eelgrass, drifting kelp) is drawn from photo cutouts of real grass
 *   blades, leafy stems and tufts (one atlas, alpha-tested), with the same random draws, places and sway as the drawn
 *   ribbons, the art's colour kept by a share (so each place's tints stay) and the leaf's own light and shade.
 * - Beds: up to two scans laid over a bed in patches by noise, read from above (a second, angular river gravel among
 *   the rounded one; leaf litter gathered in the shallows; silt settled in pools), so one scan no longer tiles visibly.
 * - Stones: an olive algae film on the tops of scanned stones under fresh water, in patches.
 *
 * kit.ts asks for these through `lookExtras()` (look.ts) and leaves markers in its shader for `patch`.
 */
import * as THREE from 'three';
import { BEDS, type BedName, type SurfaceName } from './lookConfig';
import { surfacePlace, textureUrl } from './surfaces';
import { BED_FILES, BED_OVERLAYS, BED_SCANS, EXTRAS_ON, FILM, FILM_SURFACES, PLANT_FILES, PLANT_LOOK, PLANT_MEAN, PLANT_PROFILES, PLANT_REGIONS, type PlantKind } from './extrasConfig';
import { LOOK_TUNE, type LookExtras } from './look';
import { coatFor, patchCoat, patchSkin, skinFor } from './skin';

// ---------------------------------------------------------------------------
// The plant atlas
// ---------------------------------------------------------------------------

function standIn(data: readonly [number, number, number, number]): THREE.DataTexture {
  const t = new THREE.DataTexture(new Float32Array(data), 1, 1, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  t.userData.shared = true;
  return t;
}

/** Shared by every plant material: a stand-in until the atlas has arrived (then `ready` is 1). */
const plantTex: THREE.IUniform<THREE.Texture> = { value: standIn([PLANT_MEAN[0], PLANT_MEAN[1], PLANT_MEAN[2], 1]) };
const plantReady = { value: 0 };
let plantsAsked = false;

/**
 * The atlas comes as two JPEGs (colour, and the cutout's alpha), joined here into one RGBA texture, so a plant's pixel
 * reads one texture once: under software GL the plants' texture reads were most of their cost. Rows are flipped so v
 * runs up, as for an image texture; one mip level per read (not two blended).
 */
function joinAtlas(col: HTMLImageElement, alpha: HTMLImageElement): THREE.Texture | null {
  const w = col.width;
  const h = col.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return null;
  g.drawImage(col, 0, 0);
  const rgb = g.getImageData(0, 0, w, h).data;
  g.clearRect(0, 0, w, h);
  g.drawImage(alpha, 0, 0, w, h);
  const a = g.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const src = (h - 1 - y) * w * 4;
    const dst = y * w * 4;
    for (let x = 0; x < w * 4; x += 4) {
      out[dst + x] = rgb[src + x]!;
      out[dst + x + 1] = rgb[src + x + 1]!;
      out[dst + x + 2] = rgb[src + x + 2]!;
      out[dst + x + 3] = a[src + x]!;
    }
  }
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapNearestFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  t.userData.shared = true;
  return t;
}

function loadPlants(): void {
  if (plantsAsked || typeof document === 'undefined') return;
  plantsAsked = true;
  const loader = new THREE.ImageLoader();
  const got: (HTMLImageElement | null)[] = [null, null];
  const done = () => {
    if (!got[0] || !got[1]) return;
    const t = joinAtlas(got[0], got[1]);
    if (!t) return;
    plantTex.value = t;
    plantReady.value = 1;
  };
  PLANT_FILES.forEach((file, i) =>
    loader.load(textureUrl(file), (img) => {
      got[i] = img;
      done();
    }),
  );
}

/** Whether the plant atlas is asked for yet (tests: never with the look off). */
export const plantsLoaded = (): boolean => plantsAsked;

// ---------------------------------------------------------------------------
// Plant geometry
// ---------------------------------------------------------------------------

/** A stable pick from a blade's own draws (no further random numbers). */
const pick = (i: number, a: number, n: number): number => (i * 7 + Math.floor(Math.abs(a) * 1000)) % n;

/**
 * Cards from the drawn clump's blades: [angle, x, z, height, lean, facing, width, shade] each, the draws kit.ts makes.
 * Position, colour and sway are built as the drawn ribbons are; each card shows one cutout across its width (the
 * photo's own outline, so no taper) and carries `aLeaf`: the atlas place, and where on the card (across, along).
 */
export function plantGeometry(drawn: number[][], o: { segs: number; base: number; tip: number; leafy?: boolean; photo?: string }): THREE.BufferGeometry {
  const kind: PlantKind = o.photo === 'tuft' || o.photo === 'leafy' || o.photo === 'blade' ? o.photo : o.leafy ? 'leafy' : 'blade';
  const regs = PLANT_REGIONS[kind];
  const tuft = kind === 'tuft';
  const n = tuft ? Math.min(PLANT_LOOK.tuftCards, drawn.length) : drawn.length;
  const pos: number[] = [];
  const col: number[] = [];
  const sway: number[] = [];
  const leaf: number[] = [];
  const idx: number[] = [];
  const cb = new THREE.Color(o.base);
  const ct = new THREE.Color(o.tip);
  const c = new THREE.Color();
  // At least eight rows, so the card follows its leaf's outline (a sedge tuft asks for three).
  const segs = Math.max(8, o.segs);
  for (let k = 0; k < n; k++) {
    const b = k;
    // A leafy weed's blades are mostly long leaves with a leafy stem in every few: the stems alone read thin as a bed,
    // and their wide cards cost the most to draw.
    const second = kind === 'leafy' && k % PLANT_LOOK.leafyEvery !== 0;
    const [a = 0, ox0 = 0, oz0 = 0, h0 = 1, lean0 = 0, face0 = 0, , shade = 1] = drawn[b]!;
    const setKind: PlantKind = second ? 'blade' : kind;
    const ri = pick(k, a, PLANT_REGIONS[setKind].length);
    const r = PLANT_REGIONS[setKind][ri]!;
    const prof = PLANT_PROFILES[setKind][ri]!;
    const aspect = (r[2] - r[0]) / Math.max(1e-4, r[3] - r[1]);
    const h = tuft ? h0 * PLANT_LOOK.tuftHeight : h0;
    const ox = tuft ? ox0 * 0.25 : ox0;
    const oz = tuft ? oz0 * 0.25 : oz0;
    const lean = tuft ? lean0 * 0.3 : lean0;
    const face = tuft ? face0 * 0.15 + (b * Math.PI) / n : face0;
    const fx = Math.cos(face);
    const fz = Math.sin(face);
    const w = 0.5 * aspect * h * PLANT_LOOK.width[second ? 'blade' : kind];
    const start = pos.length / 3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const curl = lean * t * t;
      const cx = ox + Math.cos(a) * curl;
      const cz = oz + Math.sin(a) * curl;
      // The card's edges at this height hug the leaf (PLANT_PROFILES), between the nine measured heights.
      const f = t * (prof.length - 1);
      const i0 = Math.min(prof.length - 2, Math.floor(f));
      const k0 = f - i0;
      const p0 = prof[i0]![0] + (prof[i0 + 1]![0] - prof[i0]![0]) * k0;
      const p1 = prof[i0]![1] + (prof[i0 + 1]![1] - prof[i0]![1]) * k0;
      const e0 = (p0 * 2 - 1) * w;
      const e1 = (p1 * 2 - 1) * w;
      pos.push(cx + fx * e0, t * h, cz + fz * e0, cx + fx * e1, t * h, cz + fz * e1);
      c.copy(cb).lerp(ct, t).multiplyScalar(shade * (0.75 + 0.25 * t));
      col.push(c.r, c.g, c.b, c.r * 0.92, c.g * 0.92, c.b * 0.92);
      sway.push(t * h, t * h);
      const v = r[1] + (r[3] - r[1]) * t;
      // (z: across the card itself, 0 at one edge and 1 at the other, for the stand-in blade before the atlas arrives.)
      leaf.push(r[0] + (r[2] - r[0]) * p0, v, 0, t, r[0] + (r[2] - r[0]) * p1, v, 1, t);
    }
    for (let s = 0; s < segs; s++) {
      const i0 = start + s * 2;
      idx.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 1));
  g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(leaf, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.userData.photoPlant = kind;
  return g;
}

// ---------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------

const vec4 = (a: number, b: number, c: number, d: number) => ({ value: new THREE.Vector4(a, b, c, d) });

/** The bed patches' atlas: one texture for every bed, loaded the first time a bed with patches is built. */
const bedTex: THREE.IUniform<THREE.Texture> = { value: standIn([0.06, 0.05, 0.04, 1]) };
/** 0 until the atlas has arrived: the patches stay out until then. */
const bedReady = { value: 0 };
let bedsAsked = false;
function loadBeds(): void {
  if (bedsAsked || typeof document === 'undefined') return;
  bedsAsked = true;
  new THREE.TextureLoader().load(textureUrl(BED_FILES[0]!), (t) => {
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.userData.shared = true;
    bedTex.value = t;
    bedReady.value = 1;
  });
}
function overlayUniforms(k: number, bed: BedName): Record<string, THREE.IUniform> | null {
  const ov = BED_OVERLAYS[bed]?.[k];
  if (!ov) return null;
  const sc = BED_SCANS[ov.scan];
  const x = ov.x ?? [-1e4, -1e4 + 1, 1e4, 1e4 + 1];
  const n = k + 1;
  return {
    [`uUseO${n}`]: vec4(1 / ov.use.tile, ov.use.own, sc.slot[0], sc.slot[1]),
    [`uMeanO${n}`]: vec4(sc.mean[0], sc.mean[1], sc.mean[2], ov.use.sat ?? 1),
    [`uMaskO${n}`]: vec4(ov.freq, ov.cover[0], ov.cover[1], ov.seed),
    [`uBandO${n}`]: vec4(ov.band[0], ov.band[1], ov.flat[0], ov.flat[1]),
    [`uXO${n}`]: vec4(x[0], x[1], x[2], x[3]),
    [`uShareO${n}`]: { value: (ov.share ?? 1) },
  };
}

/** For measuring only (`?looktune=` or `__hw.lookTune`): `xPlants`, `xOver` or `xFilm` at 0 leaves that part out. */
const off = (k: 'xPlants' | 'xOver' | 'xFilm' | 'xOverFrag' | 'xOver2'): boolean =>
  LOOK_TUNE[k] === 0 || (k === 'xPlants' && !EXTRAS_ON.plants) || (k === 'xOver' && !EXTRAS_ON.patches) || (k === 'xFilm' && !EXTRAS_ON.film);

function material(o: { plant?: number; surface?: unknown }, defines: Record<string, string>, uniforms: Record<string, unknown>): void {
  if (o.plant !== undefined && !off('xPlants')) {
    loadPlants();
    defines.HW_PLANT = '';
    Object.assign(uniforms, {
      tPlant: plantTex,
      uPlantReady: plantReady,
      uPlant: vec4(o.plant, Number(LOOK_TUNE.xCut ?? PLANT_LOOK.cutoff), PLANT_LOOK.mipKeep, 0),
      uPlantMean: { value: new THREE.Vector4(...PLANT_MEAN, PLANT_LOOK.gain) },
    });
  }
  const s = o.surface;
  if (s && typeof s === 'object' && 'bed' in s) {
    const bed = (s as { bed: BedName }).bed;
    if (!BEDS[bed] || off('xOver')) return;
    for (let k = 0; k < (off('xOver2') ? 1 : 2); k++) {
      const u = overlayUniforms(k, bed);
      if (!u) break;
      loadBeds();
      Object.assign(uniforms, { tBeds: bedTex, uBedsReady: bedReady });
      defines[`HW_OVER${k + 1}`] = '';
      if (off('xOverFrag')) defines.HW_OVER_NOFRAG = '';
      Object.assign(uniforms, u);
    }
  } else if (typeof s === 'string' && FILM_SURFACES.includes(s as SurfaceName)) {
    const f = FILM[surfacePlace()];
    if (!f || off('xFilm')) return;
    defines.HW_FILM = '';
    Object.assign(uniforms, { uFilm: vec4(f.amount, f.freq, 0, 0), uFilmCol: { value: new THREE.Vector3(...f.colour) } });
  }
}

/**
 * Where a bed's patches lie and where algae grows is worked out per vertex (the terrain's grid is a few tenths of a
 * unit, the patches several units across), so the pixel shader only reads the scans where a patch is: the noise per
 * pixel was most of what this round first cost under software GL.
 */
const VERT_PARS = /* glsl */ `
#ifdef HW_PLANT
attribute vec4 aLeaf;
varying vec4 vHwLeaf;
#endif
#if defined(HW_OVER1) || defined(HW_OVER2) || defined(HW_FILM)
varying vec3 vHwMask;
float hwHashV(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float hwVNv(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hwHashV(i), hwHashV(i + vec2(1.0, 0.0)), u.x), mix(hwHashV(i + vec2(0.0, 1.0)), hwHashV(i + 1.0), u.x), u.y);
}
float hwPatch(vec3 p, vec3 n, vec4 mask, vec4 band, vec4 xr, float share) {
  vec2 q = p.xz * mask.x + mask.w;
  float m = smoothstep(mask.y, mask.z, hwVNv(q) * 0.62 + hwVNv(q * 2.9 + 4.1) * 0.38);
  float hb = clamp((p.y - band.x) / (band.y - band.x), 0.0, 1.0);
  m *= hb * hb * (3.0 - 2.0 * hb) * smoothstep(band.z, band.w, n.y);
  return m * smoothstep(xr.x, xr.y, p.x) * (1.0 - smoothstep(xr.z, xr.w, p.x)) * share;
}
#endif
${[1, 2].map((n) => `#ifdef HW_OVER${n}
uniform vec4 uMaskO${n}; uniform vec4 uBandO${n}; uniform vec4 uXO${n}; uniform float uShareO${n};
#endif`).join('\n')}
#ifdef HW_FILM
uniform vec4 uFilm;
#endif`;
const VERT = /* glsl */ `
#ifdef HW_PLANT
vHwLeaf = aLeaf;
#endif
#if defined(HW_OVER1) || defined(HW_OVER2) || defined(HW_FILM)
vHwMask = vec3(0.0);
{
  vec3 hwNv = normalize(vHwN);
  #ifdef HW_OVER1
  vHwMask.x = hwPatch(vHwWorld, hwNv, uMaskO1, uBandO1, uXO1, uShareO1);
  #endif
  #ifdef HW_OVER2
  vHwMask.y = hwPatch(vHwWorld, hwNv, uMaskO2, uBandO2, uXO2, uShareO2);
  #endif
  #ifdef HW_FILM
  vec2 hwQ = vHwWorld.xz * uFilm.y + vec2(vHwWorld.y * 0.7, -vHwWorld.y * 0.4);
  vHwMask.z = uFilm.x * smoothstep(0.2, 0.8, hwNv.y) * smoothstep(0.32, 0.68, hwVNv(hwQ) * 0.6 + hwVNv(hwQ * 3.1 + 2.3) * 0.4);
  #endif
}
#endif`;

const overPars = (n: number) => /* glsl */ `
#ifdef HW_OVER${n}
uniform vec4 uUseO${n}; uniform vec4 uMeanO${n}; uniform vec4 uMaskO${n};
#endif`;

const FRAG_PARS = /* glsl */ `
#ifdef HW_PLANT
varying vec4 vHwLeaf;
uniform sampler2D tPlant; uniform float uPlantReady; uniform vec4 uPlant; uniform vec4 uPlantMean;
#define PLANT_STAND_IN_BASE ${PLANT_LOOK.standIn.base.toFixed(3)}
#define PLANT_STAND_IN_TAPER ${PLANT_LOOK.standIn.taper.toFixed(3)}
#endif
#if defined(HW_OVER1) || defined(HW_OVER2) || defined(HW_FILM)
varying vec3 vHwMask;
#endif
${overPars(1)}
${overPars(2)}
#ifdef HW_FILM
uniform vec3 uFilmCol;
#endif
#if defined(HW_OVER1) || defined(HW_OVER2)
uniform sampler2D tBeds; uniform float uBedsReady;
#ifndef HW_OVER2
#define uUseO2 uUseO1
#define uMeanO2 uMeanO1
#define uMaskO2 uMaskO1
#endif
// A bed's patches (shares m1, m2 from the vertex), read from above in the patches' atlas: where both lie the stronger
// shows, so a pixel reads the atlas once. The mip level is worked out before the branch (each quarter is 1024²), and
// patches fade out toward the bed's far edge (uMacro.z), where its own large look-up breaks the repeat.
void hwOver(float m1, float m2, vec3 art, inout vec3 col) {
  bool two = m2 > m1;
  vec4 use = two ? uUseO2 : uUseO1;
  vec2 t = vHwWorld.xz * use.x + vec2(0.29, 0.71) * (two ? uMaskO2.w : uMaskO1.w);
  vec2 gx = dFdx(t) * 1024.0;
  vec2 gy = dFdy(t) * 1024.0;
  float lod = clamp(0.5 * log2(max(dot(gx, gx), dot(gy, gy))), 0.0, 5.0);
  float m = max(m1, m2) * uBedsReady * (1.0 - smoothstep(uMacro.z * 0.6, uMacro.z, length(vHwWorld - cameraPosition)));
  if (m < 0.01) return;
  vec3 c = textureLod(tBeds, use.zw + fract(t) * 0.5, lod).rgb;
  col = mix(col, hwAlbedo(art, c, two ? uMeanO2 : uMeanO1, use.y), m);
}
#endif`;

/** Before the scanned colour: the art's own colour, and the plant cutout. */
const COLOR_PRE = /* glsl */ `
#if defined(HW_OVER1) || defined(HW_OVER2)
vec3 hwArt = diffuseColor.rgb;
#endif
#ifdef HW_PLANT
{
  vec4 hwT = texture2D(tPlant, vHwLeaf.xy);
  // Mipmaps average the cutout's edge away: raise alpha by the mip level, so far plants keep their leaves.
  vec2 hwDx = dFdx(vHwLeaf.xy * 1024.0);
  vec2 hwDy = dFdy(vHwLeaf.xy * 1024.0);
  float hwA = hwT.a * (1.0 + uPlant.z * max(0.0, 0.5 * log2(max(dot(hwDx, hwDx), dot(hwDy, hwDy)))));
  // Until the atlas arrives (or if it never does): a plain blade tapering along the card, which hugs its leaf's outline
  // (review 19: measured against the atlas's across, not the card's, it drew broken fragments where the leaf sits off
  // its cutout's middle).
  if (uPlantReady < 0.5) hwA = step(abs(vHwLeaf.z - 0.5) * 2.0, PLANT_STAND_IN_BASE * (1.0 - PLANT_STAND_IN_TAPER * vHwLeaf.w));
  if (hwA < uPlant.y) discard;
  float hwLa = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  float hwLm = dot(uPlantMean.rgb, vec3(0.2126, 0.7152, 0.0722));
  vec3 hwBase = mix(diffuseColor.rgb, uPlantMean.rgb * (hwLa / max(1e-4, hwLm)), uPlant.x);
  // The photo's detail over the art's colour (its leaf's light and shade baked in); a thin leaf under water passes
  // light, so it reads lighter than the broad ribbon it replaces (uPlantMean.w).
  diffuseColor.rgb = hwBase * uPlantMean.w * (hwT.rgb / uPlantMean.rgb);
}
#endif`;

/** After the scanned colour: the bed's patches, and algae on stones. */
const COLOR_POST = /* glsl */ `
#if defined(HW_OVER1) && !defined(HW_OVER_NOFRAG)
hwOver(vHwMask.x, vHwMask.y, hwArt, diffuseColor.rgb);
#endif
#ifdef HW_FILM
{
  float hwF = vHwMask.z * step(vHwWorld.y, uSurf);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uFilmCol, hwF);
  hwRough = mix(hwRough, 0.45, hwF);
}
#endif`;

function patch(shader: { vertexShader: string; fragmentShader: string }): void {
  shader.vertexShader = shader.vertexShader.replace('/*XVP*/', VERT_PARS).replace('/*XV*/', VERT);
  shader.fragmentShader = shader.fragmentShader.replace('/*XP*/', FRAG_PARS).replace('/*X0*/', COLOR_PRE).replace('/*X1*/', COLOR_POST);
}

export const EXTRAS: LookExtras = {
  plants: (d, o) => (off('xPlants') ? null : plantGeometry(d, o)),
  material,
  patch,
  // The third round (docs/look3.md); `?looktune={"xSkin":0}` leaves it out, for measuring (look.ts lookSkin).
  skin: { fish: skinFor, patchFish: patchSkin, coat: coatFor, patchCoat },
};
