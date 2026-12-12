/**
 * The camera-like finish of the photoreal look test (render only; used only while look.ts says the real look draws).
 * The scene is drawn into a half-float, multisampled target with its depth, then:
 * - water that eats red light first: each pixel's colour is absorbed over its distance from the camera, per channel,
 *   with the water's own colour scattered back in (the background and the surface, which have no depth, are left);
 * - bloom: a soft glow round bright surface light (a small dual-filter blur of what is brighter than `bloomFrom`);
 * - exposure per place, following the water's light (a camera's auto exposure: night and dusk are lifted, within
 *   limits), and a film curve (three's own AgX or ACES), a little saturation, vignette and film grain;
 * - edges: a cheap edge filter (FXAA) in the final pass by default, or a multisampled scene target (the first test's
 *   4× MSAA cost about as much as the rest of the finish under software GL); the target may be smaller than the screen.
 * It also makes the light the water itself gives (an environment map from the fog colour: dark below, bright toward
 * Snell's window), so physically based scenery and fish catch a soft sheen. Nothing here is drawn with the look off.
 */
import * as THREE from 'three';
import { finishFor, type FinishLook } from './lookConfig';
import { AID_LAYER, LOOK_TUNE, markAidLayer } from './look';
import type { ArenaKind } from '../../sim/stages';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/** Bright parts, a quarter of the pixels (2×2 average), with a soft knee. */
const BRIGHT = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uFrom;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tSrc, vUv + uTexel * vec2(-0.5, -0.5)).rgb + texture2D(tSrc, vUv + uTexel * vec2(0.5, -0.5)).rgb
         + texture2D(tSrc, vUv + uTexel * vec2(-0.5, 0.5)).rgb + texture2D(tSrc, vUv + uTexel * vec2(0.5, 0.5)).rgb;
  c *= 0.25;
  float l = max(c.r, max(c.g, c.b));
  float k = smoothstep(uFrom * 0.7, uFrom * 1.6, l);
  gl_FragColor = vec4(c * k, 1.0);
}`;

/** Dual-filter (Kawase) blur: down samples five taps, up samples eight. */
const DOWN = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
  c += texture2D(tSrc, vUv - uTexel).rgb + texture2D(tSrc, vUv + uTexel).rgb;
  c += texture2D(tSrc, vUv + vec2(uTexel.x, -uTexel.y)).rgb + texture2D(tSrc, vUv - vec2(uTexel.x, -uTexel.y)).rgb;
  gl_FragColor = vec4(c / 8.0, 1.0);
}`;
const UP = /* glsl */ `
uniform sampler2D tSrc;
uniform sampler2D tAdd;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
  vec2 h = uTexel * 0.5;
  vec3 c = texture2D(tSrc, vUv + vec2(-h.x * 2.0, 0.0)).rgb + texture2D(tSrc, vUv + vec2(h.x * 2.0, 0.0)).rgb
         + texture2D(tSrc, vUv + vec2(0.0, -h.y * 2.0)).rgb + texture2D(tSrc, vUv + vec2(0.0, h.y * 2.0)).rgb;
  c += (texture2D(tSrc, vUv + vec2(-h.x, h.y)).rgb + texture2D(tSrc, vUv + vec2(h.x, h.y)).rgb
      + texture2D(tSrc, vUv + vec2(-h.x, -h.y)).rgb + texture2D(tSrc, vUv + vec2(h.x, -h.y)).rgb) * 2.0;
  gl_FragColor = vec4(c / 12.0 + texture2D(tAdd, vUv).rgb, 1.0);
}`;

