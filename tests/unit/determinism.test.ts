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
  egg: ['382b45b3', '31cd5d90', '84dee946', '5f0fd2c5'],
  fry: ['3a4dabb9', '82168055', 'fe95dc0d', 'c7478623'], // fry.lessonDelay 3 -> 6 s (the teaching char comes later; coordinator, 28 Nov)
  // Re-recorded for the estuary (src/sim/stages/estuary.ts): the run is longer, bank cover stops at the estuary (fewer cover
  // dice at init), the stage scratch gained `salt` (readiness and salinity) and the arena's current and floor change seaward.
  // Only the smolt case starts in this stage; every other case hashed exactly as before.
  smolt: ['828abd7e', '3bace74b', 'f13e5d7b', '7b7d3d86'], // the outlet char waits out smolt.charStartGrace (coordinator, from the fresh-eyes review)
  // Pacing stream: the season's hunter shows itself once at the edge of sight before it hunts (its hunt waits for the
  // pass) and passing schools of other sockeye cross between encounters (oceanLife.ts). Both draw nothing from World.rng,
  // but they are entities (ids shift, so hunters' personalities change) and the hunt starts later. Only the ocean case
  // starts in this stage; every other case hashed exactly as before (the return case never reaches the lake).
  ocean: ['11c89b5c', '357eea40', 'e1d833a5', '7b4d6703'],
  // Re-recorded for the lake crossing (returnLake.ts): the return's init now lays out the lake and its bears (more dice), the
  // arena reaches past the river's end and the stage ends across the lake. Only the return moved; every other hash is as before.
  // Re-recorded for the falls rework (falls.ts): the practice ledge in the rapids changes the floor and pushes the fish
  // out of it, the leap starts on one input (burst) with a remembered run-up, wider tolerances, half-price misses, faster
  // rest in the plunge pool, and the lip bear's Field guide grace. Only the return moved; every other hash is as before.
  return: ['18c9f82c', 'fc0daa7e', '38085106', 'fc80d59c'], // the return starts facing along the magnetic track (coordinator, after the title merge)
  'spawn female': ['1ac0931c', '43fd5069', 'af1bb514', 'bfaa10cd'],
  'spawn male': ['fd784ef5', '1ff13861', '03bb63e0', '4916c095'],
  'spawn jack': ['b8bb7282', 'cb68a57a', 'b83222f4', '88a7b9a6'],
  'spawn wild': ['edbb3179', 'c02b5bc3', 'fe844a59', '51d6c967'],
};

describe('simulation determinism', () => {
  for (const c of CASES) {
    it(`${c.name}: ${STEPS} scripted steps hash the same`, () => {
      const { w } = newWorld({ seed: c.seed, sex: c.sex, preset: c.preset, difficulty: c.difficulty, startStage: c.stage });
      const hashes: string[] = [];
      let i = 0;
      for (let k = 0; k < CHUNKS; k++) {
        for (let j = 0; j < STEPS / CHUNKS; j++, i++) {
          if (w.status === 'dead' && w.canContinueWithSibling()) w.continueWithSibling(`Sib${i}`);
          if (w.status === 'playing') w.step(scripted(i));
        }
        hashes.push(fnv1a(snapshot(w)));
      }
      if (process.env.HW_PRINT_HASHES) {
        console.log(`  '${c.name}': ${JSON.stringify(hashes)}, // ${w.status} in ${w.stageId} at ${w.stageTime.toFixed(1)} s, ${w.siblingsLeft} siblings left`);
        return;
      }
      expect(hashes).toEqual(EXPECTED[c.name]);
    });
  }
});
