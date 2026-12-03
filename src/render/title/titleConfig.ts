/**
 * Title backdrop tuning (presentation only, so not params.json). See titleScene.ts
 * for the scripted moment and TitleBackdrop.ts for how it is drawn.
 */
import type { QualityLevel } from '../autoQuality';
import type { TitlePlace } from './titleScene';

/** What each graphics level draws behind the title. Shafts and snow follow the live preset; these are the title's own. */
export const TITLE_LEVELS: Record<QualityLevel, { fish: number; shafts: number; snow: number }> = {
  low: { fish: 4, shafts: 0, snow: 120 },
  medium: { fish: 7, shafts: 5, snow: 300 },
  high: { fish: 10, shafts: 9, snow: 520 },
};

export interface PlaceLook {
  /** Fog (the water's colour) and its density. */
  fog: number;
  density: number;
  /** Light shafts and their colour. */
  shafts: number;
  shaftColor: number;
  /** Light on the water (sharedWater.uLight), hemisphere and sun. */
  light: number;
  hemi: number;
  sun: number;
  sunColor: number;
  /** The sky through Snell's window: from one look toward another by k (above.ts SKY). */
  sky: ['day' | 'dusk' | 'night', 'day' | 'dusk' | 'night', number];
  /** Leaves on the banks. */
  season: 'summer' | 'autumn';
  /** A little cloud and breeze, so the surface has life. */
  overcast: number;
  wind: number;
  /** Camera field of view, degrees. */
  fov: number;
}

/** One look per place. The spawning creek is the default (owner's checklist compares them; see docs/gallery/title-*.png). */
export const TITLE_LOOK: Record<TitlePlace, PlaceLook> = {
  creek: { fog: 0x3f6b5b, density: 0.055, shafts: 0.34, shaftColor: 0xeaf6e2, light: 1, hemi: 1.15, sun: 1.35, sunColor: 0xfff4e0, sky: ['day', 'dusk', 0.25], season: 'autumn', overcast: 0.1, wind: 0.15, fov: 68 },
  river: { fog: 0x3a6660, density: 0.05, shafts: 0.32, shaftColor: 0xe4f2e6, light: 0.95, hemi: 1.1, sun: 1.3, sunColor: 0xfff2dc, sky: ['day', 'dusk', 0.2], season: 'autumn', overcast: 0.15, wind: 0.2, fov: 68 },
  beach: { fog: 0x33666a, density: 0.042, shafts: 0.34, shaftColor: 0xf2e6cf, light: 0.9, hemi: 1.0, sun: 1.25, sunColor: 0xffdcb0, sky: ['day', 'dusk', 0.6], season: 'autumn', overcast: 0.05, wind: 0.1, fov: 68 },
  lake: { fog: 0x2b5358, density: 0.05, shafts: 0.34, shaftColor: 0xf4dcb4, light: 0.8, hemi: 0.9, sun: 1.1, sunColor: 0xffcf98, sky: ['day', 'dusk', 0.8], season: 'summer', overcast: 0.05, wind: 0.05, fov: 68 },
  sea: { fog: 0x174a68, density: 0.03, shafts: 0.3, shaftColor: 0xc4e4ff, light: 1, hemi: 1.1, sun: 1.3, sunColor: 0xffffff, sky: ['day', 'day', 0], season: 'summer', overcast: 0.2, wind: 0.35, fov: 62 },
};

export const TITLE = {
  /** Seconds for the camera's drift to come round again (the moment loops seamlessly). */
  loop: 96,
  /** Reduced motion: the still frame is the moment at this time (s). */
  stillAt: 30,
  /**
   * Where the subject (the camera's look point) sits across a wide window, 0..1: right of
   * the centred menu card, so the fish are not hidden behind it. An off-axis shift, so the
   * view stays side-on. Windows narrower than `shiftFrom` px (the card fills them) keep it centred.
   */
  subjectX: 0.8,
  shiftFrom: 900,
  /**
   * The backdrop is drawn at this share of the game's resolution (pixel ratio). Looking up, the
   * water surface fills much of the picture and is its costliest part; behind the scrim and the
   * menu a softer picture reads the same, and this keeps the title cheaper per frame than play.
   */
  resolution: 0.7,
  /** Far clip of the title camera (fog hides everything well before it). */
  far: 220,
};
