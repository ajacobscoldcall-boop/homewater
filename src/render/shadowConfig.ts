/**
 * Fish shadows on the bed (fishShadows.ts): presentation tuning, render only. Not params.json: nothing here touches
 * the simulation.
 *
 * Each fish near the camera lays one soft, fish-shaped patch of shade on the drawn bed below it (one instanced draw for
 * all of them): dark and tight when it lies close to the bed, wider and fainter higher up, gone a few body lengths up.
 * Heights are measured in the fish's own lengths, since a world unit is a different size in every stage (alevin
 * 2.2 cm, fry 3 cm, smolt 8.5 cm, adults 75 cm).
 */
import type { QualityLevel } from './quality';
import type { StageId } from '../sim/types';

export const FISH_SHADOW = {
  /**
   * The most shadows drawn at once per preset (the player's first, then the fish nearest the camera); 0 draws none.
   * Measured in docs/shadows.md: one instanced draw whose cost is the few fragments it covers.
   */
  count: { low: 8, medium: 28, high: 40 } as Record<QualityLevel, number>,
  /** Stages with a bed in sight. The egg (the alevin is in the gravel) and the open sea (no bed) have none. */
  stages: ['fry', 'smolt', 'return', 'spawn'] as readonly StageId[],
  /** Drawn objects that cast one: the spawning grounds' rivals, mates, guard males and jacks (not hunters, which have Documentary view's own shadows). */
  objectKinds: ['rival', 'female', 'guardMale', 'jackAI'] as readonly string[],
  /** Instanced fish that cast one: the smolt school, fellow migrants on the return and the spawning crowd (the dead too). */
  instancedKinds: ['smolt', 'migrant', 'crowdFemale', 'crowdMale', 'crowdJack', 'crowdCarcass'] as readonly string[],
  /** Darkness of a fish's shadow touching the bed (alpha of the shade colour), before the light's share. */
  opacity: 0.85,
  /** The shade's colour (linear): a dark water green, not black, since the water lights the bed from all round. */
  tint: 0x020a09,
  /** The shadow's size against the fish's own outline seen from above, before the soft edge grows. */
  lengthScale: 1.05,
  widthScale: 1.9,
  /**
   * The soft edge grows by this many body lengths for each body length the fish is above the bed (the light under
   * water comes from a broad patch of sky, so a shadow blurs quickly with height); its darkness spreads with it,
   * so a high fish's shadow is wide and faint.
   */
  penumbra: 0.4,
  /**
   * How much of the darkness is spread with it: 1 keeps the shade's total (darkness × area) as it widens, 0 keeps its
   * darkness. Between, so a fish a body length up still shows a clear shadow.
   */
  spreadKeep: 0.35,
  /** Softness of the edge at the bed (0 a crisp outline, 1 all falloff), and how fast it goes to 1 with height (per body length). */
  softAtBed: 0.35,
  softPerLength: 0.45,
  /** Gone at this height above the bed (body lengths); it starts fading out at `fadeFrom` of it. */
  maxHeight: 3.5,
  fadeFrom: 0.5,
  /**
   * Below this light's share none is drawn: the smolt run's moonlit night (the water's light about 0.32) is too dark
   * for a shadow to show, and drawing them there only costs.
   */
  minLight: 0.36,
  /**
   * Above minLight the shadows come in over this much more light, not all at once (review 19: swimming into the
   * estuary's first light, the school's dozen shadows appeared together at about a quarter darkness).
   */
  lightFade: 0.12,
  /** Never drawn fainter than this: below, the shadow is left out. */
  minAlpha: 0.04,
  /** Seen through fog: left out where fog density × distance passes this (the bed is fog there). */
  fogCut: 2.4,
  /**
   * The shade sits this far above the drawn bed (body lengths), pulled toward the camera in depth (polygon offset), and
   * never higher than this far below the fish's lowest point, so it never cuts through a fish lying on the stones.
   */
  lift: 0.006,
  belowFish: 0.012,
  /** Never tilted more than this onto a slope (radians): on a bank's face the shade would stand on edge. */
  maxTilt: 0.75,
  /** Sampling step for the bed's slope under the shadow (body lengths). */
  slopeStep: 0.35,
  /** How far the sun's slant moves the shadow off the fish (0 straight down, 1 the refracted ray as it is). Loose, so it never strays far. */
  slant: 0.8,
  /**
   * The light's share: the water's light times this much of it from straight overhead even under full cloud (an
   * overcast sky still lights the water from above, so a fish still shades the bed below it, only softer), the rest the sun's.
   */
  overcastShade: 0.7,
  /**
   * Darkness in the photographic look against the natural one: its scanned stones are busier and its finish compresses
   * the darks, so the same shade reads fainter there.
   */
  photographic: 1.25,
  /** Refractive index of water: the sun's ray bends toward straight down as it enters. */
  water: 1.33,
} as const;
