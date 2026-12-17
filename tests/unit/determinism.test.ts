/**
 * Determinism guard for performance work: each stage runs a fixed number of steps
 * with a fixed seed and a scripted intent, and a hash of the whole world state
 * (body, entities, stage scratch, progress, events, rng) must match the value
 * recorded before any optimisation. If a change alters a hash, it changed the
 * simulation: either fix it, or (for an intended gameplay change) re-record with
 * `HW_PRINT_HASHES=1 npx vitest run tests/unit/determinism.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import type { Intent, Sex } from '../../src/sim/types';
import type { World } from '../../src/sim/world';
import { intent, newWorld } from './helpers';

/** A busy but repeatable player: swims, turns, bursts, rises, dives and acts. */
function scripted(i: number): Intent {
  const phase = Math.floor(i / 90) % 6;
  return intent({
    forward: phase === 5 ? 0 : 0.6 + 0.4 * Math.sin(i * 0.013),
    turn: Math.sin(i * 0.021) * (phase === 2 ? 1 : 0.5),
    mouseX: phase === 3 ? Math.cos(i * 0.05) * 4 : 0,
    mouseY: phase === 4 ? Math.sin(i * 0.03) * 3 : 0,
    hold: phase === 5,
    burst: i % 240 < 20,
    rise: phase === 1 && i % 60 < 30,
    dive: phase === 4 && i % 50 < 20,
    action: i % 300 > 200,
    actionPressed: i % 300 === 201 || i % 157 === 0,
    risePressed: i % 120 === 0,
  });
}

function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function snapshot(w: World): string {
  const replacer = (_k: string, v: unknown) => {
    if (v instanceof Set) return { set: [...v] };
    if (v instanceof Map) return { map: [...v.entries()] };
    if (typeof v === 'number' && !Number.isFinite(v)) return String(v);
    return v;
  };
  return JSON.stringify(
    {
      rng: w.rng.state,
      time: w.time,
      stageTime: w.stageTime,
      stage: w.stageId,
      status: w.status,
      death: w.deathCause,
      body: w.body,
      progress: w.progress,
      fish: w.fish,
      entities: w.entities,
      scratch: w.stage,
      events: w.events,
      spawnResult: w.spawnResult,
      checkpoint: w.checkpoint,
    },
    replacer,
  );
}

interface Case {
  name: string;
  stage: number;
  sex: Sex;
  preset?: 'quick' | 'jack';
  difficulty?: 'fieldGuide' | 'wild';
  seed: number;
  firstLife?: boolean;
  /** Params set to 0 before the stage starts (switchable features turned off). */
  off?: string[];
}

const CASES: Case[] = [
  { name: 'egg', stage: 0, sex: 'F', seed: 11 },
  { name: 'fry', stage: 1, sex: 'F', seed: 12 },
  { name: 'smolt', stage: 2, sex: 'M', seed: 13 },
  { name: 'ocean', stage: 3, sex: 'F', seed: 14 },
  { name: 'return', stage: 4, sex: 'M', seed: 15 },
  { name: 'spawn female', stage: 5, sex: 'F', seed: 16 },
  { name: 'spawn male', stage: 5, sex: 'M', seed: 17 },
  { name: 'spawn jack', stage: 5, sex: 'M', preset: 'jack', seed: 18 },
  { name: 'spawn wild', stage: 5, sex: 'M', difficulty: 'wild', seed: 19 },
  // The redd-site choice and the season pass switched off: the grounds must hash exactly as before them.
  { name: 'spawn female, choice and pass off', stage: 5, sex: 'F', seed: 16, off: ['spawn.reddChoice.enabled', 'spawn.seasonPass.enabled'] },
];

const STEPS = 2400;
const CHUNKS = 4;

