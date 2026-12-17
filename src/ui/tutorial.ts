/**
 * The guided first life ("Field guide" difficulty, first life only): a short
 * list of objectives per stage, shown one at a time, each advancing when the
 * player does the thing. Reads the world only through public helpers and
 * events; never changes the simulation.
 *
 * The step logic is pure (snapshot + event counts in, step index out) so it
 * can be tested without a browser. `Guide` wraps it with the on-screen prompt.
 */
import { alevinView } from '../sim/stages/egg';
import { fryGrowth, fryView, type FryPhase, type TimeOfDay } from '../sim/stages/fry';
import { fallsView, LIP_END, PRACTICE_X1 } from '../sim/stages/falls';
import { lakeView } from '../sim/stages/returnLake';
import { returnLayout } from '../sim/stages/return';
import { smoltSection, smoltView, type SmoltSection } from '../sim/stages/smolt';
import { seasonPassReady, spawnState, type SpawnRole } from '../sim/stages/spawn';
import type { SimEvent, StageId } from '../sim/types';
import { dist, wrapAngle } from '../sim/vec';
import type { World } from '../sim/world';
import { keyLabel, withKeys } from '../input/bindings';
import { controlsPicture } from './controlsPicture';
import { h } from './dom';

/** Step text with key placeholders ({key:burst}) filled with the player's keys. */
export function guideText(text: string): string {
  return withKeys(text);
}
import { triggersFor } from './journal';
import { caption, docWordsOn, narrationText, spokenWords } from './text';
import { flowCueId, steerSide, type FlowSide } from './vitals';

/** What the guide can see of the world in one frame. Plain data, so tests can build it. */
export interface GuideSnapshot {
  fishId: string;
  stage: StageId;
  /** Spawning role, on the spawning grounds only. */
  role: SpawnRole | null;
  /** flowing: water moves freely where the alevin lies; pocketSet: the low-oxygen pocket has stopped the water (egg threats). */
  alevin: { hatched: boolean; aligned: boolean; turning: boolean; ready: boolean; flowing?: boolean; pocketSet?: boolean; side?: FlowSide } | null;
  yolk: number;
  thrust: number;
  /** Metres below the surface. */
  depth: number;
  /** Position along the stage (x is downstream in the smolt run, upstream on the return). */
  x: number;
  fryGrowth: number;
  /** The fry stage's moment (the one coming up, during a time skip); null elsewhere. */
  fryPhase: Exclude<FryPhase, 'skip'> | 'done' | null;
  /** Time of day in a lived summer day in the lake; null elsewhere. */
  fryTod?: TimeOfDay | null;
  /** Spring: seconds left to swim out of the weeds after "Staying another year?" (0 when not choosing). */
  fryStaying?: number;
  /** The fry is warm (near the surface or over the shallows), where its summer's growth burns away (fry.ts warmWater). */
  fryWarm?: boolean;
  /**
   * A sibling taking over in this life: an earlier fish of the same life has already had the lake's controls lessons
   * (AI first-timer, round three: each fry sibling began again at "Swim and steer").
   */
  onboarded?: boolean;
  smoltSection: SmoltSection | null;
  /** School-mates within a few body lengths (smolt run). */
  schoolNear: number;
  /** The smolt run's readiness for salt water against what counts as ready, and salt beyond it (null elsewhere). */
  salt: { ready: number; done: number; over: number; birds?: boolean } | null;
  /** The smolt run's choice of channel (smoltChannels.ts): in view ahead, the water the fish is in, the one chosen, where it ends. */
  channel?: { ahead: boolean; at: 'main' | 'side'; chosen: 'main' | 'side' | null; x1: number } | null;
  /** x of the coastline on the return. */
  coast: number | null;
  /** The return's lake (returnLake.ts): reached, and the colours on. Absent or null elsewhere. */
  lake?: { entered: boolean; ready: boolean } | null;
  /** The return's practice ledge: its x range (falls.ts), for showing its step only near it. */
  practiceX?: [number, number] | null;
  /** Hops tried at the practice ledge (falls.ts). */
  practiceTries?: number;
  spawn: { dig: number; spawned: boolean; hiding: boolean; nearFemale: boolean; burial: number; passReady?: boolean; male?: boolean | 'coming' | 'fight' } | null;
  /** Which optional spawning features are on (params); absent means both on, as shipped. */
  flags?: GuideFlags;
  /** Heading in radians, and whether a burst is on (for the onboarding steps). */
  yaw: number;
  burst: boolean;
}

/** What the player has done so far in this stage, gathered frame by frame (onboarding). */
export interface GuideObs {
  /** Radians turned each way. */
  left: number;
  right: number;
  /** Metres dived and risen. */
  down: number;
  up: number;
  /** Bursts started. */
  bursts: number;
  last: { yaw: number; depth: number; burst: boolean } | null;
}

/** Keys and pictures a step can show in the controls picture (src/ui/controlsPicture.ts). */
export type GuideKey = 'steer' | 'forward' | 'dive' | 'rise' | 'burst' | 'act' | 'pass' | 'mouse';

/**
 * Optional spawning features the steps follow (params `spawn.reddChoice.enabled`, `spawn.seasonPass.enabled`):
 * with one off, its step is left out or reads as before.
 */
export interface GuideFlags {
  reddChoice: boolean;
  seasonPass: boolean;
}
export const ALL_FEATURES: Readonly<GuideFlags> = Object.freeze({ reddChoice: true, seasonPass: true });

/** Event counts for the current stage, keyed like journal triggers, plus 'eat'. */
export type GuideCounts = Readonly<Record<string, number>>;

export interface GuideStep {
  text: string;
  /**
   * Documentary view's words for a step that names a mark this view does not draw (AI Documentary playtest 6): its
   * cue there is a soft light (src/ui/docCues.ts). Shown and read aloud while the view is on (text.ts docWordsOn).
   */
  docText?: string;
  /** The step is done when this holds (for `hold` seconds, if given). */
  done: (s: GuideSnapshot, c: GuideCounts, o: GuideObs) => boolean;
  hold?: number;
  /** Passed over without being done, because the moment has gone by. */
  skipIf?: (s: GuideSnapshot, c: GuideCounts) => boolean;
  /**
   * Shown only once this holds; until then the guide box is hidden (fresh look 2: the silt step showed the moment
   * the flood passed, before any silt came, and sent the alevin up to a "higher gap" it was then told to leave).
   */
  when?: (s: GuideSnapshot, c: GuideCounts) => boolean;
  /**
   * What the box says while `when` waits (AI first-timer round 7: between the pocket and the sculpin the guide box was
   * gone for about 20 s, with no hint whether to wait or act). Without it the box is hidden as before.
   */
  waiting?: { text: string; docText?: string; progress?: (s: GuideSnapshot, c: GuideCounts) => string; covers?: string[]; keys?: GuideKey[] };
  /**
   * Seconds the step stays on screen once shown, even if it is done or passed over sooner (AI first-timer round 2:
   * the smolt run's bird step showed for under a second, the channel choice raced past before it was read).
   */
  minShow?: number;
  /** A short progress readout, for example "3 / 5". */
  progress?: (s: GuideSnapshot, c: GuideCounts) => string;
  /** When this changes while the step is up, the box pulses as for a new step (the lake day's time of day). */
  attention?: (s: GuideSnapshot) => string;
  /** Caption IDs this step says already; they stay off screen while it is up (see guideCovers). */
  covers?: string[];
  /** Controls to show in the picture while this step is up. */
  keys?: GuideKey[];
  /** Point at something on screen while this step is up ('food': the nearest swarm; screens/play.ts, foodMarks.ts). */
  point?: 'food' | 'ledge';
  /**
   * The step appears because of a danger (its `when` waits for a warning): read aloud, it cuts in on the line
   * speaking, as the warning it stands for would (keyboard-and-voice playtest).
   */
  urgent?: boolean;
  /**
   * Read aloud only while this holds (keyboard-and-voice playtest 5: the estuary step, "…until the salt ring fills",
   * was read 25 s late, after the ring was full and "Ready for the sea" had been said).
   */
  sayWhile?: (s: GuideSnapshot) => boolean;
  /**
   * Words added to the step when it is read aloud, from the moment it is read (keyboard-and-voice playtest 5: the
   * flood's step, "keep turning upstream until it passes", named no side; on screen its facing line does).
   */
  sayNow?: (s: GuideSnapshot) => string;
}

