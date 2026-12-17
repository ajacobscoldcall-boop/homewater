import { alevinView } from '../sim/stages/egg';
import { bearEscapeView, bearGoView, bearOutOfReach, hotWaitView } from '../sim/stages/return';
import { POOL_START } from '../sim/stages/falls';
import { lakeView } from '../sim/stages/returnLake';
import type { World } from '../sim/world';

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
  // The yolk is spent: swim up now (AI first-timer round 8: as a do-line it waited behind "The flow flushes the silt
  // out…" and showed at 1% yolk, the ring already critical; a warning cuts in).
  'egg.ready',
  'egg.pocket',
  'egg.gasping',
  'egg.siltComing',
  'egg.silt',
  'egg.sculpin',
  'egg.sculpinNear',
  'fry.trout',
  'fry.lessonRings',
  'fry.starving',
  'fry.merganser',
  'fry.charFirst',
  'smolt.char',
  'smolt.bird',
  'smolt.merganser',
  'smolt.sideChar',
  'smolt.gulls',
  'estuary.gulls',
  'smolt.seal',
  'smolt.alone',
  'estuary.saltStress',
  'ocean.orca',
  'ocean.shark',
  'ocean.seal',
  // A second hunter of a kind at sea (AI first-timer 9 #4: the sim says each hunter's line once a stage).
  'ocean.orcaAgain',
  'ocean.sharkAgain',
  'ocean.sealAgain',
  'return.bear',
  'return.bearAgain',
  'return.bearGo',
  // The bear's long rest after missing a fish twice, and the hold line in warm water (AI Wild playtest 9).
  'return.bearGoLast',
  'return.bearHot',
  'return.bearLowFat',
  'return.lipBear',
  'return.lipBearAbove',
  // A river bear's lines by the way out its mark shows (AI playtests round 8; bearWayLine).
  'return.bear.swim',
  'return.bear.clear',
  'return.bearAgain.swim',
  'return.bearAgain.clear',
  'return.bearLowFat.swim',
  'return.bearLowFat.clear',
  'return.lipBear.swim',
  'return.lipBear.drift',
  'return.lake.bear.clear',
  'return.angler.lowFat',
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
  'return.lowFat.rapids',
  'return.heatStress',
  'return.heatTollHigh',
  'return.hooked',
  'return.angler',
  'return.lostTrack',
  'return.netsAhead',
  'return.netGrace',
  'return.netGlance',
  'return.wrongBranch',
  'return.wrongRiver',
  'return.overshoot',
  'return.leftHome',
  'return.leavingHome',
  'return.lake.bear',
  'return.lake.notReady',
  'return.lake.wrongInflow',
  'return.lake.wrongBeach',
  'return.lake.lostScent',
  'spawn.rivalFemale',
  'spawn.rivalMale',
  'spawn.bear',
  'spawn.bearAtYou',
  'spawn.jackWindow',
  'spawn.femaleReady',
  'spawn.superimposed',
  'spawn.jackSpotTaken',
  // Spring's choice (AI Wild playtest 2): on screen at once, and "Staying another year" with the skip's fade.
  'fry.stayChoosing',
  'fry.stayUndone',
  'fry.stay',
  // The grounds (first-timer 2): a male coming, the act beginning and the eggs laid show at once.
  'spawn.maleArrives',
  'spawn.maleAgain',
  'spawn.actStart',
  'spawn.femaleSpawned',
  'spawn.bearTookGuard',
  'spawn.needGravel',
  'spawn.needGravel.high',
  'spawn.needGravel.rim',
  'spawn.overRedd',
  'spawn.overRedd.still',
  'spawn.tooFast',
  'spawn.noDig.away',
  'spawn.noBury.away',
  'spawn.noCharge.far',
  'spawn.noDart.wait',
  'spawn.noDart.far',
  'spawn.charEggs',
  'spawn.gullEggs',
  'spawn.crowdOpening',
  // A charge that worked (AI first-timer round 9, T774): "Driven off." waited 4 s behind a science line and came up when
  // the player had done nothing; said the moment the rival or char turns away.
  'spawn.chargeWorked',
  'spawn.charDriven',
  // Over the falls (AI first-timer round 4): said the moment it lands, not ~4 s later under the lip bear's line.
  'return.firstLeap',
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
  'smolt.split',
  'smolt.mainChannel',
  'smolt.sideChannel',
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
  'return.forkLeft',
  'return.forkRight',
  'return.forkFaint',
  'return.lake.wait',
  'return.lake.rest',
  'return.lake.restLowFat',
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
  'spawn.reddChoice',
  'spawn.siteQuiet',
  'spawn.seasonPass',
  'spawn.seasonPassed',
  'return.heatToll',
  'spawn.heatToll',
  'spawn.heatTollHigh',
  'spawn.heatToll.lowWater',
  'spawn.heatTollHigh.lowWater',
  'dry.guide.pools',
  'dry.guide.move',
  'dry.guide.intake',
  'dry.easing',
  'dry.easingAgain',
  'dry.seep',
  'return.mouthsLost',
];

