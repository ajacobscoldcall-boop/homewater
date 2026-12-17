/**
 * The photographic look's third round (docs/look3.md; render only, High only, fetched with look/extras.ts the first
 * time the look draws, so the title's download is unchanged): the code-built fish and hunters were the most made-looking
 * part of the picture, smooth bodies against scanned stone. Every effect here is procedural (no textures):
 *
 * - Fish skin (fishMesh.ts fishMaterial, and the instanced schools and crowds): silver flanks that mirror the water round
 *   the fish and Snell's window above it, with a faint play of colour at grazing angles; a wet sheen on every skin; the
 *   surface's caustics dappling the back, as on the bed; fins lit through toward their tips; fine dark speckling on the
 *   back, the lateral line, darker mottling and deeper colour in spawning dress; scales in the normal seen close; a
 *   catch-light in the eye.
 * - Coats (animals.ts `mat`): the bear's fur in fine streaks, dark and glossy where it is wet. (Birds share the program
 *   with nothing switched on: a feather pattern was drafted but never confirmed on screen, so it was left out.)
 *
 * Every kind's differences are uniforms, so all fish of one material type share one program (a hunter's first
 * appearance compiles nothing new: programKeeper.ts). The defines are fixed when a material is built.
 */
import * as THREE from 'three';
import { sharedWater } from '../water';
import { LOOK_TUNE } from './look';
import { COAT_LOOKS, COAT_SHAPE as C, SCHOOL_KEEP, SKIN_DEFAULT, SKIN_LOOKS, SKIN_SHAPE as S, type SkinLook } from './skinConfig';

/** What a material type has: the gore layer's uniforms and varyings (fishMaterial), or its own fin attribute (instances). */
export interface SkinOpts {
  /** The material carries the gore layer (goreShader.ts): wear dulls the skin. */
  gore?: boolean;
  /** Instanced schools and crowds: their own `aFin` attribute declaration (fishMaterial declares it already). */
  ownFin?: boolean;
  /** Fewer details (schools and crowds). */
  school?: boolean;
  /** The eye's centre and radius in the model (fishMesh.ts geometry.userData.eye). */
  eye?: readonly number[] | null;
}

const f = (n: number): string => n.toFixed(4);

/** Defines and uniforms for one fish material (kind: a FishLook id, or seal, orca, shark). */
export function skinFor(kind: string, o: SkinOpts): { defines: Record<string, string>; uniforms: Record<string, THREE.IUniform> } {
  const base = SKIN_LOOKS[kind] ?? SKIN_DEFAULT;
  const k: SkinLook = o.school ? { ...base, ...Object.fromEntries(Object.entries(SCHOOL_KEEP).map(([key, v]) => [key, (base[key as keyof SkinLook] as number) * v!])) } : { ...base };
  // For measuring (scripts/look-cost.mjs --variants): `?looktune={"skinZero":["caustics"]}` leaves those parts out.
  const zero = LOOK_TUNE.skinZero;
  if (Array.isArray(zero)) for (const z of zero) if (typeof z === 'string' && z in k) (k as unknown as Record<string, number>)[z] = 0;
  const defines: Record<string, string> = { HW_SKIN3: '' };
  if (o.gore) defines.HW_SKIN3_GORE = '';
  if (o.ownFin) defines.HW_SKIN3_OWNFIN = '';
  const eye = o.eye && o.eye.length >= 4 && k.eye > 0 ? o.eye : null;
  return {
    defines,
    uniforms: {
      uSkA: { value: new THREE.Vector4(k.silver, k.speckle, k.lateral, k.scales) },
      uSkB: { value: new THREE.Vector4(k.mottle, k.saturate, k.dorsal, k.gloss) },
      uSkC: { value: new THREE.Vector4(k.caustics, k.fin, k.iridescence, k.eye) },
      uSkD: { value: new THREE.Vector4(k.roughness, k.roughnessMix, 0, 0) },
      uSkEye: { value: eye ? new THREE.Vector4(eye[0], eye[1], eye[2], eye[3]) : new THREE.Vector4(0, 0, 0, 0) },
      uSkClock: sharedWater.uTime,
      uSkLight: sharedWater.uLight,
      uSkSun: sharedWater.uSun,
      uSkSurf: sharedWater.uSurf,
    },
  };
}