const n = (c: GuideCounts, ...keys: string[]) => keys.reduce((sum, k) => sum + (c[k] ?? 0), 0);
// Rounded down, so a readout never says 100% before the thing is done (AI first-timer round 5: "covered 100%" at 99.6%;
// the player let go of E, the eggs were still loose, and a char came for them).
const pct = (v: number) => `${Math.floor(Math.max(0, Math.min(1, v)) * 100 + 1e-9)}%`;
/**
 * The fry's growth against a good summer (fresh look: a bare "grown 100%" on the first day read as if the
 * stage's goal were done). Past a good summer it says so, and that more is still to be had.
 */
const grownLine = (g: number) => (g < 1 ? `grown ${pct(g)} of a good summer` : g < 1.25 ? "a good summer's growth" : "more than a good summer's growth");
/**
 * The growth line, and while the fry is in warm water why it is going down (AI first-timer, round three: "grown 72%"
 * fell to 68% over a night near the surface with nothing said, and read as progress lost for doing what was asked).
 */
const growthLine = (s: GuideSnapshot) => (s.fryWarm ? `${grownLine(s.fryGrowth)} · warm water here burns it: the cold deep costs less` : grownLine(s.fryGrowth));
/**
 * What to do at this time of the lake day (AI first-timer round 8: dusk came while a merganser's line held the caption
 * box, and the only word of it was "dusk" in the small progress line; the whole dusk feeding window went by). The
 * readout says the move, and the box pulses when the time of day changes (`GuideStep.attention`).
 */
const TOD_DO: Readonly<Record<TimeOfDay, string>> = {
  day: 'day: stay deep {key:dive} in the cold, dark water',
  dusk: 'dusk: rise {key:rise} to the gold swarms and feed now',
  night: 'night: too dark to see much food; dawn comes next',
  dawn: 'dawn: feed at the gold swarms {key:rise} before full day',
};
const dayLine = (s: GuideSnapshot) => (s.fryTod ? `${guideText(TOD_DO[s.fryTod])} · ${growthLine(s)}` : growthLine(s));
const never = () => false;

const EAT_GOAL = 5;
const SCHOOL_GOAL = 3;
const BIRD_DEPTH = 2.5;
/** Past any wrong river's dead end, so the fish is surely in the home river. */
const HOME_RIVER_PAST_COAST = 35;
/** Onboarding: radians to turn each way, and metres to dive and rise. */
const TURN_GOAL = 0.6;
const DEPTH_GOAL = 0.6;
/** Egg stage: water moving this freely counts as out of the pocket. */
const FLOWING = 0.6;
/** Seconds a step that would race past stays on screen once shown (its `minShow`). */
const GUIDE_MIN_SHOW = 5;
/** The return: the practice ledge's step shows within this many units below it. */
const PRACTICE_NEAR = 14;
/** The practice ledge's step goes by after this many hops tried (AI phone playtest 6). */
const PRACTICE_TRIES = 2;
/**
 * Fresh look 2: an onboarding step nobody did (a burst never pressed) held the guide on it for the whole lake summer,
 * so the lake's own steps never showed. Once the summer's days begin, the controls lessons are passed over.
 */
/** The fry's weed-edge lesson is over: the summer (or a later phase) has begun. */
const pastLesson = (s: GuideSnapshot) => s.fryPhase === 'summer' || s.fryPhase === 'winter' || s.fryPhase === 'decide' || s.fryPhase === 'second';
const onboardingOver = (s: GuideSnapshot, c: GuideCounts) => !!s.onboarded || n(c, 'fry.summer') > 0 || s.fryPhase === 'winter' || s.fryPhase === 'decide' || s.fryPhase === 'second';
/**
 * Fresh look 2: in the gravel nothing on screen says which way is upstream but the drifting flecks, so the steps
 * that ask the alevin to face the flow say whether it does.
 */
export const facingLine = (s: GuideSnapshot): string =>
  !s.alevin?.hatched ? '' : s.alevin.aligned ? 'facing upstream' : `not facing upstream yet: ${caption(flowCueId('turn', s.alevin.side ?? 0)) ?? 'turn into the flow'}`;

/** The facing line as read aloud after a step (no key names): "You face upstream." / "Not facing upstream yet: turn right." */
export const facingSaid = (s: GuideSnapshot): string => {
  if (!s.alevin?.hatched) return '';
  if (s.alevin.aligned) return 'You face upstream now: hold there.';
  return `Not facing upstream yet: ${narrationText(flowCueId('turn', s.alevin.side ?? 0)) ?? 'turn into the flow'}.`;
};

/** The flow cue's words beside the yolk ring (vitals.ts FLOW_CUE_IDS): a step that shows the facing line says them. */
const FLOW_LINES = ['egg.cue.into', 'egg.cue.turn', 'egg.cue.left', 'egg.cue.right', 'egg.cue.facing'];
/**
 * The egg's box while the next danger's step waits for its warning (AI first-timer round 7): what to do meanwhile, as
 * the last egg step says it, with the facing line.
 */
const EGG_WAIT: NonNullable<GuideStep['waiting']> = {
  text: 'Keep facing upstream and stay low {key:dive} while the yolk feeds you. The guide will say when something comes.',
  progress: (s) => facingLine(s),
  covers: ['egg.loosening', ...FLOW_LINES],
  keys: ['steer', 'dive'],
};

/** The home river below the practice ledge, while its step waits for the ledge (AI first-timer round 8). */
const RIVER_WAIT: NonNullable<GuideStep['waiting']> = {
  text: 'Swim on up the home river {key:forward}. When a bear or an angler\'s lure is near, its line and its mark say what to do.',
  docText: 'Swim on up the home river {key:forward}. When a bear or an angler\'s lure is near, its line and the soft lights at the edge say what to do.',
  keys: ['forward', 'burst'],
};