/** A female's lines from before the spawning act. */
const FEMALE_BEFORE_SPAWNING = ['spawn.reddReady', 'spawn.waitMale', 'spawn.maleArrives', 'spawn.maleAgain', 'spawn.actStart', 'spawn.femaleChoice', 'spawn.overRedd', 'spawn.overRedd.still'] as const;

/**
 * A line that makes others untrue: when it is queued, those still waiting are dropped and one on screen is cut,
 * so "Stranded!" never shows after "Back in deep enough water" (Running dry bug hunt).
 */
/** Lines of a quiet moment in the nest that a new event's warning makes out of date. */
const EGG_BEFORE_EVENT = ['egg.loosening', 'egg.tooEarly', 'egg.flow'];

export const SUPERSEDES: Readonly<Record<string, readonly string[]>> = {
  // The grounds bear reaching for this fish outranks every other line there (AI Wild playtest 7: the caption box held
  // the rival or char line while the bear's mark sat on her, and three of four grounds deaths followed).
  // Not the redd-site choice or the season pass's offer (review 17): both are said once and stay true once the bear has
  // gone, so the warning only cuts in over them (a line cut barely seen comes back); dropped, the pass was never
  // offered again on Wild, where no guide step offers it.
  'spawn.bearAtYou': ['spawn.bear', 'spawn.bear.short', 'spawn.rivalFemale', 'spawn.rivalMale', 'spawn.charEggs', 'spawn.gullEggs', 'spawn.patchContested', 'spawn.crowdReddTaken'],
  'dry.freed': ['dry.stranded', 'dry.strandedAgain'],
  // Out at the coast now: "heading back down" is past (AI Wild playtest 4).
  'return.leftHome': ['return.leavingHome'],
  // Lost among the river mouths (AI Wild playtest 5): the way is marked now, not back toward the shimmer.
  'return.mouthsLost': ['return.lostTrack'],
  // A Dolly Varden first, then the bird (AI phone playtest 6): the bird's line is not the move now.
  'fry.charFirst': ['fry.merganser'],
  // The smolt run's hunters come at least smolt.warnGap apart, and a bird's warning (smolt.birdWarning) and a
  // merganser's dive and chase are over by then: a new hunter's line replaces the last one's at once (AI Wild playtest 7:
  // the merganser's mark came about a second before its line, the bird's line still holding the box).
  'smolt.merganser': ['smolt.bird', 'smolt.gulls'],
  'smolt.bird': ['smolt.merganser', 'smolt.merganser.short'],
  'smolt.gulls': ['smolt.merganser', 'smolt.merganser.short'],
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
  // The smolt run's split (review 8): once a channel is taken, "steer into the one you choose" is out of date.
  'smolt.mainChannel': ['smolt.split'],
  'smolt.sideChannel': ['smolt.split'],
  // In the nest (AI first-timer playtest): each event's warning ends the lines of the moment before it ("sink deeper"
  // under "crawl out of the still water"; "Not yet" after the guide had sent the alevin up), and each event's end
  // ends its own warnings.
  'egg.pocket': EGG_BEFORE_EVENT,
  'egg.sculpin': EGG_BEFORE_EVENT,
  'egg.siltComing': EGG_BEFORE_EVENT,
  'egg.floodComing': ['egg.tooEarly'],
  'egg.floodOver': ['egg.loosening', 'egg.flood', 'egg.floodComing'],
  'egg.breathing': ['egg.gasping', 'egg.pocket'],
  'egg.sculpinGone': ['egg.sculpin', 'egg.sculpinNear'],
  'egg.siltOver': ['egg.silt', 'egg.siltComing'],
  'egg.ready': ['egg.tooEarly', 'egg.loosening', 'egg.flow'],
  // In the mesh (AI first-timer fixes): "Nets ahead" is past; the free touch's line goes up at once, and the track's
  // lost line waits behind it.
  'return.netGrace': ['return.netsAhead'],
  // Spring in the lake (AI Wild playtest 2): leaving the weeds in the moment after "Staying another year?" undoes it.
  'fry.stayChoosing': ['fry.decide', 'fry.decideGrown', 'fry.decideSmall'],
  'fry.stayUndone': ['fry.stayChoosing'],
  'fry.stay': ['fry.stayChoosing', 'fry.decide', 'fry.decideGrown', 'fry.decideSmall'],
};