const COMMON = /* glsl */ `
varying vec3 vSkObj;
varying vec3 vSkN;
varying vec2 vSkFin;
uniform vec4 uSkA;
uniform vec4 uSkB;
uniform vec4 uSkC;
uniform vec4 uSkD;
uniform vec4 uSkEye;
uniform float uSkClock;
uniform float uSkLight;
uniform float uSkSun;
uniform float uSkSurf;
float hwSkH(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float hwSkNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 q = fract(x);
  q = q * q * (3.0 - 2.0 * q);
  return mix(mix(mix(hwSkH(i), hwSkH(i + vec3(1.0, 0.0, 0.0)), q.x), mix(hwSkH(i + vec3(0.0, 1.0, 0.0)), hwSkH(i + vec3(1.0, 1.0, 0.0)), q.x), q.y),
             mix(mix(hwSkH(i + vec3(0.0, 0.0, 1.0)), hwSkH(i + vec3(1.0, 0.0, 1.0)), q.x), mix(hwSkH(i + vec3(0.0, 1.0, 1.0)), hwSkH(i + vec3(1.0, 1.0, 1.0)), q.x), q.y), q.z);
}
// The surface's caustics, as the bed draws them (water.ts), in two steps (the bed's Medium pattern).
float hwSkCaustic(vec2 p, float t) {
  vec2 q = p * 0.55;
  float v = 0.0;
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    q += vec2(sin(q.y * 1.7 + t * 0.9 + fi), cos(q.x * 1.3 - t * 0.7 + fi * 1.3));
    v += abs(sin(q.x + q.y));
  }
  return pow(clamp(1.0 - v / 2.0, 0.0, 1.0), 5.0) * 4.0;
}
// The water round a fish, by direction (world): dark below, the water's colour level, brighter up, Snell's window overhead.
vec3 hwSkEnv(vec3 d, vec3 water, float light) {
  vec3 c = mix(water, water * 0.3, smoothstep(0.0, 0.8, -d.y));
  c = mix(c, water * 2.0, smoothstep(0.05, 0.6, d.y));
  return mix(c, water * 2.0 + vec3(${f(S.windowLight[0])}, ${f(S.windowLight[1])}, ${f(S.windowLight[2])}) * light, smoothstep(0.6, 0.76, d.y));
}
float hwSkScale(vec2 p) {
  vec2 q = p * vec2(${f(S.scaleRows)}, ${f(S.scaleRows * 1.25)});
  float row = floor(q.y);
  q.x += 0.5 * mod(row, 2.0);
  vec2 g = fract(q);
  float d = length((g - vec2(0.15, 0.5)) * vec2(1.0, 0.95));
  float d2 = length((g - vec2(1.15, 0.5)) * vec2(1.0, 0.95));
  return (1.0 - smoothstep(0.35, 0.72, d)) * smoothstep(0.2, 0.62, d2);
}
vec3 hwSkBump(vec3 surfPos, vec3 surfNorm, vec2 dHdxy) {
  vec3 sx = dFdx(surfPos); vec3 sy = dFdy(surfPos);
  vec3 r1 = cross(sy, surfNorm); vec3 r2 = cross(surfNorm, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (dHdxy.x * r1 + dHdxy.y * r2);
  return normalize(abs(det) * surfNorm - grad);
}`;

