/**
 * The fry's lake nights (pacing stream, render only): the faint moonlit rim, fill light
 * and glow the smolt run's night gives the player's fish (nightConfig.ts), here by how dark
 * the lake is; and zooplankton specks that drift up into the shallows from dusk and sink
 * again at dawn with the sim's plankton (fry.ts planktonDepth), catching the moonlight.
 * Tuning in pacingConfig.ts.
 */
import * as THREE from 'three';
import { fryDay, fryView } from '../sim/stages/fry';
import type { World } from '../sim/world';
import type { FishUniforms } from './fishMesh';
import { NIGHT } from './nightConfig';
import { PACING } from './pacingConfig';
import { quality } from './quality';
import { sharedWater } from './water';

/** 0..1: how far into night the lake is, from the light (0 at dusk light and above, 1 at night light). */
export function nightShare(light: number, duskLight: number, nightLight: number): number {
  return Math.min(1, Math.max(0, (duskLight - light) / Math.max(0.05, duskLight - nightLight)));
}

/**
 * The lake night as drawn (AI first-timer round 8: "the lake's nights are nearly black, with nothing to do but wait"):
 * by how far into night it is, a moonlit share of daylight added to the light the scene is drawn with, and how far
 * the water's colour is drawn toward moonlit blue. Pure; render only.
 */
export function lakeNightLift(light: number, duskLight: number, nightLight: number): { light: number; tint: number } {
  const k = nightShare(light, duskLight, nightLight);
  const C = PACING.fryNight;
  return { light: C.moonLight * k, tint: C.moonTint * k };
}

const black = new THREE.Color(0, 0, 0);
const tmp = new THREE.Color();

/** The player's fish in the dark lake: the smolt night's rim, fill and glow, scaled by how dark it is. */
export function fryNightPlayer(m: THREE.MeshStandardMaterial, k: number): void {
  const C = PACING.fryNight;
  const u = m.userData.uniforms as FishUniforms | undefined;
  m.emissive.copy(tmp.setHex(NIGHT.playerGlow)).multiplyScalar(k * C.glow);
  u?.uRim.value.copy(black).lerp(tmp.setHex(NIGHT.playerRim), k * C.rim);
  u?.uFill.value.copy(black).lerp(tmp.setHex(NIGHT.playerFill), k * C.fill);
}

export class NightPlankton {
  readonly points: THREE.Points;
  private uniforms = {
    uTime: sharedWater.uTime,
    uCam: { value: new THREE.Vector3() },
    uY: { value: -3 },
    uSpread: { value: PACING.fryNight.spread },
    uR: { value: PACING.fryNight.radius },
    uBright: { value: 0 },
    uColor: { value: new THREE.Color(PACING.fryNight.color) },
    uTwinkle: { value: PACING.fryNight.twinkle },
  };

  constructor() {
    const C = PACING.fryNight;
    const n = Math.max(...C.specks);
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    let s = 7;
    const r = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
    for (let i = 0; i < n; i++) {
      pos[i * 3] = r() * 2 - 1;
      pos[i * 3 + 1] = r() * 2 - 1;
      pos[i * 3 + 2] = r() * 2 - 1;
      seed[i] = r();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        uniform float uTime; uniform vec3 uCam; uniform float uY; uniform float uSpread; uniform float uR;
        attribute float aSeed;
        varying float vSeed; varying float vFade;
        void main() {
          // A box of water round the camera that the specks wrap through, drifting a little, centred on the plankton's depth.
          vec3 p = position * vec3(uR, uSpread, uR) + vec3(sin(uTime * 0.07 + aSeed * 40.0) * 0.6, sin(uTime * 0.11 + aSeed * 17.0) * 0.4, cos(uTime * 0.05 + aSeed * 23.0) * 0.6);
          p.xz = mod(p.xz - uCam.xz + uR, 2.0 * uR) - uR + uCam.xz;
          p.y += uY;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          vSeed = aSeed;
          vFade = 1.0 - smoothstep(uR * 0.45, uR, length(p.xz - uCam.xz));
          vFade *= smoothstep(0.0, -0.6, p.y);
          gl_PointSize = clamp(26.0 / -mv.z, 1.0, 3.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uBright; uniform vec3 uColor; uniform float uTime; uniform float uTwinkle;
        varying float vSeed; varying float vFade;
        void main() {
          float d = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
          // Each speck catches the moonlight now and then as it turns.
          float glint = 0.35 + 0.65 * pow(max(0.0, sin(uTime * uTwinkle + vSeed * 60.0)), 6.0);
          gl_FragColor = vec4(uColor * d * glint * vFade * uBright, 1.0);
        }`,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  /** Every frame: shown in the fry's lived summer days, by how dark it is; at the plankton's depth. Returns the night share. */
  update(w: World, camera: THREE.Camera): number {
    const v = fryView(w);
    const lived = v && (v.phase === 'summer' || v.phase === 'second');
    if (!v || !lived) {
      this.points.visible = false;
      return 0;
    }
    const p = w.p;
    const k = nightShare(v.light, p.get('fry.duskLight'), p.get('fry.nightLight'));
    const sunk = fryDay(p, v.clock).sunk;
    const C = PACING.fryNight;
    this.points.geometry.setDrawRange(0, C.specks[quality.envDetail] ?? C.specks[0]!);
    const u = this.uniforms;
    u.uCam.value.copy(camera.position);
    u.uY.value = w.arena.surfaceY - (p.get('fry.duskPlanktonDepth') + (p.get('fry.dayPlanktonDepth') - p.get('fry.duskPlanktonDepth')) * sunk);
    // Seen in the half-light and the dark; by day the plankton is deep and the specks are lost in the bright water.
    u.uBright.value = C.bright * Math.min(1, 0.25 + k) * (1 - sunk * 0.85) * (1 - v.fade);
    this.points.visible = u.uBright.value > 0.01;
    return k;
  }
}