// AI first-timer round 2 (docs/aiplay/fixes-firsttimer2.md): a hooked fish's line ends "give it a wide berth", and
// tearing free ends the hooked line; covering the eggs ends the egg thieves' lines (the char's stayed up after).
Object.assign(SUPERSEDES as Record<string, readonly string[]>, {
  'return.hooked': ['return.angler'],
  'return.unhooked': ['return.hooked'],
  'spawn.buried': [...(SUPERSEDES['spawn.buried'] ?? []), 'spawn.charEggs', 'spawn.gullEggs'],
  'spawn.eggsSafe': ['spawn.charEggs', 'spawn.gullEggs'],
});

// AI first-timer round 4 (docs/aiplay/fixes-firsttimer4.md): a river bear's swipe that missed ends its warning lines
// ("until it swipes" had no end on screen, and the bear lines stayed up 10-20 s after its mark had gone); over the
// falls ends the misses' and the lip bear's lines at once ("Too slow" stayed up through a leap that cleared).
const LEAP_MISSES = ['return.leapMiss.slow', 'return.leapMiss.deep', 'return.leapMiss.close', 'return.leapMiss.spot', 'return.leapMiss.nearly'];
/** The practice ledge's own lines: untrue once the falls' are said. */
export const PRACTICE_LINES = ['return.practice', 'return.practiceMiss'];
const NO_LEAPS = ['return.noLeap.deep', 'return.noLeap.slow', 'return.noLeap.heading', 'return.noLeap.tired', 'return.noLeap.burst'];
Object.assign(SUPERSEDES as Record<string, readonly string[]>, {
  // The lake's home bear too (AI first-timer round 5: lakeGoWindow).
  'return.bearGo': ['return.bear', 'return.bearAgain', 'return.bearLowFat', 'return.lake.bear'],
  'return.firstLeap': [...LEAP_MISSES, ...NO_LEAPS, 'return.lipBear', 'return.lipBearSwiped', 'return.sideChannel', 'return.falls', ...PRACTICE_LINES],
  // AI Wild playtest 5: "A low ledge by the bank… Try a hop" stayed on screen through the whole falls and the leap.
  'return.falls': PRACTICE_LINES,
  ...Object.fromEntries(LEAP_MISSES.map((id) => [id, PRACTICE_LINES])),
});

// AI first-timer round 8: "Slack water behind the boulder. Rest here…" stayed up through the leap; at the falls (and
// over them) the rapids' lines are past.
Object.assign(SUPERSEDES as Record<string, readonly string[]>, {
  'return.falls': [...(SUPERSEDES['return.falls'] ?? []), 'return.eddy', 'return.rapids'],
  'return.firstLeap': [...(SUPERSEDES['return.firstLeap'] ?? []), 'return.eddy', 'return.rapids'],
});

