/**
 * Third-person camera feel (presentation tuning, not params.json).
 * Units are world units and seconds; rates are 1/s for exponential follow.
 */
export type CameraView = 'chase' | 'high';

export const CAMERA = {
  /**
   * The two third-person views (V cycles chase, high, first-person; Readability page sets the default).
   * - boom: distance behind the fish = scale * perScale + base; `back` and `up` share that distance between behind and above.
   * - side: the boom swings this far (rad) off the fish's tail axis, so the body is seen three-quarter side-on.
   * - pitchShare: share of the fish's climb or dive the boom follows.
   * - look: the gaze sits ahead of the fish (scale * perScale + base); `down` lowers it (share of the look-ahead),
   *   negative raises it so the surface and the water above stay in frame.
   */
  views: {
    /** Default: a low chase camera near the fish's depth, a little above and behind and off to one side. */
    chase: { boom: { perScale: 1.5, base: 0.95, back: 0.98, up: 0.16 }, side: 0.5, pitchShare: 0.3, look: { perScale: 0.4, base: 0.25, down: 0.55 } },
    /** The feel pass's view: behind and above, looking down on the fish's back. */
    high: { boom: { perScale: 1.6, base: 1.0, back: 0.8, up: 0.75 }, side: 0, pitchShare: 0.4, look: { perScale: 0.9, base: 0.6, down: 0.6 } },
  },
  /**
   * AI first-timer playtest (item 4): diving tipped the view onto the bed and rising onto the sky, so what the fish
   * dived or rose toward left the screen. The gaze's look-ahead follows only `lookPitchShare` of the fish's climb or
   * dive, and the view never pitches further down than `down` or up than `up` (rad, per view) unless that is needed
   * to keep the fish itself `fishMargin` rad inside the frame. The camera follows the fish's pitch only as far as the
   * fish is travelling that way (`travelSpeed` u/s: slower counts as still), so a fish nosed into the bed is seen
   * level, not from above. Climbing, the boom follows only `riseShare` of its usual share, so the camera doesn't drop
   * below a rising fish and leave it at the top of the frame.
   */
  viewPitch: { lookPitchShare: 0.35, chase: { down: 0.6, up: 0.38 }, high: { down: 1.05, up: 0.38 }, fishMargin: 0.22, travelSpeed: 0.25, riseShare: 0.4 },
  /**
   * Over a bank rising ahead (cameraRig.ts liftOverSlope): ground standing `rise` u above the bed under the look
   * point is a bank; the gaze clears it by `margin` u out to `reach` ×
   * the distance to the look point (`samples` points along it), no more than `overFish` rad above the line to the fish,
   * then the pitch limits apply (AI Wild playtest 2b).
   */
  slopeLift: { reach: 4, samples: 6, margin: 0.4, rise: 0.8, overFish: 0.2 },
  /** The camera's heading follows the fish's with this rate: a little lag on turns. */
  yawFollow: 4.2,
  /** Reduced motion: stiffer, so the view swings less. */
  yawFollowReduced: 9,
  /** Pitch of the boom follows the fish's pitch (times the view's pitchShare) at this rate. */
  pitchFollow: 3.5,
  /** The point the boom hangs from follows the fish at this rate (high: nearly rigid). */
  pivotFollow: 14,
  /** Lead of the gaze along the fish's velocity (s), capped. */
  lookLead: { velLead: 0.07, maxLead: 0.6 },
  /** Look-at point follows at this rate. */
  lookFollow: 8,
  /**
   * Side-on framing (chase view) for the spawning act, fights and leaps at the falls: the boom swings round to
   * `angle` (rad off the tail axis), drops to `up`, and grows by `longer` (share) plus the spread of what is framed.
   * `follow` is how fast it comes and goes.
   */
  frame: { angle: 1.4, up: 0.08, longer: 0.3, follow: 2.2, followReduced: 6 },
  /**
   * The return's gillnets (crowded nets): the chase view stays lined up behind the fish from a net line within
   * `return.netWarnDistance` ahead until the fish is this far (u) past the last line (return.ts netLineUp).
   */
  netLineUpPast: 3,
  /**
   * A soft look toward a hot threat, so the danger is on screen before it strikes. The boom swings a share of the
   * way toward the threat's bearing (capped), and the gaze moves a share of the way toward it, capped at
   * `maxLook` times the boom's length so the fish itself always stays well inside the frame.
   * Off with reduced motion and while a cinematic shot plays.
   */
  threat: { swingShare: 0.5, maxSwing: 1.0, lookShare: 0.3, maxLook: 0.4, follow: 1.8, range: 30, lineCone: 0.45, lineSwing: 0.8 },
  /** The weight of the same soft look toward a hunter making its pass at sea (AI first-timer playtest). */
  passLook: 0.7,
  /**
   * A hunter warning with a clock on its mark (threats.ts `left`: the lake, the smolt run, the sea): the look's weight,
   * and how far the boom may swing toward it (rad, in place of `threat.maxSwing`), so a seal beside a fish turned
   * side-on to it stays in view (AI Wild playtest 2).
   */
  clockLook: 1,
  clockSwing: 1.6,
  /** Keep this far from the ground, banks, walls and scenery. */
  margin: 0.28,
  /** Under the surface by at least this much: the surface is a hard visual line. */
  surfaceMargin: 0.18,
  /** Never pull the boom shorter than this share of its full length (then rise instead). */
  minBoom: 0.28,
  /**
   * When the boom is pulled in below this share even after rising, swing it aside by one of these offsets (rad), easing
   * at `follow`; pulled in below `snapBelow` (against the fish) it also tries the `wide` offsets (beside and in front of
   * the fish) and cuts to a clear one at once. Never further round than `maxOff` rad off the fish's tail (the view's
   * own angle off the tail included), so the camera never swings ahead of the fish (camera round 8: the wide swings,
   * which reached 2.6 rad, put it in front of the fish in the rapids); still cramped there, it may come up against the
   * soft keep-out round the rapids' boulders (CameraProbe.rayHitHard).
   *
   * Round 9 (AI Wild playtest 9 item 6: "the fish is seen head-on or side-on more often than from behind"; docs/aiplay/
   * fixes-nav9.md): `maxOff` 1.7 rad left the camera up to 7 degrees ahead of the fish's beam, its head nearer the
   * camera than its tail, which the swings toward a river bear behind it (`clockSwing`), side-on framing with a threat
   * and the wide dodges in the rapids all reached (about 2% of the frames of the home river's scenes). At 1.35 rad
   * (77 degrees) the camera always sees the fish a little from behind, every swing included.
   */
  dodge: { below: 0.45, offsets: [0.5, -0.5, 1.0, -1.0, 1.5, -1.5] as readonly number[], follow: 3, snapBelow: 0.42, cutGain: 0.15, wide: [2.0, -2.0, 2.6, -2.6] as readonly number[], maxOff: 1.35 },
  /**
   * Camera round 8b (AI playtests 8; docs/aiplay/fixes-camera8b.md).
   *
   * - `nose`: a fish pushing into a bank, a wall or rock (ground or solid scenery within `base` + `perScale` × its size
   *   straight ahead at its own depth, `samples` points) and making less than `slow` × its size u/s of headway swings
   *   the boom round the fish (both views) to the one of `offsets` (rad off its tail) whose line of sight runs furthest
   *   on past the fish before meeting scenery (up to `reach` u), plus `room` × the share of the boom that is clear;
   *   looked at again every `every` s and changed only for a score `better` × the kept one plus `margin`. It comes in at
   *   `in` and goes at `out` (1/s), the boom swinging at `follow`: the view runs along the bank into open water instead
   *   of the whole screen being bank (AI Wild 8 T640-644 at the coast; first-timer 8 at the fork, 25 s nosed in).
   * - `aimAhead`: the chase view's gaze sits this share of the boom's length further ahead along the fish's heading, so
   *   a thing straight ahead of the fish is near the middle of the screen and the fish a little to one side of it
   *   (first-timer 8 item 1: a mark in the middle of the screen was not ahead of the fish). Less in side-on framing.
   * - `keep`: the fish's middle never further than `yaw` rad across or `pitch` rad up or down from the middle of the
   *   picture, after every other rule (first-timer 8: climbing in the lake the fish was half off the top).
   * - `jump`: the fish moved further than this × the boom's length in a frame (a time skip): the camera snaps to it
   *   instead of sweeping across the lake.
   */
  nose: { base: 0.6, perScale: 1.2, samples: 4, slow: 0.9, in: 4, out: 1.4, follow: 3.5, every: 0.5, offsets: [-1.35, -1.1, -0.9, -0.5, 0, 0.5, 0.9, 1.1, 1.35] as readonly number[], reach: 10, room: 3, better: 1.25, margin: 0.5 },
  aimAhead: 1.5,
  keep: { yaw: 0.42, pitch: 0.36 },
  jump: 3,
  /** Solid scenery closer to the fish than this is ignored by the camera's ray (the fish is touching it). */
  rayNear: 0.3,
  /** Samples along the boom when looking for ground and walls. */
  samples: 14,
  /** Boom length: pulls in fast when blocked, eases back out slowly. */
  pullIn: 22,
  easeOut: 2.6,
  /** Near-miss shake: amplitude (units, times fish scale + 0.5), length (s), frequency (Hz). Off with reduced motion. */
  shake: { amp: 0.07, length: 0.38, freq: 23 },
  /** Banking into turns (render): roll per rad/s of yaw rate, capped, and how fast it follows. */
  bank: { perYawRate: 0.2, max: 0.42, follow: 7 },
  /**
   * The egg stage's fixed views (offsets from the alevin, world units): chase sits low among the stones, side-on to
   * the flow; high looks down on the alevin so its heading against the flow is clear.
   */
  egg: {
    chase: { pos: { x: -0.12, y: 0.5, z: 1.2 }, look: { x: 0.04, y: 0, z: -0.05 } },
    high: { pos: { x: 0.35, y: 1.05, z: 0.75 }, look: { x: 0, y: -0.05, z: 0 } },
  },
  /**
   * Egg stage, a sculpin within `far` units of the alevin (fully from `near`): the camera eases (rate `ease`) to a
   * view `back` units beyond the fish on the side away from the sculpin, `up` above it, looking `lookShare` of the
   * way toward the sculpin (at height `lookY`), so both are framed and the sculpin is seen whole (fresh look).
   */
  eggSculpin: { far: 6, near: 3, ease: 2.5, back: 2.0, up: 1.3, lookShare: 0.4, lookY: -0.05 },
  /** The startle (render): when a threat first warns or strikes, the fish flinches away, quick and short. */
  startle: { length: 0.45, yaw: 0.35, roll: 0.5, tail: 0.09 },
} as const;

