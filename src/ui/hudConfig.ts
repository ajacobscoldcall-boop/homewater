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
  /**
   * The alevin's hold on the gravel (1 - the sim's drift, egg.ts): shown once the current has worked it this far loose,
   * gone again below `hideBelow`; amber from `low`, red from `critical` (AI Wild playtest 3: an alevin worked loose
   * through the flood showed nothing until it was washed out).
   */
  hold: { showAbove: 0.12, hideBelow: 0.04, low: 0.3, critical: 0.6 },
  /** The falls' leap ring stays (at its last value) this long after the reading stops, e.g. while the fish is in the air (s). */
  leap: { linger: 1.5 },
  /** The water chip shows from this many °C below the heat-stress temperature, or with any heat stress or low oxygen. */
  water: { showBelow: 1.5, stressShown: 0.02 },
  /**
   * The return's heat ring (AI Wild playtest 9): shown once heat stress passes `showAbove`, gone again below
   * `hideBelow`; red past `critical`, or past `deadlyFrom` in water warm enough to kill (heatToll.ts lethalTemp).
   */
  heat: { showAbove: 0.12, hideBelow: 0.05, critical: 0.6, deadlyFrom: 0.3 },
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
  flow: {
    backShare: 0.85,
    linger: 1.2,
    /**
     * AI first-timer playtest: the cue now says which way to turn ("turn left (A)"); within `round` rad of straight
     * behind, either way serves and it says "turn into the flow". The arrow beside the alevin points upstream on
     * screen: `away` px from the alevin's centre, measured over a `probe`-unit step upstream; hidden when that step
     * is shorter than `minPx` on screen (upstream straight along the line of sight).
     */
    round: 0.35,
    /** `tag`: its word ("upstream") sits this far below the arrow's middle, upright (AI phone playtest 6). */
    arrow: { away: 58, probe: 0.4, minPx: 6, tag: 20 },
    /** Read aloud: seconds the alevin must face the flow after a turn cue before "Facing upstream" is said (kv playtest 5). */
    facingHold: 0.6,
  },
  /**
   * The lake's bird chip (AI first-timer playtest, item 5): while a merganser is about, whether the fry is deep enough
   * for it, read as the bird's mark reads it (threats.ts fryBirdRead). A new reading must hold `hold` s before it
   * replaces the one shown (AI Wild playtest 7: it changed words in half a second with no input); the chip coming or
   * going is at once. AI first-timer round 9: the hold moved into the reading itself (threats.ts FRY_ESCAPE.readHold),
   * so the chip, the bird's mark and the deep water ring change words together; held here as well, the chip lagged the
   * mark by half a second ("dive" beside "stay deep"). 0 here.
   */
  bird: { hold: 0 },
  /**
   * The stage objective (top right) shows by itself for `show` s at the start of each stage and of each of the fry's
   * moments (summer, winter, spring), not only behind H (AI first-timer playtest: the fry's best instruction was
   * found only by pressing H).
   */
  objective: { show: 14 },
  /** Ring geometry (SVG units): radius and stroke. */
  ring: { r: 15, stroke: 3 },
} as const;

/** Documentary view's edge shadow: how dark it gets for a warning and for an attack (0..1). */
export const EDGE_SHADOW = { warn: 0.45, hot: 0.8 } as const;

/**
 * The return's coast hints (AI first-timer fixes; presentation): Documentary view's blue edge light toward the track,
 * as an opacity, while lost and while the track is only out of view. The nets' rings are tuned in `NET_GAP`.
 */
export const RETURN_HINTS = { edgeLost: 0.75, edgeSensed: 0.45 } as const;

/**
 * Where an off-screen threat's arrow is pinned (fresh look): half-widths of the box round the screen's centre,
 * as shares of the screen. Narrower at the bottom and top than at the sides, so arrows sit above the caption
 * box and the key hints at the bottom and below the Field guide box's top rows, never on them. Arrows closer
 * than `gap` (share of the screen) to one already placed step along the edge. A marker on the Field guide box moves to
 * `guidePad` below it (vitals.ts clearOfBox).
 */
export const MARKER_EDGE = { side: 0.44, top: 0.36, bottom: 0.28, gap: 0.07, guidePad: 0.045 } as const;

/**
 * Fresh look 2: on a crowded spawning bed every rival female heading in got a marker, so three to five "RIVAL" rings
 * and arrows sat on screen at once. Only the nearest few of a label listed here are marked.
 */
export const MARKER_CAP: Readonly<Record<string, number>> = { rival: 2 };