const FINAL = /* glsl */ `
#include <packing>
${THREE.ShaderChunk.tonemapping_pars_fragment}
uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform sampler2D tBloom;
uniform float uNear;
uniform float uFar;
uniform vec2 uTan;
uniform vec3 uAbsorb;
uniform vec3 uWater;
uniform float uScatter;
uniform float uExposure;
uniform float uBloom;
uniform float uSat;
uniform float uVignette;
uniform float uGrain;
uniform float uLift;
uniform vec3 uWhite;
uniform float uTime;
uniform float uAspect;
uniform vec2 uTexel;
varying vec2 vUv;
float hwHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
#ifdef HW_FXAA
// FXAA (the simple, "console" form): along an edge found from four diagonal neighbours, blend two or four taps.
// Luma is read through a soft roll-off (c / (1 + c)), as the HDR scene is not tone mapped yet.
float hwL(vec3 c) { return dot(c / (1.0 + c), vec3(0.299, 0.587, 0.114)); }
vec3 hwFxaa(vec2 uv) {
  vec3 m = texture2D(tScene, uv).rgb;
  float lNW = hwL(texture2D(tScene, uv + vec2(-1.0, -1.0) * uTexel).rgb);
  float lNE = hwL(texture2D(tScene, uv + vec2(1.0, -1.0) * uTexel).rgb);
  float lSW = hwL(texture2D(tScene, uv + vec2(-1.0, 1.0) * uTexel).rgb);
  float lSE = hwL(texture2D(tScene, uv + vec2(1.0, 1.0) * uTexel).rgb);
  float lM = hwL(m);
  float lo = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
  float hi = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  if (hi - lo < max(0.0312, hi * 0.125)) return m;
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
  float reduce = max((lNW + lNE + lSW + lSE) * 0.03125, 1.0 / 128.0);
  float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + reduce);
  dir = clamp(dir * rcp, -8.0, 8.0) * uTexel;
  vec3 a = 0.5 * (texture2D(tScene, uv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(tScene, uv + dir * (2.0 / 3.0 - 0.5)).rgb);
  vec3 b = a * 0.5 + 0.25 * (texture2D(tScene, uv - dir * 0.5).rgb + texture2D(tScene, uv + dir * 0.5).rgb);
  float lb = hwL(b);
  return (lb < lo || lb > hi) ? a : b;
}
#endif
void main() {
#ifdef HW_FXAA
  vec3 c = hwFxaa(vUv);
#else
  vec3 c = texture2D(tScene, vUv).rgb;
#endif
  float d = texture2D(tDepth, vUv).x;
  // The scene's depth goes to the screen with the picture, so the game's aids can be drawn after it, hidden where
  // scenery stands in front of them (Finish.draw).
  gl_FragDepth = d;
  if (d < 0.99999) {
    float z = -perspectiveDepthToViewZ(d, uNear, uFar);
    vec2 ray = (vUv * 2.0 - 1.0) * uTan;
    float dist = z * sqrt(1.0 + dot(ray, ray));
    vec3 tr = exp(-uAbsorb * dist);
    c = c * tr + uWater * uScatter * (1.0 - tr);
  }
  c += texture2D(tBloom, vUv).rgb * uBloom;
  c += uWater * uLift;
  c *= uExposure * uWhite;
#ifdef HW_ACES
  c = ACESFilmicToneMapping(c);
#else
  c = AgXToneMapping(c);
#endif
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(vec3(0.0), mix(vec3(l), c, uSat));
  vec2 v = (vUv - 0.5) * vec2(uAspect, 1.0);
  c *= 1.0 - uVignette * smoothstep(0.35, 1.05, length(v) * 1.25);
  c += (hwHash(gl_FragCoord.xy + fract(uTime) * 517.0) - 0.5) * uGrain * (0.35 + l);
  gl_FragColor = linearToOutputTexel(vec4(c, 1.0));
}`;

/** The water's own light, for physically based materials: from a sphere dark below, the fog's colour at the horizon, bright overhead. */
const ENV_FRAG = /* glsl */ `
uniform vec3 uWater;
uniform vec3 uSky;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  vec3 c = mix(uWater, uWater * 0.28, smoothstep(0.0, 0.8, -d.y));
  c = mix(c, uWater * 1.8, smoothstep(0.05, 0.6, d.y));
  // Snell's window: the sky squeezed into a cone 48.6° round straight up.
  c = mix(c, uSky, smoothstep(0.58, 0.72, d.y));
  gl_FragColor = vec4(c, 1.0);
}`;

interface Target {
  rt: THREE.WebGLRenderTarget;
  w: number;
  h: number;
}

const passMaterial = (frag: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, defines: {}, depthTest: false, depthWrite: false, toneMapped: false });

