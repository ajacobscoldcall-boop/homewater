/**
 * The photoreal look test (render only, off by default, High only): tuning for the scanned surfaces and the camera-like
 * finish. Presentation, not simulation, so it lives here and not in params.json. Read by look.ts, surfaces.ts and
 * finish.ts. Every place has its own beds, tile sizes (`PLACE_SURFACES`) and finish (`FINISH_BY_PLACE`): the stage's
 * world unit is set by the player's fish (alevin 2.2 cm, fry 3 cm, smolt 8.5 cm, adults 75 cm), so a scan's tile is
 * chosen by eye per place rather than from its metres.
 */
import type { ArenaKind } from '../../sim/stages';

/** Settings, Graphics, Look: "photographic" draws the real look on the High preset, "natural" the plain look. */
export type LookSetting = 'natural' | 'photographic';
/** The setting before the player picks one. */
export const LOOK_DEFAULT: LookSetting = 'photographic';

/**
 * The scanned surfaces' shading: 'standard' (three's physically based material with the water's environment light: the
 * first test) or 'lambert' (the plain look's matte material with the scan's colour and normal: much cheaper, and under
 * water the sheen was faint anyway).
 */
export const SURFACE_SHADING: 'standard' | 'lambert' = 'lambert';

/** Anisotropic filtering of the scans (at most the GPU's limit): sharper beds seen at a slant, more texture reads. */
export const SURFACE_ANISOTROPY = 1;

/** After the extras file (look/extras.ts) fails to load, how long before it is asked for again (ms; review 19). */
export const EXTRAS_RETRY_MS = 20000;

/** The scanned surfaces (CC0, Poly Haven; credits in public/textures/CREDITS.md). Files are `<name>_col.jpg` and `<name>_nrm.jpg`. */
export type SurfaceName = 'gravel' | 'bank' | 'rock' | 'bark' | 'sand' | 'fine' | 'silt' | 'moss' | 'wetrock' | 'concrete';

export interface SurfaceSource {
  /** The Poly Haven asset id (its page is https://polyhaven.com/a/<id>). */
  readonly asset: string;
  /** Real width of one tile of the scan, in metres (Poly Haven's own dimensions). */
  readonly metres: number;
  /** The scan's mean colour (linear), the reference the shader divides by: the art's own colour keeps its say, the scan adds detail. */
  readonly mean: readonly [number, number, number];
}