/** Recorded from the code before the performance work (one hash per quarter of the run). */
const EXPECTED: Record<string, string[]> = {
  // Re-recorded for imprinting (src/sim/imprint.ts, saves schema 4). LifeProgress gained `imprint`, which is part of every
  // snapshot, so every hash moved. Checked when re-recording: with `imprint` (and the stage's `imprintGain` scratch) left out
  // of the snapshot, ocean and all four spawn cases hashed exactly as before, so their simulations are unchanged. Egg and
  // smolt changed only by the imprint they learn and its captions; fry adds the home-water plume (new entities and dice);
  // the return's home scent now depends on imprint and wrong rivers carry their own smell (more dice).
  // Earlier: the egg-stage flood and brood-mates, the smolt run's strike dilution and near-miss grace, return bears fishing
  // only the home branch past the fork, and a jack's charge for a hiding spot rolling once per press.
  // Re-recorded for the egg threats (Track 2.5, eggThreats.ts): the alevin crawls (forward), a low-oxygen pocket, a sculpin
  // and silt join the flood in a queue of events, the yolk lasts longer, and oxygen wears down body.energy. The large stones
  // and the event plan come from a copy of the rng state, so the egg init draws no more numbers and adds no entities:
  // every other case hashed exactly as before.
  // Re-recorded for the instruction audit (docs/instructions.md). Every case moved through swimStep: a burst now dashes on
  // its own without the forward key, and rise or dive swings the pitch back fast when tilted the other way
  // (swim.pitchReverseRate). With swim.ts as before, smolt and ocean hashed exactly as before (their changes were words
  // only); egg moved for the earlier, repeating "working you loose" and "not yet" lines (stage scratch), fry for the
  // first-life weed-edge char that waits for the guide's feeding goal, the return for its repeating lines (returnSay.ts)
  // and river bears that no longer warn across the land and the magnetic track's glows drawn around the fish's own depth
  // (return.trackBand), and the four spawn cases for fish that hold their place when
  // settled, the jack's dart and charge, side-on scoring by the sine of the angle, and the rate-limited hint lines.
  // Re-recorded for the AI first-timer fixes (11 Dec, docs/aiplay/fixes-egg-shell.md): a quiet spell of alevin.eventGap
  // after each event in the nest before the next may begin (s.calm in the stage scratch), and no "Not yet" once every
  // event is over and the yolk is within alevin.tooEarlyQuiet of ready. With both params at 0 (OFF below) every case,
  // the egg included, hashes exactly as before; with them on only the egg case's third quarter moved (the fish dies
  // and its sibling restarts the nest before the fourth).
  // Re-recorded for the third Wild playtest (12 Dec, docs/aiplay/fixes-wild3.md): after each sudden swing of the
  // flood's flow, facing the old way loosens the alevin only gradually over alevin.floodSwingGrace (stage scratch
  // `sinceSwing`). The last quarter moved (the flood comes there); with WILD3_OFF it hashes as before (BEFORE_WILD3).
  egg: ['382b45b3', '31cd5d90', 'b92fb571', '27bd670d'],
  // Earlier: fry.lessonDelay 3 -> 6 s (the teaching char comes later; coordinator, 28 Nov).
  // Re-recorded for the AI playtests' predator fixes (11 Dec): the weed-edge lesson's teaching char no longer sends the
  // fry.trout line (its "swim on away into the dark" doesn't hold for a char that never loses a fry by distance; the
  // lesson's own line says dart into the weeds). Only the events in the snapshot changed: the case plays the lesson
  // throughout (its fish and siblings meet only the teaching char, so fry.troutWarning 1.2 -> 1.6 moved nothing).
  fry: ['eeaed6b4', '9cf23fce', '40b4ab25', '18e3b293'],
  // Re-recorded for the estuary (src/sim/stages/estuary.ts): the run is longer, bank cover stops at the estuary (fewer cover
  // dice at init), the stage scratch gained `salt` (readiness and salinity) and the arena's current and floor change seaward.
  // Only the smolt case starts in this stage; every other case hashed exactly as before.
  // Re-recorded for the choice of channel (smoltChannels.ts, 11 Dec): the river splits round an island before the mouth,
  // so the arena reaches past the right bank, the floor and current change through the split, bank cover stops there
  // (fewer cover dice at init), two char wait in the side channel (new entities, ids shift), birds come more often over
  // the open main channel and the stage scratch gained `channel`. With smolt.channelChoice.enabled 0 it hashes exactly as
  // before (BEFORE_CHANNEL below). The egg case plays Field guide, where a sibling's shorter nest is off: no egg hash moved.
  // Re-recorded for review 8 (docs/review8.md): with the choice on, birds took no school-mate under any bank cover, not
  // only under the side channel's roots (smolt.ts underRoots; the third hash moved), and school-mates were clamped into
  // the player's channel at once, moving 5-6 u in a step through the island (smoltChannels.ts mateZ; the fourth). With
  // the choice off it still hashes exactly as before (BEFORE_CHANNEL below).
  // Earlier: the outlet char waits out smolt.charStartGrace (coordinator, from the fresh-eyes review).
  // Re-recorded for the AI playtests' predator fixes (11 Dec, docs/aiplay/fixes-lake-smolt-predators.md): a bird,
  // merganser or seal waits while another warns and for smolt.warnGap after one began (the river's first bird and
  // merganser had come on the same step), none starts between the split's line and the choice of channel, the split's
  // line waits out a warning, and each warning's line comes again after smolt.sayAgainGap (stage scratch `lastWarnAt`,
  // `said`). The first two quarters are as before (the outlet); with both params at 0 it hashes exactly as before
  // (BEFORE_PREDATOR_FIX below). No other case starts in this stage, and fry.troutWarning 1.2 -> 1.6 moved no hash (the
  // fry case's scripted fry meets no char after its lesson within the run).
  // Re-recorded for the AI first-timer's third playtest (12 Dec, docs/aiplay/fixes-firsttimer3.md): a smolt pushing into a
  // bank that runs at a slant slides along it instead of being put back where it was each step (src/sim/bankSlide.ts,
  // smolt.bankSlide). The scripted fish meets such a bank in the last quarter; with smolt.bankSlide 0 it hashes as before.
  // Re-recorded for the polish after the ninth AI playtests (docs/aiplay/fixes-polish9.md): school-mates may swim as
  // fast as the player goes while it is not bursting (smolt.schoolKeepUp) and their places are led by the player's own
  // way through the water (smolt.schoolLead), so the school moves from the start (every quarter); and once ready for
  // salt the estuary's gulls and seals come less often (estuary.readyCalm). With POLISH9_OFF it hashes exactly as
  // before (BEFORE_POLISH9); no other case moved.
  smolt: ['aa46b408', 'e5bb5532', 'fc7207f3', 'd0cbf09b'],
  // Pacing stream: the season's hunter shows itself once at the edge of sight before it hunts (its hunt waits for the
  // pass) and passing schools of other sockeye cross between encounters (oceanLife.ts). Both draw nothing from World.rng,
  // but they are entities (ids shift, so hunters' personalities change) and the hunt starts later. Only the ocean case
  // starts in this stage; every other case hashed exactly as before (the return case never reaches the lake).
  // Re-recorded for the second Wild playtest (12 Dec, docs/aiplay/fixes-wild2.md): the season's seal shows to one side
  // of the fish's heading (ocean.sealArcMin to ocean.sealArc), where the camera looks, instead of anywhere round it (the
  // same one draw). The first quarter is as before (the coast's summer before its seal); with ocean.sealArc at pi it
  // hashes exactly as before (BEFORE_WILD2).
  ocean: ['11c89b5c', '0cd2c50f', 'e1d833a5', '7b4d6703'],
  // Re-recorded for the lake crossing (returnLake.ts): the return's init now lays out the lake and its bears (more dice), the
  // arena reaches past the river's end and the stage ends across the lake. Only the return moved; every other hash is as before.
  // Re-recorded for the falls rework (falls.ts): the practice ledge in the rapids changes the floor and pushes the fish
  // out of it, the leap starts on one input (burst) with a remembered run-up, wider tolerances, half-price misses, faster
  // rest in the plunge pool, and the lip bear's Field guide grace. Only the return moved; every other hash is as before.
  // Re-recorded for the AI first-timer fixes on the coast (return.ts): the track's glows are lit at fixed places ahead
  // (every return.trackSpacing to return.trackReach, a life of return.trackLife each, four draws a glow instead of three),
  // one gap of every gillnet line is drawn near the track (same number of draws), a fish meeting the mesh at a slant
  // glances off, Field guide's first touch of a line throws it back, and the lost-track line comes as soon as the glows
  // are gone. Only the return moved; every other hash is as before.
  // Re-recorded for the second Wild playtest (12 Dec): "the pull has faded" waits return.lostTrackGrace off the track
  // (stage scratch `offTrackFor`, and the line's events later). With it at 0 it hashes exactly as before (BEFORE_WILD2).
  return: ['4021a9a2', '9fde7882', '4eb8a11b', 'e4f916a6'],
  // Re-recorded for the redd-site choice (spawn/reddChoice.ts: two of the six patches become the marked busy and quiet
  // sites, the others are capped and moved, and the crowd's sites follow) and the season pass (spawn/seasonPass.ts: the
  // buried time and rivals driven off are noted; the scripted player never presses pass). Only the female case moved:
  // both are a female's. With both params off the old hashes come back (the case below).
  // Re-recorded for the second Wild playtest (12 Dec): "too fast" waits spawn.tooFastAfter of E held while moving (stage
  // scratch `fastHeld`), "no gravel" high in the water is its own line (spawn.highAboveBed) and a male beside a redd she
  // is not over brings a line (spawn.overHintAfter, scratch `mateWait`). spawn.overRadius 1.5 -> 2.2, spawn.settleRadius 2.2 -> 5 with
  // spawn.settleDraw, and the mating lines (spawn.matingLines) moved nothing here (the scripted female keeps swimming). Only lines and scratch moved; with WILD2_OFF it hashes exactly
  // as before (BEFORE_WILD2).
  'spawn female': ['f299d3ac', 'eb9554ee', '9a89624b', '5764bcab'],
  // Re-recorded for the fifth AI first-timer round (13 Dec): E held just off a gravel patch's edge says to move in
  // (spawn.needGravel.rim, spawn.rimNear) instead of "no gravel here": the scripted female holds E there from its first quarter, so that
  // line's event moved this case. With spawn.rimNear 0 it hashes as before (BEFORE_FT5 below).
  'spawn female, choice and pass off': ['c09624d7', 'bdc640d0', 'fd2e4801', 'f0522ec0'],
  // Re-recorded for the third Wild playtest (12 Dec): a male whose female spawned with another male while he was away
  // is given another female (largeMale.ts mateLost, spawn.mateRetry.*) instead of dying at once; the scripted male here
  // and in the Wild case below loses his first in the last quarter. With WILD3_OFF both hash as before (BEFORE_WILD3).
  'spawn male': ['fd784ef5', '1ff13861', '03bb63e0', '9104e57c'],
  'spawn jack': ['b8bb7282', 'cb68a57a', 'b83222f4', '88a7b9a6'],
  // Re-recorded for the owner's decision of 13 Dec (docs/owner13.md): the spawning grounds bear warns 2.0 s on Wild
  // (difficulty.wild spawn.bearWarning 1.25; it was 1.6 s). This Wild case meets the bear's warning from its first
  // quarter, so every quarter moved; nothing else in the sim changed. With spawn.bearWarning set back to 1.6 s on Wild
  // it hashes exactly as before (OWNER13_OFF, BEFORE_OWNER13).
  'spawn wild': ['00621d0d', '9b68570b', 'a01306fb', 'f3cb3d63'],
};

