/**
 * Draws the world. Reads simulation state; never changes it.
 * Fish and animals are built in code (fishMesh.ts, animals.ts); fog and colour carry the scene.
 */
import * as THREE from 'three';
import { alevinView, gravelFlowAt } from '../sim/stages/egg';
import { fryView } from '../sim/stages/fry';
import { fryDaySky, LAKE_SPLASH } from './lakeDay';
import { oceanView, type OceanView } from '../sim/stages/ocean';
import { easeLook, oceanLook, oceanSchools, type OceanLook } from './oceanLook';
import type { ArenaKind } from '../sim/stages';
import { netLineUp, returnLayout, returnUpstream } from '../sim/stages/return';
import { lakeBearOut, lakeView } from '../sim/stages/returnLake';
import { roleOf, spawnState } from '../sim/stages/spawn';
import type { Entity, EntityKind } from '../sim/types';
import { headingVec } from '../sim/vec';
import type { World } from '../sim/world';
import { animalOf, BEAR_FORE_X, createBear, createChar, createGull, createMerganser, createOrca, createSeal, createShark } from './animals';
import { buildEnvironment, buildGravelPatch, type Detail, type EnvScene } from './env';
import { bodyLook } from './bodyChange';
import { SCENT_FLOOR, SCENT_LAKE_SCALE, SCENT_LOOK, SCENT_SCALE, scentNearFade } from './bodyConfig';
import { DRIFT_LOOK } from './foodLookConfig';
import { buildFishGeometry, createFish, schoolSkin, setSwim, shapeKey, type FishLook, type FishShape, type FishUniforms } from './fishMesh';
import { FoodSwarm } from './krill';
import { LightShafts, MarineSnow, sharedWater, surfaceMaterial } from './water';
// The world above the water (sky, shore, the bear's bulk) and splashes: see above.ts, splash.ts.
import { AboveWater } from './above';
import { BEAR_STRIKE } from './aboveConfig';
// Weather and season, lake ice and the people at the nets (render only): see weather.ts, ice.ts, boats.ts.
import { CLEAR, weatherFor, type Weather } from './weather';
import { WEATHER_LOOK } from './weatherConfig';
import { iceMaterial } from './ice';
import { BoatLayer } from './boats';
import { softDisc, Splashes } from './splash';
// Gore: wounds, senescence, death beats and the carcass (render only).
import { GoreLayer } from './gore';
import { OceanLife } from './oceanLife';
import { fryNightPlayer, lakeNightLift, NightPlankton } from './fryNight';
import { lakeWaitLook } from './lakeWait';
import { PACING } from './pacingConfig';
// Cinematic camera moments (render only): see cinematics.ts. Hook is in updateCamera.
import { Cinematics } from './cinematics';
// Photo mode (render only): see photoRig.ts. Hooks in render(), after updateCamera.
import { PhotoRig } from './photoRig';
// Graphics quality (Low/Medium/High/Auto): see quality.ts. Hooks are marked "quality".
import { quality, type Quality } from './quality';
import { adaptDetail, frameQuality, pixelRatioFor, skipInstance } from './qualityRender';
// Fellow migrants on the return and their splashes at the falls (migrants.ts).
import { MIGRANT_FX, MIGRANT_LENS, MigrantLayer } from './migrants';
import { migrantVeil, migrantVeilOn } from './lensVeil';
// The crowd on the spawning grounds: other spawners, their redds and the dead (crowd.ts).
import { CROWD_KINDS, CrowdLayer } from './crowd';
import { Finish } from './look/finish';
import { AID_LAYER, loadLookExtras, lookExtrasPending, markAid, realLook } from './look/look';
import { realAmbient, realCaustics, setSurfaceAnisotropy, setSurfacePlace } from './look/surfaces';
// Performance: keeps shader programs compiled while materials come and go (programKeeper.ts).
import { ProgramKeeper } from './programKeeper';
import { WaterFeel } from './waterFeel';
// Feel pass: the third-person camera rig (collision, lag, look-ahead, shake) and banking into turns.
import { CameraRig, type CameraAim, type CameraProbe } from './cameraRig';
// Camera framing and Documentary view: live threats (threats.ts), the fish's startle and the natural cues (threatCues.ts).
import { activeThreats, threatFocus, type ActiveThreat } from './threats';
import { ThreatCues } from './threatCues';
import { fallsView } from '../sim/stages/falls';
import { TrackGlow, glowTexture } from './trackGlow';
import { YouGlow } from './youGlow';
import { ReddSiteRings } from './reddSites';
import { buildGillnet } from './gillnet';
import { plantView } from './env/kit';
import { BROOD_TINT } from './youGlowConfig';
import { PLANT_NEAR, CAMERA, LENS } from './cameraConfig';
import { stepFrameShift } from './frameShift';
import { lensCone, lensFade, lensFadeOn, lensFish } from './lensFade';
import { bodyCapsule } from './hunterBody';
import type { Capsule } from './hunterLens';
import { SceneryProbe } from './sceneryProbe';
import { access, setAccess } from '../ui/accessibility';
// Scale and looks (scaleConfig.ts): every model's drawn size, eggs, plankton swarms, drifting matter, the smolt run's night.
import { eggRadius, MODEL_SCALE, smoltMateScale } from './scaleConfig';
import { buildEggGeometry, eggMaterial, eggTint } from './eggMesh';
import { pixelsPerUnit, PlanktonSwarm } from './midwater';
import { NIGHT } from './nightConfig';
// The estuary at the end of the smolt run: first light, salinity tint, the halocline, the last parr marks.
import { buildHalocline, dawnFraction, dawnLight, parrLeft, tintBySalinity, updateHalocline, type DawnLight } from './estuary';
import { smoltView } from '../sim/stages/smolt';
import { drawnBedTop, easeLift, restLift, type DrawnPatch } from './bedRest';
// Fish shadows on the bed load with the first stage, not with the title (the title's download budget, tests/smoke/load.spec.ts).
type ShadowModule = typeof import('./fishShadows');
type ScavengerModule = typeof import('./scavengers');
import { BED } from './bedConfig';
import { ReddThreats } from './reddThreats';
import { fleckNearFade, REDD_FX } from './reddThreatsConfig';
import { createSculpin } from './sculpin';
import { SCULPIN_TOP } from '../sim/stages/eggThreats';
import { DryLook } from './dryLook';
import { CHALLENGE_UPSTREAM, strandLean } from './dryConfig';
import { dryView } from '../sim/challenges/dryRun';

export type CameraMode = 'third' | 'first';
const NO_WALLS: readonly never[] = [];
/** How far the surface plane reaches past the arena (world units): beyond the camera's far clip (400). */
const SURFACE_REACH = 420;

const WATER: Record<ArenaKind, { fog: number; density: number; floor: [number, number]; shafts: number; shaftColor: number }> = {
  gravel: { fog: 0x3e5244, density: 0.18, floor: [0x6b6152, 0x8e8270], shafts: 0.0, shaftColor: 0xd8f0e6 },
  lake: { fog: 0x2d5c60, density: 0.05, floor: [0x4d4a3a, 0x6b6650], shafts: 0.247, shaftColor: 0xd8f0e6 },
  river: { fog: 0x3b6a62, density: 0.045, floor: [0x5d5848, 0x8a8068], shafts: 0.209, shaftColor: 0xe2f2e6 },
  ocean: { fog: 0x123d5a, density: 0.032, floor: [0x1d2b33, 0x2b3a42], shafts: 0.285, shaftColor: 0xbfe2ff },
  bayCreek: { fog: 0x36605a, density: 0.042, floor: [0x5a5545, 0x857b63], shafts: 0.209, shaftColor: 0xe0f2e8 },
  spawnBed: { fog: 0x416c5c, density: 0.06, floor: [0x6a604c, 0x9a8c70], shafts: 0.152, shaftColor: 0xe8f4e2 },
  spawnRiver: { fog: 0x3c665e, density: 0.05, floor: [0x5f5848, 0x8d816a], shafts: 0.13, shaftColor: 0xe4f2e6 },
  lakeBeach: { fog: 0x2f6366, density: 0.04, floor: [0x6e6650, 0xa59a7c], shafts: 0.2, shaftColor: 0xe0f2ee },
  // "Running dry": a small, clear late-summer creek, a little greener and warmer-looking than the return's river.
  dryCreek: { fog: 0x46705c, density: 0.05, floor: [0x6a604c, 0x958a6e], shafts: 0.2, shaftColor: 0xeef4dc },
};

interface InstancedKind {
  mesh: THREE.InstancedMesh;
  max: number;
}

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const tmpC = new THREE.Color();
const wxGrey = new THREE.Color();
/** Flood water colour in the redd (silt). */
const SILT = new THREE.Color(0x6e5c3c);
const UP = new THREE.Vector3(0, 1, 0);
const migRipe = new THREE.Color(PACING.lakeWait.migrantRipe);
const veilA = { x: 0, y: 0, z: 0 };
const veilB = { x: 0, y: 0, z: 0 };
/** Ring and circle geometry faces +z. */
const FACING = new THREE.Vector3(0, 0, 1);
const tmpTarget = new THREE.Vector3();
const shotPosV = new THREE.Vector3();
const shotLookV = new THREE.Vector3();
const projV = new THREE.Vector3();
const projF = new THREE.Vector3();
const projD = new THREE.Vector3();
// Per-frame scratch (performance: no allocation in the frame loop).
const tmpE = new THREE.Euler();
const streakX = new THREE.Vector3();
const streakY = new THREE.Vector3();
const streakZ = new THREE.Vector3();
const streakM = new THREE.Matrix4();
/** A camera-facing quad whose long side lies along the world's +x (the lake's drift to the outlet), as seen from the camera. */
function driftStreak(camera: THREE.Camera, at: THREE.Vector3, out: THREE.Quaternion): void {
  streakZ.copy(camera.position).sub(at).normalize();
  streakX.set(1, 0, 0).addScaledVector(streakZ, -streakZ.x);
  if (streakX.lengthSq() < 1e-6) streakX.set(0, 1, 0).addScaledVector(streakZ, -streakZ.y);
  streakX.normalize();
  streakY.crossVectors(streakZ, streakX);
  out.setFromRotationMatrix(streakM.makeBasis(streakX, streakY, streakZ));
}
const smoltE = new THREE.Euler(0, 0, 0, 'YZX');
const camFish = new THREE.Vector3();
const camWant = new THREE.Vector3();
const camLookAt = new THREE.Vector3();
const camH = new THREE.Vector3();

