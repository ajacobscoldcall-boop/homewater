/**
 * The photographic look's second round (docs/look2.md): tuning for the photo plant cutouts, the patches laid over the
 * beds (a second gravel, leaf litter, silt in pools) and the algae film on stones. Presentation, not simulation, so it
 * lives here and not in params.json. Read only by look/extras.ts, which is fetched the first time the look draws.
 */
import type { ArenaKind } from '../../sim/stages';
import type { BedName, SurfaceName } from './lookConfig';

/**
 * The plant atlas (CC0, Poly Haven; credits in public/textures/CREDITS.md): `plants_col.jpg` is the leaves' colour
 * (each kind brought to one mean, the leaf's normal-map light and shade baked in, the empty space filled from the
 * leaves so mipmaps keep no dark fringe), `plants_alpha.jpg` the cutout. Packed from grass_medium_02 (single blades)
 * and grass_bermuda_01 (leafy stems and tufts) at 2k, into 1024²; joined into one RGBA texture when loaded.
 */
export const PLANT_FILES: readonly string[] = ['plants_col.jpg', 'plants_alpha.jpg'];
export const PLANT_ASSETS: readonly string[] = ['grass_medium_02', 'grass_bermuda_01'];

/**
 * The atlas's mean leaf colour (linear, measured from the packed file): the art's colour keeps its say, the photo adds
 * the leaf. Each kind was brought to about this mean when packed (the tufts and stems were shot far darker).
 */
export const PLANT_MEAN: readonly [number, number, number] = [0.242, 0.233, 0.103];

/**
 * Each part of the round can be switched off here (one word each) if it costs too much on the owner's computer; the
 * photographic look then draws that part as before this round. `?looktune={"xPlants":0}` (or xOver, xFilm) does the
 * same for one load, for measuring.
 */
export const EXTRAS_ON = { plants: true, patches: true, film: true };

export type PlantKind = 'blade' | 'leafy' | 'tuft';

/** Where each cutout lies in the atlas: u0, v0 (the root), u1, v1 (the tip), with v up as WebGL reads it. */
export const PLANT_REGIONS: Readonly<Record<PlantKind, readonly (readonly [number, number, number, number])[]>> = {
  blade: [
    [0.0303, 0.5059, 0.1113, 0.9941],
    [0.1641, 0.5059, 0.2637, 0.9941],
    [0.3242, 0.5059, 0.3877, 0.9941],
    [0.4404, 0.5059, 0.5566, 0.9941],
    [0.6074, 0.5059, 0.6748, 0.9941],
    [0.7236, 0.5059, 0.8447, 0.9941],
    [0.8779, 0.5059, 0.9746, 0.9932],
  ],
  leafy: [
    [0.0059, 0.0059, 0.1504, 0.3418],
    [0.1621, 0.0059, 0.3066, 0.3203],
    [0.3184, 0.0059, 0.4629, 0.2314],
    [0.4746, 0.0059, 0.6191, 0.2783],
  ],
  tuft: [
    [0.6309, 0.3379, 0.8076, 0.4287],
    [0.8154, 0.3379, 0.9922, 0.4297],
    [0.6455, 0.1738, 0.793, 0.3301],
    [0.8477, 0.1738, 0.96, 0.3301],
    [0.6377, 0.0098, 0.8008, 0.166],
    [0.8154, 0.0098, 0.9922, 0.1465],
  ],
};

/**
 * Where each cutout's leaf lies across its region at nine heights (root to tip), as [u0, u1] shares of the region's
 * width with a pixel's margin (measured from plants_alpha.jpg): a card hugs its leaf instead of drawing an empty
 * rectangle around it, which was most of what the plants cost under software GL.
 */