// AI Wild playtest 6: "Reserves are running low" stayed on screen through the leap and the next bear, over the newer
// lines. Any newer warning on the return replaces it (it has been said); and one bear's two lines at the falls replace
// each other rather than queueing.
for (const id of WARNING_CAPTIONS) {
  if (!id.startsWith('return.') || id === 'return.lowFat' || id === 'return.lowFat.rapids') continue;
  const t = SUPERSEDES as Record<string, readonly string[]>;
  t[id] = [...(t[id] ?? []), 'return.lowFat', 'return.lowFat.rapids'];
}
Object.assign(SUPERSEDES as Record<string, readonly string[]>, {
  'return.lipBear': [...(SUPERSEDES['return.lipBear'] ?? []), 'return.bearAgain', 'return.bear', 'return.bearLowFat', 'return.lowFat', 'return.lowFat.rapids'],
  'return.bearAgain': [...(SUPERSEDES['return.bearAgain'] ?? []), 'return.lipBear', 'return.lipBearAbove'],
  'return.lipBearAbove': [...(SUPERSEDES['return.lipBearAbove'] ?? []), 'return.lipBear', 'return.bearAgain', 'return.bear', 'return.bearLowFat'],
  // Once it has swiped, "drop deep … until it has swiped" is past: "Leap now" replaces it at once.
  'return.lipBearSwiped': [...(SUPERSEDES['return.lipBearSwiped'] ?? []), 'return.lipBear', 'return.bearAgain', 'return.bear', 'return.bearLowFat'],
});

/**
 * Lines kept off the screen for a while after others (AI first-timer round 2): "You've left the school" came the
 * moment a smolt burst away from a char as its line said; a burst leaves the school for a moment and it catches up.
 * Within `ms` of any line in `after` being said (shown, waiting or covered by the guide), this one goes to the
 * journal's "This life" page instead.
 */
export const QUIET_AFTER: Readonly<Record<string, { after: readonly string[]; ms: number }>> = {
  'smolt.alone': { after: ['smolt.char', 'smolt.sideChar', 'smolt.merganser', 'smolt.seal', 'smolt.nearMiss'], ms: 9000 },
};

/** "Fresh water ahead…" lines (returnScent.ts): which one depends on how well the fish learned home. */
const SCENT_LINES = ['return.scent.strong', 'return.scent.fair', 'return.scent.weak', 'return.scent.stray'];

/**
 * Lines that must come before a newer one (keyboard-and-voice playtest): when the newer line is queued, any of these
 * still waiting goes up first, even ahead of a warning, and read aloud a warning does not cut one of them short but
 * waits for it to end ("The flood passes" was heard after the silt's warning; "This is the river" before "Fresh water
 * ahead").
 */
export const LEADS: Readonly<Record<string, readonly string[]>> = {
  'egg.siltComing': ['egg.floodOver', 'egg.sculpinGone', 'egg.breathing'],
  'egg.sculpin': ['egg.floodOver', 'egg.breathing'],
  'egg.pocket': ['egg.floodOver', 'egg.sculpinGone'],
  'egg.floodComing': ['egg.sculpinGone', 'egg.breathing', 'egg.siltOver'],
  'return.rightRiver': SCENT_LINES,
  'return.rightRiver.stray': SCENT_LINES,
  // A stray adult's opening line (it strayed in, this river is new to it) is said before the track's do-line comes
  // with it at the start of the return; it had waited behind it and gone to the journal unseen (stray adult playtest).
  'return.track': ['return.introStray'],
  // Bug hunt 8: "Cool water below the warm top layer" (a do-line) showed before "The river opens into the lake" (a
  // science line said a moment earlier and waiting behind a bear's warning): the lake is named before its water.
  'return.lake.coolDeep': ['return.lake.enter', 'return.lake.enterBeach', 'return.lake.enter.stray', 'return.lake.enterBeach.stray', 'return.lake.warm'],
  // AI first-timer round 2: "The bear took the guarding male" came with no male seen; the line that he came goes first.
  'spawn.bearTookGuard': ['spawn.maleArrives'],
};

/**
 * Lines that say again what an earlier one of the same life said (keyboard-and-voice playtest: "Water from home
 * drifts into the lake…" and "Water from home flows into the lake here…" back to back for every fry). Once any of
 * the listed lines has been shown, this one goes to the journal's "This life" page instead of the screen.
 */
