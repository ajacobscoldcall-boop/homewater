/**
 * Text diet tuning (presentation, not simulation): which captions are
 * warnings, which teach the player what to do, the short on-screen version of
 * long lines, and the caption queue's timing. Everything not listed is a
 * science line. See src/app/captionQueue.ts and docs/feel.md.
 */

export type CaptionTier = 'warning' | 'guide' | 'science';

/** Lines about a threat or a change that needs action now. They jump the queue. */
export const WARNING_CAPTIONS: readonly string[] = [
  'egg.flow',
  'egg.loosening',
  'egg.floodComing',
  'egg.flood',
  'egg.tooEarly',
  'egg.pocket',
  'egg.gasping',
  'egg.siltComing',
  'egg.silt',
  'egg.sculpin',
  'egg.sculpinNear',
  'fry.trout',
  'fry.starving',
  'fry.merganser',
  'smolt.char',
  'smolt.bird',
  'smolt.merganser',
  'smolt.gulls',
  'smolt.seal',
  'smolt.alone',
  'estuary.saltStress',
  'ocean.orca',
  'ocean.shark',
  'ocean.seal',
  'return.bear',
  'return.lipBear',
  'return.leapMiss.slow',
  'return.leapMiss.deep',
  'return.leapMiss.close',
  'return.leapMiss.spot',
  'return.leapMiss.nearly',
  'return.noLeap.deep',
  'return.noLeap.slow',
  'return.noLeap.heading',
  'return.noLeap.tired',
  'return.noLeap.burst',
  'return.lowFat',
  'return.heatStress',
  'return.heatTollHigh',
  'return.hooked',
  'return.angler',
  'return.lostTrack',
  'return.wrongBranch',
  'return.wrongRiver',
  'return.overshoot',
  'return.lake.bear',
  'return.lake.notReady',
  'return.lake.wrongInflow',
  'return.lake.wrongBeach',
  'return.lake.lostScent',
  'spawn.rivalFemale',
  'spawn.rivalMale',
  'spawn.bear',
  'spawn.jackWindow',
  'spawn.femaleReady',
  'spawn.superimposed',
  'spawn.jackSpotTaken',
  'spawn.needGravel',
  'spawn.tooFast',
  'spawn.noDig.away',
  'spawn.noBury.away',
  'spawn.noCharge.far',
  'spawn.noDart.wait',
  'spawn.noDart.far',
  'spawn.charEggs',
  'spawn.gullEggs',
  'spawn.crowdOpening',
  'dry.drawComing',
  'dry.drawAgain',
  'dry.stranded',
  'dry.strandedAgain',
  // Back in the water: said at once, not after the lines about being stranded (Running dry bug hunt).
  'dry.freed',
  'dry.closed',
  'dry.intake',
  'dry.screen',
  'dry.warm',
];

/** Lines that tell the player what to do (guide-critical). They come before science lines. */
export const GUIDE_CAPTIONS: readonly string[] = [
  'help.mouseLock',
  'egg.ready',
  'fry.controls',
  'fry.lesson',
  'fry.day',
  'fry.dayAgain',
  'fry.dusk',
  'fry.night',
  'fry.dawn',
  'fry.winterHint',
  'fry.decide',
  'fry.second',
  'imprint.fryHint',
  'imprint.smolt',
  'smolt.intro',
  'smolt.nearMiss',
  'estuary.edge',
  'estuary.ready',
  'ocean.intro',
  'ocean.huntZone',
  'return.track',
  'return.fatHint',
  'return.pastNets',
  'return.heat',
  'return.coolSeep',
  'return.coolPool',
  'return.rapids',
  'return.eddy',
  'return.practice',
  'return.practiceMiss',
  'return.falls',
  'return.sideChannel',
  'return.lake.wait',
  'return.lake.rest',
  'return.lake.warm',
  'return.lake.coolDeep',
  'return.lake.ready',
  'spawn.female',
  'spawn.largeMale',
  'spawn.jack',
  'spawn.jackBeach',
  'spawn.cobbleLarge',
  'spawn.cobbleSmall',
  'spawn.reddReady',
  'spawn.waitMale',
  'spawn.bury',
  'spawn.buried',
  'spawn.secondFemale',
  'spawn.senescence',
  'spawn.crowdReddTaken',
  'spawn.patchContested',
  'return.heatToll',
  'spawn.heatToll',
  'spawn.heatTollHigh',
  'dry.guide.pools',
  'dry.guide.move',
  'dry.guide.intake',
  'dry.easing',
  'dry.easingAgain',
  'dry.seep',
];

/** A female's lines from before the spawning act. */
const FEMALE_BEFORE_SPAWNING = ['spawn.reddReady', 'spawn.waitMale', 'spawn.maleArrives', 'spawn.femaleChoice'] as const;

/**
 * A line that makes others untrue: when it is queued, those still waiting are dropped and one on screen is cut,
 * so "Stranded!" never shows after "Back in deep enough water" (Running dry bug hunt).
 */
