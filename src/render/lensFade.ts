/**
 * Hunters at the lens (fresh look 2, item 5): parts of a hunter right by the camera are dithered out, as the plants
 * between the camera and the fish are (env/kit.ts plantView), so a body sweeping past the lens is not a dark wall.
 *
 * The code sits in every fish material (fishMesh.ts) and animal material (animals.ts) behind a per-material switch
 * (`uLensOn`, 0 by default), so turning it on for a hunter compiles no new shader program (programKeeper.ts: a
 * compile stalls a frame under software GL, and a hunter's first appearance is the worst moment for one).
 * The Renderer turns it on for the hunters it draws and sets `lensFade` each frame. Tuning: cameraConfig.ts `LENS`.
 */
import * as THREE from 'three';

/** x: 1 on, 0 off (first person, photo mode); y: nearer the lens than this (units) is gone; z: drawn whole from here (both × the material's switch value). */
export const lensFade = { value: new THREE.Vector3(0, 0, 0) };

/**
 * Hunters between the camera and the fish (AI phone playtest 4: a Dolly Varden filling the screen hid the fry it was
 * chasing, two moments before the fry was taken): xyz, the fish in the camera's view space; w, 1 on. Parts of a hunter
 * inside a narrow cone round the line to the fish and nearer than the fish dither out by `lensCone`'s share.
 */
export const lensFish = { value: new THREE.Vector4(0, 0, 0, 0) };
/** x, y: cosines of the cone's outer and inner half-angles; z: the share of the hunter's pixels left out inside it. */
export const lensCone = { value: new THREE.Vector4(0.97, 0.99, 0.7, 0) };

/** The per-material switch: add to the material's own uniforms. */
export const lensUniform = (): { value: number } => ({ value: 0 });

/** Add the fade to a MeshStandardMaterial's shader (call inside onBeforeCompile). `on` is the material's switch. */
export function injectLensFade(shader: THREE.WebGLProgramParametersWithUniforms, on: { value: number }): void {
  shader.uniforms.uLensFade = lensFade;
  shader.uniforms.uLensOn = on;
  shader.uniforms.uLensFish = lensFish;
  shader.uniforms.uLensCone = lensCone;
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      uniform vec3 uLensFade;
      uniform float uLensOn;
      uniform vec4 uLensFish;
      uniform vec4 uLensCone;
      float hwLensHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`,
    )
    .replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
      if (uLensOn > 0.5 && uLensFade.x > 0.5) {
        float hwSeen = smoothstep(uLensFade.y * uLensOn, uLensFade.z * uLensOn, length(vViewPosition));
        if (uLensFish.w > 0.5) {
          vec3 hwP = -vViewPosition;
          float hwPD = max(1e-3, length(hwP));
          float hwFD = max(1e-3, length(uLensFish.xyz));
          float hwCone = smoothstep(uLensCone.x, uLensCone.y, dot(hwP / hwPD, uLensFish.xyz / hwFD));
          float hwBefore = 1.0 - smoothstep(0.85, 0.97, hwPD / hwFD);
          hwSeen *= 1.0 - hwCone * hwBefore * uLensCone.z;
        }
        if (hwSeen < hwLensHash(floor(gl_FragCoord.xy))) discard;
      }`,
    );
}

/**
 * Turn the fade on for every material under an object that has the switch (a hunter's model). `scale` widens the
 * fade's distances for a body far bigger than the frame (the lake's merganser over a fry; AI first-timer playtest):
 * the switch's value is the factor (1 as before; above 0.5 means on).
 */
export function lensFadeOn(obj: THREE.Object3D, scale = 1): void {
  obj.traverse((o) => {
    const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) {
      const u = (m.userData.uniforms as { uLensOn?: { value: number } } | undefined)?.uLensOn ?? (m.userData.lensOn as { value: number } | undefined);
      if (u) u.value = Math.max(1, scale);
    }
  });
}
