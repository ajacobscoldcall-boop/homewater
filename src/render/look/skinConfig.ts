/**
 * Tuning for the photographic look's third round (docs/look3.md; skin.ts): the fish's skin, the hunters' coats and the
 * schools' sheen. Presentation only (not params.json). Read only by the lazily fetched look/skin.ts, so none of it is in
 * the title's download.
 */

/** What a fish's skin does, 0 off. Every value is a uniform, so all fish share one shader program per material type. */
export interface SkinLook {
  /** Silver flanks: a mirror of the water round the fish (guanine platelets), strongest on the flanks and belly. */
  silver: number;
  /** Fine dark speckling on the back. */
  speckle: number;
  /** The lateral line along the flank, gill to tail. */
  lateral: number;
  /** Scales in the normal (seen close; faded where a scale is under a couple of pixels). */
  scales: number;
  /** Darker patches in the skin (spawning dress mottles). */
  mottle: number;
  /** Extra colour saturation (0.2 = 20% more). */
  saturate: number;
  /** The back darker than the art's colour, toward the dorsal ridge. */
  dorsal: number;
  /** Wet sheen: the water and Snell's window reflected at a grazing angle, on every skin. */
  gloss: number;
  /** Dappled light from the surface's ripples on the fish's back (the bed's caustics). */
  caustics: number;
  /** Fins lit through toward their tips. */
  fin: number;
  /** A faint play of colour at grazing angles on the silver. */
  iridescence: number;
  /** The roughness the skin moves toward, and by how much. */
  roughness: number;
  roughnessMix: number;
  /** The eye's catch-light (fish whose model has an eye). */
  eye: number;
}

const ZERO: SkinLook = { silver: 0, speckle: 0, lateral: 0, scales: 0, mottle: 0, saturate: 0, dorsal: 0, gloss: 0, caustics: 0, fin: 0, iridescence: 0, roughness: 0.4, roughnessMix: 0, eye: 0 };

/** Bright sea-run silver: smolts, the adult at sea, the silver return, herring, pinks. */
const SILVER: SkinLook = { ...ZERO, silver: 0.9, speckle: 0.6, lateral: 0.5, scales: 1, mottle: 0, saturate: 0.1, dorsal: 0.12, gloss: 0.2, caustics: 1, fin: 0.6, iridescence: 0.5, roughness: 0.28, roughnessMix: 0.6, eye: 1 };