/** The Wild grounds bear's warning before the owner's decision of 13 Dec: 1.6 s (spawn.bearWarning, no Wild multiplier). */
const OWNER13_OFF = { 'spawn.bearWarning': 1.6 };
const BEFORE_OWNER13: Record<string, string[]> = { 'spawn wild': ['edbb3179', 'c02b5bc3', 'fe844a59', 'a448b01f'] };
/** The older switched-off checks were recorded with the Wild grounds bear at 1.6 s: put it back for Wild cases only. */
const owner13Off = (c: Case): Record<string, number> => (c.difficulty === 'wild' ? OWNER13_OFF : {});

/**
 * The hashes before the choice of channel on the smolt run and the Wild sibling's shorter nest (11 Dec). Both are
 * switchable off by a param; with them off the simulation must be exactly as it was.
 */
/** A Wild first life whose fish dies in the nest at 39 s (sculpin): recorded from the code before the shorter nest. */
const WILD_EGG_OFF = ['81c9f706', 'e249b46b', '0c4c280b', '13c25e4e'];
/** The same with the shorter nest on: the sibling's nest plans the later-life queue, so the last quarter moves. */
const WILD_EGG_ON = ['81c9f706', 'e249b46b', '0c4c280b', 'da33c2b8'];
const BEFORE_CHANNEL: Record<string, string[]> = {
  smolt: ['828abd7e', '3bace74b', 'f13e5d7b', '7b7d3d86'],
  // The egg before the AI first-timer fixes (alevin.eventGap and alevin.tooEarlyQuiet at 0).
  egg: ['382b45b3', '31cd5d90', '84dee946', '5f0fd2c5'],
};
/**
 * The second Wild playtest's rule changes (12 Dec, docs/aiplay/fixes-wild2.md), switched back to how they were: the sea's
 * seal anywhere round the fish, the lost-track line at once, a female over her redd within 1.5 u, "too fast" at once,
 * no "get back over your redd" line, no "go down to the bed" line, and spring's stay in the weeds at once. With these
 * every case hashes as before them (BEFORE_WILD2 below; the others as EXPECTED).
 */
