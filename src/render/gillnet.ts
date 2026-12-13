/**
 * The return's gillnet lines (render only; reads the sim's `netLine` and `netGap` entities, never writes them).
 *
 * AI first-timer fixes: a player who followed the track died in the nets four times in five.
 * - The mesh hangs from the floats right down to the bed, as the sim's rule has it (a fish meeting a line anywhere
 *   but a gap is caught, at any depth): the old panel stopped 7 u down, over open water the sim did not let a
 *   fish through.
 * - The twine is drawn procedurally (`netMaterial`): antialiased strands near by, a faint grey curtain where the
 *   strands are finer than a pixel, so the net still reads far off and a gap reads as clear water between buoys.
 *   The old texture's strands vanished into the water's fog at a distance while the gaps' white end ropes stayed:
 *   the space between two ropes looked open when it was mesh.
 * - Seen edge-on, a flat panel was nothing at all, and from the lens it collapsed into a solid white wedge (every
 *   strand along the view on top of each other: `aiplay-firsttimer-13-net-white-wedge.png`). The panel now hangs in
 *   soft folds, so edge-on it shows as a grey band, and each strand's brightness eases off at grazing angles.
 * - A pale head rope runs along the floats and a dark lead line along the bed, so the line's top and foot read.
 * The gaps drawn are the sim's gaps exactly (`netGap` centre ± radius). Tuning in netConfig.ts.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Entity } from '../sim/types';
import type { World } from '../sim/world';
import { NET_ENDS, NET_LOOK } from './netConfig';
import { quality } from './quality';
import { MODEL_SCALE } from './scaleConfig';
import { plantView } from './env/kit';

const tmpM = new THREE.Matrix4();

/** The spans of mesh along a net line between its gaps (z ranges), from the sim's gaps. Pure. */
export function netSpans(half: number, gaps: readonly [number, number][]): [number, number][] {
  const sorted = [...gaps].sort((a, b) => a[0] - b[0]);
  const spans: [number, number][] = [];
  let z = -half;
  for (const [g0, g1] of sorted) {
    if (g0 > z) spans.push([z, g0]);
    z = Math.max(z, g1);
  }
  if (z < half) spans.push([z, half]);
  return spans;
}

/** How far the net hangs below the surface at line x: right down to the bed (the sim catches at any depth). */
export function netDepth(w: World, x: number, z: number): number {
  return Math.max(0.5, w.arena.surfaceY - w.arena.floor(x, z) - NET_LOOK.bedClear);
}

/** The folded mesh's sideways offset at a point along the line (u). Pure. */
export function netFold(z: number, y: number): number {
  const F = NET_LOOK.fold;
  return F.amp * Math.sin((z * 2 * Math.PI) / F.period) * (0.6 + 0.4 * Math.sin(y * 0.7 + z * 0.3));
}