/**
 * Marker layout (markerLayout.ts; AI phone playtest). Sizes in CSS pixels, read off `.threat` in styles.css: ring and
 * arrow sizes (food and sightings draw smaller ones), the label's line height, gap above it, width per character (12 px
 * mono, upper case, letter-spaced) and side padding. `pad`: room kept round a control or HUD box; `gap`: room between
 * two arrows stepped apart on an edge; `screenMargin`: a moved marker stays this far inside the window; `tries`: boxes
 * a marker may be moved out of in turn; `blockedPenalty`: pixels a spot that lands on another box or marker counts as;
 * `offEdgePenalty`: pixels an edge arrow's move away from its edge counts as (it would rather slide along it).
 */
export const MARKER_LAYOUT = {
  ring: 38,
  ringSmall: 30,
  arrow: 22,
  arrowSmall: 16,
  /** The warning clock's pie beside an edge arrow (styles.css `.threat.clock.off .pie`). */
  pie: 20,
  labelHeight: 15,
  labelGap: 2,
  charWidth: 7.95,
  labelPad: 4,
  pad: 6,
  gap: 6,
  screenMargin: 4,
  tries: 4,
  blockedPenalty: 400,
  /** A spot that runs into a marker already placed (step 2 of layoutMarkers then moves it clear of that marker). */
  markerPenalty: 80,
  offEdgePenalty: 60,
  /**
   * Bug hunt 8: a marker moved off a touch control or HUD box that would jump more than `stickPx` from where it was
   * drawn last frame stays there instead, while that spot is clear and no more than `stickBonus` px farther from its
   * target than the new one. Two places about as good had swapped every frame or two as the target crept, so the
   * marker flickered across the screen between them.
   */
  stickPx: 30,
  stickBonus: 60,
  /**
   * AI phone playtest 6: labels wrap at word breaks within their max-width, `labelCh` ch (styles.css `.threat > span`),
   * `labelChShort` on a short touch screen (touch.css), so a label there takes one or two lines; `chPx` is a ch of the
   * 12 px mono face, `charWidthPlain` a lower-case, lightly spaced character (food and sighting labels).
   */
  labelCh: 24,
  labelChShort: 30,
  chPx: 7.2,
  charWidthPlain: 7.44,
  /** Room kept between two markers' parts (px; AI phone playtest 6: two labels side by side read as one line). */
  markGap: 5,
  /** A marker still on a control after the moves above is put at the nearest clear point of a grid this fine (px). */
  gridStep: 18,
} as const;

/**
 * The return's gillnets (markerLayout.ts NetGapPointer; AI phone playtest). The "gap" ring stays on its gap until
 * another in the line is nearer the fish's way by this share and by at least `switchMin` u. The ring keeps to the line
 * the fish is crossing until the fish's middle (where the sim counts the crossing) is `through` u past it, and goes
 * back to a line only once the fish is `behind` u back across it (crowded nets: the ring had jumped to the next line's gap while the
 * fish was still in the first gap). While the next line stands within `nextWithin` u of the one being crossed, its
 * gap shows as a faint second ring ("next gap"): the one nearest where the fish's way through this gap meets that
 * line, the same rule the gap ring then uses. The hot "net" ring shows while mesh is under `meshAhead` u ahead on
 * the fish's way, and stays `meshHold` s after, so it doesn't flicker as the fish turns.
 */