/** The skin's shader code, for a fish material's onBeforeCompile (after its own changes). */
export function patchSkin(shader: { vertexShader: string; fragmentShader: string }): void {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec3 vSkObj;
      varying vec3 vSkN;
      varying vec2 vSkFin;
      #ifdef HW_SKIN3_OWNFIN
      attribute vec2 aFin;
      #endif`,
    )
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkObj = position;\nvSkN = objectNormal;\nvSkFin = aFin;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${COMMON}`)
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float hwSkFinW = max(vSkFin.x, vSkFin.y);
      float hwSkBody = 1.0 - step(0.001, hwSkFinW);
      vec3 hwSkSN = normalize(vSkN);
      float hwSkDors = smoothstep(0.25, 0.9, hwSkSN.y);
      #ifdef HW_SKIN3_GORE
      float hwSkKeep = 1.0 - 0.85 * clamp(uWear, 0.0, 1.0);
      #else
      float hwSkKeep = 1.0;
      #endif
      // Spawning dress: darker patches, deeper colour, a darker back.
      if (uSkB.x > 0.0) {
        float hwM = hwSkNoise(vSkObj * ${f(S.mottleScale)});
        float hwMk = uSkB.x * (smoothstep(0.4, 0.8, hwM) - 0.45 * smoothstep(0.35, 0.1, hwM));
        // Darker, browner patches and a few paler ones: the dress is never one flat red.
        diffuseColor.rgb *= hwMk > 0.0 ? mix(vec3(1.0), vec3(0.55, 0.45, 0.45), hwMk) : mix(vec3(1.0), vec3(1.25, 1.15, 1.1), -hwMk);
      }
      float hwSkLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
      diffuseColor.rgb = max(vec3(0.0), mix(vec3(hwSkLum), diffuseColor.rgb, 1.0 + uSkB.y));
      diffuseColor.rgb *= 1.0 - uSkB.z * hwSkDors * hwSkBody;
      // The belly's underside in its own shade.
      diffuseColor.rgb *= 1.0 - 0.22 * smoothstep(-0.45, -0.95, hwSkSN.y) * hwSkBody;
      // Fine dark speckles on the back.
      if (uSkA.y > 0.0) {
        vec2 hwP = vec2(vSkObj.x, vSkObj.y + 0.6 * abs(vSkObj.z)) * ${f(S.speckleCells)};
        vec2 hwI = floor(hwP);
        float hwR = hwSkH(vec3(hwI, 3.7));
        vec2 hwC = 0.25 + 0.5 * vec2(hwSkH(vec3(hwI, 9.1)), hwSkH(vec3(hwI, 1.3)));
        float hwRad = 0.12 + 0.12 * hwSkH(vec3(hwI, 5.3));
        float hwDot = (1.0 - smoothstep(hwRad * 0.6, hwRad, length(fract(hwP) - hwC))) * step(${f(1 - S.speckleShare)}, hwR);
        float hwSee = 1.0 - smoothstep(0.12, 0.24, fwidth(hwP.x));
        diffuseColor.rgb *= 1.0 - uSkA.y * 0.6 * hwDot * hwSee * smoothstep(0.3, 0.75, hwSkSN.y) * hwSkBody;
      }
      // The lateral line: a fine darker line along the flank, gill to tail.
      if (uSkA.z > 0.0) {
        float hwLw = max(${f(S.lateralWidth)}, fwidth(hwSkSN.y) * 0.8);
        float hwLine = 1.0 - smoothstep(hwLw * 0.5, hwLw, abs(hwSkSN.y - ${f(S.lateralAt)}));
        hwLine *= smoothstep(0.36, 0.3, vSkObj.x) * smoothstep(-0.47, -0.4, vSkObj.x) * hwSkBody;
        diffuseColor.rgb *= 1.0 - uSkA.z * 0.28 * hwLine;
      }
      // Scales (seen close): rows in the fish's own coordinates.
      vec2 hwSkSP = vec2(-vSkObj.x, vSkObj.y + 0.37 * vSkObj.z);
      float hwSkSH = 0.0;
      float hwSkSF = 0.0;
      if (uSkA.w > 0.0) {
        hwSkSH = hwSkScale(hwSkSP);
        // Only where a scale is several pixels across: smaller, the regular rows read as a knitted pattern, not skin.
        hwSkSF = uSkA.w * hwSkBody * (1.0 - smoothstep(0.07, 0.15, fwidth(hwSkSP.x) * ${f(S.scaleRows)}));
        diffuseColor.rgb *= 1.0 - 0.08 * hwSkSF * (1.0 - hwSkSH);
      }`,
    )
    .replace(
      '#include <metalnessmap_fragment>',
      `#include <metalnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, uSkD.x, uSkD.y) * (1.0 + 0.25 * hwSkSF * (1.0 - hwSkSH));
      roughnessFactor = mix(roughnessFactor, 0.85, 1.0 - hwSkKeep);`,
    )
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      if (hwSkSF > 0.0) {
        float hb = hwSkSH * ${f(S.scaleBump)} * 0.02 * hwSkSF;
        normal = hwSkBump(-vViewPosition, normal, vec2(dFdx(hb), dFdy(hb)));
      }`,
    )
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      {
        vec3 hwV = normalize(vViewPosition);
        float hwNV = clamp(abs(dot(normal, hwV)), 0.0, 1.0);
        float hwF = pow(1.0 - hwNV, 3.0);
        vec3 hwRw = inverseTransformDirection(reflect(-hwV, normal), viewMatrix);
        vec3 hwNw = inverseTransformDirection(normal, viewMatrix);
        vec3 hwPw = (vec4(-vViewPosition - viewMatrix[3].xyz, 0.0) * viewMatrix).xyz;
        #ifdef USE_FOG
        vec3 hwWater = fogColor;
        #else
        vec3 hwWater = vec3(0.05, 0.09, 0.1);
        #endif
        vec3 hwEnv = hwSkEnv(hwRw, hwWater, uSkLight);
        // Silver: the flank mirrors the water; a little colour plays at grazing angles.
        // Each scale catches the light a little differently (seen close).
        float hwGlint = 1.0 + 0.3 * hwSkSF * (hwSkH(vec3(floor(hwSkSP * vec2(${f(S.scaleRows)}, ${f(S.scaleRows * 1.25)})), 2.0)) - 0.5);
        float hwMir = uSkA.x * hwSkBody * (1.0 - smoothstep(0.05, 0.6, hwSkSN.y)) * hwSkKeep * hwGlint;
        if (hwMir > 0.0) {
          // A fish's reflecting platelets stand nearly upright whatever the body's curve (so a silver flank mirrors the
          // water level with it and hides the fish): the mirror's normal is the surface's, laid nearly horizontal.
          vec3 hwVw = inverseTransformDirection(hwV, viewMatrix);
          vec3 hwNm = normalize(vec3(hwNw.x, 0.25 * hwNw.y, hwNw.z) + vec3(0.0, 1e-4, 0.0));
          vec3 hwEnvM = hwSkEnv(reflect(-hwVw, hwNm), hwWater, uSkLight);
          vec3 hwIri = 0.5 + 0.5 * cos(6.2832 * (hwF * 0.85 + vSkObj.x * 2.5 + vec3(0.0, 0.33, 0.67)));
          vec3 hwTint = mix(vec3(1.0), 0.55 + 0.9 * hwIri, uSkC.z * (0.25 + 0.75 * hwF));
          totalEmissiveRadiance += hwEnvM * hwTint * hwMir * (0.6 + 0.4 * hwF) * mix(vec3(1.0), diffuseColor.rgb * 1.6, 0.3);
          diffuseColor.rgb *= 1.0 - (1.0 - ${f(S.silverKeep)}) * hwMir;
        }
        // A wet sheen on every skin: the water and the window at a grazing angle.
        totalEmissiveRadiance += hwEnv * hwF * uSkB.w * hwSkKeep * hwGlint;
        // Caustics dapple the back, as they do the bed.
        float hwDepth = max(0.0, uSkSurf - hwPw.y);
        float hwCw = uSkC.x * smoothstep(-0.1, 0.8, hwNw.y) * exp(-hwDepth * ${f(S.causticFade)}) * uSkLight * uSkSun;
        if (hwCw > 0.004) totalEmissiveRadiance += diffuseColor.rgb * hwSkCaustic(hwPw.xz, uSkClock) * hwCw * ${f(S.causticStrength)};
        // Fins: light passing through toward the tips.
        if (hwSkBody < 0.5) totalEmissiveRadiance += diffuseColor.rgb * (hwWater * 2.2 + vec3(0.25) * uSkLight) * uSkC.y * smoothstep(0.2, 1.0, hwSkFinW) * 0.7 * hwSkKeep;
        // The eye's catch-light: the window's bright spot on the wet cornea.
        if (uSkEye.w > 0.0) {
          vec3 hwE = vec3(vSkObj.x - uSkEye.x, vSkObj.y - uSkEye.y, abs(vSkObj.z) - uSkEye.z);
          float hwIn = 1.0 - smoothstep(uSkEye.w * 1.05, uSkEye.w * 1.25, length(hwE));
          float hwSpot = 1.0 - smoothstep(0.12, 0.26, length(hwE.xy / uSkEye.w - vec2(0.28, 0.34)));
          totalEmissiveRadiance += vec3(0.9, 0.95, 1.0) * hwSpot * hwIn * uSkC.w * (0.35 + 0.65 * uSkLight) * hwSkKeep;
        }
      }`,
    );
}