export function guideSteps(stage: StageId, role: SpawnRole | null, flags: Readonly<GuideFlags> = ALL_FEATURES): GuideStep[] {
  switch (stage) {
    case 'egg':
      return [
        { text: 'Wait for the egg to hatch.', done: (s) => !!s.alevin?.hatched },
        {
          text: 'When the flow swings round, turn {key:steer} until you face upstream, and hold there.',
          done: (s, c) => n(c, 'warning.flow') > 0 && !!s.alevin?.aligned && !s.alevin.turning,
          hold: 0.5,
          // A first life's events can come before the first surge; then the later steps teach facing the flow.
          skipIf: (s, c) => !!s.alevin?.ready || n(c, 'warning.pocket', 'warning.sculpin', 'warning.flood', 'warning.silt') > 0,
          progress: facingLine,
          sayNow: facingSaid,
          // The facing line says what the flow cue beside the yolk ring would (vitals.ts flowCue): not both at once.
          covers: ['egg.flow', ...FLOW_LINES],
          keys: ['steer'],
        },
        {
          text: 'Where the flecks have stopped, the water is still and its oxygen is going. Crawl {key:forward} out to where they move.',
          done: (s, c) => n(c, 'warning.pocket') > 0 && !!s.alevin?.pocketSet && !!s.alevin.flowing,
          hold: 1,
          skipIf: (_s, c) => n(c, 'warning.sculpin', 'warning.flood', 'warning.silt') > 0,
          // Not every nest has a pocket (a later-life nest, or a Wild sibling's shorter one: eggThreats.ts planThreats):
          // the step shows only once it has come, so it never tells the alevin to crawl out of still water that isn't there.
          when: (_s, c) => n(c, 'warning.pocket') > 0,
          waiting: EGG_WAIT,
          covers: ['egg.pocket', 'egg.gasping', 'egg.cue.pocketOut', 'egg.cue.still'],
          urgent: true,
          keys: ['forward', 'steer'],
        },
        {
          text: 'Something is nosing through the gravel. Get right down {key:dive}, close against a big stone, and keep still until it has gone.',
          done: (_s, c) => n(c, 'egg.sculpinGone') > 0,
          skipIf: (_s, c) => n(c, 'warning.flood', 'warning.silt') > 0,
          when: (_s, c) => n(c, 'warning.sculpin') > 0,
          waiting: EGG_WAIT,
          covers: ['egg.sculpin', 'egg.sculpinNear', 'egg.cue.hidden', 'egg.cue.down', 'egg.cue.open', 'egg.cue.freeze'],
          urgent: true,
          keys: ['dive'],
        },
        {
          text: 'Rising, cloudy water means a flood. Get right down in the gravel {key:dive} and keep turning upstream until it passes.',
          done: (_s, c) => n(c, 'egg.floodOver') > 0,
          // AI first-timer: shown as the sculpin left, it said "a flood" through a minute of ordinary surges. It waits
          // for the flood's warning; until then the flow cue by the yolk ring says which way to turn.
          when: (_s, c) => n(c, 'warning.flood') > 0,
          waiting: EGG_WAIT,
          progress: facingLine,
          sayNow: facingSaid,
          covers: ['egg.floodComing', 'egg.flood', ...FLOW_LINES],
          urgent: true,
          keys: ['steer', 'dive'],
        },
        {
          text: 'As silt clouds the water, head {key:forward} for the aqua stream of flecks beside a big stone (marked), and get into it at its height: low {key:dive} by some stones, higher {key:rise} by others.',
          docText: 'As silt clouds the water, head {key:forward} for the aqua stream of flecks beside a big stone (a soft blue light shows the nearest), and get into it at its height: low {key:dive} by some stones, higher {key:rise} by others.',
          done: (_s, c) => n(c, 'egg.siltOver') > 0,
          when: (_s, c) => n(c, 'warning.silt') > 0,
          waiting: EGG_WAIT,
          // A nest without silt (a later life's, or a Wild sibling's shorter one): passed over once the yolk runs low,
          // which it only does once no event is left to come (egg.ts holds the yolk while any remain).
          skipIf: (s, c) => !!s.alevin?.ready && n(c, 'warning.silt') === 0,
          covers: ['egg.siltComing', 'egg.silt', 'egg.cue.still'],
          urgent: true,
          keys: ['forward', 'dive', 'rise'],
        },
        {
          text: 'Keep facing upstream and stay low {key:dive}. Wait for the yolk to run low.',
          done: (s) => !!s.alevin?.ready,
          progress: (s) => [`yolk ${pct(s.yolk)}`, facingLine(s)].filter(Boolean).join(' · '),
          // The swim-up line is the next step's, which shows the frame after (egg.ready is a warning: only the step on screen
          // covers it).
          covers: ['egg.loosening', 'egg.ready', ...FLOW_LINES],
          keys: ['steer', 'dive'],
        },
        // Read aloud it cuts in (keyboard-and-voice playtest 5: it waited 5 s behind the silt's science line, and in later
        // nests was never heard before the stage ended).
        { text: 'Now swim straight up {hold:rise}: up and away, toward the surface.', done: never, covers: ['egg.ready'], keys: ['rise'], urgent: true },
      ];
    case 'fry':
      // Onboarding: the first free swimming of a guided life teaches steering, depth and burst by doing.
      return [
        {
          text: 'Swim {key:forward} and steer {key:steer}: turn one way, then the other.',
          done: (s, _c, o) => s.thrust > 0.3 && o.left >= TURN_GOAL && o.right >= TURN_GOAL,
          skipIf: onboardingOver,
          covers: ['fry.controls'],
          keys: ['forward', 'steer', 'mouse'],
        },
        { text: 'Change depth: hold dive {key:dive} until you sink, then hold rise {key:rise} until you climb.', done: (_s, _c, o) => o.down >= DEPTH_GOAL && o.up >= DEPTH_GOAL, skipIf: onboardingOver, keys: ['dive', 'rise'] },
        { text: 'Now a burst {key:burst}: a quick dash. Keep it short: held down, it drains your energy fast. Save it for escapes.', done: (_s, _c, o) => o.bursts > 0, skipIf: onboardingOver, keys: ['burst'] },
        {
          text: 'Feed: the plankton swarms glow gold, just beyond the weeds. Swim through them.',
          done: (_s, c) => n(c, 'eat') >= EAT_GOAL,
          progress: (_s, c) => `${Math.min(EAT_GOAL, n(c, 'eat'))} / ${EAT_GOAL} eaten`,
          covers: ['fry.controls'],
          point: 'food',
        },
        {
          text: 'Keep cover close. If rings spread through the water, dart into the weeds.',
          done: (_s, c) => n(c, 'fry.safeWeeds') > 0,
          // The weed-edge lesson's step: passed over once the lesson is over (review 12: a fry that was far out while the
          // lesson ran never met its char, fry.lessonNear, and this step then stayed up all summer, so "Live the lake
          // days" never showed).
          skipIf: pastLesson,
          covers: ['fry.lesson', 'fry.trout', 'fry.lessonRings'],
        },
        {
          text: 'Live the lake days. By day, go deep {key:dive} into dark, cold open water; if a Dolly Varden chases there, swim on away into the dark. At dusk and dawn, rise {key:rise} to the gold swarms to feed. A bird on the surface: swim out over deep water, then dive.',
          done: (s) => s.fryPhase === 'winter' || s.fryPhase === 'decide' || s.fryPhase === 'second',
          progress: dayLine,
          attention: (s) => s.fryTod ?? '',
          covers: ['fry.day', 'fry.dayAgain', 'fry.dusk', 'fry.dawn', 'fry.night', 'fry.merganser', 'fry.charDeep', 'fry.charLost', 'fry.controls', 'fry.trout', 'fry.cue.shallow', 'fry.cue.charAway', 'fry.warm'],
          keys: ['dive', 'rise'],
          point: 'food',
        },
        {
          text: 'The cold months. Stop swimming and rest; take only food that drifts close.',
          done: (s) => s.fryPhase === 'decide' || s.fryPhase === 'second',
          progress: (s) => grownLine(s.fryGrowth),
          covers: ['fry.winterHint'],
        },
        {
          text: 'Spring: your choice. To leave, follow the drifting specks to the outlet. To spend a second year here, go back into the weeds and wait there. Do neither, and the current takes you out.',
          // Over once a second summer begins (AI first-timer, round three: "Spring: your choice" stayed up all summer).
          done: (s) => s.fryPhase === 'second',
          // The moment after "Staying another year?" (AI Wild playtest 2): said on the step, which covers its lines.
          progress: (s) => ((s.fryStaying ?? 0) > 0 ? `staying another year: swim out of the weeds in ${Math.ceil(s.fryStaying!)} s to leave instead` : grownLine(s.fryGrowth)),
          covers: ['fry.decide', 'fry.stayChoosing', 'fry.stayUndone'],
        },
        {
          // A second summer is lived like the first (its own step, so the box says what to do now).
          text: 'A second summer, bigger now. As before: deep {key:dive} by day, up {key:rise} to the gold swarms at dusk and dawn. A bird on the surface: swim out over deep water, then dive.',
          done: never,
          progress: dayLine,
          attention: (s) => s.fryTod ?? '',
          covers: ['fry.second', 'fry.secondSummer', 'fry.controls', 'fry.day', 'fry.dayAgain', 'fry.dusk', 'fry.dawn', 'fry.night', 'fry.merganser', 'fry.charDeep', 'fry.charLost', 'fry.cue.shallow', 'fry.cue.charAway', 'fry.warm'],
          keys: ['dive', 'rise'],
          point: 'food',
        },
      ];
    case 'smolt':
      return [
        {
          text: 'Keep a few other smolts close as you swim downstream {key:forward}.',
          done: (s) => s.schoolNear >= SCHOOL_GOAL && s.thrust > 0.2,
          hold: 1.5,
          skipIf: (s) => s.smoltSection !== 'outlet',
        },
        {
          // AI first-timer round 2: a long burst left the school at once, and "You've left the school" followed the line
          // that had said to burst. A short burst, then the school catches up.
          text: 'Get past the lake outlet. If a char closes in, burst on downstream {key:burst}; let go once it is past, and let the school catch up.',
          done: (s) => s.smoltSection !== 'outlet',
          covers: ['smolt.char'],
          keys: ['burst'],
        },
        {
          text: 'Birds next. Watch above you, and dive deep {key:dive} when a shadow crosses.',
          done: (s, c) => n(c, 'warning.bird') > 0 && s.depth >= BIRD_DEPTH,
          // The split's own step says it again for the open channel (below). Not for a sibling resumed in the estuary.
          skipIf: (s) => s.smoltSection === 'mouth' || s.smoltSection === 'estuary' || !!s.channel?.ahead,
          covers: ['smolt.bird'],
          keys: ['dive'],
          minShow: GUIDE_MIN_SHOW,
        },
        {
          text: 'The river splits ahead. The main channel down the middle is fast and open, where birds come often: dive {key:dive} from their shadows. The side channel (marked) is slow, under the roots: no birds, but char wait. Steer {key:steer} the way its mark says.',
          // Documentary view draws no channel marks: the side channel is named by its bank (it loops out on the right bank
          // as the fish swims downstream, smoltChannels.ts).
          docText: 'The river splits ahead. The main channel down the middle is fast and open, where birds come often: dive {key:dive} from their shadows. The side channel along the right-hand bank is slow, under the roots: no birds, but char wait. Steer {key:steer} into the one you choose.',
          done: (s) => !!s.channel?.chosen,
          when: (s) => !!s.channel?.ahead,
          skipIf: (s) => !s.channel || s.smoltSection === 'mouth' || s.smoltSection === 'estuary' || s.x > s.channel.x1,
          progress: (s) => (!s.channel ? '' : s.channel.at === 'side' ? 'heading for the side channel' : 'in the main channel'),
          covers: ['smolt.split', 'smolt.mainChannel', 'smolt.sideChannel'],
          keys: ['steer', 'dive'],
          minShow: GUIDE_MIN_SHOW,
        },
        { text: 'On to the sea. If a seal comes, turn side-on to it as its mark says and hold still {hold:easeOff}; when it lunges, burst ahead {key:burst}.', docText: 'On to the sea. If a seal comes, turn side-on to it and hold still {hold:easeOff}, then burst ahead {key:burst} the moment it strikes.', done: (s) => s.smoltSection === 'estuary', covers: ['smolt.seal'], keys: ['steer', 'burst'] },
        {
          text: 'The estuary. Ease off {hold:easeOff} in the brackish water, between the fresher water on top and the salt below, until the salt ring fills. Then on to the open sea.',
          done: never,
          progress: (s) => (!s.salt ? '' : s.salt.ready >= s.salt.done ? (s.salt.birds ? 'ready, but gulls overhead: dive until they strike' : (docWordsOn() ? 'ready: swim on to the open sea, toward the soft blue light' : 'ready: swim on to the open sea (marked)')) : `ready ${pct(s.salt.ready / s.salt.done)}`),
          // Its "until the salt ring fills" is out of date once it has (then "Ready for the sea" says what to do).
          sayWhile: (s) => !s.salt || s.salt.ready < s.salt.done,
          sayNow: (s) => (s.salt && s.salt.ready < s.salt.done ? `Ready ${pct(s.salt.ready / s.salt.done)}.` : ''),
          covers: ['estuary.enter', 'estuary.edge'],
        },
      ];
    case 'ocean':
      return [
        {
          // Go to the mark and wait, as its words say (review 21: the step still said "chase the bites" after the mark
          // moved to where a bite will pass and said "stop and wait (S): it comes to you"; chasing swung the fish past them).
          text: 'Feed: the bites circle the swarm too fast to chase. Go to the food mark and wait there {hold:easeOff}: a bite comes to you.',
          docText: 'Feed: the bites circle the swarm too fast to chase. Go to the soft gold light and wait there {hold:easeOff}: a bite comes to you.',
          done: (_s, c) => n(c, 'eat') >= EAT_GOAL,
          // Passed over once the first season is over too (AI first-timer, round three: "0 / 5 eaten" stayed up through
          // a whole year at sea, then the guide jumped to its last step).
          skipIf: (_s, c) => n(c, 'warning.seal') + n(c, 'warning.orca') + n(c, 'ocean.shelf') > 0,
          progress: (_s, c) => `${Math.min(EAT_GOAL, n(c, 'eat'))} / ${EAT_GOAL} eaten`,
          // The nearest bite is marked (AI first-timer round 4: the food circles the patch's middle, and a fish waiting
          // there ate nothing all season).
          point: 'food',
        },
        {
          text: 'Each season has a rich patch of food and a thin one. Hunters come where the food is thickest: feed there to grow, or keep to the thin patch and stay safer.',
          // Up through the first autumn as well, so a first season without food still shows it.
          done: (_s, c) => n(c, 'ocean.winter', 'ocean.spring', 'ocean.turnHome') > 0,
          covers: ['ocean.huntZone'],
        },
        {
          text: 'When a hunter charges, swim across its path, not away from it. A seal aims ahead of you: turn till it is beside you, as its mark says, and as it lunges burst straight ahead {key:burst}.',
          docText: 'When a hunter charges, swim across its path, not away from it. A seal aims ahead of you: turn till it is beside you, and as it lunges (a pale flash at the edge) burst straight ahead {key:burst}.',
          done: (_s, c) => n(c, 'ocean.orcaGone') + n(c, 'ocean.sharkGone') + n(c, 'ocean.sealGone') > 0,
          covers: ['ocean.orca', 'ocean.shark', 'ocean.seal', 'ocean.orcaAgain', 'ocean.sharkAgain', 'ocean.sealAgain'],
          keys: ['steer', 'burst'],
        },
        { text: 'Season follows season: the map shows where you are. Keep growing until it is time to turn for home.', done: never, covers: ['ocean.turnHome'] },
      ];
    case 'return': {
      const pastCoast = (s: GuideSnapshot, by = 0) => s.coast !== null && s.x > s.coast + by;
      return [
        {
          text: 'Follow the blue shimmer of the magnetic track toward the coast, keeping it ahead of you. If it fades, turn back toward it: blue at the edge of the screen shows which way.',
          done: (s) => s.coast !== null && s.x >= s.coast / 2,
          skipIf: (s) => pastCoast(s),
          covers: ['return.track', 'return.lostTrack'],
        },
        {
          // AI first-timer fixes: the mesh hangs to the bed (drawn and real), and a gap has a white buoy at each end.
          text: 'Nets ahead: the mesh hangs from the floats down to the bed. Find a gap, with a white buoy at each end, line up with it and swim straight through.',
          done: (_s, c) => n(c, 'return.pastNets') > 0,
          skipIf: (s) => pastCoast(s),
          covers: ['return.netsAhead'],
        },
        {
          text: 'At the coast, choose the river mouth with the scent of home. If one seems wrong, turn back.',
          done: (_s, c) => n(c, 'return.rightRiver') > 0,
          skipIf: (s) => pastCoast(s, HOME_RIVER_PAST_COAST),
          covers: ['return.pastNets', 'return.wrongRiver', 'return.leftHome'],
        },
        {
          // A practice leap before the falls (optional: past the ledge, the step goes by). Shown only near the ledge,
          // which is marked (AI first-timer round 2: shown from the river mouth on, it stayed up for minutes and four
          // fish, and no one could see a ledge).
          // Optional, and said so (AI phone playtest 6: read as a gate, it cost each fish 15-25% fat circling the ledge
          // by the angler's pool): it goes by once the fish swims on past the ledge, or after two tries.
          text: 'If you like, practise a hop over the low ledge by the bank (marked): swim at it fast, high in the water, and burst {key:burst}. Or swim on.',
          docText: 'If you like, practise a hop over the low ledge by the bank (a soft blue light shows it): swim at it fast, high in the water, and burst {key:burst}. Or swim on.',
          done: (_s, c) => n(c, 'return.practiceLeap') > 0,
          when: (s) => s.x > (s.practiceX?.[0] ?? PRACTICE_X1) - PRACTICE_NEAR,
          // AI first-timer round 8: from the river mouth up to the ledge the box was gone (this step waits for the ledge),
          // so the home river's bears and lures came with no guide, and a sibling resumed at the mouth had none at all.
          waiting: RIVER_WAIT,
          skipIf: (s) => s.coast !== null && (s.x > PRACTICE_X1 + 2 || (s.practiceTries ?? 0) >= PRACTICE_TRIES),
          covers: ['return.practice', 'return.practiceMiss'],
          keys: ['forward', 'burst'],
          point: 'ledge',
        },
        {
          // AI first-timer round 5: the step named neither of the pool's marks, which change as the fish moves (fallsWay.ts).
          text: 'Over the falls: from the "run from here" ring, swim at the "leap here" ring just under the surface, holding burst {key:burst}. A full leap ring means it will clear.',
          docText: 'Over the falls: a soft blue light shows the foot of the pool to run from, then the spot under the low step to leap at. Swim at it just under the surface, holding burst {key:burst}. A full leap ring means it will clear.',
          done: (_s, c) => n(c, 'return.firstLeap') + n(c, 'return.chuteUp') > 0,
          // Owner, 13 Dec: once the side channel is open its own mark shows the way, and the step says so.
          progress: (_s, c) => (n(c, 'return.sideChannel') > 0 ? (docWordsOn() ? 'or: up the side channel, toward the soft blue light' : 'or: up the side channel (marked "side channel")') : ''),
          skipIf: (s) => s.coast !== null && s.x > LIP_END + 1,
          covers: ['return.falls', 'return.noLeap.burst'],
          keys: ['forward', 'burst'],
        },
        {
          // AI first-timer round 2: above the falls the guide said only "on past the fork", and nothing said which way.
          // The fork's own line for a clear scent (which branch) still shows beside it, so it isn't covered; the faint
          // scent's line says what this step says (AI Wild playtest 6: watch which side more specks come down).
          text: 'On to the fork, then up whichever side more of the home scent specks come down. Where they thin out, turn round (marked) for the other.',
          docText: 'On to the fork, then up whichever side more of the home scent comes down. Where it thins out, turn round for the other branch: the soft blue light shows it.',
          done: (s) => !!s.lake?.entered,
          covers: ['return.wrongBranch', 'return.forkFaint'],
        },
        {
          text: 'The lake. Wait out in open water until the colours ring is full: rest deep and still, where it is cool, and the time goes faster.',
          done: (s) => !!s.lake?.ready,
          covers: ['return.lake.wait', 'return.lake.rest', 'return.lake.warm', 'return.lake.restLowFat', 'return.cue.lakeRest', 'return.cue.lakeResting'],
        },
        {
          // AI first-timer round 2: after "Ready: go home" no specks were seen for 100 s.
          // AI first-timer round 5: the home mark now shows from the moment the colours are on, and leads into the site.
          text: 'Ready: go home. Follow the blue home mark (or the light at the edge) and the pale specks of home scent across the lake, into home.',
          docText: 'Ready: go home. Follow the soft blue light (on the water ahead, or at the edge) and the pale shimmer of home scent across the lake, into home.',
          done: never,
          covers: ['return.lake.ready', 'return.lake.lostScent'],
        },
      ];
    }
    case 'spawn':
      if (role === 'female')
        return [
          flags.reddChoice
            ? {
                // The redd-site choice (src/sim/stages/spawn/reddChoice.ts): the two marked sites and what each costs.
                // Where the sites lie is said from where she comes in (review 8): a lake beach has no stream to be mid- or down.
                text: 'Choose a marked site. Further on: the best gravel, but other females come to dig at your redd. Nearer where you came in: finer and quieter, but alone when a bear looks. Stop over one and dig {hold:act}.',
                // Documentary view draws the two sites' rings faintly and no labels (review 19).
                docText: 'Choose one of the two faintly ringed sites. Further on: the best gravel, but other females come to dig at your redd. Nearer where you came in: finer and quieter, but alone when a bear looks. Stop over one and dig {hold:act}.',
                done: (s) => (s.spawn?.dig ?? 0) > 0,
                // Not the "no gravel here" lines: they say why holding E did nothing (AI first-timer round 5: E held at
                // the rim of a site did nothing and nothing said why, because the step covered them).
                covers: ['spawn.female', 'spawn.reddChoice'],
                keys: ['act'],
              }
            : { text: 'Find gravel of medium cobble, stop over it, then dig {hold:act}.', done: (s) => (s.spawn?.dig ?? 0) > 0, covers: ['spawn.female'], keys: ['act'] },
          { text: 'Keep digging until the redd is finished.', done: (s) => (s.spawn?.dig ?? 0) >= 1 || !!s.spawn?.spawned, progress: (s) => `redd ${pct(s.spawn?.dig ?? 0)}`, keys: ['act'] },
          {
            // AI first-timer round 5: "for a male" was still the step's text after "A male has joined you"; the readout
            // now says which it is.
            text: 'Wait over the finished redd, inside its ring. Let go of the keys: you hold your place there, and spawn when a male is beside you.',
            done: (s) => !!s.spawn?.spawned,
            // Beside it only as the sim counts a mate (review 15: a male just come out of the crowd, still swimming in from
            // across the grounds, or fighting another, read as "beside the redd").
            progress: (s) => (s.spawn?.male === true ? 'a male is beside the redd: stay over it' : s.spawn?.male === 'fight' ? 'two males fight: you spawn with the winner' : s.spawn?.male === 'coming' ? 'a male is coming: stay over the redd' : 'no male yet: one will come'),
            covers: ['spawn.reddReady', 'spawn.waitMale', 'spawn.overRedd', 'spawn.overRedd.still'],
          },
          { text: 'Cover the eggs: stay over the redd and sweep gravel over them {hold:act}.', done: (s) => (s.spawn?.burial ?? 0) >= 1, progress: (s) => `covered ${pct(s.spawn?.burial ?? 0)}`, covers: ['spawn.bury', 'spawn.noBury.away'], keys: ['act'] },
          {
            text: 'Now guard the eggs: face other females and charge them off {key:burst}.',
            // With the season pass on, the next step offers it once it can be taken (src/sim/stages/spawn/seasonPass.ts).
            done: (s) => flags.seasonPass && !!s.spawn?.passReady,
            covers: ['spawn.buried', 'spawn.superimposed', 'spawn.charEggs'],
            keys: ['burst'],
          },
          ...(flags.seasonPass
            ? [
                {
                  text: 'Keep guarding, or end the season here {key:pass}. The rest then plays out at once, with her guarding as she has been.',
                  done: never,
                  covers: ['spawn.seasonPass', 'spawn.seasonPassed', 'spawn.superimposed'],
                  keys: ['pass'] as GuideKey[],
                },
              ]
            : []),
        ];
      if (role === 'jack')
        return [
          { text: 'Settle into the green ring by the bank and stay there. Taken? Face whoever is in it and charge {key:burst}.', done: (s) => !!s.spawn?.hiding, covers: ['spawn.jack', 'spawn.jackBeach', 'spawn.jackSpotTaken'], keys: ['burst'] },
          {
            text: 'Wait for the big males to fight. When the screen flashes green, dart in beside the female {key:act}.',
            done: (_s, c) => n(c, 'spawn.jackSuccess') > 0,
            covers: ['spawn.jackWindow'],
            keys: ['act'],
          },
          { text: 'Back into cover. Another opening may come before the season ends.', done: never },
        ];
      return [
        { text: 'Swim to the female and stay beside her.', done: (s) => !!s.spawn?.nearFemale, hold: 1.5, covers: ['spawn.largeMale'] },
        {
          text: 'When a rival comes, meet him side-on with a burst {key:burst}.',
          done: (_s, c) => n(c, 'spawn.fightWon', 'spawn.fightWonSide', 'spawn.chargeWorked') > 0,
          skipIf: (s) => !!s.spawn?.spawned,
          covers: ['spawn.rivalMale', 'spawn.largeMale'],
          keys: ['burst'],
        },
        { text: 'Stay with her until she spawns.', done: (s) => !!s.spawn?.spawned },
        {
          text: 'Another female may come. Go to her for a second chance, at a cost in strength and bear risk, or stay with this one.',
          done: never,
          covers: ['spawn.secondFemale'],
        },
      ];
  }
}