/**
 * Swaying plants (weed beds, sedge) between the camera and the fish fade out by dither (fresh look): within
 * `outer` rad of the line to the fish (wholly within `inner`), nearer than the fish; and any plant nearer the lens
 * than `gone` × the camera's distance to the fish, fading back by `full` ×. Plants beside and behind stay.
 */
export const PLANT_NEAR = {
  outer: 0.32,
  inner: 0.2,
  gone: 0.3,
  full: 0.55,
  /**
   * Hidden in the lake's weed bed (AI playtests, 11 Dec: the screen went dark green): the cone and the near zone widen
   * to these, eased in and out at `ease` per second, so the fish is seen in a clearing of the weeds.
   */
  hidden: { outer: 0.75, inner: 0.55, gone: 0.75, full: 1.05, ease: 3 },
} as const;

/**
 * Hunters at the lens (fresh look 2, item 5): the low chase camera sits beside the fish, so a hunter striking
 * across it often passed right by the lens and filled the screen with a dark shape. Render only; the sim's
 * warnings and strikes are unchanged (hunterLens.ts, lensFade.ts).
 *
 * - `kinds`: the entity kinds whose drawn bodies the camera keeps clear of and fades near the lens.
 * - Press: a hunter's body (a capsule round its drawn model, `radiusShare` of its thickness) whose surface comes
 *   within `outer` × the boom's length of where the camera would be presses it fully at `inner` ×. The press
 *   lengthens the boom by up to `longer` (share; only when the body is short of the camera's far side and not across
 *   the line of sight to the fish, where backing off would only show it whole in front of the fish) and swings it up to `swing` rad away from the body. It comes in at `followIn` and goes at `followOut` (1/s),
 *   and a weaker press waits `hold` s before it takes over, so a hunter passing by moves the camera once.
 * - Reduced motion: no swing; the camera cuts to the pressed place when the press passes `cutAt` and cuts back only
 *   after it has stayed below for `cutHold` s.
 * - Fade: parts of a hunter nearer the lens than `fade.gone` × the camera's distance to the fish are dithered out,
 *   fading back by `fade.full` × (like the plants, PLANT_NEAR). Off in first person and photo mode.
 * - Death beat (`beat`): when the killer carrying the fish off would not fit the frame (its half-length plus
 *   thickness, × `fit`, beyond the camera's distance from it), the camera eases over `seconds` (a cut with
 *   reduced motion) to a spot side-on to the way it swims off, `angle` rad behind square, `fit` × that size from
 *   the middle of the moment (capped at `maxDist`, never nearer than it was), raised by `rise` × the distance, and
 *   looks `lookShare` of the way from the fish toward the killer's middle.
 */
