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
  repeatGapFor: { 'return.bearAgain': 3000, 'return.bear': 3000, 'return.lake.bear': 3000 } as Readonly<Record<string, number>>,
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
   */
  direction: { changeGapMs: 4000, repeatMs: 12000, foodChangeGapMs: 9000, foodRepeatMs: 20000, holdMs: 3000, turnCutAfterMs: 1500, leadInMs: 700 },
} as const;