/**
 * Whether the guide already says what this caption says, so the caption stays
 * off screen (it still goes to the journal's "This life" page). A warning is
 * covered only by the step on screen; any other line also by a step still to
 * come in this stage, so the guide says it at the right moment instead.
 */
export function guideCovers(stage: StageId, role: SpawnRole | null, index: number, id: string, warning: boolean, flags: Readonly<GuideFlags> = ALL_FEATURES, gone?: (step: GuideStep) => boolean): boolean {
  const steps = guideSteps(stage, role, flags);
  const upto = warning ? index + 1 : steps.length;
  // A step still to come that will be passed over (its moment has gone: `gone`) will never say it (AI first-timer
  // round 8: a line covered by a step that was then skipped was neither shown nor said).
  return steps.slice(Math.max(0, index), upto).some((s, i) => s.covers?.includes(id) && !(i > 0 && gone?.(s)));
}

export interface GuideState {
  /** Which fish, stage and role the state belongs to; a change starts the stage's steps afresh. */
  key: string;
  index: number;
  held: number;
  counts: Record<string, number>;
  obs: GuideObs;
  /** Seconds the current step has been on screen (for `minShow`). */
  shown?: number;
  /** Steps left before their own words were ever shown (passed over, or done before their moment): not counted in the box. */
  unseen?: number;
  /** The current step's own words have been on screen (not only its `waiting` words). */
  own?: boolean;
}

