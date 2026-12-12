/**
 * The living backdrop behind the title menu: a slow, looping underwater moment drawn
 * by the game's own pieces (the arena's scenery builder, the water surface with
 * Snell's window and the bank above, light shafts, drifting particles, the salmon
 * model), in its own small scene on the game's WebGL renderer.
 *
 * Render only. It reads no World (a stand-in carries the arena and a few scripted
 * patches and weeds for the scenery builders), uses no World.rng and saves nothing.
 * Where the fish are and where the camera drifts is pure (titleScene.ts).
 *
 * Cost: it follows the graphics preset (Low: fewer fish, no shafts, sparse scenery)
 * and a phone draws the Low look whatever the preset; with reduced motion it draws
 * one still frame; nothing is drawn while the tab is hidden. Leaving the title frees
 * every geometry and texture it made and hands its materials to the ProgramKeeper,
 * so compiled shaders stay for the next visit (CLAUDE.md, CPU performance).
 */
import { withPlainLook } from '../look/look';
import * as THREE from 'three';
import type { Entity, EntityKind } from '../../sim/types';
import type { World } from '../../sim/world';
import { fryStage } from '../../sim/stages/fry';
import { oceanStage } from '../../sim/stages/ocean';
import { spawnStage } from '../../sim/stages/spawn';
import type { Arena } from '../../sim/stages';
import { AboveWater } from '../above';
import type { QualityLevel } from '../autoQuality';
import { buildEnvironment, buildGravelPatch, type Detail, type EnvScene } from '../env';
import { buildFishGeometry, fishMaterial, setSwim, type FishLook } from '../fishMesh';
import { quality } from '../quality';
import { frameQuality, pixelRatioFor } from '../qualityRender';
import { LightShafts, MarineSnow, sharedWater, surfaceMaterial } from '../water';
import { warmScene, type WarmJob } from '../shaderWarm';
import { TITLE, TITLE_LEVELS, TITLE_LOOK } from './titleConfig';
import { fishPose, TITLE_PATCHES, TITLE_WEEDS, titleCamera, titleFish, type TitleFish, type TitlePlace } from './titleScene';

interface Built {
  place: TitlePlace;
  level: QualityLevel;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  fog: THREE.FogExp2;
  density: number;
  env: EnvScene;
  stub: World;
  arena: Arena;
  above: AboveWater;
  shafts: LightShafts;
  snow: MarineSnow;
  surface: THREE.ShaderMaterial;
  fish: { f: TitleFish; obj: THREE.Object3D; mesh: THREE.Mesh }[];
  /** Its shaders, compiled a few a frame before the first draw (shaderWarm.ts), so the menu answers meanwhile. */
  warm: WarmJob;
}

const v = new THREE.Vector2();

/** A stand-in entity for the scenery builders (they read kind, position, radius, value and size). */
function prop(id: number, kind: EntityKind, x: number, y: number, z: number, extra: Partial<Entity> = {}): Entity {
  return { id, kind, pos: { x, y, z }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 0.5, state: 'idle', timer: 0, alive: true, ...extra };
}

/** The arena and props of a place, as a minimal World the env builders and the sky can read. */
function standIn(place: TitlePlace): { stub: World; arena: Arena; stage: 'spawn' | 'fry' | 'ocean' } {
  const entities: Entity[] = [];
  const habitat = place === 'river' ? 'river' : place === 'beach' ? 'beach' : 'creek';
  const stage = place === 'lake' ? 'fry' : place === 'sea' ? 'ocean' : 'spawn';
  const stub = {
    fish: { habitat },
    stageId: stage,
    stageTime: 0,
    stage: {},
    entities,
    live: (kind: EntityKind) => entities.filter((e) => e.kind === kind),
  } as unknown as World & { arena: Arena };
  const def = stage === 'fry' ? fryStage : stage === 'ocean' ? oceanStage : spawnStage;
  const arena = def.arena(stub);
  stub.arena = arena;
  let id = 1;
  if (stage === 'spawn') {
    for (const [x, z, cobble] of TITLE_PATCHES) {
      const pz = z + (place === 'beach' ? 1.5 : 0);
      entities.push(prop(id++, 'gravelPatch', x, arena.floor(x, pz), pz, { radius: 2.2, value: 1, size: { x: cobble, y: 0, z: 0 } }));
    }
    // The bank cover as on the grounds (spawn.ts): roots and a log over the creek, a log jam on the river, boulders on a beach.
    if (place === 'beach') for (const x of [18, 24, 30]) entities.push(prop(id++, 'cover', x, arena.floor(x, 4.2) + 0.9, 5.4, { radius: 1.2, size: { x: 2.2, y: 1.6, z: 1.6 } }));
    else entities.push(prop(id++, 'cover', 23, -0.4, 6.8, { radius: 2, size: { x: place === 'river' ? 10 : 18, y: 0.8, z: 2.6 } }));
  } else if (stage === 'fry') {
    for (const [x, z, s] of TITLE_WEEDS) entities.push(prop(id++, 'weed', x, -6, z, { radius: 0.3, value: s }));
  }
  return { stub, arena, stage };
}

