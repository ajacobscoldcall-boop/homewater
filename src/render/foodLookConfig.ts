/**
 * How food reads on screen in the lake and at sea (AI first-timer playtest, items 4 and 10). Presentation tuning,
 * not params.json: the sim's food (fry.ts plankton, ocean.ts patches) is unchanged.
 *
 * - PLANKTON_LOOK: the fry's food. Each bite keeps its life-size swarm of specks (midwater.ts), but the specks never
 *   draw smaller than `speckMinPx`, and each bite gets a soft warm-gold glow round it (`glow`), so a swarm reads as
 *   food from a few lengths away and never looks like the home-water plume's pale mint glimmer (bodyConfig.ts
 *   SCENT_LOOK) or spring's drifting current specks (`drift`). `glow.fogShare` is how much of the fog the glow
 *   takes (below 1: it carries a little farther than the scenery, as a lit cloud would).
 * - drift: spring's outflowing current in the lake (fry.ts decide), drawn as short pale streaks lying along the
 *   drift (`length` × `width`, world units), cooler and smaller than the plume, so "follow the drifting specks" is
 *   its own thing.
 * - SEA_PATCH_LOOK: the ocean's two food patches. Each patch gets one large soft rose glow at its centre, sized and
 *   brightened by how much food is in it, so the thick patch and the thin one can be told apart from across the
 *   season's water (the krill themselves are life size, under a pixel at that range). `perFood` grows the glow with
 *   the patch's live food; `minPx`/`maxPx` bound it on screen.
 */
export const PLANKTON_LOOK = {
  speckMinPx: 2.2,
  /** Specks: warm gold for rich swarms, paler gold for plain ones (linear RGB). */
  speckRich: [1.0, 0.86, 0.5] as readonly number[],
  speckPlain: [0.96, 0.88, 0.62] as readonly number[],
  glow: {
    size: 0.62,
    richSize: 0.8,
    alpha: 0.3,
    richAlpha: 0.4,
    colour: [1.0, 0.64, 0.22] as readonly number[],
    minPx: 7,
    maxPx: 90,
    fogShare: 0.55,
    /** A slow breathing of the glow (rad/s) and how much it swells. */
    pulse: 1.3,
    pulseAmp: 0.12,
  },
} as const;

export const DRIFT_LOOK = { length: 0.55, width: 0.09 } as const;

export const SEA_PATCH_LOOK = {
  /** World-unit size of a patch's glow: base plus perFood × its live food, capped. */
  base: 3.5,
  perFood: 0.12,
  max: 9,
  /** Alpha of the thin patch's glow and of the thick one's. */
  alphaThin: 0.12,
  alphaThick: 0.24,
  colour: [1.0, 0.62, 0.56] as readonly number[],
  minPx: 10,
  maxPx: 260,
  fogShare: 0.45,
} as const;