/** One net line: the mesh (one draw), head rope and lead line (one draw), floats (one draw), end buoys and ropes. */
export function buildGillnet(w: World, net: Entity): THREE.Object3D[] {
  const x = net.pos.x;
  const half = (net.size?.z ?? 36) / 2;
  const gaps = w
    .live('netGap')
    .filter((g) => Math.abs(g.pos.x - x) < 0.5)
    .map((g) => [g.pos.z - g.radius, g.pos.z + g.radius] as [number, number]);
  const spans = netSpans(half, gaps);
  const out: THREE.Object3D[] = [];
  const panels: THREE.BufferGeometry[] = [];
  const ropes: THREE.BufferGeometry[] = [];
  const floatsAt: number[] = [];
  const F = NET_LOOK.fold;
  for (const [z0, z1] of spans) {
    const width = z1 - z0;
    if (width <= 1e-3) continue;
    const depth = netDepth(w, x, (z0 + z1) / 2);
    const segZ = Math.max(2, Math.ceil(width / F.step));
    const segY = Math.max(1, Math.ceil(depth / NET_LOOK.rowStep));
    // In the net's own frame: u along the line (z), v down from the surface (y), folds across (x).
    const g = new THREE.PlaneGeometry(width, depth, segZ, segY);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const grid = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) + (z0 + z1) / 2; // world z
      const v = pos.getY(i) - depth / 2; // world y (0 at the surface)
      // The ends of each span hang straight (the end ropes), the middle billows.
      const ends = Math.min(1, (u - z0) / F.endEase, (z1 - u) / F.endEase);
      pos.setXYZ(i, x + netFold(u, v) * Math.max(0, ends), v, u);
      grid[i * 2] = u / MODEL_SCALE.netMesh;
      grid[i * 2 + 1] = v / MODEL_SCALE.netMesh;
    }
    g.setAttribute('aGrid', new THREE.BufferAttribute(grid, 2));
    g.deleteAttribute('uv');
    g.computeVertexNormals();
    panels.push(g);
    // Head rope along the floats and the lead line on the bed (thin boxes; vertex colours).
    ropes.push(ropeBox(x, -NET_LOOK.headRope.size / 2, z0, z1, NET_LOOK.headRope.size, NET_LOOK.headRope.colour));
    ropes.push(ropeBox(x, -depth, z0, z1, NET_LOOK.leadLine.size, NET_LOOK.leadLine.colour));
    const floats = Math.max(1, Math.floor(width / 1.6));
    for (let i = 0; i <= floats; i++) floatsAt.push(z0 + (width * i) / floats);
  }
  if (panels.length) {
    const mesh = new THREE.Mesh(mergeGeometries(panels)!, netMaterial());
    mesh.name = 'gillnet';
    // After the water surface (renderOrder 1, no depth write), which otherwise paints over the mesh wherever the view
    // ray goes on to meet the surface: the net's veil stopped in a hard line at the horizon.
    mesh.renderOrder = 2;
    out.push(mesh);
    panels.forEach((p) => p.dispose());
  }
  if (ropes.length) {
    const rope = new THREE.Mesh(mergeGeometries(ropes)!, ropeMaterial(true));
    rope.name = 'gillnetRopes';
    out.push(rope);
    ropes.forEach((r) => r.dispose());
  }
  // All the floats of one line in a single draw call.
  const floatMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(MODEL_SCALE.netFloat, 8, 6), new THREE.MeshStandardMaterial({ color: 0xff7a1a }), Math.max(1, floatsAt.length));
  floatMesh.count = floatsAt.length;
  floatsAt.forEach((fz, i) => floatMesh.setMatrixAt(i, tmpM.makeTranslation(x, -0.02, fz)));
  floatMesh.computeBoundingSphere();
  out.push(floatMesh);
  // Each gap's edges get a big end buoy and a pale rope down the net's end, as real net ends have, so the gaps read
  // from a distance (fresh look).
  const ends: number[] = [];
  for (const [g0, g1] of gaps) {
    if (g0 > -half) ends.push(g0);
    if (g1 < half) ends.push(g1);
  }
  if (ends.length) {
    const N = NET_ENDS;
    const low = quality.envDetail === 0;
    const buoys = new THREE.InstancedMesh(
      new THREE.SphereGeometry(MODEL_SCALE.netFloat * N.buoy * (low ? N.lowBuoy : 1), 10, 8),
      new THREE.MeshStandardMaterial({ color: N.buoyColour, roughness: 0.6, emissive: N.buoyColour, emissiveIntensity: low ? N.lowGlow : N.glow }),
      ends.length,
    );
    const rope: number[] = [];
    ends.forEach((ez, i) => {
      buoys.setMatrixAt(i, tmpM.makeTranslation(x, -0.04, ez));
      rope.push(x, -0.02, ez, x, -netDepth(w, x, ez), ez);
    });
    buoys.computeBoundingSphere();
    const ropeGeo = new THREE.BufferGeometry();
    ropeGeo.setAttribute('position', new THREE.Float32BufferAttribute(rope, 3));
    const c = new THREE.Color(N.ropeColour).multiplyScalar(N.ropeOpacity);
    ropeGeo.setAttribute('color', new THREE.Float32BufferAttribute(rope.map((_, i) => [c.r, c.g, c.b][i % 3]!), 3));
    const lines = new THREE.LineSegments(ropeGeo, ropeMaterial(false));
    lines.frustumCulled = false;
    out.push(buoys, lines);
  }
  return out;
}

function ropeBox(x: number, y: number, z0: number, z1: number, size: number, colour: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(size, size, z1 - z0);
  g.translate(x, y, (z0 + z1) / 2);
  const c = new THREE.Color(colour);
  const n = g.attributes.position!.count;
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) cols.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}

/**
 * The ropes (head rope and lead line, lit from above a little; the gaps' end ropes, unlit lines): their vertex colour,
 * fogged and fading with the fog (far off, fogged pale lines showed as bright dashes over water darkened by depth),
 * and fading out right by the lens.
 */