export const LENS = {
  // The sculpin too (AI first-timer round 9: probing beside the alevin its body hid it whole).
  kinds: ['trout', 'merganser', 'seal', 'orca', 'shark', 'birdShadow', 'gull', 'sculpin'] as readonly string[],
  /**
   * School-mates at the lens (AI Wild playtest 2b: one swam across the lens and hid the player's fish): a smolt
   * nearer the camera than `gone` × the player's length is not drawn, fully drawn again by `full` ×.
   */
  mates: { gone: 1.1, full: 2.2 },
  /**
   * Fellow migrants that would hide the player's fish (lensVeil.ts; camera round 8b): not drawn nearer the lens than
   * `gone` × the player's length (whole by `full` ×), nor across the line of sight to the fish (stopping `line.short` ×
   * short of it): within `line.inner` × of it, whole again by `line.outer` ×.
   */
  migrants: { gone: 1.1, full: 2.2, line: { inner: 0.3, outer: 0.6, short: 0.6 } },
  radiusShare: 0.8,
  outer: 0.55,
  inner: 0.2,
  longer: 0.6,
  swing: 0.55,
  followIn: 5,
  followOut: 1.6,
  hold: 0.8,
  cutAt: 0.5,
  cutHold: 1.2,
  fade: { gone: 0.35, full: 0.7 },
  /**
   * The lake's merganser (AI first-timer playtest): over a fry the bird is many lengths long, so the usual fade left a
   * giant pale band across the screen when it floated by the lens. Its fade reaches `fadeScale` × as far, and it is
   * drawn `shade` × as bright: seen from below against the bright surface it is a dark shape, as the warning says.
   */
  lakeBird: { fadeScale: 2, shade: 0.4 },
  /**
   * The lake's Dolly Varden (AI playtests, 11 Dec): many fry long, one rising under a fry pinned at the surface
   * filled half the screen. Its fade reaches `fadeScale` × as far.
   */
  lakeChar: { fadeScale: 2 },
  beat: { fit: 1.25, angle: 0.35, maxDist: 14, rise: 0.12, seconds: 0.4, lookShare: 0.35 },
  /**
   * A hunter between the camera and the fish (lensFade.ts lensFish; AI phone playtest 4: a Dolly Varden at the lens hid
   * the fry whole): inside a cone round the line to the fish, `size` of the screen's height across (the "this is you"
   * ring), fading in from `outer` × and full by `inner` × its half-angle, `share` of its pixels nearer than the fish are
   * left out.
   */
  cone: { size: 0.13, outer: 1.4, inner: 0.8, share: 0.9 },
} as const;

/**
 * The picture's shift on a short touch screen (Renderer.setFrameTarget, ui/fishFrame.ts; AI phone playtest 4): eased
 * over `ease` s (a time constant), at once with Reduced motion, and dropped at once during a cinematic shot, a death
 * beat, first person and photo mode (frameShift.ts; owner, 13 Dec).
 */
export const FRAME_SHIFT = {
  ease: 0.45,
  /** With Reduced motion the picture cuts to a new shift once it has held this long (s), so it never jumps twice in a row. */
  settle: 0.3,
} as const;