/** The third Wild playtest's switches (WILD3_OFF below), needed here for OFF. */
const WILD3_OFF_EARLY = { 'alevin.floodSwingGrace': 0, 'spawn.mateRetry.count': 0, 'return.bearWarningMax': 0 };
const WILD2_OFF = { 'ocean.sealArc': Math.PI, 'return.lostTrackGrace': 0, 'spawn.overRadius': 1.5, 'spawn.settleRadius': 2.2, 'spawn.settleDraw': 0, 'spawn.matingLines': 0, 'spawn.tooFastAfter': 0, 'spawn.overHintAfter': 0, 'spawn.highAboveBed': 1e9, 'fry.stayStill': 1e9, 'fry.stayConfirm': 0 };
const BEFORE_WILD2: Record<string, string[]> = {
  ocean: ['11c89b5c', '357eea40', 'e1d833a5', '7b4d6703'],
  return: ['f9b93163', '5b49cc85', 'a2c6db7d', '3d0da882'],
  'spawn female': ['20086b4b', '3bdace35', '5bae043e', 'e56384d3'],
  'spawn female, choice and pass off': ['1ac0931c', '43fd5069', 'af1bb514', 'bfaa10cd'],
};
// The AI first-timer fixes' quiet spell between egg events and near-ready "Not yet" (11 Dec) are switched off here too.
// So are the AI playtests' one-warning-at-a-time and repeated warning lines on the smolt run (smolt.warnGap, smolt.sayAgainGap).
const OFF = { ...WILD2_OFF, ...WILD3_OFF_EARLY, 'smolt.bankSlide': 0, 'smolt.channelChoice.enabled': 0, 'alevin.siblingShortNest.fieldGuide': 0, 'alevin.siblingShortNest.wild': 0, 'alevin.eventGap': 0, 'alevin.tooEarlyQuiet': 0, 'smolt.warnGap': 0, 'smolt.sayAgainGap': 0 };
/**
 * The third Wild playtest's rule changes (12 Dec, docs/aiplay/fixes-wild3.md), switched off: no grace after the flood's
 * swings, no second female for a male whose female spawned with another, and river bears' warnings not lengthened for
 * a fish far from safety. With these every case hashes as EXPECTED did before them (BEFORE_WILD3).
 */