function ropeMaterial(lit: boolean): THREE.ShaderMaterial {
  const L = NET_LOOK;
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uLens: { value: new THREE.Vector2(L.lens.from, L.lens.to) }, uFogFade: { value: L.fogFade } }]),
    defines: lit ? { LIT: 1 } : {},
    transparent: true,
    depthWrite: lit,
    fog: true,
    vertexColors: true,
    vertexShader: /* glsl */ `
      varying vec3 vC;
      varying vec3 vWorld;
      #include <fog_pars_vertex>
      void main() {
        #ifdef LIT
          vec3 n = normalize(mat3(modelMatrix) * normal);
          vC = color * (0.6 + 0.4 * max(0.0, n.y) + 0.15 * abs(n.x));
        #else
          vC = color;
        #endif
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec2 uLens;
      uniform float uFogFade;
      varying vec3 vC;
      varying vec3 vWorld;
      #include <fog_pars_fragment>
      void main() {
        gl_FragColor = vec4(vC, smoothstep(uLens.x, uLens.y, distance(cameraPosition, vWorld)));
        #include <fog_fragment>
        #ifdef USE_FOG
          gl_FragColor.a *= 1.0 - uFogFade * fogFactor;
        #endif
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * The net's twine: strands drawn from the mesh grid with screen-space antialiasing ("pristine grid"): a strand never
 * drawn thinner than about a pixel but dimmed instead, and where the cells shrink below a few pixels the strands
 * become their average, a faint curtain. Each strand eases off at grazing angles, so a net seen along its length is
 * a soft band, never a solid white sheet. Fogged like the scenery.
 */
export function netMaterial(): THREE.ShaderMaterial {
  const L = NET_LOOK;
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uColour: { value: new THREE.Color(L.colour) },
        uFarColour: { value: new THREE.Color(L.farColour) },
        uStrand: { value: L.strand },
        uMinLine: { value: L.minLine },
        uFar: { value: L.farCover },
        uLine: { value: L.lineAlpha },
        uSheet: { value: L.sheetAlpha },
        uGraze: { value: L.graze },
        uFogFade: { value: L.fogFade },
        uLens: { value: new THREE.Vector2(L.lens.from, L.lens.to) },
        uBetween: { value: L.between },
      },
    ]),
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
    vertexShader: /* glsl */ `
      attribute vec2 aGrid;
      varying vec2 vGrid;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      #include <fog_pars_vertex>
      void main() {
        vGrid = aGrid;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColour;
      uniform vec3 uFarColour;
      uniform float uStrand;
      uniform float uMinLine;
      uniform float uFar;
      uniform float uLine;
      uniform float uSheet;
      uniform float uGraze;
      uniform float uFogFade;
      uniform vec2 uLens;
      uniform float uBetween;
      uniform vec4 uFish;
      varying vec2 vGrid;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      #include <fog_pars_fragment>
      void main() {
        vec2 fw = max(fwidth(vGrid), vec2(1e-4));
        // Distance to the nearest strand, in cells; a strand is drawn at least about a pixel wide, dimmed to keep its share.
        vec2 d = abs(fract(vGrid + 0.5) - 0.5);
        vec2 w = max(vec2(uStrand), fw * 0.75);
        vec2 a = (1.0 - smoothstep(w - fw * 0.5, w + fw * 0.5, d)) * max(vec2(uMinLine), uStrand / w);
        float strands = 1.0 - (1.0 - a.x) * (1.0 - a.y);
        // Cells smaller than a few pixels: a faint even curtain, not shimmering lines.
        float tiny = smoothstep(0.18, 0.5, max(fw.x, fw.y));
        strands = mix(strands, uFar, tiny);
        float facing = abs(dot(normalize(cameraPosition - vWorld), normalize(vNormalW)));
        float graze = mix(uGraze, 1.0, smoothstep(0.04, 0.45, facing));
        float dFrag = distance(cameraPosition, vWorld);
        float alpha = (uSheet + uLine * strands) * graze * smoothstep(uLens.x, uLens.y, dFrag);
        float dFish = distance(cameraPosition, uFish.xyz);
        alpha *= mix(1.0, mix(uBetween, 1.0, smoothstep(dFish - 1.2, dFish + 0.2, dFrag)), uFish.w);
        // Far off the twine is a darker haze in the water, not pale (a pale veil read as a light block).
        gl_FragColor = vec4(mix(uColour, uFarColour, tiny), alpha);
        #include <fog_fragment>
        #ifdef USE_FOG
          gl_FragColor.a *= 1.0 - uFogFade * fogFactor;
        #endif
        #include <colorspace_fragment>
      }
    `,
  });
  // The fish's place (shared with the plants, kit.ts plantView, set each frame by the Renderer; w 0 in first person
  // and photo mode): mesh between the camera and the fish is drawn fainter, so a camera that has swung across a net
  // line still shows the fish (the AI replay: the near mesh filled the screen).
  m.uniforms.uFish = plantView.fish;
  return m;
}