export class TitleBackdrop {
  private built: Built | null = null;
  private stale = false;
  private t = 0;
  private stillDrawn = false;
  private lastW = 0;
  private lastH = 0;
  /** A build waits one frame, so the title menu is painted before the scene behind it is made (docs/performance.md, "Load"). */
  private waited = false;
  /** Frames drawn since the page loaded (tests: reduced motion draws one still frame). */
  draws = 0;

  constructor(
    private readonly gl: THREE.WebGLRenderer,
    /** Frees a material, or keeps it if it holds the only copy of a compiled program (ProgramKeeper.release). */
    private readonly release: (m: THREE.Material) => void,
  ) {}

  /** The scene is built (tests, the memory check). */
  get active(): boolean {
    return this.built !== null;
  }

  /** The place now shown, or null. */
  get place(): TitlePlace | null {
    return this.built?.place ?? null;
  }

  /** The graphics level changed: build again at the new level on the next frame. */
  invalidate(): void {
    this.stale = true;
    this.stillDrawn = false;
  }

  /**
   * One frame behind the title. Returns whether it drew (false: tab hidden, or the
   * reduced-motion still frame is already on screen).
   */
  frame(dt: number, place: TitlePlace, opts: { still: boolean; phone: boolean }): boolean {
    if (typeof document !== 'undefined' && document.hidden) return false;
    const level: QualityLevel = opts.phone ? 'low' : quality.level;
    let b = this.built;
    if (!b || this.stale || b.place !== place || b.level !== level) {
      this.dispose();
      if (!this.waited) {
        this.waited = true;
        return false;
      }
      this.waited = false;
      b = this.built = this.build(place, level);
      this.stale = false;
      this.stillDrawn = false;
    }
    // Until its shaders are compiled nothing is drawn: the canvas keeps what it showed, the menu keeps answering.
    if (!b.warm.done) {
      b.warm.step();
      if (!b.warm.done) return false;
    }
    // A lower resolution while the title shows; dispose() gives the game back its own.
    const ratio = this.gamePixelRatio() * TITLE.resolution;
    if (Math.abs(this.gl.getPixelRatio() - ratio) > 1e-3) this.gl.setPixelRatio(ratio);
    const size = this.gl.getSize(v);
    const resized = size.x !== this.lastW || size.y !== this.lastH;
    if (resized) {
      this.lastW = size.x;
      this.lastH = size.y;
      const cam = b.camera;
      cam.aspect = size.x / Math.max(1, size.y);
      // Off-axis: move the picture right so the subject clears the centred menu card (three.js film offset).
      const shift = size.x >= TITLE.shiftFrom ? 2 * (TITLE.subjectX - 0.5) : 0;
      cam.filmOffset = -shift * cam.aspect * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cam.getFilmWidth();
      cam.updateProjectionMatrix();
    }
    if (opts.still && this.stillDrawn && !resized) return false;
    this.t = opts.still ? TITLE.stillAt : this.t + dt;
    this.draw(b, opts.still ? 0 : dt);
    this.stillDrawn = opts.still;
    return true;
  }

  private draw(b: Built, dt: number): void {
    this.draws++;
    const t = this.t;
    const look = TITLE_LOOK[b.place];
    sharedWater.uTime.value = t;
    sharedWater.uLight.value = look.light;
    sharedWater.uSun.value = 1 - 0.3 * look.overcast;
    sharedWater.uSurf.value = 0; // a "Running dry" level left from the last frame of play would dim the caustics here
    for (const { f, obj, mesh } of b.fish) {
      const p = fishPose(f, t);
      obj.position.set(p.x, p.y, p.z);
      obj.rotation.set(p.roll, -p.yaw, p.pitch);
      setSwim(mesh, p.phase, p.amp);
    }
    const cam = titleCamera(b.place, t);
    const a = b.arena;
    // Keep the camera under the surface and clear of the bed, wherever its drift takes it.
    const floor = a.floor(cam.pos[0], cam.pos[2]);
    b.camera.position.set(cam.pos[0], Math.min(a.surfaceY - 0.25, Math.max(floor + 0.35, cam.pos[1])), cam.pos[2]);
    b.camera.lookAt(cam.look[0], cam.look[1], cam.look[2]);
    b.fog.density = b.density;
    frameQuality(b.fog, b.camera, TITLE.far);
    b.env.update(b.stub, dt, b.camera);
    b.surface.uniforms.uFogDensity!.value = b.fog.density;
    b.shafts.update(b.camera, (x, z) => a.floor(x, z), a.surfaceY, t, b.fog.density);
    b.snow.update(b.camera);
    this.gl.render(b.scene, b.camera);
  }

