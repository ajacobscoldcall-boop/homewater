/**
 * Read captions aloud (browser speech) tuning. Presentation, not simulation,
 * so it lives here rather than in params.json. See src/ui/speech.ts and
 * docs/audio.md ("Read captions aloud").
 */
export const SPEECH = {
  /** localStorage key for the player's choice (on/off, voice, speed). Per browser, not in the save. */
  storageKey: 'homewater.speech',
  /** Speaking speed (SpeechSynthesisUtterance.rate): slider range and default. */
  rate: { min: 0.7, max: 1.5, step: 0.05, default: 1 },
  /** Preferred language for the automatic voice choice (a prefix of the voice's lang). */
  lang: 'en',
  /**
   * Some browsers never fire `end` for an utterance; after this long (per
   * character at rate 1, plus a floor) the speaker treats the line as done so
   * ducking lifts and the next line can play.
   */
  watchdog: { perCharMs: 95, floorMs: 2500 },
  /** Gap before a held-back line plays after the one before it ends (ms). */
  gapMs: 150,
  /** A warning or a line saying what to do may be spoken again after this long (ms); science lines once a life. */
  repeatGapMs: 20000,
  /**
   * Shorter repeat gaps for lines that must be said every time they come (keyboard-and-voice playtest: a second bear
   * struck the last fish of the brood in silence, its line said 23 s before), by caption ID (ms).
   */
  repeatGapFor: {
    'return.bearAgain': 3000,
    'return.bear': 3000,
    'return.lake.bear': 3000,
    // The same lines by the way out the mark shows (AI playtests round 8; captionConfig.ts bearWayLine).
    'return.bearAgain.swim': 3000,
    'return.bearAgain.clear': 3000,
    'return.bear.swim': 3000,
    'return.bear.clear': 3000,
    'return.bearLowFat.swim': 3000,
    'return.bearLowFat.clear': 3000,
    'return.lake.bear.clear': 3000,
    // Out of reach in warm water: wait in cooler water (AI Wild playtest 9; captionConfig.ts bearWay 'hot').
    'return.bearHot': 3000,
    // Each go time is its own (the bear swipes again after a fish that did not get past; AI Wild playtest 9).
    'return.bearGo': 3000,
    'return.bearGoLast': 3000,
    // The grounds bear coming for this fish, every time (review 17: it often comes again within 20 s on Wild).
    'spawn.bearAtYou': 3000,
    // Hunters the sim warns of again with each one that comes (smolt.ts sayWarning, every 12 s): the second estuary
    // seal's line was dropped as said 20 s before, and the seal came in silence (keyboard-and-voice playtest 5).
    'smolt.seal': 8000,
    'smolt.char': 8000,
    'smolt.merganser': 8000,
    'smolt.bird': 8000,
    'smolt.gulls': 8000,
    'estuary.gulls': 8000,
    'smolt.sideChar': 8000,
    'fry.trout': 8000,
    'fry.merganser': 8000,
    'ocean.seal': 8000,
    'ocean.orca': 8000,
    'ocean.shark': 8000,
    'ocean.orcaAgain': 8000,
    'ocean.sharkAgain': 8000,
    'ocean.sealAgain': 8000,
  } as Readonly<Record<string, number>>,
  /**
   * A caption warning does not cut another caption warning (or an urgent Field guide step) heard less than this long
   * (ms): it waits that long, then cuts in (keyboard-and-voice playtest 5: in the nest "The flow is shifting" was begun
   * 12 times and cut nearly every time, often at 0-3%, by the next warning; 29 of 293 lines were cut under 10%).
   */
  protectMs: 1300,
  /**
   * A line kept waiting longer than `starveMs` goes ahead of spoken directions (rank `starveRank`; warnings still
   * first): the estuary's Field guide step waited 25 s behind gull warnings and "Bird to your left" said again and again.
   */
  starveMs: 3000,
  starveRank: 0.4,
  /**
   * A guide or science caption that had to wait for the line speaking is still read if it showed within this long
   * (ms), though it has left the screen: "This fry grew slowly this year…", the one line that explains spring's
   * choice, showed while the spring step was being read and was never heard.
   */
  heldGraceMs: 12000,
  /** A warning that waited for a line it must not cut (captionConfig.ts LEADS) is still read if it showed within this long (ms). */
  warningHoldMs: 8000,
  /** At most this many lines wait for the one speaking (one per rank). */
  heldMax: 3,
  /**
   * Field guide steps read aloud (src/app/guideVoice.ts). A caption the step on screen covers is read only if the
   * step was not read within `coveredByStepMs` of it (else the step said it), after waiting `coverWaitMs` for a step
   * that is about to appear.
   */
  guide: { coveredByStepMs: 4000, coverWaitMs: 400, stepRank: 0.9 },
  /**
   * Spoken directions (src/app/directionVoice.ts): a cue is said when it starts, again when its direction changes
   * (at most every `changeGapMs`), and again every `repeatMs` while it holds; food cues more slowly. The egg's
   * "turn left/right" cuts in on the line speaking once that has been heard `turnCutAfterMs`; a hunter's side (and
   * the turn cue) goes before a warning begun less than `leadInMs` ago, which is then read from its start.
   * Keyboard-and-voice playtest 5: the turn cue is said again every `turnRepeatMs` while the alevin still faces away (a
   * cut "turn right" had left 12 s of flood with no side spoken), and a hunter whose line says to burst as its ring
   * runs out gets "Burst now!" when `nowShare` of its ring is left or it lunges.
   */
  direction: { changeGapMs: 4000, repeatMs: 12000, foodChangeGapMs: 9000, foodRepeatMs: 20000, holdMs: 3000, turnCutAfterMs: 1500, leadInMs: 700, turnRepeatMs: 4000, flowMinGapMs: 1500, nowShare: 0.25 },
  /**
   * Food read aloud (src/app/directionVoice.ts FoodVoice; review 18: with the lake's food mark up after 8 s without a
   * bite, "Food ahead" was said through much of each lake day): a food mark is said when it appears or moves on to food
   * more than `newPlace` world units from where it was said, and no kind of food mark is said again within `gapMs`.
   */
  food: { gapMs: 30000, newPlace: 6 },
  /**
   * The lake's chips read aloud (the bird, the weeds' cover, the warm water: src/ui/vitals.ts, riverWay.ts; review 18:
   * none was said): each when it shows and when it changes, no sooner than `minGapMs` after the last, and the same
   * chip not again within `againMs` (it comes and goes as the fry crosses the warm shallows or the reach of a bird).
   */
  chip: { minGapMs: 2000, againMs: 20000 },
} as const;