/** Defines and uniforms for an animal's coat (animals.ts `mat`; kind: bear; the birds get the same program, all off). */
export function coatFor(kind: string): { defines: Record<string, string>; uniforms: Record<string, THREE.IUniform> } {
  const c = COAT_LOOKS[kind] ?? { fur: 0, wet: 0, wetAbove: 0 };
  return {
    defines: { HW_COAT3: '' },
    uniforms: {
      uCoA: { value: new THREE.Vector4(c.fur, c.wet, c.wetAbove, 0) },
      uSkLight: sharedWater.uLight,
      uSkSurf: sharedWater.uSurf,
    },
  };
}

/** The coat's shader code, for an animal material's onBeforeCompile (after its own changes). */
export function patchCoat(shader: { vertexShader: string; fragmentShader: string }): void {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vCoObj;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoObj = position;');
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec3 vCoObj;
      uniform vec4 uCoA;
      uniform float uSkLight;
      uniform float uSkSurf;
      float hwCoH(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float hwCoNoise(vec3 x) {
        vec3 i = floor(x);
        vec3 q = fract(x);
        q = q * q * (3.0 - 2.0 * q);
        return mix(mix(mix(hwCoH(i), hwCoH(i + vec3(1.0, 0.0, 0.0)), q.x), mix(hwCoH(i + vec3(0.0, 1.0, 0.0)), hwCoH(i + vec3(1.0, 1.0, 0.0)), q.x), q.y),
                   mix(mix(hwCoH(i + vec3(0.0, 0.0, 1.0)), hwCoH(i + vec3(1.0, 0.0, 1.0)), q.x), mix(hwCoH(i + vec3(0.0, 1.0, 1.0)), hwCoH(i + vec3(1.0, 1.0, 1.0)), q.x), q.y), q.z);
      }`,
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec3 hwCoPw = (vec4(-vViewPosition - viewMatrix[3].xyz, 0.0) * viewMatrix).xyz;
      // Wet below the water and a little above it, where the fur has soaked it up.
      float hwCoWet = uCoA.y * (1.0 - smoothstep(uSkSurf, uSkSurf + max(0.001, uCoA.z), hwCoPw.y));
      if (uCoA.x > 0.0) {
        // Fur in fine streaks running down the body; faded where a streak is under a couple of pixels.
        vec3 hwFp = vCoObj * vec3(${f(C.furAcross)}, ${f(C.furAlong)}, ${f(C.furAcross)});
        float hwFur = hwCoNoise(hwFp);
        float hwSee = 1.0 - smoothstep(0.35, 0.8, fwidth(hwFp.x));
        // Wet fur clumps into darker, sharper strands.
        float hwK = ${f(C.furContrast)} * uCoA.x * hwSee * (1.0 + hwCoWet);
        diffuseColor.rgb *= 1.0 - hwK * 0.5 + hwK * (hwFur - 0.5) * 2.0;
      }
      diffuseColor.rgb *= 1.0 - ${f(C.wetDark)} * hwCoWet;`,
    )
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, ${f(C.wetRough)}, hwCoWet);`)
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      {
        vec3 hwV = normalize(vViewPosition);
        float hwF = pow(1.0 - clamp(abs(dot(normal, hwV)), 0.0, 1.0), 3.0);
        vec3 hwRw = inverseTransformDirection(reflect(-hwV, normal), viewMatrix);
        #ifdef USE_FOG
        vec3 hwWater = fogColor;
        #else
        vec3 hwWater = vec3(0.05, 0.09, 0.1);
        #endif
        float hwUp = smoothstep(0.0, 0.7, hwRw.y);
        vec3 hwEnv = mix(hwWater, hwWater * 2.0 + vec3(0.5) * uSkLight * hwUp, hwUp);
        float hwBelow = 1.0 - smoothstep(uSkSurf - 0.05, uSkSurf + 0.05, hwCoPw.y);
        // Under the water wet fur shines.
        totalEmissiveRadiance += hwEnv * hwF * hwBelow * ${f(C.wetSheen)} * hwCoWet;
      }`,
    );
}
