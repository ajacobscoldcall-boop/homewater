/**
 * The always-visible minimal HUD (presentation tuning, not params.json): two thin rings in the bottom-left
 * corner (energy, and fat on the return or strength on the grounds), and a water-temperature chip on the
 * return that shows only when the water is near the heat-stress threshold.
 */
export const VITALS = {
  /** Fat ring: amber below `low`, red and pulsing below `critical` (share of a full store). */
  fat: { low: 0.4, critical: 0.2 },
  /**
   * Early warning: the fat ring also turns amber when, at the recent rate of burn, it would run out within
   * `warnSeconds`, and red within `criticalSeconds`. The rate is smoothed over about 1 / `rateFollow` seconds
   * and needs `minWatch` seconds of watching before it counts.
   */
  burn: { warnSeconds: 75, criticalSeconds: 30, rateFollow: 0.35, minWatch: 3 },
  /** Energy (or yolk, or strength) ring: amber below `low`. */
  energy: { low: 0.3, critical: 0.15 },
  /**
   * Egg stage: oxygen and strength rings show once either falls below `showBelow` and hide only when both are back
   * above `hideAbove` (so they don't flicker); oxygen is amber below `low` (red below alevin.o2Low).
   */
  oxygen: { showBelow: 0.97, hideAbove: 0.995, low: 0.7 },
  /** The falls' leap ring stays (at its last value) this long after the reading stops, e.g. while the fish is in the air (s). */
  leap: { linger: 1.5 },
  /** The water chip shows from this many °C below the heat-stress temperature, or with any heat stress or low oxygen. */
  water: { showBelow: 1.5, stressShown: 0.02 },
  /**
   * "Running dry": the water ring is full at full water and empty `range` units lower; it reads falling or rising
   * when the level moves faster than `trendShown` u/s; the heat ring shows above `heatShown` stress. While the pumps
   * start or draw, the chip calls the fish's spot a deep pool only if the water there stays at least `deepMargin`
   * deeper than the fish needs through the draw (review 7).
   */
  dry: { range: 1.1, trendShown: 0.01, heatShown: 0.12, deepMargin: 0.1 },
  /**
   * The smolt run's estuary: the "salt ready" ring shows from `ringFrom` and the water chip from `chipFrom`
   * (fractions into the estuary; negative is upstream of it, at the river mouth); salinity above `seaAbove`
   * reads as salt water.
   */
  salt: { ringFrom: -0.3, chipFrom: 0, seaAbove: 0.7 },
  /**
   * Egg stage, every life (fresh look 2, item 6): a word beside the yolk ring while the flow is shifting or the
   * alevin faces away from it (`flowCue` in vitals.ts). "turn into the flow" holds until the alevin is back within
   * `backShare` of the sim's tolerance (so it doesn't flicker at the edge); "into the flow" stays `linger` s after
   * the shift ends or the alevin turns back.
   */
  flow: { backShare: 0.85, linger: 1.2 },
  /** Ring geometry (SVG units): radius and stroke. */
  ring: { r: 15, stroke: 3 },
} as const;

/** Documentary view's edge shadow: how dark it gets for a warning and for an attack (0..1). */
export const EDGE_SHADOW = { warn: 0.45, hot: 0.8 } as const;

/**
 * Where an off-screen threat's arrow is pinned (fresh look): half-widths of the box round the screen's centre,
 * as shares of the screen. Narrower at the bottom and top than at the sides, so arrows sit above the caption
 * box and the key hints at the bottom and below the Field guide box's top rows, never on them. Arrows closer
 * than `gap` (share of the screen) to one already placed step along the edge.
 */
export const MARKER_EDGE = { side: 0.44, top: 0.36, bottom: 0.28, gap: 0.07 } as const;

/**
 * Fresh look 2: on a crowded spawning bed every rival female heading in got a marker, so three to five "RIVAL" rings
 * and arrows sat on screen at once. Only the nearest few of a label listed here are marked.
 */
export const MARKER_CAP: Readonly<Record<string, number>> = { rival: 2 };