export class Renderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(65, 1, 0.05, 400);
  cameraMode: CameraMode = 'third';
  /** Threats live this frame (threats.ts), the startle and Documentary view's cues (threatCues.ts). */
  threats: ActiveThreat[] = [];
  readonly cues = new ThreatCues(this.scene);
  /** The magnetic track's glows (trackGlow.ts). */
  private readonly trackGlow = new TrackGlow();
  /** "This is you": a soft glow round the player's fish at each stage's start and among the brood (fresh look). */
  private readonly youGlow = new YouGlow(this.scene);
  /** The lake night's moonlit water colour (fryNight.ts lakeNightLift). */
  private readonly moonFog = new THREE.Color();

  /**
   * The view key's tap (src/input/viewKey.ts; camera round 8b): chase and high, the two views that show the fish; from
   * first person, back to the third-person view it came from (kept in access().cameraView).
   */
  toggleView(): void {
    if (this.cameraMode === 'first') this.cameraMode = 'third';
    else setAccess({ cameraView: access().cameraView === 'chase' ? 'high' : 'chase' });
  }

  /** The view key held: through the fish's eyes. */
  firstPerson(): void {
    this.cameraMode = 'first';
  }

  /** For review scripts: low chase, high, then through the fish's eyes, then chase. */
  cycleView(): void {
    if (this.cameraMode === 'first') {
      this.cameraMode = 'third';
      setAccess({ cameraView: 'chase' });
    } else if (access().cameraView === 'chase') setAccess({ cameraView: 'high' });
    else this.cameraMode = 'first';
  }
  /** Scenery detail, 0 (low) to 2 (high); read when a stage is built. */
  /** Scenery detail, from the graphics preset (quality.envDetail). */
  get envDetail(): Detail {
    return quality.envDetail as Detail;
  }
  private env: EnvScene | null = null;
  private stageGroup = new THREE.Group();
  private entityGroup = new THREE.Group();
  private objects = new Map<number, THREE.Object3D>();
  private instanced = new Map<EntityKind, InstancedKind>();
  private player: THREE.Mesh | null = null;
  private playerKey = '';
  private builtFor: unknown = null;
  private builtStage = -1;
  private swimPhase = 0;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private fog = new THREE.FogExp2(0x2d5c60, 0.05);
  private baseDensity = 0.05;
  /** Keeps compiled shader programs alive (programKeeper.ts); the title backdrop frees its materials through it too. */
  readonly programs: ProgramKeeper;
  /** Third-person camera (cameraRig.ts) and what it must not clip into. */
  readonly rig = new CameraRig();
  private scenery = new SceneryProbe();
  private probe: CameraProbe | null = null;
  private hitsSeen = 0;
  private lastMode: 'third' | 'other' = 'other';
  /** Banking: smoothed yaw rate and roll of the player fish (render only). */
  private lastYaw = NaN;
  private yawRate = 0;
  private roll = 0;
  /** "Running dry": the stranded fish's lean onto its side (dryConfig.ts). */
  private strandRoll = 0;
  /** Render-only lift keeping the drawn player fish on top of the drawn bed (bedRest.ts). */
  private playerLift = 0;
  /** Gravel patches as drawn this frame, and the frame's dt, for resting fish on the bed. */
  private patches: DrawnPatch[] = [];
  private frameDt = 0;
  /** 0..1: how far the plants' fade has opened for a fish hidden in the lake's weeds (PLANT_NEAR.hidden). */
  private weedsOpen = 0;
  // Reused by syncEntities every frame.
  private instanceCounts = new Map<EntityKind, number>();
  private seenIds = new Set<number>();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.antialias, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.programs = new ProgramKeeper(this.renderer);
    this.scene.fog = this.fog;
    this.hemi = new THREE.HemisphereLight(0xcfe8e2, 0x2a2a20, 1.1);
    this.sun = new THREE.DirectionalLight(0xffffff, 1.3);
    this.sun.position.set(20, 60, 10);
    this.scene.add(this.hemi, this.sun);
    this.scene.add(this.stageGroup, this.entityGroup, this.shafts.group, this.snow.points, this.food.group, this.splash.group);
    this.scene.add(this.plankton.points, this.plankton.glow, this.boats.group, this.oceanLife.group, this.nightPlankton.points);
    // The photographic look (look/look.ts): drawn only on High; the shadow map is switched on the first time it draws.
    setSurfaceAnisotropy(this.renderer.capabilities.getMaxAnisotropy());
    // The game's aids move to a layer of their own while the photographic look draws (look.ts); the camera sees it.
    this.camera.layers.enable(AID_LAYER);
  }

  /** The photoreal look test's finish (look/finish.ts): made the first time the look draws, so the plain look makes nothing new. */
  private finishMade: Finish | null = null;
  private get finish(): Finish {
    return (this.finishMade ??= new Finish());
  }
  private realOn = false;
  private readonly sunAt = new THREE.Vector3();

  /**
   * The photoreal look, each frame it draws (after the stage has set its light): the water's own light as an
   * environment, a little less flat hemisphere light, and sun shadows from the fish and stones round the player.
   */
  private applyReal(w: World, dt: number): void {
    this.realOn = true;
    // Shadows are made only for the real look: with no light casting them (the plain look) no material takes the
    // shadow code, so switching the map on changes nothing there.
    if (!this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
    }
    if (!this.sun.target.parent) this.scene.add(this.sun.target);
    const L = this.finish.look;
    this.scene.environment = L.env > 0 ? this.finish.environment(this.renderer, this.fog.color, sharedWater.uSun.value * sharedWater.uLight.value, dt) : null;
    this.scene.environmentIntensity = L.env;
    realCaustics.value = L.caustics;
    realAmbient.value = 1 / Math.max(0.1, L.hemiKeep);
    this.hemi.intensity *= L.hemiKeep;
    const sun = this.sun;
    sun.castShadow = L.shadow > 0;
    if (!sun.castShadow) return;
    const sh = sun.shadow;
    if (sh.mapSize.x !== L.shadowMap) {
      sh.mapSize.set(L.shadowMap, L.shadowMap);
      sh.map?.dispose();
      sh.map = null;
    }
    const half = L.shadowSpan / 2;
    const cam = sh.camera;
    if (cam.right !== half) {
      cam.left = -half;
      cam.right = half;
      cam.top = half;
      cam.bottom = -half;
      cam.near = 1;
      cam.far = 90;
      cam.updateProjectionMatrix();
    }
    sh.bias = -0.0008;
    sh.normalBias = 0.02;
    sh.radius = 3;
    sh.intensity = L.shadow;
    // Centred on the fish: the light keeps its direction, moved to look at the player from 45 units out.
    const at = this.player?.position ?? this.camera.position;
    this.sunAt.copy(sun.position).sub(sun.target.position).normalize();
    sun.target.position.set(at.x, w.arena.surfaceY - 2, at.z);
    sun.target.updateMatrixWorld();
    sun.position.copy(sun.target.position).addScaledVector(this.sunAt, 45);
    // Fish cast shadows on the bed (the player, rivals, mates, the crowd); stones and roots were set up with the stage.
    if (this.player) this.player.castShadow = true;
    for (const obj of this.objects.values()) obj.traverse((o) => (o.castShadow = o.userData.look !== undefined || o.castShadow));
    for (const kind of CROWD_KINDS) {
      const inst = this.instanced.get(kind);
      if (inst) inst.mesh.castShadow = true;
    }
  }

  /** Back to the plain look (Auto stepped down from High): no environment, no shadows, targets freed. */
  private leaveReal(): void {
    this.realOn = false;
    this.scene.environment = null;
    this.sun.castShadow = false;
    // The sun as the plain look has it: aimed at the origin from where it is now.
    this.sun.position.sub(this.sun.target.position);
    this.sun.target.position.set(0, 0, 0);
    this.sun.target.removeFromParent();
    this.sun.target.updateMatrixWorld();
    this.renderer.info.autoReset = true;
    this.finishMade?.release();
  }

  /** Weather now (weather.ts), for the sound of rain and wind (App's weather hook). */
  get weather(): Weather {
    return this.wx;
  }
  private wx: Weather = CLEAR;
  /** Playtest and review shots: fix parts of the weather (e.g. { rain: 1 }); null follows the year. */
  weatherOverride: Partial<Weather> | null = null;
  private boats = new BoatLayer();

  /**
   * Weather on top of the stage's own light (after updateAlevin, which sets the light afresh each frame):
   * cloud flattens and dims the light and softens shafts and caustics; the sky, rain, wind and ice go to the surface.
   */
  private applyWeather(w: World): void {
    const c = w.conditions;
    const wx = (this.wx = weatherFor({
      stage: w.stageId,
      flow: c.flow,
      temperature: c.temperature,
      t: w.stageTime,
      fryPhase: fryView(w)?.phase ?? null,
      oceanMoment: oceanView(w)?.moment ?? null,
      oceanSeason: oceanView(w)?.season?.season ?? null,
      flood: alevinView(w)?.floodLevel ?? 0,
    }));
    if (this.weatherOverride) Object.assign(wx, this.weatherOverride);
    this.above.setWeather(wx);
    const L = WEATHER_LOOK;
    const oc = wx.overcast;
    const sun = 1 - (1 - L.sunUnderCloud) * oc;
    sharedWater.uSun.value = sun;
    this.sun.intensity *= sun;
    this.hemi.intensity *= 1 - (1 - L.hemiUnderCloud) * oc;
    // Flatter, greyer water under cloud.
    const f = this.fog.color;
    const grey = 0.3 * f.r + 0.59 * f.g + 0.11 * f.b;
    f.lerp(wxGrey.setRGB(grey, grey, grey), 0.2 * oc).multiplyScalar(1 - (1 - L.fogUnderCloud) * oc);
    (this.scene.background as THREE.Color).copy(f);
    this.shafts.setWeather(1 - (1 - L.shaftsUnderCloud) * oc);
    this.boats.update(w.stageTime, wx.wind, sun, this.above, this.camera);
    this.above.countBodies();
  }

  /** Ocean food patch: krill swarm with small fish and squid (krill.ts). */
  private food = new FoodSwarm(this.fog);
  /** The fry's food: each plankton bite drawn as a small swarm (midwater.ts). */
  private plankton = new PlanktonSwarm(this.fog);
  /** The player's own egg before hatching (eggMesh.ts), and the egg material's eye strength. */
  private ownEgg: THREE.Mesh | null = null;
  /** Egg stage: silt and the low-oxygen pocket (reddThreats.ts). */
  private reddThreats: ReddThreats | null = null;
  private eggEyed: { value: number } | null = null;

  /** Gore layer (src/render/gore.ts): wounds, wear, the death beat and the carcass. App sets its mode. */
  readonly gore = new GoreLayer(this.scene);
  /** Cinematic camera moments (src/render/cinematics.ts). App feeds it sim events. */
  readonly cinematics = new Cinematics();
  /** Photo mode (src/render/photoRig.ts): its free camera and picture pass. App opens and closes it. */
  readonly photo = new PhotoRig();
  private shafts = new LightShafts(10);
  private snow = new MarineSnow();
  private surfaceMat: THREE.ShaderMaterial | null = null;
  private above = new AboveWater();
  private splash = new Splashes();
  /**
   * Gulls, the eagle and carcasses on the spawning grounds (src/render/scavengers.ts): a file of its own, loaded with the
   * first stage built (as the fish shadows), so the title's download stays in its budget (review 20). Until it arrives,
   * or if it can't be fetched, the grounds have no scavengers.
   */
  private scavengers: InstanceType<ScavengerModule['ScavengerLayer']> | null = null;
  private scavengerLoad: Promise<void> | null = null;
  private loadScavengers(): void {
    this.scavengerLoad ??= import('./scavengers')
      .then((m) => {
        this.scavengers = new m.ScavengerLayer();
        this.scene.add(this.scavengers.group);
      })
      .catch(() => {
        // Offline or the file missing: the grounds play on without scavengers.
      });
  }
  /** Pacing stream: seabirds on the sea overhead (oceanLife.ts), the fry's moonlit plankton (fryNight.ts), the lake wait's days (lakeWait.ts). */
  private oceanLife = new OceanLife();
  private nightPlankton = new NightPlankton();
  private lakeLook = lakeWaitLook(0, 0);
  /** Bears drawn this frame (syncEntities), for their splashes and their shape above the water. */
  private bearsSeen: THREE.Object3D[] = [];
  private migrants = new MigrantLayer();
  private crowd = new CrowdLayer();
  private crowdGround: (x: number, z: number) => number = () => 0;

  /** Graphics quality changed (quality.ts). rebuild: materials or geometry depend on it, so build the stage again. */
  applyQuality(q: Quality, rebuild: boolean): void {
    this.renderer.setPixelRatio(pixelRatioFor(q, window.devicePixelRatio));
    this.shafts.setCount(q.lightShafts);
    this.snow.setCount(q.marineSnow);
    if (rebuild) this.builtStage = -1;
  }

  resize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  /**
   * The picture's shift on a short touch screen (shares of the window: + moves the scene right, + down), as drawn now,
   * and the one asked for (ui/fishFrame.ts; AI phone playtest 4: the fish was framed under the Field guide box and the
   * controls). A shift of the camera's view window: the camera and everything it reads stay where they are.
   */
  readonly frameShift = { x: 0, y: 0 };
  private frameTarget = { x: 0, y: 0 };

  /** How long the shift asked for has stayed the same (s): with Reduced motion the picture cuts to it once settled. */
  private frameHeld = 0;

  setFrameTarget(x: number, y: number): void {
    if (Math.abs(x - this.frameTarget.x) > 1e-4 || Math.abs(y - this.frameTarget.y) > 1e-4) this.frameHeld = 0;
    this.frameTarget.x = x;
    this.frameTarget.y = y;
  }

  private applyFrameShift(dt: number, none: boolean): void {
    // Eased; at once with Reduced motion, and dropped at once for a cinematic, a death beat, first person and photo
    // mode (owner, 13 Dec: frameShift.ts).
    this.frameHeld += Math.max(0, dt);
    const s = stepFrameShift(this.frameShift, this.frameTarget, dt, none, access().reducedMotion, this.frameHeld);
    const cam = this.camera;
    if (s.x === 0 && s.y === 0) {
      if (cam.view?.enabled) cam.clearViewOffset();
      return;
    }
    const fh = 1000;
    const fw = fh * cam.aspect;
    const v = cam.view;
    if (v?.enabled && v.fullWidth === fw && v.offsetX === -s.x * fw && v.offsetY === -s.y * fh) return;
    cam.setViewOffset(fw, fh, -s.x * fw, -s.y * fh, fw, fh);
  }

  /** Screen position (0..1) of a world point, and whether it is behind the camera. */
  project(x: number, y: number, z: number): { x: number; y: number; behind: boolean } {
    // Called for every threat marker every frame: reuse vectors.
    const v = projV.set(x, y, z);
    const forward = this.camera.getWorldDirection(projF);
    const behind = projD.copy(v).sub(this.camera.position).dot(forward) < 0;
    v.project(this.camera);
    return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, behind };
  }

  get drawCalls(): number {
    return this.renderer.info.render.calls;
  }

  /** The world's stage is not built yet: App builds it behind the stage card first (src/app/stagePrep.ts). */
  needsBuild(w: World): boolean {
    return this.builtFor !== w || this.builtStage !== w.stageIndex || this.lastArena !== w.arena;
  }

  /**
   * Build and set up the frame for `w` as `render` would, without drawing it: behind the stage card, so its
   * shaders can be warmed (shaderWarm.ts) before the first frame is drawn (docs/performance.md, "Load").
   */
  prepare(w: World): void {
    this.holdDraw = true;
    try {
      this.render(w, 0);
    } finally {
      this.holdDraw = false;
    }
  }

  private holdDraw = false;

  render(w: World, frameDt: number): void {
    // Photo mode: the picture holds still (no time passes in the scene) and its own camera replaces the play camera.
    const photo = this.photo.active;
    if (photo) frameDt = 0;
    if (this.needsBuild(w)) this.buildStage(w);
    // The surface follows the water level ("Running dry"; every other stage keeps it at 0), and the skyline with it.
    if (this.dryLook.update(w, this.surface, this.surfaceMat, this.above)) this.above.build(w, (x, z) => this.groundAt(w, x, z));
    this.threats = w.status === 'playing' ? activeThreats(w) : [];
    this.cues.update(w, this.threats, frameDt, access().documentaryView, (x, z) => this.groundAt(w, x, z));
    this.cues.applyLook(this.instanced);
    this.frameDt = frameDt;
    this.collectPatches(w);
    this.crowd.update(frameDt);
    this.crowdGround = (x, z) => this.groundAt(w, x, z);
    this.syncEntities(w);
    const px = pixelsPerUnit(this.renderer, this.camera);
    this.food.update(w.stageId === 'ocean' ? w.live('herring') : [], w.stageTime, px, this.fog.density, oceanView(w)?.patches.find((p) => p.rich) ?? null);
    this.plankton.update(w.stageId === 'fry' ? w.live('plankton') : [], w.stageTime, px, this.fog, sharedWater.uLight.value);
    this.syncPlayer(w, frameDt);
    if (photo) {
      plantView.fish.value.w = 0;
      lensFade.value.x = 0;
      lensFish.value.w = 0;
      this.applyFrameShift(0, true);
      this.photo.place(this.camera, w, this.player);
    }
    else {
      this.updateCamera(w, frameDt);
      this.applyFrameShift(frameDt, this.cameraMode === 'first' || !!this.cinematics.active || w.status !== 'playing');
    }
    this.player?.updateMatrixWorld();
    this.youGlow.update(w, this.player, photo || this.cues.doc);
    this.gore.update(w, frameDt, this.player, this.objects, this.camera, { wide: this.lensCare && this.cameraMode !== 'first' && !photo, reducedMotion: access().reducedMotion, probe: this.cameraProbe(w) });
    // Scavengers: after the gore layer has laid the carcass down at the end of a life.
    const end = this.gore.endScene;
    this.scavengers?.update(w, frameDt, { bears: this.bearsSeen, objects: this.objects, ending: end && end !== 'spent' && this.player ? this.player.position : null, ground: (x, z) => this.groundAt(w, x, z), gore: this.gore.mode === 'unflinching' ? 1 : 0 });
    this.above.beginBears();
    for (const obj of this.bearsSeen) {
      obj.updateMatrixWorld(true);
      this.splash.track(obj, w.arena.surfaceY, true, frameDt);
      this.above.trackBear(obj, this.camera);
    }
    this.migrants.update(w, frameDt, this.splash, this.player);
    if (w.stageId === 'fry') this.mergSplashes(w, frameDt);
    this.splash.update(frameDt, w.arena.surfaceY);
    // The lake wait: the weeks pass as days, faster while the fish rests (lakeWait.ts); the water's clock runs with it.
    const lake = w.stageId === 'return' ? lakeView(w) : null;
    const waiting = !!lake && lake.entered && lake.inside && lake.ripe < 1;
    lakeWaitLook(waiting ? lake.ripe : 0, waiting ? lake.rest : 0, this.lakeLook, access().reducedMotion);
    sharedWater.uTime.value += frameDt * this.lakeLook.lapse;
    this.oceanLife.update(w, frameDt, this.camera);
    const nightK = this.nightPlankton.update(w, this.camera);
    if (w.stageId === 'fry' && this.player) fryNightPlayer(this.player.material as THREE.MeshStandardMaterial, nightK);
    this.env?.update(w, frameDt, this.camera);
    this.updateAlevin(w, frameDt);
    this.applyWeather(w);
    this.updateHidingSpots(w);
    this.reddSites.update(w, frameDt, this.cues.doc);
    frameQuality(this.fog, this.camera, 400); // quality: fog scale and far clip
    if (this.surfaceMat) this.surfaceMat.uniforms.uFogDensity!.value = this.fog.density;
    this.shafts.update(this.camera, (x, z) => w.arena.floor(x, z), w.arena.surfaceY, sharedWater.uTime.value, this.fog.density);
    this.snow.update(this.camera);
    this.layShadows(w);
    const real = realLook();
    if (real) this.applyReal(w, frameDt);
    else if (this.realOn) this.leaveReal();
    if (this.holdDraw) return;
    if (photo) this.photo.draw(this.renderer, this.scene, this.camera);
    else this.redraw();
  }

  /**
   * Draw the frame as set up (the plain look, or the photoreal look through its finish). Also used by scripts/perf.mjs
   * to time one frame's drawing without the frame's updates.
   */
  redraw(): void {
    // The plain look, or the real look without its finish (lookConfig.ts, `post`): straight to the screen.
    if (!this.realOn || !this.finish.look.post) {
      this.renderer.info.autoReset = true;
      this.renderer.render(this.scene, this.camera);
      return;
    }
    // The finish draws several passes: count all of them as the frame's draw calls.
    const info = this.renderer.info;
    info.autoReset = false;
    info.reset();
    this.finish.draw(this.renderer, this.scene, this.camera, this.fog.color, sharedWater.uTime.value);
  }

  /** Photo mode: open the free camera where the camera is now. */
  beginPhoto(w: World): void {
    this.photo.begin(this.camera, w, (x, z) => this.groundAt(w, x, z));
  }

  /** Photo mode: close it; the play camera takes over again next frame, unchanged. */
  endPhoto(): void {
    this.photo.end(this.camera);
  }

  /** Photo mode: draw the current picture at width × height and read it back (RGBA, top row first). */
  capturePhoto(width: number, height: number): Uint8ClampedArray<ArrayBuffer> {
    return this.photo.capture(this.renderer, this.scene, this.camera, width, height);
  }

  private lastArena: unknown = null;
  private spotRings: THREE.Mesh[] = [];
  /** A female's two marked redd sites, while she chooses (reddSites.ts). */
  private readonly reddSites = new ReddSiteRings(this.scene);

  /** Jack role: rings under the bank show hiding spots; green is yours, red is another jack's. */
  private updateHidingSpots(w: World): void {
    const s = spawnState(w);
    const show = !!s && s.role === 'jack';
    if (!show) {
      for (const r of this.spotRings) r.visible = false;
      return;
    }
    while (this.spotRings.length < s.spots.length) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.85, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      this.scene.add(ring);
      this.spotRings.push(ring);
    }
    s.spots.forEach((sp, i) => {
      const ring = this.spotRings[i];
      if (!ring) return;
      ring.visible = true;
      // Lie flat on the sloping bed so the whole ring shows.
      const f = (x: number, z: number) => w.arena.floor(x, z);
      ring.position.set(sp.x, f(sp.x, sp.z) + 0.07, sp.z);
      ring.quaternion.setFromUnitVectors(FACING, tmpTarget.set(f(sp.x - 0.5, sp.z) - f(sp.x + 0.5, sp.z), 1, f(sp.x, sp.z - 0.5) - f(sp.x, sp.z + 0.5)).normalize());
      const owner = s.owners[i];
      (ring.material as THREE.MeshBasicMaterial).color.setHex(owner === 0 ? 0x8fa04a : owner === -1 ? 0xdfe8dc : 0xd9473a);
      // Documentary view: just a faint mark on the gravel.
      (ring.material as THREE.MeshBasicMaterial).opacity = this.cues.doc ? 0.14 : 0.55;
    });
  }
  private waterFeel = new WaterFeel(this.scene);
  /** "Running dry": the moving level, the wet band, the data center above (dryLook.ts). */
  private readonly dryLook = new DryLook();
  private surface: THREE.Mesh | null = null;
  private dawnL: DawnLight | undefined;
  private halocline: THREE.Mesh | null = null;
  private hemi!: THREE.HemisphereLight;
  private sun!: THREE.DirectionalLight;
  private baseFog = new THREE.Color();
  private flow: THREE.InstancedMesh | null = null;
  private flowPts: THREE.Vector3[] = [];

  private seaLook = oceanLook({ season: null, warmth: 'typical', moment: null });
  /** A new stage starts on its own look, not eased from the last life's last season. */
  private seaSnap = true;
  private seaTarget = oceanLook({ season: null, warmth: 'typical', moment: null });
  /** The ocean's look for this frame, eased toward the season's (sets the base fog, shafts and far schools). */
  private oceanLookNow(sea: OceanView, frameDt: number): OceanLook {
    oceanLook(sea, this.seaTarget);
    // Cut straight to the new look while a skip has the screen dark; ease otherwise.
    const L = sea.fade > 0.85 || this.seaSnap ? easeLook(this.seaLook, this.seaTarget, 10) : easeLook(this.seaLook, this.seaTarget, frameDt);
    this.seaSnap = false;
    this.baseFog.copy(L.fog);
    this.shafts.setStrength(WATER.ocean.shafts * L.shafts, WATER.ocean.shaftColor);
    oceanSchools.uAmount.value = L.schools;
    return L;
  }

  /** Egg stage: daylight, the flow made visible as drifting flecks. */
  private updateAlevin(w: World, frameDt: number): void {
    const v = alevinView(w);
    if (!v) {
      // Smolts run at night (advisor): a darker, moonlit river.
      const night = w.stageId === 'smolt';
      // Fry and ocean moments set their own light: dusk, winter, autumn, and dark time skips.
      const fry = fryView(w);
      const sea = oceanView(w);
      const moment = fry ?? sea;
      const dim = (moment?.light ?? 1) * this.lakeLook.light;
      // The sky above: night for the smolt run; dusk and winter in the lake; an autumn evening for the maturation reveal.
      const skyLight = 1 - 0.9 * (moment?.fade ?? 0);
      if (night) {
        // A real night (nightConfig.ts): moonlight from above, dark water, the school lit faintly;
        // brightening to first light from the river mouth across the estuary (estuaryConfig.ts).
        const t = dawnFraction(w);
        const L = (this.dawnL = dawnLight(t, this.dawnL));
        if (t < 0.5) this.above.setSky('night', 'dusk', t * 2, skyLight);
        else this.above.setSky('dusk', 'day', (t - 0.5) * 2, skyLight);
        this.hemi.color.copy(L.sky);
        this.hemi.groundColor.copy(L.ground);
        this.hemi.intensity = L.hemi * dim;
        this.sun.color.copy(L.sun);
        this.sun.position.copy(L.sunDir).multiplyScalar(60);
        this.sun.intensity = L.sunStrength * dim;
        this.fog.density = this.baseDensity * L.fogDensity * (1 + 30 * (moment?.fade ?? 0));
        sharedWater.uLight.value = L.water * dim;
        this.fog.color.copy(L.fog).multiplyScalar(dim);
        // Brackish water: tea-brown river water above the halocline, green-grey sea water below it.
        tintBySalinity(this.fog.color, w, this.camera.position);
        (this.scene.background as THREE.Color).copy(this.fog.color);
        this.shafts.setStrength(L.shafts, L.shaftColor.getHex());
        const schoolKind = 'smolt';
        const school = this.instanced.get(schoolKind)?.mesh.material as THREE.MeshStandardMaterial | undefined;
        school?.emissive.setHex(NIGHT.schoolGlow).multiplyScalar(L.glow);
        updateHalocline(this.halocline, frameDt);
        return;
      }
      else if (fry?.phase === 'winter') this.above.setSky('winter', 'winter', 0, skyLight);
      else if (fry && (fry.phase === 'summer' || fry.phase === 'second')) {
        // The lake day: day to dusk as the light falls to dusk level, then dusk to night (stars) below it; dawn runs it back.
        const k = fryDaySky(fry.light, w.p.get('fry.duskLight'), w.p.get('fry.nightLight'));
        this.above.setSky(k.from, k.to, k.k, skyLight);
      } else if (sea) {
        // The ocean route: coastal green, offshore blue, dark winter water; an autumn evening sky (oceanLook.ts).
        const L = this.oceanLookNow(sea, frameDt);
        if (L.sky === 'winter') this.above.setSky('winter', 'winter', 0, skyLight);
        else this.above.setSky('day', L.sky === 'autumn' ? 'dusk' : 'day', L.sky === 'autumn' ? 0.4 : 0, skyLight);
      } else this.above.setSky('day', 'dusk', this.lakeLook.dusk, skyLight);
      // The lake's nights (AI first-timer round 8: near black, with nothing to see): a moonlit floor under the light the
      // scene is drawn with, and the water's colour drawn toward moonlit blue (fryNight.ts `lakeNightLift`; render only,
      // the sim's light and every hunter's sight are unchanged).
      const lift = fry && (fry.phase === 'summer' || fry.phase === 'second') ? lakeNightLift(fry.light, w.p.get('fry.duskLight'), w.p.get('fry.nightLight')) : null;
      const seen = dim + (lift?.light ?? 0) * (1 - (moment?.fade ?? 0));
      this.hemi.intensity = (night ? 0.55 : 1.1) * seen;
      this.sun.intensity = (night ? 0.45 : 1.3) * dim;
      // Time skips close in with dark water, then open on the next moment.
      this.fog.density = this.baseDensity * (sea ? this.seaLook.density : 1) * (1 + 30 * (moment?.fade ?? 0));
      sharedWater.uLight.value = (night ? 0.45 : 1) * dim;
      // Deeper water is darker.
      const depth = Math.max(0, w.arena.surfaceY - this.camera.position.y);
      this.fog.color.copy(this.baseFog).multiplyScalar((1 - Math.min(0.55, depth / 45)) * (night ? 0.55 : 1) * dim);
      if (lift && lift.tint > 0) this.fog.color.lerp(this.moonFog.setHex(PACING.fryNight.moonFog).multiplyScalar(1 - (moment?.fade ?? 0)), lift.tint);
      // The return in a warm year: cool refuges clearer and bluer, hot shallows hazier; seeps shimmer.
      this.waterFeel.tint(this.fog, w, frameDt);
      this.waterFeel.update(w, frameDt);
      (this.scene.background as THREE.Color).copy(this.fog.color);
      return;
    }
    // The player's own egg, until it hatches: its eyes darken as hatching nears.
    if (this.ownEgg) {
      this.ownEgg.visible = v.phase === 'egg';
      const r = eggRadius(0);
      this.ownEgg.position.set(w.body.pos.x, w.arena.floor(w.body.pos.x, w.body.pos.z) + r * 0.9, w.body.pos.z);
    }
    if (this.eggEyed) this.eggEyed.value = 0.4 + 0.6 * Math.min(1, w.stageTime / Math.max(0.1, w.p.get('alevin.eggPhase')));
    // The flood: the water rises, darkens and clouds with silt, then clears.
    const flood = v.floodLevel;
    const light = (v.phase === 'egg' ? 0.8 : v.light) * (1 - 0.35 * flood);
    sharedWater.uLight.value = light;
    this.hemi.intensity = 0.2 + 0.95 * light;
    this.sun.intensity = 0.1 + 1.3 * light;
    this.fog.color.copy(this.baseFog).lerp(SILT, 0.75 * flood).multiplyScalar(0.25 + 0.75 * light);
    this.fog.density = this.baseDensity * (1 + 2.5 * flood);
    // Silt clouding the water and the still pocket (reddThreats.ts).
    const silt = this.reddThreats?.update(w, frameDt, this.fog, this.camera.position);
    if (silt?.dim) {
      sharedWater.uLight.value *= 1 - silt.dim;
      this.hemi.intensity *= 1 - silt.dim;
      this.sun.intensity *= 1 - silt.dim;
    }
    (this.scene.background as THREE.Color).copy(this.fog.color);
    const flow = this.flow;
    if (!flow) return;
    const flooding = v.flood === 'flood';
    const speed = flooding ? 3.4 : v.pulse ? 2.4 : v.warning || v.flood === 'warning' ? 1.2 + flood : 0.5;
    const dx = Math.cos(v.currentAngle) * speed * frameDt;
    const dz = Math.sin(v.currentAngle) * speed * frameDt;
    this.flowPts.forEach((pt, i) => {
      // Where silt clogs the gravel the flecks slow; in the still pocket they stop (eggThreats.ts gravelFlow).
      const k = gravelFlowAt(w, pt.x, pt.z, pt.y);
      pt.x += dx * k;
      pt.z += dz * k;
      if (Math.hypot(pt.x, pt.z) > 2.6) {
        // Re-enter on the upstream side.
        const a = v.currentAngle + Math.PI + (Math.random() - 0.5) * 2;
        pt.set(Math.cos(a) * 2.5, -1.55 + Math.random() * 0.8, Math.sin(a) * 2.5);
      }
      // Shrunk away right at the lens, where one fleck was a large pale blob (fresh look 2).
      const near = fleckNearFade(pt.distanceTo(this.camera.position));
      tmpS.set((flooding ? 2.4 : v.pulse ? 3 : 1.4) * near, near, near);
      tmpQ.setFromAxisAngle(UP, -v.currentAngle);
      flow.setMatrixAt(i, tmpM.compose(pt, tmpQ, tmpS));
    });
    flow.instanceMatrix.needsUpdate = true;
  }

  private clearGroup(g: THREE.Group): void {
    for (const child of [...g.children]) {
      g.remove(child);
      child.traverse((o) => {
        // Long-lived resources the Renderer owns and reuses every stage (e.g. the track glow's material).
        if (o.userData.shared) return;
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        // Textures made per stage (e.g. the gillnet mesh) are freed with their materials.
        const free = (x: THREE.Material) => {
          (x as THREE.MeshBasicMaterial).map?.dispose();
          this.programs.release(x);
        };
        if (Array.isArray(mat)) mat.forEach(free);
        else if (mat) free(mat);
      });
    }
  }

  private buildStage(w: World): void {
    this.loadShadows();
    this.loadScavengers();
    this.seaSnap = true;
    this.builtFor = w;
    this.builtStage = w.stageIndex;
    this.lastArena = w.arena;
    this.clearGroup(this.stageGroup);
    this.clearGroup(this.entityGroup);
    this.objects.clear();
    this.instanced.clear();
    this.player = null;
    this.playerKey = '';
    const a = w.arena;
    const look = WATER[a.kind];
    this.fog.color.setHex(look.fog);
    this.baseFog.setHex(look.fog);
    this.baseDensity = look.density;
    this.flow = null;
    this.reddThreats = null;
    this.scene.background = new THREE.Color(look.fog);
    // Day light colours (the smolt run's night sets its own every frame).
    this.hemi.color.setHex(0xcfe8e2);
    this.hemi.groundColor.setHex(0x2a2a20);
    this.sun.color.setHex(0xffffff);
    this.sun.position.set(20, 60, 10);
    // Fine marine snow at sea; drifting organic matter in fresh water (water.ts).
    this.snow.setLook(a.water === 'fresh' ? 'organic' : 'snow');
    this.ownEgg = null;

    // The place itself: terrain, banks, rocks, plants (src/render/env).
    // Built before the photographic look's extras arrived (a look switched on in play): built again once they have.
    if (lookExtrasPending()) void loadLookExtras().then((ok) => ok && this.builtFor === w && (this.builtStage = -1));
    setSurfacePlace(a.kind);
    this.env = buildEnvironment(w, { detail: this.envDetail, fog: this.fog });
    this.stageGroup.add(this.env.group);
    // The photoreal look test: the place's exposure and water, and which scenery takes and casts the sun's shadows.
    if (realLook()) {
      this.finish.setPlace(a.kind);
      this.env.group.traverse((o) => {
        const surf = ((o as THREE.Mesh).material as THREE.Material | undefined)?.userData?.surface as unknown;
        if (!surf) return;
        o.receiveShadow = true;
        o.castShadow = this.finish.look.stoneShadows && (surf === 'rock' || surf === 'bark' || surf === 'moss' || surf === 'wetrock');
      });
    }
    this.scenery.build(this.env.group);
    this.rig.reset();
    this.cues.reset();
    this.probe = null;
    const sx = a.max.x - a.min.x;
    const sz = a.max.z - a.min.z;
    if (w.stageId === 'smolt') this.shafts.setStrength(NIGHT.shafts, NIGHT.shaftColor);
    else this.shafts.setStrength(look.shafts, look.shaftColor);
    // The estuary's halocline: a faint shimmer where the fresher top layer meets the salt water below.
    this.halocline = buildHalocline(w);
    if (this.halocline) this.stageGroup.add(this.halocline);

    // The surface, seen from below, and the world above it seen through Snell's window ("Running dry" adds its data center).
    this.dryLook.build(w, this.above);
    this.above.build(w, (x, z) => this.groundAt(w, x, z));
    // Gillnet skiffs at the ends of the return's net lines (boats.ts).
    this.boats.build(w, (x, z) => w.arena.floor(x, z));
    this.splash.clear();
    this.surfaceMat = surfaceMaterial(this.fog, this.above.uniforms, a.surfaceY);
    // Reaching past the far clip from anywhere in the arena, so from the low camera the surface fades into the fog
    // at the horizon and its far edge never shows as a step against the water beyond.
    const reach = Math.max(sx, sz) + 2 * SURFACE_REACH;
    const surf = new THREE.Mesh(new THREE.PlaneGeometry(reach, reach), this.surfaceMat);
    surf.renderOrder = 1;
    surf.rotation.x = -Math.PI / 2;
    surf.position.set((a.min.x + a.max.x) / 2, a.surfaceY, (a.min.z + a.max.z) / 2);
    this.stageGroup.add(surf);
    this.surface = surf;

    // Gillnets are static: build them once.
    for (const net of w.live('netLine')) this.buildNet(w, net);

    // Instanced kinds.
    // Plankton is drawn as small swarms (midwater.ts), not one ball per bite.
    // Scent: a soft glimmer in the water, not a solid ball.
    // Scent specks: soft camera-facing glows (fresh look: the old low-poly spheres showed as hard-edged discs up close).
    this.makeInstanced('scent', new THREE.PlaneGeometry(SCENT_LOOK.size, SCENT_LOOK.size), markAid(new THREE.MeshBasicMaterial({ color: SCENT_LOOK.colour, map: glowTexture(), transparent: true, opacity: SCENT_LOOK.opacity, blending: THREE.AdditiveBlending, depthWrite: false })), 200);
    // Eggs: translucent, eyed, each a little different (eggMesh.ts); the player's own egg uses the same model.
    const eggGeo = buildEggGeometry(quality.fishDetail);
    const eggMat = eggMaterial();
    this.eggEyed = eggMat.userData.uEyed as { value: number };
    this.makeInstanced('eggs', eggGeo, eggMat, 20);
    if (a.kind === 'gravel') {
      this.ownEgg = new THREE.Mesh(eggGeo, eggMat);
      this.ownEgg.scale.setScalar(eggRadius(0));
      this.ownEgg.rotation.set(0.3, 1.1, 0.2);
      this.stageGroup.add(this.ownEgg);
    }
    // Brood-mates after hatching: alevin with their yolk sacs, one draw call for the nest.
    this.makeInstanced('brood', buildFishGeometry({ depth: 0.8, hump: 0, kype: 0, yolk: 1 }, 'alevin', { lod: 'low' }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, color: BROOD_TINT }), 20);
    // The magnetic track: soft glows, clearly visible at every preset (trackGlow.ts).
    this.makeInstanced('track', this.trackGlow.geometry, this.trackGlow.material, 200);
    // The glow's geometry, material and texture live as long as the Renderer: freeing them each stage deleted its shader.
    const trackKind: EntityKind = 'track';
    this.instanced.get(trackKind)!.mesh.userData.shared = true;
    // The schools take the photographic look's skin as the player's own fish do (docs/look3.md; nothing without it).
    this.makeInstanced('smolt', buildFishGeometry({ depth: 0.95, hump: 0, kype: 0, yolk: 0 }, 'smolt', { lod: 'low' }), schoolSkin(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.3, emissive: new THREE.Color(NIGHT.schoolGlow) }), 'smolt'), 80);
    // Pink salmon in a crowded ocean year: silver at sea, a little smaller than the player.
    // Other returning sockeye travelling the home river with the player (migrants.ts).
    const mig = this.migrants.make();
    this.makeInstanced('migrant', mig.geo, mig.mat, 40);
    // Tinted as their colours come on in the lake (pacing stream); set up front so the shader is compiled with it.
    const migMesh = this.instanced.get('migrant' as EntityKind)!.mesh;
    for (let i = 0; i < 40; i++) migMesh.setColorAt(i, tmpC.setRGB(1, 1, 1));
    // Other sockeye at sea, passing in loose schools between encounters (sim: oceanLife.ts).
    if (w.stageId === 'ocean') this.makeInstanced('sockeye', buildFishGeometry({ depth: 0.95, hump: 0, kype: 0, yolk: 0 }, 'ocean', { lod: 'low' }), schoolSkin(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.25 }), 'ocean'), 40);
    // After the surface: the surface (renderOrder 1, no depth write) paints over anything drawn before it whose view ray
    // goes on to meet it, which hid the track's glows and the scent specks whenever they were above the fish (instruction audit).
    for (const [kind, inst] of this.instanced) if (kind === 'migrant' || kind === 'track' || kind === 'scent') inst.mesh.renderOrder = 2; // migrants: see migrants.ts
    this.makeInstanced('pink', buildFishGeometry({ depth: 0.95, hump: 0, kype: 0, yolk: 0 }, 'pink', { lod: quality.fishDetail }), schoolSkin(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.25 }), 'pink'), 60);
    if (w.stageId === 'spawn') {
      // The crowd: one instanced draw per kind (crowd.ts).
      for (const kind of CROWD_KINDS) {
        const c = this.crowd.make(kind);
        this.makeInstanced(kind, c.geo, c.mat, c.max);
        if (c.order !== undefined) this.instanced.get(kind)!.mesh.renderOrder = c.order;
      }
    }

    if (a.kind === 'gravel') {
      // Flecks carried by the flow show which way the water is moving.
      // Fine silt and bits of organic matter, small and translucent (not white chips).
      const flow = new THREE.InstancedMesh(new THREE.SphereGeometry(0.008, 5, 3), new THREE.MeshBasicMaterial({ color: 0xb8ad90, transparent: true, opacity: 0.55, depthWrite: false }), 140);
      flow.frustumCulled = false;
      this.flowPts = Array.from({ length: 140 }, () => {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * 2.5;
        return new THREE.Vector3(Math.cos(a) * r, -1.55 + Math.random() * 0.8, Math.sin(a) * r);
      });
      this.flow = flow;
      this.stageGroup.add(flow);
      this.reddThreats = new ReddThreats(this.stageGroup, w);
      // Compile the silt and pocket shaders now, not on the warning's frame (an 18 ms stall under software GL).
      const parts = this.reddThreats.hiddenParts();
      for (const o of parts) o.visible = true;
      this.renderer.compile(this.scene, this.camera);
      for (const o of parts) o.visible = false;
    }
  }

  private makeInstanced(kind: EntityKind, geo: THREE.BufferGeometry, mat: THREE.Material, max: number): void {
    const mesh = new THREE.InstancedMesh(geo, mat, max);
    mesh.count = 0;
    mesh.frustumCulled = false;
    this.entityGroup.add(mesh);
    this.instanced.set(kind, { mesh, max });
  }

  /** A gillnet line (gillnet.ts): the mesh down to the bed, its ropes, floats and the gaps' end buoys. */
  private buildNet(w: World, net: Entity): void {
    this.stageGroup.add(...buildGillnet(w, net));
  }

  private syncEntities(w: World): void {
    const counts = this.instanceCounts;
    const seen = this.seenIds;
    this.bearsSeen.length = 0;
    counts.clear();
    seen.clear();
    for (const e of w.entities) {
      if (!e.alive || this.env?.handles.has(e.kind)) continue;
      const inst = this.instanced.get(e.kind);
      if (inst) {
        const n = counts.get(e.kind) ?? 0;
        if (n >= inst.max || skipInstance(e)) continue; // quality: thinner schools
        this.writeInstance(w, e, inst.mesh, n);
        counts.set(e.kind, n + 1);
        continue;
      }
      if (e.kind === 'netLine' || e.kind === 'netGap' || e.kind === 'wall' || e.kind === 'herring' || e.kind === 'carcass' || e.kind === 'plankton') continue;
      seen.add(e.id);
      let obj = this.objects.get(e.id);
      if (!obj) {
        obj = adaptDetail(this.makeObject(w, e)); // quality: fish detail
        // Hunters at the lens (lensFade.ts): their parts right by the camera dither out.
        // A lake char over a fry, and a merganser over a smolt (its death beat was its belly across the frame: AI
        // playtests, 11 Dec), fade farther out from the lens.
        if (LENS.kinds.includes(e.kind)) lensFadeOn(obj, e.kind === 'trout' && w.stageId === 'fry' ? LENS.lakeChar.fadeScale : e.kind === 'merganser' && w.stageId === 'smolt' ? LENS.lakeBird.fadeScale : 1);
        obj.userData.entityKind = e.kind;
        this.objects.set(e.id, obj);
        this.entityGroup.add(obj);
      }
      this.updateObject(w, e, obj);
    }
    this.crowd.flush();
    for (const [kind, inst] of this.instanced) {
      inst.mesh.count = counts.get(kind) ?? 0;
      inst.mesh.instanceMatrix.needsUpdate = true;
      if (inst.mesh.instanceColor) inst.mesh.instanceColor.needsUpdate = true;
    }
    for (const [id, obj] of this.objects) {
      if (!seen.has(id)) {
        this.entityGroup.remove(obj);
        this.objects.delete(id);
        // Animal geometry is shared between instances; materials are per instance.
        obj.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose();
          const mat = m.material as THREE.Material | THREE.Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((x) => this.programs.release(x));
          else if (mat) this.programs.release(mat);
        });
      }
    }
  }

  /** How much of a fellow migrant to draw (lensVeil.ts): 0 at the lens or across the line of sight to the player. */
  private migrantVeil(w: World, e: Entity, size: number): number {
    if (!this.lensCare) return 1;
    const half = MIGRANT_LENS.half * size;
    const hx = Math.cos(e.yaw) * half;
    const hz = Math.sin(e.yaw) * half;
    veilA.x = e.pos.x - hx;
    veilA.y = e.pos.y;
    veilA.z = e.pos.z - hz;
    veilB.x = e.pos.x + hx;
    veilB.y = e.pos.y;
    veilB.z = e.pos.z + hz;
    return migrantVeil(this.camera.position, w.body.pos, veilA, veilB, Math.max(0.05, w.body.scale));
  }

  private writeInstance(w: World, e: Entity, mesh: THREE.InstancedMesh, i: number): void {
    tmpP.set(e.pos.x, e.pos.y, e.pos.z);
    tmpQ.identity();
    switch (e.kind) {
      case 'smolt': {
        // Pitch with its climb or dive, a slight roll of its own, and (bursting away from a strike,
        // flock.ts) a hard bank that flashes its silver side. The tail beat quickens with speed.
        const sp = Math.hypot(e.vel.x, e.vel.z);
        const pitch = Math.max(-0.6, Math.min(0.6, Math.atan2(e.vel.y, Math.max(0.8, sp))));
        const flash = e.state === 'flash' ? Math.min(1, e.timer / 0.4) : 0;
        const roll = 0.1 * Math.sin(w.time * 1.7 + e.id * 1.3) + flash * 0.85 * (e.id % 2 ? 1 : -1);
        tmpQ.setFromEuler(smoltE.set(roll, -e.yaw, pitch));
        // The player's own size (scale audit), a little smaller on average so the player stands out.
        // One right at the lens is not drawn (LENS.mates): it would hide the player's fish.
        const len = Math.max(0.05, w.body.scale);
        const dc = this.camera.position.distanceTo(tmpP) / len;
        const near = Math.max(0, Math.min(1, (dc - LENS.mates.gone) / (LENS.mates.full - LENS.mates.gone)));
        tmpS.setScalar(smoltMateScale(w.body.scale, e.id) * (0.98 + 0.04 * Math.sin(w.time * (10 + sp * 1.5) + e.id)) * near);
        break;
      }
      case 'migrant': {
        this.migrants.pose(e, tmpP, tmpQ, tmpS);
        // One at the lens or across the line of sight to the player's fish is not drawn (lensVeil.ts; camera round 8b).
        // Not in photo mode (review 20: a migrant framed between the photo camera and the fish vanished from the picture,
        // as plants and hunters at the lens are left whole there).
        if (migrantVeilOn(this.cameraMode, this.photo.active, w.stageId)) tmpS.multiplyScalar(this.migrantVeil(w, e, tmpS.x));
        // In the lake their colours come on with the player's (pacing stream).
        const lk = w.stageId === 'return' ? lakeView(w) : null;
        const ripe = lk && e.pos.x > lk.layout.start ? lk.ripe : 0;
        mesh.setColorAt(i, tmpC.setRGB(1, 1, 1).lerp(migRipe, ripe));
        break;
      }
      case 'sockeye': {
        // Same kind and cohort as the player: drawn at its size, never bigger.
        tmpQ.setFromAxisAngle(UP, -e.yaw);
        tmpS.setScalar(w.body.scale * Math.min(1, e.value ?? 1));
        break;
      }
      case 'crowdFemale':
      case 'crowdMale':
      case 'crowdJack':
      case 'crowdCarcass':
      case 'crowdRedd':
        this.crowd.pose(w, e, i, mesh, tmpP, tmpQ, tmpS, this.crowdGround);
        break;
      case 'pink':
        tmpQ.setFromAxisAngle(UP, -e.yaw);
        // Pinks feed beside the player in its first autumn too (oceanRoute.ts): never drawn bigger than it.
        tmpS.setScalar(Math.min(MODEL_SCALE.pink, w.body.scale * 0.95));
        mesh.setColorAt(i, tmpC.setHex(0xb8c4cc));
        break;
      case 'eggs': {
        // Life size (about 6 mm; the sim's radius is only where the egg lies), resting in the gravel, each turned its own way.
        const r = eggRadius(e.id);
        tmpS.setScalar(r);
        tmpP.y = w.arena.floor(e.pos.x, e.pos.z) + r * (0.9 - 0.5 * (e.value ?? 0.5));
        tmpQ.setFromEuler(tmpE.set(e.id * 1.7, e.id * 2.3, e.id * 0.9));
        mesh.setColorAt(i, eggTint(e.id, tmpC));
        break;
      }
      case 'brood':
        if (e.state === 'washed') {
          // Tumbling away on the flood.
          tmpQ.setFromEuler(tmpE.set(e.timer * 9 + e.id, -e.yaw, e.timer * 5));
        } else if (e.state === 'smothered') {
          // Smothered by silt: still, rolled onto its side on the bed.
          tmpP.y -= 0.06 * (e.value ?? 0.5) + 0.02;
          tmpQ.setFromEuler(tmpE.set(Math.min(1.4, e.timer * 0.8), -e.yaw, 0));
        } else {
          // Deeper ones sit lower among the stones; all wriggle a little.
          tmpP.y -= 0.06 * (e.value ?? 0.5);
          tmpQ.setFromEuler(tmpE.set(0, -e.yaw + 0.08 * Math.sin(w.time * 5 + e.id), 0.05 * Math.sin(w.time * 3 + e.id * 2)));
        }
        // A little smaller than the player's alevin (0.35), so the player's own fish stands out.
        tmpS.setScalar(MODEL_SCALE.brood);
        break;
      case 'track':
        // The magnetic sense: a glow that fades in and out; softer and larger in Documentary view (trackGlow.ts).
        this.trackGlow.pose(w, e, this.camera, this.cues.doc, tmpP, tmpQ, tmpS, tmpC);
        mesh.setColorAt(i, tmpC);
        break;
      case 'scent':
        // Documentary view: a faint shimmer in the water instead of specks (threatCues.ts).
        if (this.cues.doc) {
          this.cues.writeSoft(w, e, this.camera, tmpQ, tmpS);
          break;
        }
        // Home scent on the return and the lake's home-water plume: size shows how clear the smell is (imprint.ts).
        if (w.stageId === 'return' || e.state === 'plume') tmpS.setScalar(Math.max(0.3, (e.timer ?? 1) / 9) * SCENT_SCALE * (SCENT_FLOOR + (1 - SCENT_FLOOR) * (e.value ?? 1)) * (e.state === 'lake' || e.state === 'lakeStray' ? SCENT_LAKE_SCALE : 1));
        else if (w.stageId === 'fry') {
          // Spring's outflowing current (fry.ts decide): short pale streaks lying along the drift, not the plume's
          // round glimmer and not the plankton's gold (AI first-timer playtest: all three had looked alike).
          driftStreak(this.camera, tmpP, tmpQ);
          tmpS.set(DRIFT_LOOK.length / SCENT_LOOK.size, DRIFT_LOOK.width / SCENT_LOOK.size, 1);
          tmpS.multiplyScalar(scentNearFade(this.camera.position.distanceTo(tmpP)));
          break;
        } else tmpS.setScalar(Math.max(0.3, (e.timer ?? 1) / 9) * (e.value ?? 1));
        // Face the camera, and shrink away right in front of the lens so no speck fills the screen.
        tmpQ.copy(this.camera.quaternion);
        tmpS.multiplyScalar(scentNearFade(this.camera.position.distanceTo(tmpP)));
        break;
      default:
        tmpS.setScalar(Math.max(0.3, (e.timer ?? 1) / 9) * (e.value ?? 1));
    }
    mesh.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS));
  }

  /** Lake mergansers: a splash as one lands and as it dives, and rings while it paddles (the surface disturbance is the warning). */
  private mergSeen = new Map<number, string>();
  private mergRing = 0;
  private mergSplashes(w: World, dt: number): void {
    const live = new Set<number>();
    this.mergRing -= dt;
    for (const m of w.live('merganser')) {
      live.add(m.id);
      const was = this.mergSeen.get(m.id);
      if (was === undefined || (m.state === 'dive' && was !== 'dive')) this.splash.burst(m.pos.x, m.pos.z, w.arena.surfaceY, m.state === 'dive' ? LAKE_SPLASH.dive : LAKE_SPLASH.land);
      else if (m.state === 'warn' && this.mergRing <= 0) this.splash.burst(m.pos.x, m.pos.z, w.arena.surfaceY, LAKE_SPLASH.paddle);
      this.mergSeen.set(m.id, m.state);
    }
    if (this.mergRing <= 0) this.mergRing = LAKE_SPLASH.paddleEvery;
    for (const id of [...this.mergSeen.keys()]) if (!live.has(id)) this.mergSeen.delete(id);
  }

  private rivalLook(w: World): FishLook {
    return w.fish.sex === 'F' ? 'spawnFemale' : 'spawnMale';
  }

  private makeObject(w: World, e: Entity): THREE.Object3D {
    switch (e.kind) {
      case 'trout': {
        // Dolly Varden / char (advisor: char, not trout, hunt fry and wait at the outlet).
        const g = createChar().root;
        // On the spawning grounds the same char, drawn at its size beside adult salmon.
        g.scale.setScalar(w.stageId === 'spawn' ? MODEL_SCALE.charGrounds : MODEL_SCALE.char);
        return g;
      }
      case 'sculpin': {
        // A bottom fish probing the gravel (egg stage), drawn at its real length beside the alevin.
        const g = createSculpin().root;
        g.scale.setScalar(MODEL_SCALE.sculpin);
        return g;
      }
      case 'orca': {
        const g = createOrca().root;
        g.scale.setScalar(MODEL_SCALE.orca);
        return g;
      }
      case 'shark': {
        const g = createShark().root;
        g.scale.setScalar(MODEL_SCALE.shark);
        return g;
      }
      case 'seal': {
        const g = createSeal().root;
        // Life size: a harbor seal is about 15 times a smolt's length, three times an adult salmon's.
        g.scale.setScalar(w.stageId === 'smolt' ? MODEL_SCALE.sealSmolt : MODEL_SCALE.sealOcean);
        return g;
      }
      case 'merganser': {
        // Males and females both hunt; which one is just the entity id.
        // Life size on the holder (so the death beat finds its bill: gore.ts reads the holder's scale); the warning ring keeps its own size.
        const g = createMerganser(e.id % 2 === 0).root;
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
        ring.rotation.x = -Math.PI / 2;
        ring.name = 'ring';
        const holder = new THREE.Group();
        // In the lake the world unit is smaller (a fry, not a smolt), so the same bird is drawn larger.
        holder.scale.setScalar(w.stageId === 'fry' ? MODEL_SCALE.merganserFry : MODEL_SCALE.merganser);
        holder.add(g, ring);
        holder.userData.animal = animalOf(g);
        return holder;
      }
      case 'jackAI': {
        const m = createFish({ depth: 1, hump: 0.3, kype: 0.4, yolk: 0 }, 'spawnJack');
        m.scale.setScalar(MODEL_SCALE.jack);
        return m;
      }
      case 'rival':
      case 'female':
      case 'guardMale': {
        const look: FishLook = e.kind === 'female' ? 'spawnFemale' : e.kind === 'guardMale' ? 'spawnMale' : this.rivalLook(w);
        const male = look === 'spawnMale';
        const m = createFish({ depth: male ? 1.2 : 1.05, hump: male ? 1 : 0.15, kype: male ? 1 : 0, yolk: 0 }, look);
        // Rivals are drawn at their real size: size decides fights.
        m.scale.setScalar(e.kind === 'female' ? 0.95 : e.kind === 'guardMale' ? 1.1 : (e.value ?? 1) * 1.05);
        return m;
      }
      case 'birdShadow': {
        const g = new THREE.Group();
        const shadow = new THREE.Mesh(new THREE.CircleGeometry(e.radius, 24), new THREE.MeshBasicMaterial({ color: 0x0b1210, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = -0.06;
        shadow.name = 'shadow';
        const bird = createGull().root;
        bird.scale.setScalar(MODEL_SCALE.gullPlunge);
        bird.name = 'bird';
        bird.visible = false;
        g.add(shadow, bird);
        return g;
      }
      case 'gull': {
        // A gull after loose eggs over a shallow redd (spawn/eggThieves.ts).
        const g = createGull().root;
        g.scale.setScalar(MODEL_SCALE.gull);
        return g;
      }
      case 'bear': {
        const g = new THREE.Group();
        const bear = createBear();
        bear.root.name = 'bear';
        const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshBasicMaterial({ color: 0x0c120f, map: softDisc(), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
        shadow.rotation.x = -Math.PI / 2;
        shadow.name = 'shadow';
        // Drawn after the surface, on its underside.
        shadow.renderOrder = 2;
        g.add(bear.root, shadow);
        return g;
      }
      case 'lure': {
        const g = new THREE.Group();
        const spoon = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 0.9, roughness: 0.2, emissive: 0x332a10 }));
        // A spoon lure of about 8 cm.
        spoon.scale.set(MODEL_SCALE.lure, MODEL_SCALE.lure * 0.375, MODEL_SCALE.lure * 0.5);
        spoon.name = 'spoon';
        const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]);
        const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xe8eee8, transparent: true, opacity: 0.6 }));
        line.name = 'line';
        g.add(spoon, line);
        return g;
      }
      case 'cover': {
        const s = e.size ?? new THREE.Vector3(6, 0.6, 2);
        const m = new THREE.Mesh(new THREE.BoxGeometry(s.x, s.y, s.z), new THREE.MeshStandardMaterial({ color: 0x2f3a22, roughness: 1 }));
        return m;
      }
      case 'gravelPatch': {
        // Advisor: females judge gravel by cobble size. Stones show it, at their real size.
        const a = w.arena;
        const base = a.floor(e.pos.x, e.pos.z);
        return buildGravelPatch(e.radius, e.size?.x ?? 0.2, this.envDetail, (dx, dz) => a.floor(e.pos.x + dx, e.pos.z + dz) - base);
      }
      case 'ice': {
        // Lake ice, seen from below (ice.ts): blue-white light through it, snow patches, cracks and bubbles.
        const s = e.size ?? new THREE.Vector3(90, 0.1, 90);
        // The whole lake is frozen: drawn as far as the surface reaches, so the sheet's edge never shows.
        const reach = Math.max(s.x, s.z) + 2 * SURFACE_REACH;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(reach, reach), iceMaterial());
        m.rotation.x = -Math.PI / 2;
        // Over the surface (drawn after it), so the sky does not show through the ice.
        m.renderOrder = 2;
        return m;
      }
      case 'redd': {
        const m = new THREE.Mesh(new THREE.RingGeometry(0.3, 1.3, 24), new THREE.MeshStandardMaterial({ color: 0x3a3024, roughness: 1, side: THREE.DoubleSide }));
        m.rotation.x = -Math.PI / 2;
        return m;
      }
      default:
        return new THREE.Mesh(new THREE.SphereGeometry(e.radius, 8, 6), new THREE.MeshStandardMaterial({ color: 0xff00ff }));
    }
  }

  private updateObject(w: World, e: Entity, obj: THREE.Object3D): void {
    obj.position.set(e.pos.x, e.pos.y, e.pos.z);
    switch (e.kind) {
      case 'sculpin': {
        // Its point is the head: the nose tips down into the gaps as the head goes below the top of the gravel.
        obj.rotation.set(0, -e.yaw, 0);
        const fx = REDD_FX;
        const down = Math.max(0, Math.min(1, (SCULPIN_TOP - e.pos.y) / (SCULPIN_TOP - (-1.55 + 0.5 * w.p.get('alevin.sculpinProbeDepth')))));
        obj.position.y = fx.sculpinRestY + (fx.sculpinProbeY - fx.sculpinRestY) * down;
        animalOf(obj)?.update({ mode: e.state, t: w.time + e.id, pitch: -fx.sculpinMaxPitch * down });
        break;
      }
      case 'seal': {
        obj.rotation.set(0, -e.yaw, 0);
        const lunge = e.state === 'lunge';
        animalOf(obj)?.update({
          mode: e.state,
          t: w.time,
          phase: w.time * (lunge ? 13 : 6) + e.id,
          amp: lunge ? 0.12 : 0.08,
          opacity: e.state === 'warn' ? 0.35 + 0.25 * Math.sin(w.time * 10) : 1,
          pitch: lunge ? Math.max(-0.8, Math.min(0.8, Math.atan2(e.vel.y, Math.hypot(e.vel.x, e.vel.z)))) : 0,
        });
        break;
      }
      case 'merganser': {
        const ring = obj.getObjectByName('ring') as THREE.Mesh;
        const warn = e.state === 'warn';
        ring.visible = warn && !this.cues.doc; // Documentary view: no target ring
        if (warn) {
          const k = 1 + ((w.time * 2) % 1) * 2;
          ring.scale.setScalar(k / obj.scale.x);
          (ring.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - (k - 1) / 2);
          obj.position.y = -0.05;
        }
        // Face the way it is moving; keep the last heading during the straight-down dive.
        const h = Math.hypot(e.vel.x, e.vel.z);
        if (h > 0.05 || obj.userData.yaw === undefined) obj.userData.yaw = Math.atan2(e.vel.z, e.vel.x);
        obj.rotation.set(0, -(obj.userData.yaw as number), 0);
        const under = e.state === 'dive' || e.state === 'chase' || e.state === 'surface';
        // Over the lake the bird is many fry long: under water its bill, not its body, is at the sim's point.
        const model = obj.children[0];
        if (model && w.stageId === 'fry') model.position.x = under ? LAKE_SPLASH.billLead : 0;
        // Over the lake: a dark shape against the bright surface, faded out widely at the lens (cameraConfig LENS.lakeBird).
        if (w.stageId === 'fry' && !obj.userData.lakeShade) {
          obj.userData.lakeShade = true;
          if (model) {
            lensFadeOn(model, LENS.lakeBird.fadeScale);
            model.traverse((o) => {
              const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
              if (m && 'color' in m && m.color) m.color.setScalar(LENS.lakeBird.shade);
            });
          }
        }
        animalOf(obj)?.update({
          mode: warn ? 'float' : e.state,
          t: w.time + e.id,
          pitch: under ? Math.max(-1.2, Math.min(1.0, Math.atan2(e.vel.y, Math.max(h, 0.01)))) : 0,
        });
        break;
      }
      case 'trout':
      case 'orca':
      case 'shark':
      case 'jackAI':
      case 'rival':
      case 'female':
      case 'guardMale': {
        const yaw = e.kind === 'female' ? Math.PI : Math.atan2(e.vel.z, e.vel.x) || e.yaw;
        obj.rotation.set(0, -yaw, 0);
        const speed = Math.hypot(e.vel.x, e.vel.z);
        const animal = animalOf(obj);
        if (animal) {
          // Big animals beat their tails slowly and with a small bend for their length.
          const big = e.kind === 'orca' || e.kind === 'shark';
          const phase = w.time * (big ? 2.2 + speed * 0.3 : 3 + speed * 1.2) + e.id;
          const amp = big ? Math.min(0.06, 0.03 + 0.003 * speed) : Math.min(0.12, 0.05 + 0.012 * speed);
          animal.update({ mode: e.state, t: w.time, phase, amp });
        } else setSwim(obj, w.time * (3 + speed * 1.5) + e.id, e.state === 'fight' ? 0.18 : 0.05 + 0.02 * speed);
        if (e.kind === 'female') obj.position.y = w.arena.floor(e.pos.x, e.pos.z) + 0.35;
        this.restOnBed(w, obj);
        break;
      }
      case 'birdShadow': {
        const shadow = obj.getObjectByName('shadow') as THREE.Mesh;
        const bird = obj.getObjectByName('bird') as THREE.Object3D;
        const mat = shadow.material as THREE.MeshBasicMaterial;
        const gull = animalOf(bird);
        if (e.state === 'warn') {
          const warn = w.p.get('smolt.birdWarning');
          const left = e.timer / warn;
          mat.opacity = 0.15 + 0.55 * (1 - left);
          shadow.scale.setScalar(1.6 - 0.6 * (1 - left));
          // Circling in above the shadow (seen through the surface, if at all).
          const a = w.time * 1.4 + e.id;
          bird.visible = true;
          bird.position.set(Math.cos(a) * 2.2 * left, 1.4 + 2.5 * left, Math.sin(a) * 2.2 * left);
          bird.rotation.set(0, -a - Math.PI / 2, 0);
          gull?.update({ mode: 'fly', t: w.time + e.id });
        } else {
          // The plunge: head first through the surface.
          mat.opacity = 0.8;
          bird.visible = true;
          bird.position.set(0, -1.2 + e.timer * 5, 0);
          bird.rotation.set(0, e.id, 0);
          gull?.update({ mode: 'strike', t: w.time });
        }
        obj.position.y = 0;
        break;
      }
      case 'bear': {
        const shadow = obj.getObjectByName('shadow') as THREE.Mesh;
        const bearObj = obj.getObjectByName('bear') as THREE.Object3D;
        const bear = animalOf(bearObj);
        const mat = shadow.material as THREE.MeshBasicMaterial;
        // Stand on the bank, or at most in the shallows, facing the middle of the river:
        // where the sim's spot is under water, step back up the bank.
        const mid = returnLayout(w)?.homeMouth ?? 0;
        const out = w.fish.habitat === 'beach' && w.stageId === 'spawn' ? 1 : (lakeBearOut(w, e) ?? (e.pos.z > mid ? 1 : -1));
        const surfaceY = w.arena.surfaceY;
        let z = e.pos.z;
        for (let i = 0; i < 50 && this.groundAt(w, e.pos.x, z - out * BEAR_FORE_X) < surfaceY - BEAR_STRIKE.standDepth; i++) z += out * 0.1;
        const ground = this.groundAt(w, e.pos.x, z);
        obj.position.set(e.pos.x, ground, z);
        obj.rotation.y = out > 0 ? Math.PI / 2 : -Math.PI / 2;
        // Walking the bank (spawning grounds): it faces the way it goes.
        if ((e.state === 'patrol' || e.state === 'stalk') && Math.hypot(e.vel.x, e.vel.z) > 0.1) obj.rotation.y = -Math.atan2(e.vel.z, e.vel.x);
        // The ground in the bear's own frame (it faces -out along z): local x is towards the water.
        const ox = e.pos.x;
        const oz = z;
        const groundLocal = (lx: number, lz: number) => this.groundAt(w, ox + lz * out, oz - lx * out) - ground;
        obj.userData.ground = groundLocal;
        const target = e.home;
        const warnTime = w.p.get(w.stageId === 'return' ? 'return.bearWarning' : 'spawn.bearWarning');
        let k = 0;
        if (e.state === 'warn') k = 1 - e.timer / warnTime;
        else if (e.state === 'strike') k = 1 - e.timer / 0.6;
        else if (e.state === 'rest') k = 1 - e.timer / 3;
        obj.updateMatrixWorld();
        const local = target ? obj.worldToLocal(tmpTarget.set(target.x, surfaceY - 0.6, target.z)).clone() : undefined;
        bear?.update({ mode: e.state, t: w.time + e.id, k, target: local, surface: surfaceY - ground, ground: groundLocal });
        // After the gore layer has posed it too (render()), its splash and its shape above the water.
        this.bearsSeen.push(obj);
        if ((e.state === 'warn' || e.state === 'strike') && target) {
          // The bear's shadow falls on the surface over the target, a dark patch seen from below.
          shadow.position.copy(obj.worldToLocal(tmpTarget.set(target.x, surfaceY - 0.04, target.z)));
          mat.opacity = e.state === 'warn' ? 0.35 + 0.3 * Math.sin(w.time * 18) : 0.7;
        } else {
          mat.opacity = 0;
        }
        break;
      }
      case 'gravelPatch':
        obj.position.y = w.arena.floor(e.pos.x, e.pos.z) + 0.02;
        break;
      case 'gull': {
        // Circling down, then floating over the redd and dipping its head for eggs.
        obj.rotation.set(0, -e.yaw, 0);
        const onWater = e.state === 'strike';
        const peck = onWater ? Math.max(0, Math.sin(w.time * 3.1 + e.id)) ** 2 : 0;
        animalOf(obj)?.update(onWater ? { mode: 'float', t: w.time + e.id, pitch: 0.9 * peck } : { mode: 'fly', t: w.time * 1.1 + e.id });
        break;
      }
      case 'lure': {
        const spoon = obj.getObjectByName('spoon') as THREE.Mesh;
        const line = obj.getObjectByName('line') as THREE.Line;
        obj.visible = e.state !== 'free';
        spoon.rotation.set(w.time * 9, w.time * 4, 0);
        // The line runs up to the surface, where the angler is.
        const pos = line.geometry.attributes.position as THREE.BufferAttribute;
        pos.setXYZ(1, -1.5, -e.pos.y + 0.05, 0);
        pos.needsUpdate = true;
        break;
      }
      case 'redd': {
        obj.position.y = w.arena.floor(e.pos.x, e.pos.z) + 0.04;
        const s = 0.4 + 0.8 * (e.value ?? 0);
        obj.scale.set(s, s, s);
        // Spawning hook: a covered redd takes the colour of the gravel around it.
        (((obj as THREE.Mesh).material as THREE.MeshStandardMaterial).color).setHex(e.state === 'buried' ? 0x6a604c : 0x3a3024);
        break;
      }
      default:
        break;
    }
  }

  /** Where an animal standing at (x, z) has its feet: the top of a bank, or the bed. */
  private groundAt(w: World, x: number, z: number): number {
    return this.env ? this.env.ground(x, z) : w.arena.floor(x, z);
  }

  private playerShape(w: World): { look: FishLook; shape: FishShape } {
    const z = w.fish.z;
    const depth = 1 + 0.12 * z.bodyDepth;
    const role = roleOf(w);
    switch (w.stageId) {
      case 'egg':
        return { look: 'alevin', shape: { depth: 0.8, hump: 0, kype: 0, yolk: 0.4 + 0.8 * w.progress.yolk } };
      case 'fry':
        return { look: 'fry', shape: { depth: 0.95, hump: 0, kype: 0, yolk: 0 } };
      case 'smolt':
        // The last parr marks fade as it gets ready for salt water (estuary.ts).
        return { look: 'smolt', shape: { depth: 0.95, hump: 0, kype: 0, yolk: 0, parr: parrLeft(smoltView(w)) } };
      case 'ocean':
        return { look: 'ocean', shape: { depth, hump: 0, kype: 0, yolk: 0 } };
      default: {
        // Silver at sea, a blush once in fresh water that deepens up the river, full spawning colours only on the grounds;
        // thinner as fat drains (bodyChange.ts).
        const place = w.stageId === 'spawn' ? 'grounds' : w.challenge || w.body.pos.x > (returnLayout(w)?.coast ?? 90) ? 'river' : 'sea';
        const lake = lakeView(w);
        // "Running dry": a fish well up its home water, its spawning colours coming on (bodyConfig.ts).
        const upstream = w.challenge ? CHALLENGE_UPSTREAM : returnUpstream(w);
        return bodyLook({ role, bodyDepth: z.bodyDepth, fat: w.progress.fat, place, upstream, ...(lake ? { lake: lake.ripe } : {}) });
      }
    }
  }

  private syncPlayer(w: World, frameDt: number): void {
    const { look, shape } = this.playerShape(w);
    const key = `${look}|${shapeKey(shape)}`;
    if (key !== this.playerKey) {
      if (this.player) {
        this.entityGroup.remove(this.player);
        this.player.geometry.dispose();
        this.programs.release(this.player.material as THREE.Material);
      }
      this.player = createFish(shape, look);
      // At night (the smolt run) the player's fish keeps a faint glow, a moonlit rim and a little fill light, so it stays readable.
      if (w.stageId === 'smolt') nightPlayer(this.player.material as THREE.MeshStandardMaterial);
      this.entityGroup.add(this.player);
      this.playerKey = key;
    }
    const p = this.player;
    if (!p) return;
    const b = w.body;
    p.position.set(b.pos.x, b.pos.y, b.pos.z);
    p.rotation.set(0, 0, 0);
    // The startle (threatCues.ts): a quick flinch away from a threat that has just appeared or turned to strike.
    const st = w.stageId === 'egg' ? { yaw: 0, roll: 0, tail: 0 } : this.cues.startle();
    p.rotateY(-(b.yaw + st.yaw));
    p.rotateZ(b.pitch);
    // Bank into turns: the back tilts toward the inside of the turn.
    const bank = CAMERA.bank;
    if (frameDt > 0 && Number.isFinite(this.lastYaw) && w.stageId !== 'egg') {
      const dy = Math.atan2(Math.sin(b.yaw - this.lastYaw), Math.cos(b.yaw - this.lastYaw));
      this.yawRate += (dy / frameDt - this.yawRate) * (1 - Math.exp(-bank.follow * frameDt));
    } else this.yawRate = 0;
    this.lastYaw = b.yaw;
    const wantRoll = Math.max(-bank.max, Math.min(bank.max, this.yawRate * bank.perYawRate));
    this.roll += (wantRoll - this.roll) * (1 - Math.exp(-bank.follow * frameDt));
    // "Running dry": stranded on the stones, the fish lies over on its side.
    this.strandRoll = w.challenge ? strandLean(this.strandRoll, !!dryView(w)?.stranded, frameDt) : 0;
    p.rotateX(this.roll + st.roll + this.strandRoll);
    p.scale.setScalar(b.scale);
    const speed = Math.hypot(b.vel.x, b.vel.y, b.vel.z);
    this.swimPhase += frameDt * (w.stageId === 'egg' ? 2 : 4 + speed * 2.5 + (b.burst ? 6 : 0));
    this.swimPhase += frameDt * st.tail * 60;
    setSwim(p, this.swimPhase, w.stageId === 'egg' ? 0.03 : 0.04 + 0.03 * b.thrust + (b.burst ? 0.04 : 0) + st.tail);
    p.visible = (this.cameraMode === 'third' || w.stageId === 'egg') && !(w.stageId === 'egg' && alevinView(w)?.phase === 'egg');
    // The drawn body rests on the drawn bed, never in it (render only; the alevin belongs in the gravel).
    let lift = 0;
    if (w.stageId !== 'egg' && w.status === 'playing') {
      p.updateMatrixWorld();
      lift = restLift(p, (x, z) => this.bedTop(w, x, z));
    }
    this.playerLift = w.status === 'playing' ? easeLift(this.playerLift, lift, frameDt) : 0;
    p.position.y += this.playerLift;
  }

  /**
   * Fish shadows on the bed (fishShadows.ts): one instanced draw, kept for the Renderer's life, made once its module has
   * loaded (started by the first stage build; until then none are drawn).
   */
  private shadowLoad: Promise<void> | null = null;
  private fishShadows: InstanceType<ShadowModule['FishShadows']> | null = null;
  private readonly sunDir = new THREE.Vector3();
  private loadShadows(): void {
    this.shadowLoad ??= import('./fishShadows')
      .then((m) => {
        this.fishShadows = new m.FishShadows();
        this.scene.add(this.fishShadows.mesh);
        // Compiled now with the scene's fog, not on the first frame it draws.
        this.renderer.compile(this.fishShadows.mesh, this.camera, this.scene);
      })
      .catch(() => {
        // Offline or the file missing: the game draws on without fish shadows.
      });
  }
  private layShadows(w: World): void {
    if (!this.fishShadows) return;
    this.sunDir.copy(this.sun.position).sub(this.sun.target.position);
    this.fishShadows.lay({
      level: quality.level,
      stage: w.stageId,
      real: realLook(),
      // The photographic look's own sun shadow map, if tuned back on (look-test measuring), stands in for these.
      shadowMap: realLook() && this.finish.look.shadow > 0,
      player: this.player,
      objects: this.objects.values(),
      instanced: (kind) => this.instanced.get(kind as EntityKind)?.mesh,
      bed: (x, z) => this.bedTop(w, x, z),
      water: sharedWater.uLight.value,
      sun: sharedWater.uSun.value,
      sunDir: this.sunDir,
      camera: this.camera,
      fogDensity: this.fog.density,
    });
  }

  /** The drawn bed's top: the scenery's ground, raised by the cobble of any gravel patch (bedRest.ts). */
  private bedTop(w: World, x: number, z: number): number {
    // The scenery's ground where it is the bed itself; a bank top or an overhang far above the sim's floor is not.
    const floor = w.arena.floor(x, z);
    const ground = this.groundAt(w, x, z);
    return drawnBedTop(ground > floor && ground - floor < BED.groundStep ? ground : floor, x, z, this.patches);
  }

  private collectPatches(w: World): void {
    this.patches.length = 0;
    if (w.stageId !== 'spawn') return;
    for (const e of w.entities) if (e.alive && e.kind === 'gravelPatch') this.patches.push({ x: e.pos.x, z: e.pos.z, radius: e.radius, cobble: e.size?.x ?? 0.2 });
  }

  /** Lifts a drawn fish (a createFish mesh) clear of the drawn bed, easing the lift (render only). */
  private restOnBed(w: World, obj: THREE.Object3D): void {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.userData.look) return;
    obj.updateMatrixWorld();
    const target = restLift(mesh, (x, z) => this.bedTop(w, x, z));
    const lift = easeLift((obj.userData.bedLift as number | undefined) ?? target, target, this.frameDt);
    obj.userData.bedLift = lift;
    obj.position.y += lift;
  }

  private updateCamera(w: World, frameDt: number): void {
    const b = w.body;
    const fish = camFish.set(b.pos.x, b.pos.y, b.pos.z);
    const want = camWant;
    const look = camLookAt;
    if (w.stageId === 'egg' || this.cameraMode === 'first') this.lastMode = 'other';
    if (w.stageId === 'egg') {
      // Chase: low among the stones, side-on to the flow; high: looking down on the alevin (cameraConfig.ts egg).
      const v = CAMERA.egg[access().cameraView];
      // A sculpin near the fish (fresh look): ease to a view from the far side of the fish, higher and farther,
      // looking past the fish toward the sculpin, so it reads as a fish on the stones and not a brown wall across
      // the lens. Eased both ways so the view never snaps.
      let near = Infinity;
      let sx = 0;
      let sz = 0;
      for (const sc of w.live('sculpin')) {
        const dd = Math.hypot(sc.pos.x - b.pos.x, sc.pos.z - b.pos.z);
        if (dd < near) [near, sx, sz] = [dd, sc.pos.x, sc.pos.z];
      }
      const E = CAMERA.eggSculpin;
      const goal = near < E.far ? Math.min(1, (E.far - near) / (E.far - E.near)) : 0;
      const ease = w.stageTime < 0.05 ? 1 : 1 - Math.exp(-frameDt * E.ease);
      this.eggPull += (goal - this.eggPull) * ease;
      if (goal > 0) {
        const len = Math.max(1e-3, near);
        this.eggAway.x += ((b.pos.x - sx) / len - this.eggAway.x) * ease;
        this.eggAway.z += ((b.pos.z - sz) / len - this.eggAway.z) * ease;
        this.eggToward = near;
      }
      const t = this.eggPull;
      const ax = this.eggAway.x;
      const az = this.eggAway.z;
      const al = Math.hypot(ax, az) || 1;
      const ex = b.pos.x + (ax / al) * E.back;
      const ez = b.pos.z + (az / al) * E.back;
      const lx = b.pos.x - (ax / al) * this.eggToward * E.lookShare;
      const lz = b.pos.z - (az / al) * this.eggToward * E.lookShare;
      want.set(b.pos.x + v.pos.x + (ex - b.pos.x - v.pos.x) * t, b.pos.y + v.pos.y + (E.up - v.pos.y) * t, b.pos.z + v.pos.z + (ez - b.pos.z - v.pos.z) * t);
      look.set(b.pos.x + v.look.x + (lx - b.pos.x - v.look.x) * t, b.pos.y + v.look.y + (E.lookY - v.look.y) * t, b.pos.z + v.look.z + (lz - b.pos.z - v.look.z) * t);
      want.y = Math.max(want.y, this.groundAt(w, want.x, want.z) + 0.12);
    } else if (this.cameraMode === 'first') {
      const h = headingVec(b.yaw, b.pitch);
      want.copy(fish).add(camH.set(h.x, h.y, h.z).multiplyScalar(0.55 * b.scale));
      look.copy(want).add(camH.set(h.x, h.y, h.z).multiplyScalar(6));
    } else {
      // Behind and above, looking down at the back so the whole body reads (cameraRig.ts):
      // lags a little on turns, looks ahead, never clips into banks, rocks or the bed, stays under the surface.
      const hits = this.gore.tracker.hits;
      if (hits !== this.hitsSeen) {
        this.hitsSeen = hits;
        this.rig.shake(this.gore.tracker.lastHit);
      }
      if (w.stageTime < 0.05 || this.lastMode !== 'third') this.rig.reset();
      this.lastMode = 'third';
      this.rig.view = access().cameraView;
      this.rig.update(b, frameDt, this.cameraProbe(w), access().reducedMotion, this.cameraAim(w));
      this.camPos.set(this.rig.pos.x, this.rig.pos.y, this.rig.pos.z);
      this.camLook.set(this.rig.look.x, this.rig.look.y, this.rig.look.z);
      this.placeCamera(w, frameDt);
      return;
    }
    // Keep the camera under the surface and above the bottom.
    const a = w.arena;
    want.y = Math.min(a.surfaceY - 0.15, Math.max(a.floor(want.x, want.z) + 0.25, want.y));
    const k = this.cameraMode === 'first' || w.stageTime < 0.05 ? 1 : 1 - Math.exp(-frameDt * 7);
    if (this.camPos.lengthSq() === 0 || w.stageTime < 0.05) {
      this.camPos.copy(want);
      this.camLook.copy(look);
    } else {
      this.camPos.lerp(want, k);
      this.camLook.lerp(look, k);
    }
    this.placeCamera(w, frameDt);
  }

  /** The egg camera's pull back from a sculpin near the fish (0..1, eased). */
  private eggPull = 0;
  /** Unit direction from the nearest sculpin to the alevin (eased), and how far it was. */
  private eggAway = { x: 0, z: 1 };
  private eggToward = 3;
  private aim: CameraAim = {};
  /** Hunters at the lens (hunterLens.ts, lensFade.ts): on by default; off only for before-and-after review shots. */
  lensCare = true;
  private hunterBodies: Capsule[] = [];
  private aimCentre = { x: 0, y: 0, z: 0 };
  private aimThreat = { x: 0, y: 0, z: 0 };

  /**
   * What the play camera should frame besides the fish (cameraRig.ts): side-on for the spawning act, fights and
   * the falls, and a soft look toward the most pressing threat (not while a cinematic shot plays).
   */
  private cameraAim(w: World): CameraAim {
    const a = this.aim;
    const fish = w.body.pos;
    a.side = 0;
    a.centre = null;
    a.spread = 0;
    a.threat = null;
    a.threatWeight = 0;
    a.threatSwing = undefined;
    a.threatCharge = false;
    const s = spawnState(w);
    if (s) {
      // A fight beside the fish: frame both fighters side-on.
      let fighter: Entity | null = null;
      let best = 10;
      for (const e of w.entities) {
        if (!e.alive || e.state !== 'fight' || (e.kind !== 'rival' && e.kind !== 'guardMale')) continue;
        const d = Math.hypot(e.pos.x - fish.x, e.pos.z - fish.z);
        if (d < best) {
          best = d;
          fighter = e;
        }
      }
      if (fighter) {
        a.side = 1;
        const c = this.aimCentre;
        c.x = (fish.x + fighter.pos.x) / 2;
        c.y = (fish.y + fighter.pos.y) / 2;
        c.z = (fish.z + fighter.pos.z) / 2;
        a.centre = c;
        a.spread = best * 0.6;
      } else if (s.role === 'female' && s.act > 0 && !s.spawned) a.side = 1; // the spawning act
    }
    // A gillnet line ahead: the chase view comes in behind the fish, so where it is heading is the middle of the screen
    // and a gap ahead lines up with it (AI first-timer fixes). From a line within reach ahead until the fish is past the
    // last, whichever way it faces (crowded nets: turning between close lines it had swung back to the side).
    a.lineUp = netLineUp(w, CAMERA.netLineUpPast);
    const falls = fallsView(w);
    if (falls && !falls.passed) {
      if (falls.leapT !== null) a.side = 1;
      else if (fish.x > falls.poolStart && fish.x < falls.lipEnd) a.side = 0.6; // in the plunge pool, facing the step
    }
    // Hunters near the fish: the camera keeps clear of their drawn bodies (cameraRig.ts, hunterLens.ts). Not in a
    // death beat, which frames the killer itself (gore.ts).
    const bodies = this.hunterBodies;
    bodies.length = 0;
    if (this.lensCare && w.status === 'playing') {
      for (const e of w.entities) {
        if (!e.alive || !LENS.kinds.includes(e.kind)) continue;
        const obj = this.objects.get(e.id);
        if (!obj) continue;
        const cap = bodyCapsule(obj);
        if (cap) bodies.push(cap);
      }
    }
    // Fellow migrants (one instanced draw, migrants.ts): the camera keeps clear of them the same way (AI first-timer
    // round 2: twice a migrant's face filled the screen). Each as a capsule along its heading at its drawn size.
    if (this.lensCare && w.status === 'playing' && w.stageId === 'return') {
      for (const m of w.entities) {
        if (!m.alive || m.kind !== 'migrant' || Math.hypot(m.pos.x - fish.x, m.pos.z - fish.z) > MIGRANT_LENS.near) continue;
        const sz = MIGRANT_FX.scale * (m.value ?? 1);
        const hx = Math.cos(m.yaw) * MIGRANT_LENS.half * sz;
        const hz = Math.sin(m.yaw) * MIGRANT_LENS.half * sz;
        bodies.push({ a: { x: m.pos.x - hx, y: m.pos.y, z: m.pos.z - hz }, b: { x: m.pos.x + hx, y: m.pos.y, z: m.pos.z + hz }, r: MIGRANT_LENS.radius * sz });
      }
    }
    a.hunters = bodies;
    const focus = this.cinematics.active ? null : threatFocus(this.threats, fish);
    if (focus) {
      const t = this.aimThreat;
      t.x = focus.threat.at.x;
      t.y = Math.min(focus.threat.at.y, w.arena.surfaceY);
      t.z = focus.threat.at.z;
      a.threat = t;
      // A hunter whose warning has a clock (the lake, the smolt run, the sea): a full look, so it stays on screen while
      // the fish turns side-on to it (AI Wild playtest 2: the estuary's seals were edge arrows).
      a.threatWeight = focus.threat.left !== undefined ? CAMERA.clockLook : focus.weight;
      if (focus.threat.left !== undefined) a.threatSwing = CAMERA.clockSwing;
      // A straight-line charger seen down the camera's line swings aside (cameraRig.ts threatCharge).
      a.threatCharge = focus.threat.kind === 'orca' || focus.threat.kind === 'shark';
    } else if (!this.cinematics.active && w.stageId === 'ocean') {
      // A hunter making its pass at the edge of sight (oceanLife.ts): a soft look toward it, so the shape the caption
      // names is on screen (AI first-timer playtest: "passing" hunters were only words).
      const pass = w.entities.find((e) => e.alive && e.state === 'pass' && (e.kind === 'seal' || e.kind === 'orca' || e.kind === 'shark'));
      if (pass) {
        const t = this.aimThreat;
        t.x = pass.pos.x;
        t.y = Math.min(pass.pos.y, w.arena.surfaceY);
        t.z = pass.pos.z;
        a.threat = t;
        a.threatWeight = CAMERA.passLook;
      }
    }
    return a;
  }

  /** What the play camera must stay clear of: the surface, the scenery's ground, the sim's walls, solid scenery. */
  private probeWorld: World | null = null;
  private cameraProbe(w: World): CameraProbe {
    const a = w.arena;
    this.probeWorld = w;
    if (!this.probe || this.probe.walls !== (a.walls ?? NO_WALLS) || this.probe.surfaceY !== a.surfaceY) {
      const scenery = this.scenery;
      this.probe = {
        surfaceY: a.surfaceY,
        // On the grounds the drawn bed stands higher by its cobble (bedRest.ts); keep the camera above that too (fresh look).
        ground: (x, z) => {
          const g = Math.max(a.floor(x, z), this.env ? this.env.ground(x, z) : -Infinity);
          return this.patches.length && this.probeWorld ? Math.max(g, this.bedTop(this.probeWorld, x, z)) : g;
        },
        walls: a.walls ?? NO_WALLS,
        dryBed: !!w.challenge,
        rayHit: (from, dir, max) => scenery.rayHit(from, dir, max),
        rayHitHard: (from, dir, max) => scenery.rayHitHard(from, dir, max),
      };
    }
    return this.probe;
  }

  private placeCamera(w: World, frameDt: number): void {
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    // Cinematics: blend towards a framed shot; the play camera (camPos/camLook) carries on underneath.
    const shotPos = shotPosV.copy(this.camPos);
    const shotLook = shotLookV.copy(this.camLook);
    if (this.cinematics.apply(w, frameDt, shotPos, shotLook)) {
      this.camera.position.copy(shotPos);
      this.camera.lookAt(shotLook);
      if (this.player && !(w.stageId === 'egg' && alevinView(w)?.phase === 'egg')) this.player.visible = true;
    }
    // Plants between the camera and the fish fade out (kit.ts plantView); not in first person or photo mode.
    const d = this.camera.position.distanceTo(camFish.set(w.body.pos.x, w.body.pos.y, w.body.pos.z));
    const on = this.cameraMode !== 'first' && !this.photo.active;
    plantView.fish.value.set(w.body.pos.x, w.body.pos.y, w.body.pos.z, on ? 1 : 0);
    // Hidden in the lake's weed bed the plants all round the camera fade over a wider cone and farther from the lens,
    // so the fish is seen in a clearing, not behind a dark green wall (AI playtests, 11 Dec; PLANT_NEAR.hidden).
    const hid = w.stageId === 'fry' && !!fryView(w)?.inWeeds;
    this.weedsOpen += ((hid ? 1 : 0) - this.weedsOpen) * Math.min(1, frameDt * PLANT_NEAR.hidden.ease);
    const k = this.weedsOpen;
    const H = PLANT_NEAR.hidden;
    plantView.cone.value.set(
      Math.cos(PLANT_NEAR.outer + (H.outer - PLANT_NEAR.outer) * k),
      Math.cos(PLANT_NEAR.inner + (H.inner - PLANT_NEAR.inner) * k),
      d * (PLANT_NEAR.gone + (H.gone - PLANT_NEAR.gone) * k),
      d * (PLANT_NEAR.full + (H.full - PLANT_NEAR.full) * k),
    );
    // Hunters' parts right by the lens dither out too (lensFade.ts); not in first person or photo mode.
    lensFade.value.set(on && this.lensCare ? 1 : 0, d * LENS.fade.gone, d * LENS.fade.full);
    // ...and their parts between the camera and the fish, so a hunter at the lens never hides the fish whole (AI phone
    // playtest 4). The cone's size follows the fish's ring on screen; not in a death beat, which frames the killer.
    const cam = this.camera;
    cam.updateMatrixWorld();
    const fv = camFish.applyMatrix4(cam.matrixWorldInverse);
    lensFish.value.set(fv.x, fv.y, fv.z, on && this.lensCare && w.status === 'playing' ? 1 : 0);
    const C = LENS.cone;
    const a = Math.atan(C.size * 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
    lensCone.value.set(Math.cos(a * C.outer), Math.cos(a * C.inner), C.share, 0);
  }
}

/** The player's fish on the night smolt run (nightConfig.ts): glow, moonlit rim, fill light and a less mirror-like flank. */
function nightPlayer(m: THREE.MeshStandardMaterial): void {
  m.emissive.setHex(NIGHT.playerGlow);
  m.metalness = NIGHT.playerMetalness;
  m.roughness = NIGHT.playerRoughness;
  const u = m.userData.uniforms as FishUniforms | undefined;
  u?.uRim.value.setHex(NIGHT.playerRim);
  u?.uFill.value.setHex(NIGHT.playerFill);
}