export const NET_GAP = {
  switchShare: 0.6,
  switchMin: 2,
  /**
   * Another gap takes the ring (by `switchShare` and `switchMin`) only once the fish's way has pointed nearer it for this
   * long (s), so a short tap of a steer key never moves the ring to another gap and back (AI Wild playtest 5). 0: at
   * once, as before.
   */
  switchHold: 0.8,
  /**
   * "gap · on course" (AI Wild playtest 5): the ring says so while the fish's way meets the line inside the gap (the
   * sim's promise, return.ts netAhead) and its nose points within this share of the gap's half-width of its middle, so
   * a player keeps straight instead of tapping on to put the ring dead centre (each tap overshot the gap).
   */
  onCourse: 0.7,
  through: 0,
  behind: 0.4,
  nextWithin: 14,
  /** The faint ring is left out while it sits within this share of the screen's width of the gap ring (lined up). */
  nextApart: 0.06,
  /**
   * Nor while it would sit within `nextClear` of the gap ring anywhere on screen (distance in shares of the width, with
   * heights scaled by `nextAspect` for a wide window): two rings on one spot read as one (AI Wild playtest 4).
   */
  nextClear: 0.07,
  nextAspect: 0.5625,
  meshAhead: 5,
  meshHold: 0.8,
  /**
   * Only through open water (AI Wild playtest 2: twice the GAP and TRACK arrows pointed at a gap whose turn ran through
   * the mesh, and turning toward them met it head-on). A gap more than `slope` u off to the side for each u the fish is
   * short of its line (past the inner `inner` share of the gap's width) is pointed at by way of a spot `slope` × that
   * sideways distance back from the line (at most `backMax` u), straight out from the gap; once the fish is that far
   * back it points at the gap itself. A fish already pointed at the gap is only sent back once it is short of `enter`
   * of that distance, so the mark doesn't flicker.
   */
  slope: 1.6,
  backMax: 8,
  inner: 0.5,
  enter: 0.75,
  /**
   * Between two lines the spot out from a gap is never put back past the line just crossed: at most the space between
   * the lines less `prevClear` u (crowded nets: with lines 7 u apart it had pointed back through the line behind).
   */
  prevClear: 1.5,
  /**
   * A detour by way of open water starts only when the fish is within `routeWithin` u of the line. Off (0) since the
   * crowded-nets fixes: coming in, a ring that jumped from the gap to a spot behind the fish sent a fish reading the
   * screen straight on into the mesh while it took the move in, and beside the mesh, now that a fish turning away from
   * it glances off (return.netGlanceTurning), steering straight at the gap gets through more often than the detour
   * did (tests/unit/aifixNets2.test.ts). `Infinity` brings back the AI Wild playtest 2 detour.
   */
  routeWithin: 0,
} as const;

/**
 * Turn words on marks (vitals.ts MarkWords; AI Wild playtest 2b). An edge arrow keeps its side ("turn left") while it
 * is within `hold` of the middle of the screen's width, so it doesn't flip as the fish turns; a place to go this many
 * world units above or below the fish also says rise or dive.
 */
export const MARK_WORDS = {
  hold: 0.22,
  vertical: 2,
  /**
   * AI phone playtest 4: a thing behind the camera keeps its side ("turn left") until it lies more than this share of
   * the screen's width to the other side before it is pinned (about 25-30 degrees off straight back on a phone held
   * sideways); and a side is remembered for `forget` frames after its mark last showed, so a blink doesn't reset it.
   * 0.2 → 0.35 (about 22 → 36 degrees off straight back at 16:9; AI Wild playtest 5 and keyboard-and-voice playtest 5:
   * the lake's weeds mark swapped "turn left" / "turn right" about every half second in a chase). While the side is
   * held its arrow is drawn on that side (MarkWords), so arrow and words agree.
   */
  behindHold: 0.35,
  forget: 30,
  /** "dive" / "rise", once said, stay until the place is within this share of `vertical` of the fish's depth. */
  verticalKeep: 0.6,
  /** Frames a mark's "behind" must read the other way before its label changes (keyboard-and-voice playtest 5). */
  behindDwell: 30,
  /**
   * AI phone playtest 6 (arrows pointing one way, words saying another): an edge arrow with turn words leans at least
   * this much (cosine of its angle from straight across) toward the side they name, about 65 degrees from level.
   */
  lean: 0.42,
  /** A thing behind the camera is drawn at its side edge within this share of the edge's half-height from the middle. */
  behindBand: 0.6,
} as const;

/**
 * Turn words from the fish's own heading (vitals.ts MarkWords; AI playtests 8, docs/aiplay/fixes-marks8.md). The low
 * chase camera sits beside and behind the fish, so the screen's left and right, its middle and "behind the camera" are
 * not the fish's: a mark near the middle of the screen slid away as the fish swam at it, food straight overhead said
 * "turn left" and "turn right" by turns, and weeds in front of the fish read "behind". A place to go is measured from
 * the fish's nose in the horizontal plane (angles in rad):
 *
 * - `aheadIn` / `aheadOut`: within `aheadIn` of the heading it is "ahead" (no turn), and stays so out to `aheadOut`.
 * - `behindIn` / `behindOut`: past `behindIn` it is "behind", and stays so down to `behindOut`.
 * - `sideHold`: a turn once said is kept until the place lies this far the other side of the nose; `backHold` the same
 *   past straight back (either turn is right there).
 * - `near` (body lengths, at least `nearMin` u): nearer than this it is there: no turn words.
 * - `vMin`, `elev`, `elevKeep`: besides `MARK_WORDS.vertical` u above or below, a place at least `vMin` u up or down and
 *   steeper than `elev` from the fish says rise or dive (food straight overhead), kept down to `elevKeep`; `lead`: both
 *   measured from where the fish's climb or sink takes it in that many seconds.
 */