export const PLANT_PROFILES: Readonly<Record<PlantKind, readonly (readonly (readonly [number, number])[])[]>> = {
  blade: [
    [[0.036, 0.205], [0.036, 0.229], [0.036, 0.265], [0.048, 0.289], [0.06, 0.313], [0.072, 0.386], [0.096, 0.446], [0.157, 0.916], [0.349, 0.964]],
    [[0.34, 0.641], [0.039, 0.602], [0.029, 0.282], [0.029, 0.204], [0.029, 0.233], [0.039, 0.252], [0.087, 0.301], [0.155, 0.932], [0.32, 0.951]],
    [[0.119, 0.537], [0.119, 0.612], [0.149, 0.672], [0.224, 0.731], [0.313, 0.776], [0.403, 0.821], [0.478, 0.851], [0.448, 0.851], [0.254, 0.821]],
    [[0.1, 0.242], [0.075, 0.242], [0.075, 0.233], [0.067, 0.217], [0.058, 0.183], [0.05, 0.167], [0.05, 0.158], [0.05, 0.583], [0.108, 0.975]],
    [[0.529, 0.8], [0.443, 0.757], [0.429, 0.729], [0.414, 0.771], [0.4, 0.786], [0.4, 0.771], [0.429, 0.8], [0.186, 0.957], [0.043, 0.571]],
    [[0.104, 0.2], [0.104, 0.272], [0.168, 0.32], [0.216, 0.336], [0.064, 0.336], [0.048, 0.424], [0.168, 0.72], [0.496, 0.936], [0.792, 0.968]],
    [[0.14, 0.53], [0.14, 0.56], [0.15, 0.61], [0.19, 0.65], [0.23, 0.71], [0.33, 0.76], [0.41, 0.83], [0.51, 0.89], [0.63, 0.89]],
  ],
  leafy: [
    [[0.376, 0.557], [0.054, 0.705], [0.054, 0.96], [0.242, 0.96], [0.242, 0.564], [0.396, 0.691], [0.376, 0.691], [0.376, 0.517], [0.403, 0.523]],
    [[0.503, 0.745], [0.04, 0.953], [0.04, 0.946], [0.134, 0.866], [0.134, 0.51], [0.409, 0.477], [0.383, 0.463], [0.336, 0.443], [0.336, 0.409]],
    [[0.423, 0.859], [0.034, 0.94], [0.034, 0.966], [0.302, 0.973], [0.221, 0.752], [0.221, 0.752], [0.309, 0.503], [0.309, 0.503], [0.456, 0.503]],
    [[0.336, 0.57], [0.141, 0.94], [0.04, 0.98], [0.04, 0.899], [0.034, 0.899], [0.034, 0.872], [0.067, 0.49], [0.06, 0.463], [0.369, 0.463]],
  ],
  tuft: [
    [[0.641, 0.796], [0.298, 0.983], [0.171, 0.983], [0.171, 0.74], [0.022, 0.74], [0.022, 0.552], [0.282, 0.552], [0.293, 0.442], [0.376, 0.442]],
    [[0.437, 0.803], [0.29, 0.984], [0.169, 0.984], [0.169, 0.738], [0.022, 0.743], [0.022, 0.552], [0.279, 0.552], [0.295, 0.437], [0.372, 0.437]],
    [[0.438, 0.915], [0.248, 0.922], [0.131, 0.948], [0.131, 0.974], [0.118, 0.974], [0.105, 0.837], [0.078, 0.837], [0.033, 0.614], [0.033, 0.595]],
    [[0.621, 0.716], [0.336, 0.853], [0.034, 0.94], [0.034, 0.957], [0.422, 0.957], [0.422, 0.75], [0.638, 0.741], [0.629, 0.733], [0.629, 0.698]],
    [[0.345, 0.542], [0.262, 0.929], [0.131, 0.905], [0.06, 0.881], [0.048, 0.881], [0.048, 0.958], [0.065, 0.97], [0.125, 0.792], [0.208, 0.25]],
    [[0.383, 0.579], [0.06, 0.978], [0.033, 0.978], [0.033, 0.667], [0.131, 0.798], [0.087, 0.842], [0.087, 0.732], [0.087, 0.388], [0.109, 0.372]],
  ],
};