  /** Always the plain look: the photoreal look test (render/look/) is tuned and finished only in play. */
  private build(place: TitlePlace, level: QualityLevel): Built {
    return withPlainLook(() => this.buildPlain(place, level));
  }

  private buildPlain(place: TitlePlace, level: QualityLevel): Built {
    const look = TITLE_LOOK[place];
    const counts = TITLE_LEVELS[level];
    const detail = Math.min(quality.envDetail, level === 'low' ? 0 : level === 'medium' ? 1 : 2) as Detail;
    const { stub, arena } = standIn(place);
    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(look.fog, look.density);
    scene.fog = fog;
    scene.background = fog.color;
    const camera = new THREE.PerspectiveCamera(look.fov, 1, 0.05, TITLE.far);
    this.lastW = this.lastH = 0;

    scene.add(new THREE.HemisphereLight(0xcfe8e2, 0x2a2a20, look.hemi));
    const sun = new THREE.DirectionalLight(look.sunColor, look.sun);
    sun.position.set(20, 60, 10);
    scene.add(sun);

    // The place: terrain, banks, rocks, plants, the depth dome (src/render/env).
    const env = buildEnvironment(stub, { detail, fog });
    scene.add(env.group);
    for (const e of stub.live('gravelPatch')) {
      const base = e.pos.y;
      const g = buildGravelPatch(e.radius, e.size?.x ?? 0.2, detail, (dx, dz) => arena.floor(e.pos.x + dx, e.pos.z + dz) - base);
      g.position.set(e.pos.x, base, e.pos.z);
      scene.add(g);
    }

    // The surface from below, and the bank and sky above it through Snell's window.
    const above = new AboveWater();
    above.build(stub, (x, z) => env.ground(x, z));
    above.setSky(look.sky[0], look.sky[1], look.sky[2]);
    above.setWeather({ overcast: look.overcast, rain: 0, wind: look.wind, ice: 0, season: look.season });
    above.beginBears();
    above.countBodies();
    const surface = surfaceMaterial(fog, above.uniforms, arena.surfaceY);
    const reach = 2 * Math.max(arena.max.x - arena.min.x, arena.max.z - arena.min.z) + 600;
    const surf = new THREE.Mesh(new THREE.PlaneGeometry(reach, reach), surface);
    surf.renderOrder = 1;
    surf.rotation.x = -Math.PI / 2;
    surf.position.set((arena.min.x + arena.max.x) / 2, arena.surfaceY, (arena.min.z + arena.max.z) / 2);
    scene.add(surf);

    const shafts = new LightShafts(10);
    shafts.setCount(Math.min(quality.lightShafts, counts.shafts));
    shafts.setStrength(look.shafts, look.shaftColor);
    scene.add(shafts.group);
    const snow = new MarineSnow();
    snow.setLook(arena.water === 'fresh' ? 'organic' : 'snow');
    snow.setCount(Math.min(quality.marineSnow, counts.snow));
    scene.add(snow.points);

    // The fish.
    const lod = level === 'low' ? 'low' : 'high';
    const fish = titleFish(place, counts.fish, (x, z) => arena.floor(x, z)).map((f) => {
      const silver = f.look === 'ocean';
      const mesh = new THREE.Mesh(
        buildFishGeometry({ depth: f.depth, hump: f.hump, kype: f.kype, yolk: 0 }, f.look as FishLook, { lod }),
        fishMaterial({ metalness: silver ? 0.3 : 0.12, roughness: silver ? 0.35 : 0.5 }),
      );
      const obj = new THREE.Group();
      obj.rotation.order = 'YZX';
      obj.scale.setScalar(f.scale);
      obj.add(mesh);
      scene.add(obj);
      return { f, obj, mesh };
    });
    const warm = warmScene(this.gl, scene, camera, { draw: true });
    return { place, level, scene, camera, fog, density: look.density, env, stub, arena, above, shafts, snow, surface, fish, warm };
  }

  /** The pixel ratio the game draws at (Renderer.applyQuality). */
  private gamePixelRatio(): number {
    return pixelRatioFor(quality, typeof window !== 'undefined' ? window.devicePixelRatio : 1);
  }

  /**
   * Free the scene's GPU resources (leaving the title) and give the game back its resolution.
   * Called in the same frame the game draws, so the resize never shows as a blank frame.
   * Materials go to the ProgramKeeper.
   */
  dispose(): void {
    const b = this.built;
    if (!b) return;
    this.built = null;
    if (Math.abs(this.gl.getPixelRatio() - this.gamePixelRatio()) > 1e-3) this.gl.setPixelRatio(this.gamePixelRatio());
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    b.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) geos.add(m.geometry);
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => mats.add(x));
      else if (mat) mats.add(mat);
    });
    for (const g of geos) g.dispose();
    for (const m of mats) {
      for (const val of Object.values(m)) if (val instanceof THREE.Texture) val.dispose();
      this.release(m);
    }
    b.above.dispose();
    b.scene.clear();
  }
}