export const guideKey = (s: Pick<GuideSnapshot, 'fishId' | 'stage' | 'role'>): string => `${s.fishId}:${s.stage}:${s.role ?? ''}`;

export function freshGuideState(key: string): GuideState {
  return { key, index: 0, held: 0, counts: {}, obs: { left: 0, right: 0, down: 0, up: 0, bursts: 0, last: null } };
}

/** Count events toward the steps. Returns a new state. */
export function countGuideEvents(state: GuideState, events: readonly SimEvent[]): GuideState {
  const counts = { ...state.counts };
  for (const ev of events) for (const k of ev.type === 'eat' ? ['eat'] : triggersFor(ev)) counts[k] = (counts[k] ?? 0) + 1;
  return { ...state, counts };
}

/** The step is on screen now in some form: its own words (its `when` holds, or it has none) or its `waiting` words. */
const visibleNow = (step: GuideStep, snap: GuideSnapshot, counts: GuideCounts) => !step.when || step.when(snap, counts) || !!step.waiting;

/**
 * The step after `index` has a moment of its own (`when`) and it has come: a step on screen held by its `minShow`
 * then gives way at once (AI first-timer round 8: the smolt run's bird step was held up 5 s while the split came into
 * view and the channel was chosen, so the split's own step was passed over unseen).
 */