export const SUPERSEDES: Readonly<Record<string, readonly string[]>> = {
  'dry.freed': ['dry.stranded', 'dry.strandedAgain'],
  'dry.stranded': ['dry.freed'],
  'dry.strandedAgain': ['dry.freed'],
  'dry.easing': ['dry.closed'],
  'dry.easingAgain': ['dry.closed'],
  'dry.drawComing': ['dry.easing', 'dry.easingAgain', 'dry.guide.move'],
  'dry.drawAgain': ['dry.easing', 'dry.easingAgain', 'dry.guide.move'],
  // At the screen: "pulling toward its screen" is out of date, "Pressed against the screen!" goes up at once.
  'dry.screen': ['dry.intake'],
  // On the grounds, once the eggs are laid (bug hunt 7): waiting for a male, a male arriving and "you will spawn
  // with the winner" are over. "Cover the eggs" comes the step after; on Field guide it is the guide's own step.
  'spawn.femaleSpawned': FEMALE_BEFORE_SPAWNING,
  'spawn.bury': FEMALE_BEFORE_SPAWNING,
  // A male who has just fertilized her eggs no longer needs "She is ready to spawn. Get beside her, now."
  'spawn.maleSpawned': ['spawn.femaleReady'],
  'spawn.maleSpawnedAgain': ['spawn.femaleReady'],
};

/**
 * Long lines and the short line shown on screen in their place. The short
 * line has its own caption ID (and its own recording); the full line is one
 * click away ("more") and always in the journal's "This life" page.
 */
export const SHORT_CAPTIONS: Readonly<Record<string, string>> = Object.fromEntries(
  [
    'egg.intro',
    'egg.hatch',
    'egg.floodComing',
    'egg.floodOver',
    'egg.pocket',
    'egg.silt',
    'egg.sculpin',
    'imprint.egg',
    'imprint.fryHint',
    'imprint.smolt',
    'fry.controls',
    'fry.lesson',
    'fry.day',
    'fry.dusk',
    'fry.warm',
    'fry.winterHint',
    'fry.decide',
    'smolt.intro',
    'smolt.char',
    'smolt.merganser',
    'smolt.nearMiss',
    'smolt.salt',
    'estuary.enter',
    'estuary.edge',
    'estuary.saltStress',
    'ocean.intro',
    'ocean.orca',
    'ocean.seal',
    'ocean.revealJack',
    'ocean.yearsAtSea',
    'ocean.crowded',
    'ocean.autumnMale',
    'ocean.winter',
    'ocean.warmYear',
    'ocean.huntZone',
    'return.netSlip',
    'return.bear',
    'return.heat',
    'return.coolSeep',
    'return.coolPool',
    'return.track',
    'return.overshoot',
    'return.scent.weak',
    'return.migrants',
    'return.rapids',
    'return.falls',
    'return.firstLeap',
    'return.sideChannel',
    'return.lipBear',
    'return.lake.wait',
    'return.lake.enterBeach',
    'return.lake.coolDeep',
    'return.lake.bear',
    'spawn.female',
    'spawn.largeMale',
    'spawn.jack',
    'spawn.jackBeach',
    'spawn.jackSuccess',
    'spawn.bear',
    'spawn.habitat.creek',
    'spawn.habitat.river',
    'spawn.habitat.beach',
    'spawn.femaleChoice',
    'spawn.superimposed',
    'spawn.senescence',
    'spawn.spentFemale',
    'spawn.secondFemale',
    'spawn.jackCommon',
    'spawn.jackRare',
    'spawn.crowdBig',
    'spawn.crowdSmall',
    'spawn.patchContested',
    'spawn.gullEggs',
    'return.heatToll',
    'return.heatTollHigh',
    'spawn.heatToll',
    'spawn.heatTollHigh',
  ].map((id) => [id, `${id}.short`]),
);

export const CAPTION_QUEUE = {
  /** How long a caption stays, by its length: base + per character, capped (ms). */
  baseMs: 3000,
  perCharMs: 42,
  maxMs: 9000,
  /** With lines waiting, the one showing gives way after this share of its time, but never before minShowMs. */
  busyShare: 0.6,
  minShowMs: 2200,
  /** A warning stays at least this long, even with another waiting. */
  warningMinMs: 2500,
  /** Pause between one caption and the next, so the change reads (ms). */
  gapMs: 350,
  /** How long a line may wait before it goes to the journal instead (warnings past this are stale and dropped). */
  maxWaitMs: { warning: 2500, guide: 10000, science: 8000 } as Record<CaptionTier, number>,
  /** At most this many lines wait; the lowest and oldest goes to the journal first. */
  maxWaiting: 4,
  /** A line cut short by a warning goes back to the front of the queue if it had shown for less than this. */
  requeueUnderMs: 2000,
  /** Fade-out time; matches the CSS transition on .caption (ms). */
  fadeMs: 500,
} as const;

export type CaptionQueueConfig = typeof CAPTION_QUEUE;

const WARN = new Set(WARNING_CAPTIONS);
const GUIDE = new Set(GUIDE_CAPTIONS);

export function captionTier(id: string): CaptionTier {
  return WARN.has(id) ? 'warning' : GUIDE.has(id) ? 'guide' : 'science';
}