export const MARK_FRAME = {
  aheadIn: 0.26,
  aheadOut: 0.4,
  behindIn: 2.05,
  behindOut: 1.8,
  sideHold: 0.12,
  backHold: 0.45,
  near: 1.6,
  nearMin: 0.3,
  vMin: 0.6,
  elev: 0.55,
  elevKeep: 0.4,
  /**
   * Seconds of the fish's own climb or sink the rise and dive words allow for: a fish rising at 2.5 u/s toward food 1.5 u
   * above reads nothing (let go), and once it would overshoot, "dive" (its pitch eases back slowly once rise is let go).
   */
  lead: 1.0,
} as const;

/**
 * The lake wait's chip (ui/lakeFat.ts; AI first-timer round 9): shown with any fat (`always`; false: only below
 * VITALS.fat.low, as before). Where the bed lies less than `bedClear` u below the rest depth, the way is out to deeper
 * water rather than down.
 */
export const LAKE_REST_CHIP = { always: true, bedClear: 0.8 } as const;

/**
 * When a place to go says rise or dive (vitals.ts MarkWords `rise`): `lead` s of the fish's own climb or sink allowed for,
 * then at least `vertical` u up or down, or `vMin` u and steeper than MARK_FRAME.elev. `play` everywhere (MARK_WORDS
 * and MARK_FRAME's own values). `sea` at sea (AI first-timer and Wild playtests 9): the fish swims fast there and even a
 * short rise or dive tilts it so far that, once let go, it goes on climbing or sinking for over a second (swim.ts eases
 * the pitch back at 0.8/s); read 0.8 s late, "rise" and "dive" for a metre's difference swung a screen-reading fish from
 * 12 u down to the surface and back, past every bite. So there the words allow for more of its climb and wait for a
 * larger difference.
 */
export const RISE_WORDS = {
  play: { lead: MARK_FRAME.lead, vertical: MARK_WORDS.vertical, vMin: MARK_FRAME.vMin },
  sea: { lead: 2.0, vertical: 3, vMin: 1.6 },
} as const;

/**
 * The egg's pocket by sight (ui/eggWay.ts; AI phone playtest 4). The pocket counts once its stillness has reached
 * `pocketFrom`; the way out is `pocketOut` u past its edge (tried at `pocketTries` angles, `stoneClear` u off a stone's
 * surface); the alevin is in moving water above `stillBelow` (as the silt's chip). The sculpin's stone and chip are
 * sculpinWay.ts's (SCULPIN_WAY).
 */
export const EGG_WAY = {
  /**
   * From the moment the pocket begins (its caption): AI first-timer round 9 (T799) read "The water here has stopped"
   * with no chip, then "in moving water" (0.3 before, judged by how still the water already was).
   */
  pocketFrom: 0.001,
  /** The chip reads by place (round 9): inside `pocketEdge` × the pocket's radius, still water; outside, moving. false: by the water's flow as before. */
  byPlace: true,
  /** (0.85: where the pocket's stillness, full, leaves the water at `stillBelow`; eggThreats.ts gravelFlow.) */
  pocketEdge: 0.85,
  pocketOut: 0.2,
  pocketTries: 16,
  stoneClear: 0.08,
  stillBelow: 0.5,
  pocketLabel: 'moving water',
} as const;

/**
 * Framing the fish on a short touch screen (ui/fishFrame.ts; AI phone playtest 4). Windows up to `maxHeight` px tall.
 * The fish is kept clear by a circle of `radius` × the window's height plus `pad` px (the "this is you" ring), inside
 * the screen by `margin` px; the picture may shift up to `maxX` of the width and `maxY` of the height, tried every
 * `step` px. Each pixel of overlap counts `overlapWeight` px of shift; moving away from the last shift costs `keep` ×
 * the distance. The Renderer eases toward the shift (cameraConfig.ts FRAME_SHIFT).
 */
export const FISH_FRAME = {
  maxHeight: 520,
  radius: 0.13,
  pad: 6,
  margin: 4,
  maxX: 0.22,
  maxY: 0.22,
  step: 6,
  overlapWeight: 6,
  keep: 0.5,
  /** Least ms between searches while only the fish moves on screen (play.ts frameFish; review 13: per-frame cost). */
  every: 100,
} as const;