const nextMomentCame = (steps: readonly GuideStep[], index: number, snap: GuideSnapshot, counts: GuideCounts) => {
  const next = steps[index + 1];
  return !!next?.when && next.when(snap, counts);
};

/** Leave the step at `st.index` for the next one, noting whether it was ever shown (for the box's step count). */
function leave(st: GuideState): GuideState {
  const unseen = (st.unseen ?? 0) + (st.own ? 0 : 1);
  return { ...st, index: st.index + 1, held: 0, shown: 0, unseen, own: false };
}

/** Advance through every step that is done (or has gone by). Returns a new state. */
export function advanceGuide(state: GuideState, snap: GuideSnapshot, dt: number): GuideState {
  const key = guideKey(snap);
  let st: GuideState = state.key === key ? { ...state } : freshGuideState(key);
  st.obs = observe(st.obs, snap);
  const steps = guideSteps(snap.stage, snap.role, snap.flags);
  // The step on screen: how long it has been up (its own words or its `waiting` words), and whether it must stay a
  // while longer (`minShow`).
  const first = steps[st.index];
  if (first && visibleNow(first, snap, st.counts)) st.shown = (st.shown ?? 0) + dt;
  // A `minShow` step stays up that long once it can be seen: also one reached this frame (AI first-timer round 8: the
  // split's step, reached with the channel already chosen, was done and passed in the frame it came).
  const minHeld = (step: GuideStep) => !!step.minShow && (step !== first || (st.shown ?? 0) > 0) && visibleNow(step, snap, st.counts) && (st.shown ?? 0) + 1e-9 < step.minShow;
  while (st.index < steps.length - 1) {
    const step = steps[st.index] as GuideStep;
    if (step.skipIf?.(snap, st.counts)) {
      // On screen and held by `minShow`: it stays, unless the next step's own moment has come.
      if (step === first && minHeld(step) && !nextMomentCame(steps, st.index, snap, st.counts)) break;
      st = leave(st);
      continue;
    }
    if (minHeld(step)) break;
    if (!step.done(snap, st.counts, st.obs)) {
      st.held = 0;
      break;
    }
    const held = st.held + dt;
    if (held + 1e-9 < (step.hold ?? 0)) {
      st.held = held;
      break;
    }
    st = leave(st);
  }
  // The step the box shows this frame: its words are seen (for the count). Its `waiting` words count too: shown under
  // its number ("step 2 of 6: Swim on up the home river…"), a step then passed over had left the next one at the same
  // number ("step 2 of 5"), which read as the count stuck (review 20).
  const now = steps[st.index];
  if (now && visibleNow(now, snap, st.counts)) st.own = true;
  return st;
}

/**
 * Pass over the steps whose `skipIf` holds now (only those: a step that is done still waits for the frame and its
 * `hold`). Pure; `advanceGuide` does the same at the top of its loop, so this only brings it forward.
 */
export function passSkipped(state: GuideState, snap: GuideSnapshot): GuideState {
  if (state.key !== guideKey(snap)) return state;
  const steps = guideSteps(snap.stage, snap.role, snap.flags);
  let st = state;
  // A step held up by its `minShow` is not passed over here either, unless the next step's moment has come.
  const cur = steps[st.index];
  if (cur?.minShow && (st.shown ?? 0) > 0 && (st.shown ?? 0) < cur.minShow && !nextMomentCame(steps, st.index, snap, st.counts)) return state;
  while (st.index < steps.length - 1 && steps[st.index]!.skipIf?.(snap, st.counts)) st = leave(st);
  return st;
}

/**
 * The box's count (AI first-timer round 8: "step 4 of 9" went to "step 6 of 9", and the step between, passed over
 * because its moment had gone, read as one missed): steps passed over unseen are left out of both numbers, so the
 * count goes up by one each time and the total shrinks when a step is not needed.
 */
export function guideCount(state: Pick<GuideState, 'index' | 'unseen'>, total: number): { step: number; total: number } {
  const unseen = state.unseen ?? 0;
  return { step: state.index + 1 - unseen, total: Math.max(state.index + 1 - unseen, total - unseen) };
}

/** Add this frame's turning, depth change and bursts to what the player has done. */
export function observe(o: GuideObs, snap: GuideSnapshot): GuideObs {
  const next = { ...o, last: { yaw: snap.yaw, depth: snap.depth, burst: snap.burst } };
  const l = o.last;
  if (!l) return next;
  const turn = wrapAngle(snap.yaw - l.yaw);
  if (turn > 0) next.left += turn;
  else next.right -= turn;
  const dz = snap.depth - l.depth;
  if (dz > 0) next.down += dz;
  else next.up -= dz;
  if (snap.burst && !l.burst) next.bursts += 1;
  return next;
}