const WILD3_OFF = { ...WILD3_OFF_EARLY, 'spawn.rimNear': 0 };
/** The fifth AI first-timer round's line just off a gravel patch (spawn.rimNear), switched off: the case hashes as before. */
const BEFORE_FT5: Record<string, string[]> = { 'spawn female, choice and pass off': ['48c8f611', '05657f42', '4dfe09cb', '4182bdca'] };
/** The cases the third Wild playtest's changes moved, as they hashed before them. */
const BEFORE_WILD3: Record<string, string[]> = {
  egg: ['382b45b3', '31cd5d90', 'b92fb571', '5f0fd2c5'],
  'spawn male': ['fd784ef5', '1ff13861', '03bb63e0', '4916c095'],
  'spawn wild': ['edbb3179', 'c02b5bc3', 'fe844a59', '51d6c967'],
};
/** The smolt run before the AI playtests' predator fixes (11 Dec): with smolt.warnGap and smolt.sayAgainGap at 0 it hashes as this. */
const BEFORE_PREDATOR_FIX = ['d5b015bc', 'a16e415d', 'a79dc74d', '92a54f75'];

/**
 * Round 9's polish switched off (docs/aiplay/fixes-polish9.md): the smolt run as it hashed before it. Every "switched
 * off" check below compares with hashes recorded before round 9, so they take it too (hashCase adds it when given any
 * switches).
 */