export const PLANT_LOOK = {
  /** A card's width against the photo's own shape (1: the photo's proportions at the blade's height). */
  width: { blade: 1.0, leafy: 1.0, tuft: 1.0 } as Readonly<Record<PlantKind, number>>,
  /** A tuft is a few crossed cards of a whole tuft, this share of the clump's height. */
  tuftCards: 2,
  tuftHeight: 0.65,
  /** In a leafy weed, one blade in this many is a leafy stem; the rest are long leaves (narrower cards). */
  leafyEvery: 3,
  /** Cutout edge (alpha), and how much a mip level raises alpha so far plants don't thin away. */
  cutoff: 0.5,
  mipKeep: 0.35,
  /** Brightness against the art's colour: a thin leaf lit through reads lighter than the opaque ribbon did. */
  gain: 1.45,
  /**
   * Until the atlas arrives (or if it can't be fetched): a plain blade on each card, this share of the card's width at
   * the root, narrowing by `taper` of that toward the tip (review 19).
   */
  standIn: { base: 0.9, taper: 0.75 },
};

/** sRGB 0..255 to linear 0..1, for the means measured from the packed scans (as lookConfig's). */
const lin = (c: number): number => ((c / 255) <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);

/**
 * The patches' scans, in one 2048² atlas (`beds_col.jpg`, CC0, Poly Haven; credits in public/textures/CREDITS.md), so a
 * bed pixel reads one texture for both its patches. Each quarter is a 1k scan packed as the others (colour × ambient
 * occlusion); no normal maps: the patches lie flat on the bed and keep its relief. `slot` is the quarter's corner in uv.
 */
export const BED_FILES: readonly string[] = ['beds_col.jpg'];
export type BedScan = 'pebbles' | 'litter' | 'silt';
export const BED_SCANS: Readonly<Record<BedScan, { asset: string; slot: readonly [number, number]; mean: readonly [number, number, number] }>> = {
  pebbles: { asset: 'dry_river_pebbles', slot: [0, 0.5], mean: [lin(101), lin(86), lin(67)] },
  litter: { asset: 'leaf_scattered_gravel', slot: [0.5, 0.5], mean: [lin(70), lin(57), lin(47)] },
  silt: { asset: 'brown_mud_02', slot: [0, 0], mean: [lin(67), lin(59), lin(48)] },
};

/** A scan laid over a bed in patches by noise (look/extras.ts, hwOver). */
export interface Overlay {
  scan: BedScan;
  /** World units per tile, the share of the scan's own colour (0..1) and of its colour variation (as SurfaceUse). */
  use: { tile: number; own: number; sat?: number };
  /** The patches: noise features per world unit, the noise value where a patch starts and where it is full, a seed. */
  freq: number;
  cover: readonly [number, number];
  seed: number;
  /** Heights: the patch is absent at `band[0]` and full at `band[1]` (either way round). */
  band: readonly [number, number];
  /** Only on ground facing up: absent below this `up`, full above the second. */
  flat: readonly [number, number];
  /** Along x: fades in from `x[0]` to `x[1]` and out from `x[2]` to `x[3]`. */
  x?: readonly [number, number, number, number];
  /** At most this much of the scan over the bed (1: all of it in a patch's heart). */
  share?: number;
}

const ALL = -1e4;
const EVERY: readonly [number, number] = [ALL, ALL + 1];

/**
 * Per bed, up to two patches. Tile sizes by eye, as for the beds (a world unit is 2.2 cm in the egg, 3 cm in the fry's
 * lake, 8.5 cm on the smolt run and 75 cm for adults).
 */