export interface GuidePrompt {
  text: string;
  /** The step's words as read aloud: no key names (src/app/guideVoice.ts), and what it adds from the moment (`sayNow`). */
  said: string;
  /** What the step says already (its `covers`), and whether it stands for a warning (read aloud, it cuts in). */
  covers: readonly string[];
  urgent: boolean;
  keys: GuideKey[];
  progress: string | null;
  /** The step's place in the stage's list (keys the box and its reading aloud). */
  step: number;
  total: number;
  /** What the box says: steps passed over unseen left out (guideCount). */
  count: { step: number; total: number };
  /** The step's `attention` value now: a change pulses the box. */
  attention?: string;
  /** The step's `waiting` words, while it waits for its moment. */
  waiting?: boolean;
}

export function guidePrompt(state: GuideState, snap: GuideSnapshot): GuidePrompt | null {
  const steps = guideSteps(snap.stage, snap.role, snap.flags);
  const step = steps[state.index];
  if (!step) return null;
  if (step.when && !step.when(snap, state.counts)) {
    const wt = step.waiting;
    if (!wt) return null;
    const wwords = docWordsOn() && wt.docText ? wt.docText : wt.text;
    return { text: guideText(wwords), said: spokenWords(wwords), covers: wt.covers ?? [], urgent: false, keys: wt.keys ?? [], progress: wt.progress?.(snap, state.counts) || null, step: state.index + 1, total: steps.length, count: guideCount(state, steps.length), waiting: true };
  }
  const now = step.sayNow?.(snap) ?? '';
  const words = docWordsOn() && step.docText ? step.docText : step.text;
  return { text: guideText(words), said: now ? `${spokenWords(words)} ${now}` : spokenWords(words), covers: step.covers ?? [], urgent: !!step.urgent, keys: step.keys ?? [], progress: step.progress?.(snap, state.counts) ?? null, step: state.index + 1, total: steps.length, count: guideCount(state, steps.length), attention: step.attention?.(snap) ?? '' };
}

/**
 * Her male, as the sim's spawning act counts one (spawn/female.ts): true while a courting male is within
 * `spawn.mateRadius` of her redd and none contests him; 'fight' while males contest her; 'coming' while one is on his
 * way; false with none.
 */
function maleAtRedd(w: World): boolean | 'coming' | 'fight' {
  // (A beaten male fleeing, or one leaving, is no longer hers.)
  const males = w.live('guardMale').filter((m) => m.state === 'court' || m.state === 'challenge' || m.state === 'fight');
  if (!males.length) return false;
  if (males.some((m) => m.state === 'challenge' || m.state === 'fight')) return 'fight';
  const redd = w.live('redd')[0];
  const r = w.p.get('spawn.mateRadius');
  if (redd && males.some((m) => m.state === 'court' && Math.hypot(m.pos.x - redd.pos.x, m.pos.z - redd.pos.z) < r)) return true;
  return 'coming';
}

/** Read what the guide needs from the world, through public helpers only. */
export function guideSnapshot(w: World): GuideSnapshot {
  const a = alevinView(w);
  const sp = spawnState(w);
  const body = w.body;
  let alevin: GuideSnapshot['alevin'] = null;
  if (a) {
    const upstream = wrapAngle(a.currentAngle + Math.PI);
    // The sim's own tolerance: tighter in the flood (egg.ts). With the wider one the facing line said "facing
    // upstream" while the flood was working the alevin loose, and it hides the HUD's flow cue that would say turn (review 7).
    const aligned = Math.abs(wrapAngle(body.yaw - upstream)) < w.p.get(a.flood === 'flood' ? 'alevin.floodTolerance' : 'alevin.alignTolerance');
    // Which way to steer (AI first-timer: "turn into the flow" never said which way; in the flood a wrong guess was fatal).
    alevin = { hatched: a.phase === 'alevin', aligned, turning: a.warning, ready: a.ready, flowing: a.flowHere >= FLOWING, pocketSet: a.pocket.phase !== 'none' && a.pocket.phase !== 'forming', side: steerSide(wrapAngle(upstream - body.yaw)) };
  }
  const female = sp ? w.live('female')[0] : undefined;
  const near = 4; // the same "beside her" distance the spawning stage uses
  return {
    fishId: w.fish.id,
    stage: w.stageId,
    role: sp?.role ?? null,
    alevin,
    yolk: w.progress.yolk,
    thrust: body.thrust,
    depth: w.arena.surfaceY - body.pos.y,
    x: body.pos.x,
    fryGrowth: fryGrowth(w),
    fryPhase: ((v) => (v ? (v.phase === 'skip' ? v.next : v.phase) : null))(fryView(w)),
    fryStaying: fryView(w)?.staying ?? 0,
    fryTod: fryView(w)?.tod ?? null,
    fryWarm: !!fryView(w)?.warm && fryView(w)?.tod !== null && fryView(w)?.tod !== undefined,
    onboarded: onboardedBefore(w),
    smoltSection: w.stageId === 'smolt' ? smoltSection(w) : null,
    schoolNear: w.stageId === 'smolt' ? w.live('smolt').filter((s) => dist(s.pos, body.pos) < 6).length : 0,
    salt: ((v) => (v ? { ready: v.ready, done: v.readyDone, over: v.over, birds: w.live('birdShadow').length > 0 } : null))(smoltView(w)),
    channel: ((c) => (c ? { ahead: c.ahead, at: c.at, chosen: c.chosen, x1: c.x1 } : null))(smoltView(w)?.channel ?? null),
    coast: returnLayout(w)?.coast ?? null,
    lake: ((v) => (v ? { entered: v.entered, ready: v.ripe >= 1 } : null))(lakeView(w)),
    practiceX: fallsView(w)?.practiceX ?? null,
    practiceTries: fallsView(w)?.practiceTries ?? 0,
    yaw: body.yaw,
    burst: body.burst,
    spawn: sp ? { dig: sp.dig, spawned: sp.spawned, hiding: sp.owners.includes(0), nearFemale: !!female && dist(female.pos, body.pos) < near, burial: sp.burial, passReady: seasonPassReady(w), male: maleAtRedd(w) } : null,
    flags: guideFlags(w),
  };
}

/** The first fish of each life (World) to have the lake's controls lessons; a sibling after it skips them. */
const FRY_LEARNER = new WeakMap<World, string>();

/** True for a sibling whose life has already had the lake's controls lessons (with an earlier fish). */
export function onboardedBefore(w: World): boolean {
  const first = FRY_LEARNER.get(w);
  return first !== undefined && first !== w.fish.id;
}

/** Note that this fish is having the lake's controls lessons (the first of its life to). */
export function noteFryLessons(w: World): void {
  if (w.stageId === 'fry' && !FRY_LEARNER.has(w)) FRY_LEARNER.set(w, w.fish.id);
}

/** Which optional spawning features are on in this world's params. */
export function guideFlags(w: World): GuideFlags {
  return { reddChoice: w.p.get('spawn.reddChoice.enabled') >= 0.5, seasonPass: w.p.get('spawn.seasonPass.enabled') >= 0.5 };
}

// ---------- On screen ----------

const SKIP_KEY = 'homewater.guideSkipped';

function readSkipped(): string | null {
  try {
    return localStorage.getItem(SKIP_KEY);
  } catch {
    return null;
  }
}

/** The on-screen guide. App feeds it events and frames; it decides what to show. */
export class Guide {
  private state: GuideState = freshGuideState('');
  private el: HTMLElement | null = null;
  private skippedFor: string | null = readSkipped();
  private shownIndex = -1;
  /** The step's words opened in full on a short touch screen, where the box shows its first lines (AI phone playtest). */
  private opened = false;
  /** The step's `attention` value last drawn. */
  private attention = '';

  /** `lifeKey` names this life (lineage and generation), so a skip lasts for the life. */
  isSkipped(lifeKey: string): boolean {
    return this.skippedFor === lifeKey;
  }

