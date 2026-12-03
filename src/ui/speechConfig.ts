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
} as const;