export const REDUNDANT: Readonly<Record<string, readonly string[]>> = {
  'imprint.fry': ['imprint.fryHint'],
  'imprint.fryHint': ['imprint.fry'],
  // "Fresh water ahead" after "This is the river" reads backwards (a sibling resumed at the river mouth).
  ...Object.fromEntries(SCENT_LINES.map((id) => [id, ['return.rightRiver', 'return.rightRiver.stray']])),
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
    'return.forkLeft',
    'return.forkRight',
    'return.forkFaint',
    'return.lowFat.rapids',
    'return.lake.restLowFat',
    // The grounds bear's swipe: "Burst" must come early, read or heard, inside Wild's 1.6 s warning (review 17).
    'spawn.bearAtYou',
    'fry.stayChoosing',
    'smolt.seal',
    'estuary.gulls',
    'estuary.ready',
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
    'fry.charDeep',
    'fry.trout',
    'fry.dusk',
    'fry.warm',
    'fry.winterHint',
    'fry.decide',
    'smolt.intro',
    'smolt.char',
    'smolt.merganser',
    'smolt.nearMiss',
    'smolt.split',
    'smolt.mainChannel',
    'smolt.sideChannel',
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
    'return.bearAgain',
    'return.bearLowFat',
    'return.bear.swim',
    'return.bear.clear',
    'return.bearHot',
    'return.lipBear.swim',
      'return.heat',
    'return.coolSeep',
    'return.coolPool',
    'return.track',
    'return.overshoot',
    'return.netsAhead',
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
    'spawn.mateTaken',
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
    'spawn.reddChoice',
    'spawn.gullEggs',
    'return.heatToll',
    'return.heatTollHigh',
    'spawn.heatToll',
    'spawn.heatTollHigh',
    'spawn.heatToll.lowWater',
    'spawn.heatTollHigh.lowWater',
    'return.introStray',
    'return.scent.stray',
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
  /**
   * ...and if it can't come back within this of the cut, it is out of date and goes to the journal (AI first-timer round
   * 8: lines came back 7-8 s later, after a bear's warning and its "go now", when they no longer applied).
   */
  requeueKeepMs: 4000,
  /** Fade-out time; matches the CSS transition on .caption (ms). */
  fadeMs: 500,
} as const;

export type CaptionQueueConfig = typeof CAPTION_QUEUE;

const WARN = new Set(WARNING_CAPTIONS);
const GUIDE = new Set(GUIDE_CAPTIONS);

export function captionTier(id: string): CaptionTier {
  return WARN.has(id) ? 'warning' : GUIDE.has(id) ? 'guide' : 'science';
}

/** The return's own bear lines: the sim says each once a stage (return.ts, returnLake.ts `emitOnce`). */
export const BEAR_LINES: readonly string[] = ['return.bear', 'return.lake.bear', 'return.lipBear'];

/**
 * Lines App adds to a batch of sim events (keyboard-and-voice playtest: a second bear took the last fish of the brood
 * with no caption, because the sim's bear line is said once a stage): on the return, a bear warning that came without
 * one of the bear lines gets `return.bearAgain`. Pure.
 */