  skip(lifeKey: string): void {
    this.skippedFor = lifeKey;
    try {
      localStorage.setItem(SKIP_KEY, lifeKey);
    } catch {
      // Without storage the skip lasts until the page reloads.
    }
    this.hide();
  }

  private stage: StageId | null = null;
  private role: SpawnRole | null = null;
  private flags: GuideFlags = ALL_FEATURES;

  events(w: World, events: readonly SimEvent[]): void {
    this.stage = w.stageId;
    this.flags = guideFlags(w);
    this.role = spawnState(w)?.role ?? null;
    const key = guideKey({ fishId: w.fish.id, stage: w.stageId, role: this.role });
    if (this.state.key !== key) this.state = freshGuideState(key);
    this.state = countGuideEvents(this.state, events);
    // Steps these events pass over are passed over now, not on the next frame, so the captions of this batch are
    // weighed against the step that will show (review 9: in a stray's shorter nest the guide waited on the sculpin's
    // step when the flood's warning came, so "Rising, cloudy water…" showed as a caption and as the next step).
    this.state = passSkipped(this.state, guideSnapshot(w));
  }

  /** True if the step on screen (or, for a non-warning, one still to come) already says what this caption says. */
  covers(id: string, warning: boolean): boolean {
    const snap = this.lastSnap;
    const counts = this.state.counts;
    const gone = snap && snap.stage === this.stage ? (st: GuideStep) => !!st.skipIf?.(snap, counts) : undefined;
    return !!this.stage && guideCovers(this.stage, this.role, this.state.index, id, warning, this.flags, gone);
  }

  /**
   * True if the step on screen right now already says this (its `covers`): a HUD word beside it would repeat it
   * (the flow cue by the yolk ring, vitals.ts). Unlike `covers`, steps still to come don't count.
   */
  says(id: string): boolean {
    if (!this.el || this.el.hidden || !this.stage) return false;
    const step = guideSteps(this.stage, this.role, this.flags)[this.state.index];
    return !!(this.shownWaiting ? step?.waiting : step)?.covers?.includes(id);
  }

  /** True if the step the guide is on (shown or waiting for its moment) covers this caption; later steps don't count. */
  coversNow(id: string): boolean {
    if (!this.stage) return false;
    return !!guideSteps(this.stage, this.role, this.flags)[this.state.index]?.covers?.includes(id);
  }

  /**
   * Called when a step appears on screen (`key`: fish, stage, role and step): Messages reads it aloud with Read
   * captions aloud on (src/app/guideVoice.ts).
   */
  onShow: ((key: string, p: GuidePrompt) => void) | null = null;
  private shownKey = '';
  /** The box shows a step's `waiting` words. */
  private shownWaiting = false;

  /** True while the box shows the step named `key` (a step read aloud that has gone is not read). */
  showing(key: string): boolean {
    return !!this.el && !this.el.hidden && this.shownKey === key;
  }

  /** The world as the guide last read it (for `sayable`). */
  private lastSnap: GuideSnapshot | null = null;

  /** True while the step named `key` shows and is still worth reading aloud (its `sayWhile`). */
  sayable(key: string): boolean {
    if (!this.showing(key) || !this.stage) return false;
    const step = guideSteps(this.stage, this.role, this.flags)[this.state.index];
    return !step?.sayWhile || !this.lastSnap || step.sayWhile(this.lastSnap);
  }

  /** What the step on screen points at, if anything (null while the box is hidden). */
  pointing(): 'food' | 'ledge' | null {
    // Not while the box shows a step's `waiting` words: the ledge is marked only once its step shows near it.
    if (!this.el || this.el.hidden || !this.stage || this.shownWaiting) return null;
    return guideSteps(this.stage, this.role, this.flags)[this.state.index]?.point ?? null;
  }

  /** Call every frame. `active` is false outside a guided life, or when not playing. */
  frame(w: World, dt: number, active: boolean, onSkip: () => void): void {
    if (!active) {
      this.hide();
      return;
    }
    noteFryLessons(w);
    const snap = guideSnapshot(w);
    this.lastSnap = snap;
    this.state = advanceGuide(this.state, snap, dt);
    const prompt = guidePrompt(this.state, snap);
    if (!prompt) {
      this.hide();
      return;
    }
    this.render(prompt, onSkip);
  }

  private render(p: GuidePrompt, onSkip: () => void): void {
    if (!this.el) {
      const hud = document.getElementById('hud');
      if (!hud) return;
      this.el = h('div', { id: 'guide', role: 'status' });
      hud.append(this.el);
    }
    const el = this.el;
    el.hidden = false;
    // A waiting box has a key of its own, so the step it waits for is read aloud when it comes.
    const key = `${this.state.key}:${p.step}${p.waiting ? ':wait' : ''}`;
    this.shownWaiting = !!p.waiting;
    if (key !== this.shownKey) {
      this.shownKey = key;
      this.onShow?.(key, p);
    }
    const sig = `${this.state.key}:${p.step}:${p.count.step}/${p.count.total}:${p.text}:${p.progress ?? ''}:${p.keys.join(',')}`;
    if (el.dataset.sig === sig) return;
    // A new step, or a new moment within one (the lake day's time of day): the box pulses.
    const newStep = this.shownIndex !== p.step;
    const advanced = newStep || (!!p.attention && !!this.attention && p.attention !== this.attention);
    this.shownIndex = p.step;
    this.attention = p.attention ?? '';
    el.dataset.sig = sig;
    el.dataset.step = String(p.step);
    if (newStep) this.opened = false;
    // On a short touch screen the box shows the step's first lines (touch.css), with "more" to read the rest, so the
    // fish and the stick stay clear (AI phone playtest: a six-line step covered the fry and reached the stick).
    const text = h('p', { class: 'guide-text', id: 'guide-text' }, p.text);
    const more = h('button', { class: 'guide-more', id: 'btn-guide-more', 'aria-controls': 'guide-text', onclick: () => this.toggleOpen() });
    const parts: Node[] = [
      h('div', { class: 'guide-head' }, h('span', { class: 'label' }, h('span', { class: 'guide-name' }, 'Field guide · '), h('span', { class: 'guide-count' }, `step ${p.count.step} of ${p.count.total}`)), more, h('button', { class: 'guide-skip', id: 'btn-skip-guide', onclick: onSkip }, keyLabel('guide') ? `Skip guidance (${keyLabel('guide')})` : 'Skip guidance')),
      text,
    ];
    if (p.progress) parts.push(h('p', { class: 'guide-progress' }, p.progress));
    if (p.keys.length) parts.push(controlsPicture(p.keys));
    el.replaceChildren(...parts);
    this.showOpen();
    if (advanced) {
      el.classList.remove('advance');
      void el.offsetWidth;
      el.classList.add('advance');
    }
  }

  hide(): void {
    if (this.el) this.el.hidden = true;
  }

  private toggleOpen(): void {
    this.opened = !this.opened;
    this.showOpen();
  }

  /** Whether the step's words are cut short (only where touch.css clamps them) and the "more" button's state. */
  private showOpen(): void {
    const el = this.el;
    const text = el?.querySelector<HTMLElement>('.guide-text');
    const more = el?.querySelector<HTMLElement>('.guide-more');
    if (!el || !text || !more) return;
    el.classList.toggle('open', this.opened);
    const cut = this.opened || text.scrollHeight > text.clientHeight + 1;
    el.classList.toggle('clamped', cut);
    more.textContent = this.opened ? 'less' : 'more';
    more.setAttribute('aria-expanded', String(this.opened));
  }

  /** The guide box on screen (shares of the window), or null while it is hidden: threat markers keep off it. */
  box(): { x0: number; y0: number; x1: number; y1: number } | null {
    if (!this.el || this.el.hidden || typeof window === 'undefined') return null;
    const r = this.el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    const W = Math.max(1, window.innerWidth);
    const H = Math.max(1, window.innerHeight);
    return { x0: r.left / W, y0: r.top / H, x1: r.right / W, y1: r.bottom / H };
  }
}