const POLISH9_OFF = { 'smolt.schoolKeepUp': 0, 'smolt.schoolLead': 0, 'estuary.readyCalm': 1 };
const BEFORE_POLISH9: Record<string, string[]> = { smolt: ['d5b015bc', 'a16e415d', '2ff3d3ae', '39db18bc'] };
/** Every case as it hashed before round 9 (the fallback of the switched-off checks, which run with POLISH9_OFF). */
const PRE9: Record<string, string[]> = { ...EXPECTED, ...BEFORE_POLISH9 };

function hashCase(c: Case, extra: Record<string, number> = {}): { hashes: string[]; w: World } {
  const set = { ...(Object.keys(extra).length ? POLISH9_OFF : {}), ...extra, ...Object.fromEntries((c.off ?? []).map((id) => [id, 0])) };
  const { w } = newWorld({ seed: c.seed, sex: c.sex, preset: c.preset, difficulty: c.difficulty, startStage: c.stage, set, firstLife: c.firstLife });
  const hashes: string[] = [];
  let i = 0;
  for (let k = 0; k < CHUNKS; k++) {
    for (let j = 0; j < STEPS / CHUNKS; j++, i++) {
      if (w.status === 'dead' && w.canContinueWithSibling()) w.continueWithSibling(`Sib${i}`);
      if (w.status === 'playing') w.step(scripted(i));
    }
    hashes.push(fnv1a(snapshot(w)));
  }
  return { hashes, w };
}