/** sRGB 0..255 to linear 0..1, for the means measured from the packed colour files. */
const lin = (c: number): number => ((c / 255) <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
const mean = (r: number, g: number, b: number): readonly [number, number, number] => [lin(r), lin(g), lin(b)];

export const SURFACES: Readonly<Record<SurfaceName, SurfaceSource>> = {
  gravel: { asset: 'ganges_river_pebbles', metres: 2.16, mean: mean(107, 98, 88) },
  bank: { asset: 'brown_mud_rocks_01', metres: 1.3, mean: mean(75, 65, 50) },
  rock: { asset: 'rock_boulder_dry', metres: 1.8, mean: mean(159, 147, 133) },
  bark: { asset: 'bark_willow', metres: 1.0, mean: mean(54, 44, 35) },
  sand: { asset: 'damp_sand', metres: 2.04, mean: mean(119, 89, 53) },
  fine: { asset: 'rocky_gravel', metres: 1.81, mean: mean(77, 50, 28) },
  silt: { asset: 'brown_mud_02', metres: 1.3, mean: mean(67, 59, 48) },
  moss: { asset: 'mossy_rock', metres: 3.0, mean: mean(98, 96, 78) },
  wetrock: { asset: 'seaside_rock', metres: 2.0, mean: mean(65, 60, 51) },
  concrete: { asset: 'dirty_concrete', metres: 3.0, mean: mean(117, 112, 102) },
};

/** Every file the look fetches, in public/textures/ (the unit test checks CREDITS.md lists each asset). */
export const TEXTURE_FILES: readonly string[] = (Object.keys(SURFACES) as SurfaceName[]).flatMap((n) => [`${n}_col.jpg`, `${n}_nrm.jpg`]);

/** How a material uses its scan. */
export interface SurfaceUse {
  /** World units per tile (the stage's unit is set by the player's fish: adults 0.75 m). */
  tile: number;
  /** 0: the art's colour with the scan's detail (scan / its mean); 1: the scan's own colour. */
  own: number;
  /** Normal-map strength. */
  bump: number;
  /** Roughness = scan roughness × this (wet stone under water is smoother than the dry scan). */
  rough: number;
  /** How much of the scan's own colour variation is kept in its detail (1 all, 0 only its light and shade). */
  sat?: number;
}

/** Defaults per surface on the grounds (world unit 0.75 m); places override them in `PLACE_SURFACES`. */
export const SURFACE_USE: Readonly<Record<SurfaceName, SurfaceUse>> = {
  gravel: { tile: 3.4, own: 0.3, bump: 1.25, rough: 0.8 },
  bank: { tile: 2.2, own: 0.45, bump: 1.1, rough: 0.9 },
  rock: { tile: 1.6, own: 0.25, bump: 1.0, rough: 0.7 },
  bark: { tile: 1.1, own: 0.5, bump: 1.2, rough: 0.9 },
  sand: { tile: 3.0, own: 0.25, bump: 0.9, rough: 0.85 },
  fine: { tile: 2.6, own: 0.15, bump: 1.2, rough: 0.8, sat: 0.3 },
  silt: { tile: 2.0, own: 0.35, bump: 0.8, rough: 0.95 },
  moss: { tile: 3.2, own: 0.45, bump: 1.0, rough: 0.8 },
  wetrock: { tile: 2.4, own: 0.3, bump: 1.0, rough: 0.55 },
  concrete: { tile: 3.6, own: 0.6, bump: 0.7, rough: 0.9 },
};

/** How a bed (a terrain) turns from its channel surface to its bank, and changes along the stage. */
export interface BedBlend {
  /** The channel's surface and the bank's (where the bed rises out of the water or is steep). */
  a: SurfaceName;
  b: SurfaceName;
  /** Optional: a third surface the channel turns to along x, from `zone[0]` (all `a`) to `zone[1]` (all `c`). */
  c?: SurfaceName;
  zone?: readonly [number, number];
  /** Heights (world y) over which the bed turns to bank. */
  from: number;
  to: number;
  /** Steepness (1 - up) over which it does too. */
  steepFrom: number;
  steepTo: number;
  /** A large-scale second look-up of the channel's scan breaks up the tiling: its scale, and how far off it takes over. */
  macro: number;
  macroNear: number;
  macroFar: number;
  macroShare: number;
  /** Tile, colour share, bump or roughness for this bed's surfaces (over the place's and the defaults). */
  use?: Partial<Record<SurfaceName, Partial<SurfaceUse>>>;
}

/** The creek grounds' bed (the first test): gravel in the channel, the muddy bank where it rises out of it. */
export const BED_BLEND: BedBlend = {
  a: 'gravel',
  b: 'bank',
  from: -1.55,
  to: -0.85,
  steepFrom: 0.28,
  steepTo: 0.55,
  macro: 0.21,
  macroNear: 6,
  macroFar: 26,
  macroShare: 0.55,
};

/** The named beds a scenery builder asks for (`envMaterial({ surface: { bed } })`). */
export type BedName = 'grounds' | 'riverGrounds' | 'beachGrounds' | 'redd' | 'lakeFry' | 'river' | 'coast' | 'lakeHome' | 'dryCreek';

export const BEDS: Readonly<Record<BedName, BedBlend>> = {
  grounds: BED_BLEND,
  // The river grounds sit deeper (floor about -3.5); bigger, cleaner gravel.
  riverGrounds: { ...BED_BLEND, from: -2.4, to: -1.2, use: { gravel: { tile: 4.2 } } },
  // A lake beach: gravel and sand washed by small waves, the bank sandy rather than mud.
  beachGrounds: { ...BED_BLEND, a: 'gravel', b: 'sand', from: -1.4, to: -0.6, use: { sand: { tile: 3.2, own: 0.35 } } },
  // The egg (2.2 cm a unit): coarse sand and fine gravel between the cobbles, all of it under water.
  redd: { a: 'fine', b: 'fine', from: 5, to: 6, steepFrom: 2, steepTo: 3, macro: 0.25, macroNear: 3, macroFar: 9, macroShare: 0.35, use: { fine: { tile: 3.2, own: 0.25, bump: 1.4 } } },
  // The fry's lake (3 cm a unit): silt in the deep, fine gravel on the shelf and shore.
  lakeFry: { a: 'silt', b: 'fine', from: -5.5, to: -2.5, steepFrom: 0.35, steepTo: 0.65, macro: 0.18, macroNear: 8, macroFar: 24, macroShare: 0.5, use: { silt: { tile: 7, own: 0.3 }, fine: { tile: 9, own: 0.25 } } },
  // The smolt run (8.5 cm a unit): river gravel to sand in the estuary, earth banks.
  river: { a: 'gravel', b: 'bank', c: 'sand', zone: [212, 262], from: -0.2, to: 0.9, steepFrom: 0.32, steepTo: 0.6, macro: 0.16, macroNear: 8, macroFar: 24, macroShare: 0.5, use: { gravel: { tile: 6 }, bank: { tile: 5 }, sand: { tile: 8, own: 0.35 } } },
  // The return (adults, 75 cm a unit): sand on the coast's shelf, river gravel past the mouths.
  coast: { a: 'sand', b: 'bank', c: 'gravel', zone: [84, 98], from: -0.8, to: 0.8, steepFrom: 0.32, steepTo: 0.6, macro: 0.12, macroNear: 10, macroFar: 26, macroShare: 0.55, use: { sand: { tile: 4.5, own: 0.35 }, gravel: { tile: 3.6 } } },
  // The nursery lake on the way home: silt in the deep, fine gravel at the stream mouths and beaches.
  lakeHome: { a: 'silt', b: 'fine', from: -5, to: -2, steepFrom: 0.35, steepTo: 0.65, macro: 0.12, macroNear: 10, macroFar: 26, macroShare: 0.55, use: { silt: { tile: 3.2 }, fine: { tile: 3.0 } } },
  // Running dry's creek: cobble riffles and pools, the bank's mud.
  dryCreek: { ...BED_BLEND, from: -0.6, to: 0.2, use: { gravel: { tile: 3.2 } } },
};

/** Per place: tile sizes and shares for the simple surfaces (rocks, logs, concrete), and how far off a look-up is cut. */
export interface PlaceSurfaces {
  use?: Partial<Record<SurfaceName, Partial<SurfaceUse>>>;
  /** Beyond this distance a stone or log takes one projection of its scan, not three (it is a few pixels there). */
  far: number;
}

export const PLACE_SURFACES: Readonly<Record<ArenaKind, PlaceSurfaces>> = {
  spawnBed: { far: 14 },
  spawnRiver: { far: 14 },
  lakeBeach: { far: 14 },
  gravel: { use: { rock: { tile: 0.9, own: 0.3, bump: 0.9 } }, far: 6 },
  lake: { use: { moss: { tile: 7, own: 0.45 }, bark: { tile: 3 } }, far: 16 },
  river: { use: { moss: { tile: 5 }, rock: { tile: 4 }, bark: { tile: 2.4 }, bank: { tile: 5 } }, far: 16 },
  ocean: { far: 16 },
  bayCreek: { use: { moss: { tile: 3.2 }, wetrock: { tile: 2.6 }, bark: { tile: 1.2 } }, far: 16 },
  dryCreek: { use: { concrete: { tile: 3.6 } }, far: 22 },
};

/** The finish: a camera's exposure, highlights and lens, and water that eats red light first. */
export interface FinishLook {
  /**
   * The finish's passes (an off-screen scene target, water absorption, bloom, the film curve, vignette, grain, the edge
   * filter). false draws the scanned surfaces, shadows and the water's light straight to the screen, as the plain look
   * does, with the canvas's own antialiasing: most of the look's cost under software GL was these passes.
   */
  post: boolean;
  /** Exposure before the film curve, and the curve: AgX (gentle, desaturates bright colour) or ACES (punchier reds). */
  exposure: number;
  curve: 'agx' | 'aces';
  /** Bloom: strength, and the linear brightness it starts at. */
  bloom: number;
  bloomFrom: number;
  /** Water: absorption per world unit (linear r, g, b) and the light scattered back in (multiplied by the fog colour). */
  absorb: readonly [number, number, number];
  scatter: number;
  /** Darker corners (0..1) and film grain (0..1). */
  vignette: number;
  grain: number;
  /** A little more colour after the film curve (1 = none). */
  saturation: number;
  /** White balance (linear r, g, b gains): a camera set for daylight sees the creek a little warmer than the plain look. */
  white: readonly [number, number, number];
  /** Lift the shadows a touch toward the water's colour (0..1). */
  lift: number;
  /** Image-based light: how strongly the water's own light lights the scenery and fish (envMapIntensity), and the
   * share of the hemisphere light kept with it (the environment brings its own ambient). */
  env: number;
  hemiKeep: number;
  /** Sun shadows on the bed (fish cast them, and stones and logs with `stoneShadows`): darkness and the side of the square they cover, in units. */
  shadow: number;
  stoneShadows: boolean;
  shadowSpan: number;
  /**
   * Edges: 'fxaa' (a cheap edge filter in the final pass, the default since the roll-out), 'msaa' (the scene target
   * multisampled `msaa` times: the first test, sharper and about twice the cost under software GL) or 'none'.
   */
  aa: 'fxaa' | 'msaa' | 'none';
  msaa: number;
  /** The scene target's size against the screen (1 = full; the final pass scales it up). */
  resolution: number;
  /** The sun's shadow map (texels a side). */
  shadowMap: number;
  /** Caustic light on the bed, × the plain look's (the film curve rolls bright light off, so it needs more to read). */
  caustics: number;
  /**
   * A camera's exposure follows the light: the water's colour (the fog, which each stage darkens for night, dusk,
   * depth and silt) is read as the scene's key, and exposure × (key / its brightness) ^ adapt, within `adaptRange`.
   * 0 keeps a fixed exposure (the creek grounds); the night smolt run and the lake's nights need it to stay readable.
   */
  adapt: number;
  key: number;
  adaptRange: readonly [number, number];
}

export const FINISH_DEFAULT: FinishLook = {
  post: true,
  exposure: 1.05,
  curve: 'aces',
  bloom: 0,
  bloomFrom: 0.85,
  absorb: [0.035, 0.014, 0.02],
  scatter: 1,
  vignette: 0.32,
  grain: 0.015,
  saturation: 1.12,
  lift: 0.03,
  white: [1.06, 0.96, 0.98],
  env: 0,
  hemiKeep: 1,
  shadow: 0,
  shadowSpan: 18,
  stoneShadows: true,
  shadowMap: 1024,
  caustics: 1.8,
  aa: 'fxaa',
  msaa: 4,
  resolution: 1,
  adapt: 0,
  key: 0.1,
  adaptRange: [0.7, 2.2],
};

/**
 * Per place. Absorption is per world unit, and a unit is 2.2 cm in the egg and 75 cm for adults, so the small stages
 * take much less of it per unit; the light the stage sets (night, dusk, ice, silt) moves exposure through `adapt`.
 */
export const FINISH_BY_PLACE: Partial<Record<ArenaKind, Partial<FinishLook>>> = {
  // The creek grounds: the first test's tuning.
  spawnBed: { scatter: 0.85 },
  spawnRiver: { absorb: [0.03, 0.012, 0.018], exposure: 1.08 },
  lakeBeach: { absorb: [0.03, 0.011, 0.014], white: [1.03, 0.98, 1.0], exposure: 1.1 },
  // The egg: a few centimetres of clear water in the gravel; warm, close light.
  gravel: { absorb: [0.05, 0.02, 0.03], exposure: 1.1, vignette: 0.4, shadowSpan: 4, adapt: 0.5, key: 0.12 },
  // The fry's lake: green-brown lake water; dusk, night and the winter ice through `adapt`.
  lake: { absorb: [0.022, 0.009, 0.014], white: [1.02, 0.98, 1.0], exposure: 1.28, lift: 0.05, adapt: 0.6, key: 0.09, adaptRange: [0.8, 2.6], shadowSpan: 12 },
  // The smolt run at night, to the estuary's first light: kept readable by a strong adaptation, a cool moonlit balance.
  river: { absorb: [0.03, 0.012, 0.016], white: [0.94, 0.99, 1.08], exposure: 1.05, adapt: 0.5, key: 0.07, adaptRange: [0.8, 1.9], lift: 0.05, saturation: 1.05, shadowSpan: 14 },
  // The open sea: blue, clear, no bed; light falls off with distance in blue water.
  ocean: { absorb: [0.04, 0.01, 0.004], white: [0.94, 1.0, 1.1], exposure: 1.0, adapt: 0.3, key: 0.12, saturation: 1.05 },
  // The return: green coastal water, the river, the falls' white water, the lake at the end.
  bayCreek: { absorb: [0.032, 0.012, 0.018], exposure: 1.15, adapt: 0.3, key: 0.1 },
  // Running dry: a shallow, clear creek in summer sun.
  dryCreek: { absorb: [0.03, 0.012, 0.02], white: [1.05, 0.98, 0.96], exposure: 1.05 },
};

export function finishFor(kind: ArenaKind): FinishLook {
  return { ...FINISH_DEFAULT, ...(FINISH_BY_PLACE[kind] ?? {}) };
}

/** Fish skin: a scale pattern in the normal, and a less plastic sheen. */
export const SKIN = {
  /** Scale rows per body unit along the fish, and the bump's strength. */
  scales: 80,
  bump: 0.12,
  /** Roughness the skin moves toward (wet, slimy skin, but not a mirror); the scale pockets are rougher. */
  roughness: 0.38,
};