export function addedWarningLines(events: readonly { type: string; key?: string }[], stage: string | null, lip: 'pool' | 'above' | null = null, fryLesson = false, twoHunters: { agree: boolean } | null = null, bearAtYou = false): string[] {
  // The lake too (AI Documentary playtest 6: a sibling's char struck with no line on screen; the sim says its char line
  // once a fish, and a sibling's teaching char none): a char's warning with no char line gets `fry.trout`, or in the
  // weed-edge lesson (whose char never loses a fry by distance) `fry.lessonRings`.
  if (stage === 'fry') {
    const charWarned = events.some((ev) => ev.type === 'warning' && ev.key === 'trout');
    const charSaid = events.some((ev) => ev.type === 'caption' && !!ev.key && CHAR_LINES.includes(ev.key));
    // Not with a merganser hunting too near the weeds (review 16: the phone round gives that case one order, the first
    // hunter's, with its own line `fry.charFirst` when the char is first; "Dart into the weeds" cut in over the bird's
    // "out past the weeds" when the bird was first). Out in open water (`agree`) the char line's "swim on away" holds.
    if (twoHunters && !twoHunters.agree) return [];
    return charWarned && !charSaid ? [fryLesson ? 'fry.lessonRings' : 'fry.trout'] : [];
  }
  // The spawning grounds (AI Wild playtest 7): the sim's bear line is said once a fish, and is about which fish bears
  // take; every warning whose swipe will reach this fish gets `spawn.bearAtYou`, which says what escapes it.
  if (stage === 'spawn') return bearAtYou && events.some((ev) => ev.type === 'warning' && ev.key === 'bear') ? ['spawn.bearAtYou'] : [];
  // At sea (AI first-timer playtest 9 #4): the sim says each hunter's line once a stage, so the second orca a year later
  // came with a mark only and took the fish; a warning with no line of its kind gets its "again" line.
  if (stage === 'ocean') {
    const out: string[] = [];
    for (const kind of ['orca', 'shark', 'seal'] as const) {
      const warned = events.some((ev) => ev.type === 'warning' && ev.key === kind);
      const said = events.some((ev) => ev.type === 'caption' && (ev.key === `ocean.${kind}` || ev.key === `ocean.${kind}Again`));
      if (warned && !said) out.push(`ocean.${kind}Again`);
    }
    return out;
  }
  if (stage !== 'return') return [];
  const warned = events.some((ev) => ev.type === 'warning' && ev.key === 'bear');
  const said = events.some((ev) => ev.type === 'caption' && !!ev.key && BEAR_LINES.includes(ev.key));
  // The bear on the falls' lip has its own line (AI Wild playtest 6: at the falls "A bear again. Drop back into the pool
  // below…" came seconds after the lip bear's "drop deep into the pool", two lines for one bear saying different things).
  // Just over the lip, "drop back into the pool below" would be back over the falls: its own line (marked way out).
  return warned && !said ? [lip === 'pool' ? 'return.lipBear' : lip === 'above' ? 'return.lipBearAbove' : 'return.bearAgain'] : [];
}

/**
 * A line said where it would be untrue (AI Wild and phone playtests 6): low on fat in the rapids, "Don't burst now: swim on
 * steadily" argued against the only way through them (steady swimming held a fish in place 30-40 s; three one-second
 * bursts got through at once), so there the low-fat line says what works. Pure.
 */
export function placeLine(id: string, inRapids: boolean, falls: 'pool' | 'above' | null = null): string {
  if (id === 'return.lowFat' && inRapids) return 'return.lowFat.rapids';
  // Just over the falls' lip the bear lines' "wait in the pool below" is back over the falls (AI Wild playtest 6).
  if (falls === 'above' && (id === 'return.bear' || id === 'return.bearLowFat' || id === 'return.bearAgain')) return 'return.lipBearAbove';
  return id;
}

/**
 * The return's bear lines when fat is low (AI first-timer round 2b: "or dash past fast" came about ten times and the
 * dashes spent the fat a fish needed): below `LOW_FAT_BEAR` fat, a line that offers the dash is said as one that offers
 * only the wait out of reach. Pure.
 */
export const LOW_FAT_BEAR = 0.5;
/** The lake's char lines (addedWarningLines). */
const CHAR_LINES: readonly string[] = ['fry.trout', 'fry.lessonRings'];
const BEAR_DASH_LINES = new Set(['return.bear', 'return.bearAgain']);
export function fatAwareLine(id: string, stage: string | null, fat: number): string {
  return stage === 'return' && fat < LOW_FAT_BEAR && BEAR_DASH_LINES.has(id) ? 'return.bearLowFat' : id;
}

/**
 * A stray adult's own words for lines that say this river is its home (AI Wild playtest 3: "the lake where this fish
 * grew up" and "The smell of home", said to a fish whose card says it was born in another river). Applied where the
 * shell shows a sim line, like fatAwareLine; the sim, the journal and the guide keep the plain ids. Pure.
 */