export class Finish {
  private readonly post = new THREE.Scene();
  private readonly ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad: THREE.Mesh;
  private readonly bright = passMaterial(BRIGHT, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFrom: { value: 1 } });
  private readonly down = passMaterial(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
  private readonly up = passMaterial(UP, { tSrc: { value: null }, tAdd: { value: null }, uTexel: { value: new THREE.Vector2() } });
  private readonly final = passMaterial(FINAL, {
    tScene: { value: null },
    tDepth: { value: null },
    tBloom: { value: null },
    uNear: { value: 0.05 },
    uFar: { value: 400 },
    uTan: { value: new THREE.Vector2(1, 1) },
    uAbsorb: { value: new THREE.Vector3() },
    uWater: { value: new THREE.Color() },
    uScatter: { value: 0.5 },
    uExposure: { value: 1 },
    uBloom: { value: 0.2 },
    uSat: { value: 1 },
    uVignette: { value: 0.3 },
    uGrain: { value: 0.03 },
    uLift: { value: 0 },
    uWhite: { value: new THREE.Vector3(1, 1, 1) },
    uTime: { value: 0 },
    uAspect: { value: 1 },
    uTexel: { value: new THREE.Vector2(1, 1) },
  });
  private scene: Target | null = null;
  /** Bloom chain: half, quarter, eighth, sixteenth of the screen. */
  private chain: Target[] = [];
  private ups: Target[] = [];
  private readonly size = new THREE.Vector2();
  private black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  look: FinishLook = finishFor('spawnBed');
  private placeKind: ArenaKind | null = null;
  private envGen: THREE.PMREMGenerator | null = null;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private envScene: THREE.Scene | null = null;
  private envMat: THREE.ShaderMaterial | null = null;
  private envColour = new THREE.Color(-1, -1, -1);
  private envAge = 0;

  constructor() {
    // The final pass writes the scene's depth to the screen (always, whatever is there).
    this.final.depthTest = true;
    this.final.depthWrite = true;
    this.final.depthFunc = THREE.AlwaysDepth;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.final);
    this.quad.frustumCulled = false;
    this.post.add(this.quad);
    this.black.needsUpdate = true;
  }

  /** The place's look (exposure and water); called when a stage is built. */
  setPlace(kind: ArenaKind): void {
    this.placeKind = kind;
    this.look = { ...finishFor(kind), ...(LOOK_TUNE as Partial<FinishLook>) };
    this.envColour.setRGB(-1, -1, -1);
  }

  get place(): ArenaKind | null {
    return this.placeKind;
  }

  /**
   * The water's light as an environment map, rebuilt when the water's colour has moved (a few times a stage at most).
   * Returns the texture to set as scene.environment.
   */
  environment(renderer: THREE.WebGLRenderer, water: THREE.Color, sun: number, dt: number): THREE.Texture | null {
    this.envAge += dt;
    const moved = Math.abs(water.r - this.envColour.r) + Math.abs(water.g - this.envColour.g) + Math.abs(water.b - this.envColour.b);
    if (this.envRT && (moved < 0.02 || this.envAge < 1.5)) return this.envRT.texture;
    this.envAge = 0;
    this.envColour.copy(water);
    if (!this.envGen) {
      this.envGen = new THREE.PMREMGenerator(renderer);
      this.envMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: { uWater: { value: new THREE.Color() }, uSky: { value: new THREE.Color() } },
        vertexShader: /* glsl */ `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: ENV_FRAG,
      });
      this.envScene = new THREE.Scene();
      this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), this.envMat));
    }
    const u = this.envMat!.uniforms;
    (u.uWater!.value as THREE.Color).copy(water);
    (u.uSky!.value as THREE.Color).copy(water).multiplyScalar(2.5 + 3 * sun).lerp(new THREE.Color(1, 1, 1), 0.25 * sun);
    const old = this.envRT;
    this.envRT = this.envGen.fromScene(this.envScene!, 0.04);
    old?.dispose();
    return this.envRT.texture;
  }

  /** Exposure now: the place's, moved toward the water's light (its colour's brightness) as a camera's would be. */
  exposureFor(water: THREE.Color): number {
    const L = this.look;
    if (L.adapt <= 0) return L.exposure;
    const key = Math.max(1e-4, 0.2126 * water.r + 0.7152 * water.g + 0.0722 * water.b);
    return L.exposure * THREE.MathUtils.clamp((L.key / key) ** L.adapt, L.adaptRange[0], L.adaptRange[1]);
  }

  /** Draw the scene through the finish to the screen. */
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, water: THREE.Color, time: number): void {
    renderer.getDrawingBufferSize(this.size);
    const L = this.look;
    const w = Math.max(1, Math.floor(this.size.x * L.resolution));
    const h = Math.max(1, Math.floor(this.size.y * L.resolution));
    this.ensure(renderer, w, h, L.aa === 'msaa' ? L.msaa : 0);
    const prev = renderer.getRenderTarget();
    // The game's aids (look.ts, markAid) go on a layer of their own, drawn after the finish (below).
    const aids = markAidLayer(scene);
    const mask = camera.layers.mask;
    camera.layers.disable(AID_LAYER);
    renderer.setRenderTarget(this.scene!.rt);
    renderer.render(scene, camera);
    camera.layers.mask = mask;

    // Bloom.
    let bloom: THREE.Texture = this.black;
    if (L.bloom > 0 && this.chain.length) {
      const c0 = this.chain[0]!;
      this.bright.uniforms.tSrc!.value = this.scene!.rt.texture;
      (this.bright.uniforms.uTexel!.value as THREE.Vector2).set(1 / w, 1 / h);
      this.bright.uniforms.uFrom!.value = L.bloomFrom;
      this.run(renderer, this.bright, c0);
      for (let i = 1; i < this.chain.length; i++) {
        const src = this.chain[i - 1]!;
        this.down.uniforms.tSrc!.value = src.rt.texture;
        (this.down.uniforms.uTexel!.value as THREE.Vector2).set(1 / src.w, 1 / src.h);
        this.run(renderer, this.down, this.chain[i]!);
      }
      let src = this.chain[this.chain.length - 1]!;
      for (let i = this.chain.length - 2; i >= 0; i--) {
        const dst = this.ups[i]!;
        this.up.uniforms.tSrc!.value = src.rt.texture;
        this.up.uniforms.tAdd!.value = this.chain[i]!.rt.texture;
        (this.up.uniforms.uTexel!.value as THREE.Vector2).set(1 / src.w, 1 / src.h);
        this.run(renderer, this.up, dst);
        src = dst;
      }
      bloom = src.rt.texture;
    }

    const u = this.final.uniforms;
    u.tScene!.value = this.scene!.rt.texture;
    u.tDepth!.value = this.scene!.rt.depthTexture;
    u.tBloom!.value = bloom;
    u.uNear!.value = camera.near;
    u.uFar!.value = camera.far;
    const ty = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    (u.uTan!.value as THREE.Vector2).set(ty * camera.aspect, ty);
    (u.uAbsorb!.value as THREE.Vector3).set(...L.absorb);
    (u.uWater!.value as THREE.Color).copy(water);
    u.uScatter!.value = L.scatter;
    u.uExposure!.value = this.exposureFor(water);

    (u.uTexel!.value as THREE.Vector2).set(1 / w, 1 / h);
    u.uBloom!.value = L.bloom;
    u.uSat!.value = L.saturation;
    u.uVignette!.value = L.vignette;
    u.uGrain!.value = L.grain;
    u.uLift!.value = L.lift;
    (u.uWhite!.value as THREE.Vector3).set(...L.white);
    u.uTime!.value = time;
    u.uAspect!.value = w / h;
    this.define('HW_ACES', L.curve === 'aces');
    this.define('HW_FXAA', L.aa === 'fxaa');
    this.quad.material = this.final;
    renderer.setRenderTarget(prev);
    renderer.render(this.post, this.ortho);

    // The aids as the plain look draws them: on the screen after the finish, blended there as before (not through the
    // film curve or the water's absorption, which dimmed additive glows and swelled soft ones), hidden by the scenery
    // in front of them through the depth the final pass wrote.
    if (aids) {
      const bg = scene.background;
      const auto = renderer.autoClear;
      scene.background = null;
      renderer.autoClear = false;
      camera.layers.set(AID_LAYER);
      renderer.render(scene, camera);
      camera.layers.mask = mask;
      scene.background = bg;
      renderer.autoClear = auto;
    }
  }

  /** Free the targets (the look turned off, e.g. Auto stepped down from High). */
  release(): void {
    this.scene?.rt.dispose();
    this.scene = null;
    for (const t of [...this.chain, ...this.ups]) t.rt.dispose();
    this.chain = [];
    this.ups = [];
    this.envRT?.dispose();
    this.envRT = null;
    this.envColour.setRGB(-1, -1, -1);
  }

  private define(name: string, on: boolean): void {
    if ((name in this.final.defines) === on) return;
    if (on) this.final.defines[name] = '';
    else delete this.final.defines[name];
    this.final.needsUpdate = true;
  }

  private run(renderer: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: Target): void {
    this.quad.material = m;
    renderer.setRenderTarget(to.rt);
    renderer.render(this.post, this.ortho);
  }

  private ensure(renderer: THREE.WebGLRenderer, w: number, h: number, samples: number): void {
    if (this.scene && this.scene.w === w && this.scene.h === h && this.scene.rt.samples === samples) return;
    this.release();
    const half = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    const type = half ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const depthTexture = new THREE.DepthTexture(w, h);
    depthTexture.type = THREE.UnsignedIntType;
    const rt = new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: true, depthTexture, samples, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.scene = { rt, w, h };
    const mk = (cw: number, ch: number): Target => ({ rt: new THREE.WebGLRenderTarget(cw, ch, { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), w: cw, h: ch });
    let cw = w;
    let ch = h;
    for (let i = 0; i < 4; i++) {
      cw = Math.max(1, Math.floor(cw / 2));
      ch = Math.max(1, Math.floor(ch / 2));
      this.chain.push(mk(cw, ch));
      if (i < 3) this.ups.push(mk(cw, ch));
    }
  }
}