export const BED_OVERLAYS: Partial<Record<BedName, readonly Overlay[]>> = {
  // The creek grounds: angular river pebbles among the rounded ones, leaves gathered in the shallows by the banks.
  grounds: [
    { scan: 'pebbles', use: { tile: 3.2, own: 0.35, sat: 0.7 }, freq: 0.16, cover: [0.56, 0.68], seed: 3.1, band: EVERY, flat: [0.55, 0.8] },
    { scan: 'litter', use: { tile: 2.4, own: 0.7 }, freq: 0.22, cover: [0.5, 0.62], seed: 7.7, band: [-2.2, -1.5], flat: [0.4, 0.7], share: 0.9 },
  ],
  // The river grounds: bigger cobble patches, silt settled in the deep middle.
  riverGrounds: [
    { scan: 'pebbles', use: { tile: 4.0, own: 0.35, sat: 0.7 }, freq: 0.12, cover: [0.6, 0.7], seed: 5.3, band: EVERY, flat: [0.55, 0.8] },
    { scan: 'silt', use: { tile: 2.6, own: 0.5 }, freq: 0.1, cover: [0.6, 0.72], seed: 2.2, band: [-3.0, -3.6], flat: [0.6, 0.85], share: 0.8 },
  ],
  // A lake beach: a few pebble patches; leaves where the bank rises.
  beachGrounds: [
    { scan: 'pebbles', use: { tile: 3.0, own: 0.35, sat: 0.6 }, freq: 0.18, cover: [0.58, 0.7], seed: 4.4, band: EVERY, flat: [0.55, 0.8] },
    { scan: 'litter', use: { tile: 2.4, own: 0.7 }, freq: 0.2, cover: [0.52, 0.64], seed: 9.1, band: [-2.0, -1.3], flat: [0.4, 0.7], share: 0.85 },
  ],
  // The fry's lake: leaves drifted onto the shelf toward the shore (3 cm a unit: a leaf is about a fry long).
  lakeFry: [{ scan: 'litter', use: { tile: 40, own: 0.65 }, freq: 0.05, cover: [0.5, 0.62], seed: 1.7, band: [-3.2, -1.6], flat: [0.5, 0.8], share: 0.85 }],
  // The smolt run: pebble patches and leaves along the banks in the river, none in the estuary's sand.
  river: [
    { scan: 'pebbles', use: { tile: 7, own: 0.35, sat: 0.7 }, freq: 0.07, cover: [0.56, 0.68], seed: 6.6, band: EVERY, flat: [0.55, 0.8], x: [ALL, ALL + 1, 200, 214] },
    { scan: 'litter', use: { tile: 12, own: 0.6 }, freq: 0.09, cover: [0.5, 0.62], seed: 8.3, band: [-1.4, -0.4], flat: [0.35, 0.7], x: [ALL, ALL + 1, 190, 210], share: 0.85 },
  ],
  // The return: river pebbles past the mouths, leaves in the home river's slack water by the banks.
  coast: [
    { scan: 'pebbles', use: { tile: 3.4, own: 0.35, sat: 0.7 }, freq: 0.14, cover: [0.56, 0.68], seed: 2.9, band: EVERY, flat: [0.55, 0.8], x: [86, 100, 1e4, 1e4 + 1] },
    { scan: 'litter', use: { tile: 2.4, own: 0.65 }, freq: 0.2, cover: [0.5, 0.62], seed: 5.5, band: [-1.8, -0.9], flat: [0.35, 0.7], x: [90, 104, 1e4, 1e4 + 1], share: 0.85 },
  ],
  // The lake on the way home: leaves on the shallow shelf.
  lakeHome: [{ scan: 'litter', use: { tile: 2.6, own: 0.65 }, freq: 0.16, cover: [0.5, 0.62], seed: 3.3, band: [-3.2, -1.4], flat: [0.45, 0.75], share: 0.85 }],
  // Running dry: pebble patches among the cobble.
  dryCreek: [{ scan: 'pebbles', use: { tile: 3.0, own: 0.35, sat: 0.7 }, freq: 0.16, cover: [0.56, 0.68], seed: 1.3, band: EVERY, flat: [0.55, 0.8] }],
};

/** Algae (periphyton) on the tops of stones under fresh water: how much, patches per unit, its colour (a multiplier). */
export interface Film {
  amount: number;
  freq: number;
  colour: readonly [number, number, number];
}

const OLIVE: readonly [number, number, number] = [0.78, 0.8, 0.5];

export const FILM: Partial<Record<ArenaKind, Film>> = {
  spawnBed: { amount: 0.6, freq: 1.4, colour: OLIVE },
  spawnRiver: { amount: 0.55, freq: 1.1, colour: OLIVE },
  lakeBeach: { amount: 0.55, freq: 1.4, colour: OLIVE },
  gravel: { amount: 0.45, freq: 0.35, colour: OLIVE },
  river: { amount: 0.6, freq: 0.8, colour: OLIVE },
  bayCreek: { amount: 0.6, freq: 1.2, colour: OLIVE },
};

/** The stones that take the film (scanned rock; the mossy scan has its own green). */
export const FILM_SURFACES: readonly SurfaceName[] = ['rock', 'wetrock'];