export const STRAY_LINES: Readonly<Record<string, string>> = {
  'return.rightRiver': 'return.rightRiver.stray',
  'return.lake.enter': 'return.lake.enter.stray',
  'return.lake.enterBeach': 'return.lake.enterBeach.stray',
};
export function strayLine(id: string, strayAdult: boolean): string {
  return strayAdult ? (STRAY_LINES[id] ?? id) : id;
}

/**
 * A sim line the screen holds back while something it contradicts is under way (AI first-timer round 4: "The current is
 * working you loose… sink deeper" came while the pocket's still water had the guide saying "crawl out"; in the pocket
 * the way out is to crawl, and sinking only keeps the alevin in it). Pure.
 */
export function heldBack(id: string, w: World): boolean {
  if (id === 'egg.loosening') {
    const a = alevinView(w);
    const ph = a?.pocket.phase;
    // Once the yolk is ready the one order is to swim up (AI first-timer round 7: "sink deeper" beside "swim straight
    // up", and the yolk ran down to critical while the player waited): rising out of the gravel ends the stage.
    return ph === 'forming' || ph === 'still' || ph === 'clearing' || !!a?.ready;
  }
  return false;
}

/**
 * The river's low-fat line in the lake's wait for the colours (AI first-timer round 9, T715): "Don't burst now: swim on
 * steadily" came while the fish rested deep and still as the guide and the chip said. In the lake, until the colours are
 * on, the low-fat line is the lake's own: rest deep and still, for the least fat. Pure.
 */
export function lakeWaitLine(id: string, w: World): string {
  if (id !== 'return.lowFat' && id !== 'return.lowFat.rapids') return id;
  if (w.stageId !== 'return' || w.challenge) return id;
  const v = lakeView(w);
  return v && v.entered && v.inside && v.ripe < 1 ? 'return.lake.restLowFat' : id;
}

/**
 * Lines the screen holds back (waiting, not ageing) while something they contradict is under way, shown once it is not
 * (CaptionQueue.hold). AI first-timer round 8: "Ready for the sea: swim on out to the open sea" came up with gulls over
 * the fish while the guide said "dive until they strike"; the sim waits for the gulls before saying it
 * (estuary.readyWaitBirds), but the line waited behind a seal's and came up after the gulls had arrived. Pure.
 */
export function heldNow(w: World): ReadonlySet<string> {
  const out = new Set<string>();
  if (w.stageId === 'smolt' && w.live('birdShadow').length > 0) out.add('estuary.ready');
  return out;
}

/**
 * A bear's line by the way out its mark shows (AI playtests round 8): every river bear line said "let go of every key
 * and drift back (marked)", while the out-of-reach mark beside it often said to turn and swim (the quickest way out is
 * not always downstream), and when the fish was already out of reach there was no mark at all. Following the line
 * against the mark, two fish were taken. Now the line says what the mark shows: drift back, swim to it, or, out of reach
 * already, hold the place there (S); a drift or a swim also ends in holding the place, as a fish that let go of every key
 * was carried on down the whole rapids. At the falls the lip bear's line too, and below the plunge pool (the top of the
 * rapids, where it also warns) its "drop deep into the pool" is the river bear's line instead.
 */
export type BearWay = 'drift' | 'swim' | 'clear' | 'hot';

/** The way out of a warning bear's reach now (null when no river or lake bear warns at the fish). Pure. */
export function bearWay(w: World): BearWay | null {
  if (w.stageId !== 'return' || w.challenge) return null;
  const e = bearEscapeView(w);
  if (e) return e.drift ? 'drift' : 'swim';
  if (!bearOutOfReach(w)) return null;
  // Out of reach, but in water that builds heat stress, with cooler water near (AI Wild playtest 9: the fish held its
  // place in 25 °C water as the line said and died of heat): wait there instead.
  return hotWaitView(w)?.cool ? 'hot' : 'clear';
}

