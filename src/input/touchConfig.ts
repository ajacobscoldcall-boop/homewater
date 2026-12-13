/**
 * Touch controls tuning (input feel and layout, not params.json): the virtual
 * stick's size and dead zone, how its angle becomes swimming and steering, and
 * what counts as a phone-class device for Auto graphics. The simulation is
 * unchanged; touch only builds the same Intent the keyboard and gamepad make.
 */
export const TOUCH = {
  /** Pixels from the stick's centre to full deflection. */
  stickRadius: 58,
  /** On a fine-pointer device (a touchscreen laptop), a mouse move this long (px, in one event) turns Auto's touch controls off again. */
  mouseBackPx: 4,
  /** Share of the radius that does nothing (a resting thumb doesn't drift). */
  deadzone: 0.16,
  /**
   * Degrees either side of straight up that still swim forward. Wider than 90 so a
   * thumb pushed hard to one side keeps swimming while it turns, as a fish does.
   */
  forwardArc: 115,
  /**
   * The alevin in the gravel (AI phone playtest 4): turning on the spot is its main move, so the stick's turn is linear
   * and full (a held key's full turn) at this share of a push to the side past the dead zone (about 60% of the stick's
   * radius), and it crawls only for a push within `eggForwardArc` degrees of straight up (a push to the side had
   * crawled it forward as it turned).
   */
  eggTurnFull: 0.5,
  eggForwardArc: 40,
  /** Degrees either side of straight down that ease off (hold against the current). */
  easeOffArc: 40,
  /** Deflection needed before pulling down eases off. */
  easeOffMin: 0.55,
  /**
   * The floating stick: a touch anywhere in the stick zone puts the stick's centre
   * there, kept at least this many pixels inside the zone's edges.
   */
  stickInset: 66,
  /** Pinch in photo mode: zoom per pixel the fingers move apart or together. */
  pinchZoom: 0.006,
} as const;

/**
 * Phone-class devices start Auto graphics at Low: a touch screen with a short
 * side of at most `phoneShortSide` CSS pixels, or few cores, or little memory.
 * Other touch-first devices (tablets) start at Medium.
 */
export const DEVICE = {
  phoneShortSide: 500,
  lowCores: 4,
  /** navigator.deviceMemory, in GB (Chromium only; rounded down by the browser). */
  lowMemory: 3,
} as const;