export const SKIN_LOOKS: Record<string, SkinLook> = {
  // The fish (FishLook ids).
  alevin: { ...ZERO, gloss: 0.25, caustics: 0.6, fin: 0.8, saturate: 0.05, roughness: 0.35, roughnessMix: 0.5, eye: 1 },
  fry: { ...ZERO, silver: 0.12, speckle: 0.5, lateral: 0.25, scales: 0.6, saturate: 0.08, dorsal: 0.1, gloss: 0.3, caustics: 1, fin: 0.7, iridescence: 0.3, roughness: 0.32, roughnessMix: 0.5, eye: 1 },
  smolt: SILVER,
  ocean: SILVER,
  returnSilver: SILVER,
  herring: { ...SILVER, speckle: 0, lateral: 0.3 },
  pink: { ...SILVER, speckle: 0.2 },
  returnBlush: { ...SILVER, silver: 0.5, mottle: 0.35, saturate: 0.12, dorsal: 0.15 },
  spawnFemale: { ...ZERO, mottle: 1, saturate: 0, dorsal: 0.3, gloss: 0.55, caustics: 1, fin: 0.5, lateral: 0.2, scales: 0.8, iridescence: 0, roughness: 0.24, roughnessMix: 0.7, eye: 1 },
  spawnMale: { ...ZERO, mottle: 1, saturate: 0, dorsal: 0.3, gloss: 0.55, caustics: 1, fin: 0.5, lateral: 0.2, scales: 0.8, roughness: 0.24, roughnessMix: 0.7, eye: 1 },
  spawnJack: { ...ZERO, mottle: 1, saturate: 0, dorsal: 0.3, gloss: 0.55, caustics: 1, fin: 0.5, lateral: 0.2, scales: 0.8, roughness: 0.24, roughnessMix: 0.7, eye: 1 },
  char: { ...ZERO, silver: 0.2, speckle: 0.3, lateral: 0.3, scales: 0.5, mottle: 0.3, saturate: 0.1, dorsal: 0.15, gloss: 0.4, caustics: 1, fin: 0.6, roughness: 0.3, roughnessMix: 0.5, eye: 1 },
  trout: { ...ZERO, silver: 0.2, speckle: 0.4, lateral: 0.3, scales: 0.5, mottle: 0.3, saturate: 0.1, dorsal: 0.15, gloss: 0.4, caustics: 1, fin: 0.6, roughness: 0.3, roughnessMix: 0.5, eye: 1 },
  // The marine hunters drawn with the fish material (animals.ts): no scales; a wet coat or skin.
  seal: { ...ZERO, gloss: 0.7, mottle: 0.25, dorsal: 0.1, caustics: 0.8, roughness: 0.3, roughnessMix: 0.6 },
  orca: { ...ZERO, gloss: 0.9, saturate: 0, caustics: 0.7, roughness: 0.2, roughnessMix: 0.7 },
  shark: { ...ZERO, gloss: 0.4, mottle: 0.2, dorsal: 0.12, caustics: 0.7, roughness: 0.42, roughnessMix: 0.5, fin: 0.3 },
};

/** The fish look used for a kind the table doesn't name. */
export const SKIN_DEFAULT: SkinLook = SKIN_LOOKS.spawnFemale!;

/** The schools and crowds drawn as instances (cheaper: no scales, no eye; the rest as their fish). */
export const SCHOOL_KEEP: Partial<Record<keyof SkinLook, number>> = { scales: 0, eye: 0, speckle: 0, lateral: 0, fin: 0 };

/** Shape of the effects (shared by every skin). */
export const SKIN_SHAPE = {
  /** Scale rows per body unit along the fish (as the first look test's), and the bump's strength. */
  scaleRows: 80,
  scaleBump: 0.08,
  /** Speckles per body unit, and how many cells hold one. */
  speckleCells: 34,
  speckleShare: 0.22,
  /** Mottle noise scale (per body unit). */
  mottleScale: 8,
  /** Where the lateral line runs: the height on the flank (object normal y) and its half-width there. */
  lateralAt: 0.07,
  lateralWidth: 0.022,
  /** The silver's mirror: how much of the art's colour it keeps under the reflection, and how bright the window is. */
  silverKeep: 0.8,
  windowLight: [0.62, 0.68, 0.66] as const,
  /** Caustic light on the back: strength, and the depth (units) over which it fades (as the bed's, water.ts). */
  causticStrength: 0.16,
  causticFade: 0.09,
} as const;

/** The hunters' coats (animals.ts `mat`). Only the bear has one (a feather pattern for the birds was never confirmed on screen, so it was left out). */
export interface CoatLook {
  /** Fine streaks of fur running down the body. */
  fur: number;
  /** How much darker and glossier the coat is where it is wet (below the surface and a little above it). */
  wet: number;
  /** How far above the water the fur is soaked (units). */
  wetAbove: number;
}

export const COAT_LOOKS: Record<string, CoatLook> = {
  bear: { fur: 1, wet: 1, wetAbove: 0.2 },
};

export const COAT_SHAPE = {
  /** Fur streak frequency across and along the strands (per model unit). */
  furAcross: 95,
  furAlong: 16,
  furContrast: 0.32,
  /** Wet fur: how much darker, its roughness, and the sheen's strength. */
  wetDark: 0.5,
  wetRough: 0.32,
  wetSheen: 0.4,
} as const;