const WAY_BEAR_LINES = new Set(['return.bear', 'return.bearAgain', 'return.bearLowFat']);
export function bearWayLine(id: string, way: BearWay | null, fishX: number): string {
  if (id === 'return.lipBear' && fishX < POOL_START) id = 'return.bearAgain';
  if (WAY_BEAR_LINES.has(id)) return way === 'hot' ? 'return.bearHot' : way === 'swim' || way === 'clear' ? `${id}.${way}` : id;
  if (id === 'return.lipBear') return way === 'swim' || way === 'drift' ? `${id}.${way}` : id;
  if (id === 'return.lake.bear') return way === 'clear' ? 'return.lake.bear.clear' : id;
  // Just over the lip and out of its reach already: no "(marked)" way out to swim to.
  if (id === 'return.lipBearAbove') return way === 'clear' ? 'return.bearAgain.clear' : way === 'hot' ? 'return.bearHot' : id;
  return id;
}

/**
 * In the lake, a bear's later warning is the lake bear's line, not the river's "A bear again… drift back" (AI Wild
 * playtest 9: at the home stream's mouth it named a drift and a mark the lake did not show). Pure.
 */
export function lakeBearLine(id: string, w: World): string {
  if (id !== 'return.bearAgain' || w.stageId !== 'return') return id;
  const end = w.p.get('return.length');
  return w.body.pos.x > end ? 'return.lake.bear' : id;
}

/**
 * The go line after a river bear's second missed swipe at this fish (AI Wild playtest 9; return.bearMisses): it rests long
 * now, so the line says there is no need to rush. Pure.
 */
export function goLine(id: string, w: World): string {
  return id === 'return.bearGo' && w.stageId === 'return' && bearGoView(w)?.last ? 'return.bearGoLast' : id;
}

/** The angler's line when fat is low (AI Wild playtest 8: hooked at 8% fat, five pulls cost more than it had). */
export const LOW_FAT_LURE = 0.2;
export function lureLine(id: string, fat: number): string {
  return id === 'return.angler' && fat < LOW_FAT_LURE ? 'return.angler.lowFat' : id;
}

/**
 * Each of those lines has the same place in the caption tables as the line it stands for: what supersedes the one
 * supersedes the others, and the one's own supersedes go with them.
 */
export const LINE_VARIANTS: Readonly<Record<string, readonly string[]>> = {
  'return.bear': ['return.bear.swim', 'return.bear.clear', 'return.bearHot'],
  'return.bearAgain': ['return.bearAgain.swim', 'return.bearAgain.clear', 'return.bearHot'],
  'return.bearLowFat': ['return.bearLowFat.swim', 'return.bearLowFat.clear', 'return.bearHot'],
  'return.bearGo': ['return.bearGoLast'],
  'return.lipBear': ['return.lipBear.swim', 'return.lipBear.drift'],
  'return.lake.bear': ['return.lake.bear.clear'],
  'return.angler': ['return.angler.lowFat'],
};
{
  const t = SUPERSEDES as Record<string, readonly string[]>;
  const widen = (list: readonly string[]) => [...new Set(list.flatMap((id) => [id, ...(LINE_VARIANTS[id] ?? [])]))];
  for (const k of Object.keys(t)) t[k] = widen(t[k]!);
  for (const [base, vs] of Object.entries(LINE_VARIANTS)) for (const v of vs) if (t[base]) t[v] = widen([...(t[v] ?? []), ...t[base]!]);
  // Hooked: the hook's line, at once, over a bear's (AI Wild playtest 8: dashing past a bear as its line said, the
  // fish was hooked; the bear's line stayed up through all five pulls and the hook's own line never showed).
  // One river bear's lines (or the lake's) replace each other, whichever way out they name (review 20: out of reach
  // when it warned, the fish swam on into the swipe; "Swim out of its reach (marked)" then queued behind "Its swipe
  // can't reach you here: hold your place", a warning that a warning doesn't cut, until after the swipe).
  for (const family of [['return.bear', 'return.bearAgain', 'return.bearLowFat'], ['return.lipBear'], ['return.lake.bear']]) {
    const all = widen(family);
    for (const id of all) t[id] = widen([...(t[id] ?? []), ...all.filter((x) => x !== id)]);
  }
  t['return.hooked'] = widen([...(t['return.hooked'] ?? []), 'return.bear', 'return.bearAgain', 'return.bearLowFat', 'return.lipBear', 'return.lipBearAbove', 'return.bearGo', 'return.lipBearSwiped']);
}
