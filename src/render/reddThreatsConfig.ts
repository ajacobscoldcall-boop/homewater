/**
 * Presentation tuning for the egg stage's silt, low-oxygen pocket and sculpin
 * (reddThreats.ts, sculpin.ts). Not simulation: the rules are in
 * src/sim/stages/eggThreats.ts and their numbers in params.json (`alevin.*`).
 */
export const REDD_FX = {
  silt: {
    /** Cloud colour the water takes as fine silt hangs in it (linear-ish hex), and how far the fog moves to it at full cloud. */
    colour: 0x7a6a4a,
    fogMix: 0.6,
    /** Fog density multiplier at full cloud (on top of the flood's). */
    density: 2.2,
    /** Light lost at full cloud. */
    dim: 0.2,
    /** Falling silt specks: count at each scenery detail level, fall speed (units/s), size, spread round the nest. */
    specks: [180, 320, 480] as readonly number[],
    fall: 0.07,
    speckSize: 0.012,
    /**
     * Largest a speck may be drawn, in pixels (fresh look 2): a speck that drifted right up to the lens was drawn as a
     * large flat square over the alevin. Specks are soft round dots now and never grow past this.
     */
    speckMaxPx: 7,
    spread: 2.4,
    /** The silt layer on the bed: colour, peak opacity, and how far it is lifted off the bed. */
    layer: 0xa08d66,
    layerOpacity: 0.55,
    layerLift: 0.012,
    /** Stones dust over with silt toward this colour, by this much at full silt. */
    stoneDust: 0.45,
    /**
     * The open gaps (AI playtests, 11 Dec: "find a gap where the flecks still move" could not be seen in the brown
     * cloud): bright flecks stream past each big stone at the height of its gap while the silt settles and lies.
     * Count per stone at each detail level, colour, size (u, capped like the specks), speed along the current (u/s),
     * how far up and down the stream they run (u), the most they are seen at, and their largest size on screen (px).
     * AI first-timer round 2: white like the falling silt specks, the streams could not be told from them on Low at
     * 1280x720 (two testers); now aqua, denser, larger and quicker, so a stream reads as a band of its own colour.
     */
    gap: { perStone: [30, 34, 40] as readonly number[], colour: 0x5ff2ff, size: 0.046, speed: 0.4, run: 0.42, opacity: 1, maxPx: 14 },
  },
  pocket: {
    /** Still, oxygen-poor water: murky olive, how far the fog moves to it with the camera in the pocket, and the dark film on the bed. */
    colour: 0x3c4630,
    fogMix: 0.32,
    density: 1.25,
    film: 0x1e2416,
    filmOpacity: 0.5,
  },
  /**
   * The sculpin (drawn length MODEL_SCALE.sculpin). The sim's gravel top sits above the drawn stones, so it is drawn lying
   * on the stones (`restY`) and its head goes down toward the bed (`probeY`) as the sim's head goes down; the nose tips
   * down by up to `maxPitch`.
   */
  sculpinRestY: -1.3,
  sculpinProbeY: -1.5,
  sculpinMaxPitch: 0.32,
} as const;

/**
 * The egg stage's flow flecks (Renderer.updateAlevin) near the lens (fresh look 2): a fleck drifting right past the
 * camera was drawn as a pale six-sided blob a tenth of the screen across. Within `nearFade` units of the camera a
 * fleck shrinks away (0 at the first, whole from the second); the egg camera sits about 1.3 units from the alevin.
 */
export const FLECK_LOOK = { nearFade: [0.3, 0.7] as readonly [number, number] } as const;

/** Scale for a fleck `d` units from the camera. Pure. */
export function fleckNearFade(d: number): number {
  const [a, b] = FLECK_LOOK.nearFade;
  const t = Math.max(0, Math.min(1, (d - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