describe('simulation determinism', () => {
  for (const c of CASES) {
    it(`${c.name}: ${STEPS} scripted steps hash the same`, () => {
      const { hashes, w } = hashCase(c);
      if (process.env.HW_PRINT_HASHES) {
        console.log(`  '${c.name}': ${JSON.stringify(hashes)}, // ${w.status} in ${w.stageId} at ${w.stageTime.toFixed(1)} s, ${w.siblingsLeft} siblings left`);
        return;
      }
      expect(hashes).toEqual(EXPECTED[c.name]);
    });
  }

  it('with the choice of channel and the Wild sibling\'s shorter nest switched off, every case hashes as before them', () => {
    for (const c of CASES) {
      const { hashes } = hashCase(c, { ...OFF, ...owner13Off(c) });
      expect(hashes, c.name).toEqual(BEFORE_CHANNEL[c.name] ?? BEFORE_WILD2[c.name] ?? BEFORE_WILD3[c.name] ?? PRE9[c.name]);
    }
  });

  it('with the second Wild playtest\'s rule changes switched back, every case hashes as before them', () => {
    for (const c of CASES) {
      const { hashes } = hashCase(c, { ...WILD2_OFF, ...WILD3_OFF, ...owner13Off(c) });
      expect(hashes, c.name).toEqual(BEFORE_WILD2[c.name] ?? BEFORE_WILD3[c.name] ?? PRE9[c.name]);
    }
  });

  it('with the third Wild playtest\'s rule changes switched off, every case hashes as before them', () => {
    for (const c of CASES) {
      const { hashes } = hashCase(c, { ...WILD3_OFF, ...owner13Off(c) });
      expect(hashes, c.name).toEqual(BEFORE_WILD3[c.name] ?? BEFORE_FT5[c.name] ?? PRE9[c.name]);
    }
  });

  // The sixth Wild playtest's river rules (docs/aiplay/fixes-wild6.md) moved no hash: the cases never meet a bear's warning
  // in reach, a resumed return, the plunge pool's rest or a faint scent at the fork. Switched off they hash the same.
  it('with the sixth Wild playtest\'s river rules switched off, every case hashes as with them on', () => {
    const WILD6_OFF = { 'return.escapePath': 0, 'return.bearReact': 0.9, 'return.bearWarningMax': 2.6, 'return.goMarkClear': 0, 'return.goBack': 10, 'return.poolRestHold': 0, 'return.siblingSameHome': 0, 'return.forkMisbranchScale': 1, 'return.forkClearReach': 0 };
    for (const c of CASES) expect(hashCase(c, { ...WILD6_OFF, ...owner13Off(c) }).hashes, c.name).toEqual(BEFORE_OWNER13[c.name] ?? PRE9[c.name]);
  });

  // The river rules after the AI playtests of round 8 (docs/aiplay/fixes-river8.md: a warning lengthened once when the
  // swipe comes to reach the fish late, quiet practice-ledge hops, every lure's line) moved no hash: the return case
  // never meets a bear's warning, the ledge or a lure's swing within reach. Switched off they hash the same, and they
  // write nothing to the stage scratch (bearWarn, luresSaid).
  it('with the eighth AI playtests\' river rules switched off, every case hashes as with them on', () => {
    const RIVER8_OFF = { 'return.bearLateReach': 0, 'return.practiceHints': 1, 'return.lureEachSay': 0 };
    for (const c of CASES) expect(hashCase(c, { ...RIVER8_OFF, ...owner13Off(c) }).hashes, c.name).toEqual(BEFORE_OWNER13[c.name] ?? PRE9[c.name]);
    for (const c of CASES) expect(hashCase(c, RIVER8_OFF).hashes, c.name).toEqual(PRE9[c.name]);
  });

  it('with the Wild grounds bear\'s warning back at 1.6 s (before the owner\'s decision of 13 Dec), every case hashes as before it', () => {
    for (const c of CASES) expect(hashCase(c, { ...POLISH9_OFF, ...owner13Off(c) }).hashes, c.name).toEqual(BEFORE_OWNER13[c.name] ?? PRE9[c.name]);
  });

  it('with smolt.warnGap and smolt.sayAgainGap at 0 the smolt run hashes as before the AI playtests\' predator fixes', () => {
    const c = CASES.find((k) => k.name === 'smolt')!;
    expect(hashCase(c, { 'smolt.warnGap': 0, 'smolt.sayAgainGap': 0, 'smolt.bankSlide': 0 }).hashes).toEqual(BEFORE_PREDATOR_FIX);
  });

  it('with smolt.bankSlide at 0 the smolt run hashes as before the bank slide (AI first-timer, round three)', () => {
    const c = CASES.find((k) => k.name === 'smolt')!;
    expect(hashCase(c, { 'smolt.bankSlide': 0 }).hashes).toEqual(['d5b015bc', 'a16e415d', '2ff3d3ae', '1ddaf56b']);
  });

  it('with round 9\'s polish switched off (school keeping up, a calmer estuary once ready), every case hashes as before it', () => {
    for (const c of CASES) expect(hashCase(c, POLISH9_OFF).hashes, c.name).toEqual(BEFORE_POLISH9[c.name] ?? PRE9[c.name]);
  });

  it('a Wild egg case with a sibling restarting the nest hashes as before with the shorter nest switched off', () => {
    // The egg case above plays Field guide, where the shorter nest is off: this one dies on Wild and restarts the nest.
    const wildEgg: Case = { name: 'egg wild', stage: 0, sex: 'F', difficulty: 'wild', seed: 23, firstLife: true };
    const off = hashCase(wildEgg, OFF).hashes;
    const on = hashCase(wildEgg).hashes;
    if (process.env.HW_PRINT_HASHES) console.log(`  wild egg off: ${JSON.stringify(off)} on: ${JSON.stringify(on)}`);
    expect(off).toEqual(WILD_EGG_OFF);
    // On, the sibling plays the shorter nest: the hashes part once it restarts.
    expect(on).toEqual(WILD_EGG_ON);
  });
});
