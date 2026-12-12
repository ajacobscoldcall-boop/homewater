/**
 * Review 11 (docs/review11.md): the Wild stray that arrives as an adult (saves schema 10) and review 10's life-end
 * save, read by someone who did not write them. Mostly the save migration tests that were missing: every shape a real
 * version 9 save can have, upgraded and played on; then the stray adult's resumes, records and later generations.
 */
import { describe, expect, it } from 'vitest';
import { recordFinishedLife } from '../../src/app/lifeEnd';
import { buildSave, lifeRecord } from '../../src/app/saving';
import { migrate, SCHEMA_VERSION, type LifeSave, type SaveFile } from '../../src/save/save';
import { challengeSetup } from '../../src/sim/challenges';
import {
  advanceGeneration,
  foundFromStray,
  foundLineage,
  markExtinct,
  offerOffspring,
  recordLife,
  siblingsFor,
  startsAsAdult,
  strayRescue,
  type LifeRecord,
  type Lineage,
} from '../../src/sim/lineage';
import type { Params } from '../../src/sim/params';
import { hallOfRecords, lineageScore, summarize } from '../../src/sim/records';
import { STAGE_IDS, type StageId } from '../../src/sim/types';
import { World } from '../../src/sim/world';
import { layoutLifeMap, mapFromLife, mapFromRecord } from '../../src/ui/lifeMap';
import { params } from './helpers';

const IX = (s: StageId) => STAGE_IDS.indexOf(s);
const RETURN = IX('return');
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** What a version 9 game wrote: no `strayAdult` on lines, no `joined` on records. */
function asV9(save: SaveFile): Record<string, unknown> {
  const strip = (l: Lineage) => {
    const { strayAdult: _a, ...rest } = l;
    return { ...rest, records: l.records.map(({ joined: _j, ...r }) => r) };
  };
  return clone({ ...save, schemaVersion: 9, lineage: strip(save.lineage), archive: save.archive.map(strip) });
}

/** A world for the line as App.startLife builds it (a fresh life, or a resume of a saved one). */
function startLife(p: Params, l: Lineage, resume: LifeSave | null, seed = 11): World {
  const w = new World(p, {
    fish: l.current,
    conditions: l.conditions,
    difficulty: l.difficulty,
    siblings: resume?.siblingsLeft ?? siblingsFor(p, l),
    seed: resume?.seed ?? seed,
    firstLife: resume?.firstLife ?? l.records.length === 0,
    strayAdult: startsAsAdult(l),
  });
  if (resume) {
    w.drainEvents();
    w.nestRetry = resume.deaths.some((d) => d.stage === 'egg');
    w.restore(resume.checkpoint, resume.seaWarmth ?? null);
    w.siblingsLeft = resume.siblingsLeft;
  }
  return w;
}

const save = (l: Lineage, w: World | null, opts: { kids?: LifeRecord['offspring'] | null; archive?: Lineage[]; seed?: number } = {}): SaveFile =>
  buildSave({ lineage: l, world: w, lifeSeed: opts.seed ?? 11, deaths: [], pendingKids: (opts.kids as never) ?? null, archive: opts.archive ?? [], lakeYears: null, now: new Date('2026-12-12T00:00:00Z') })!;

/** A dead fish's record (the whole brood lost at `stage`). */
function lostRecord(l: Lineage, stage: StageId): LifeRecord {
  return {
    fishId: l.current.id, name: l.current.name, sex: l.current.sex, generation: l.current.generation, isJack: null, oceanYears: null, adultSize: null,
    conditions: l.conditions, deaths: [{ name: l.current.name, stage, cause: 'bear' }], spawned: false, result: null, isStray: l.current.isStray,
    lockedJack: false, bv: { ...l.current.bv }, habitat: l.current.habitat, offspring: [], chosenId: null, lakeYears: null, joined: 'egg',
  };
}

function extinctWild(seed = 31): Lineage {
  const p = params('wild');
  const l = foundLineage(p, { preset: 'quick', sex: 'F', name: 'Alder', difficulty: 'wild', seed });
  recordLife(l, lostRecord(l, 'fry'));
  markExtinct(l);
  return l;
}

/** Every checkpoint a life can be saved at: each stage's start, and the mid-stage markers. */
const CHECKPOINTS: [StageId, number][] = [
  ['egg', 0], ['fry', 0], ['fry', 1], ['fry', 2], ['smolt', 0], ['smolt', 1], ['ocean', 0], ['ocean', 2], ['ocean', 3],
  ['return', 0], ['return', 1], ['return', 2], ['return', 3], ['spawn', 0],
];

/** A life in progress, saved at a checkpoint (as a sibling or a reload finds it). */
function lifeAt(p: Params, l: Lineage, stage: StageId, marker: number, seed = 11): World {
  const w = startLife(p, l, null, seed);
  if (IX(stage) > 0 && !w.strayAdult) w.debugJumpTo(IX(stage));
  if (w.strayAdult && IX(stage) > RETURN) {
    w.checkpoint = { stageIndex: IX(stage), marker: 0, progress: { ...w.progress } };
    w.restore(w.checkpoint);
  }
  w.checkpoint = { stageIndex: IX(stage), marker, progress: { ...w.progress } };
  return w;
}

describe('migration 9 -> 10: every shape a real save can have', () => {
  it('a living line with a life in progress at each checkpoint: the life is kept exactly and Continue resumes it there, as an egg-born fish', () => {
    for (const difficulty of ['wild', 'fieldGuide'] as const) {
      const p = params(difficulty);
      for (const [stage, marker] of CHECKPOINTS) {
        const l = foundLineage(p, { preset: 'quick', sex: 'M', name: 'Ash', difficulty, seed: 5 });
        const w = lifeAt(p, l, stage, marker);
        const before = save(l, w);
        expect(before.life, `${stage}/${marker}`).not.toBeNull();
        const s = migrate(asV9(before));
        expect(s.schemaVersion).toBe(SCHEMA_VERSION);
        // Nothing of the life changed: checkpoint, progress, siblings, seed, deaths, lake years, the sea's warmth.
        expect(s.life).toEqual(clone(before.life));
        expect(s.lineage.strayAdult).toBe(false);
        expect({ ...s.lineage, strayAdult: undefined }).toEqual({ ...clone(before.lineage), strayAdult: undefined });
        const back = startLife(p, s.lineage, s.life);
        expect(back.strayAdult).toBe(false);
        expect(back.stageId).toBe(stage);
        expect(back.checkpoint.marker).toBe(marker);
        expect(back.progress).toEqual(clone(before.life!.checkpoint.progress));
        if (stage === 'ocean') expect(back.seaWarmth).toEqual(before.life!.seaWarmth);
      }
    }
  });

  it("a stray-founded line saved by version 9 in its founder's life (it began as an egg) carries on as an egg-born life", () => {
    const p = params('wild');
    const l = foundFromStray(p, extinctWild(), 9, 'Drift');
    expect(l.strayAdult).toBe(true);
    // Under version 9 the founder was an egg: build that life as the old game did.
    const old: Lineage = { ...l, strayAdult: false };
    for (const [stage, marker] of [['egg', 0], ['smolt', 1], ['return', 2]] as [StageId, number][]) {
      const s = migrate(asV9(save(old, lifeAt(p, old, stage, marker))));
      expect(s.lineage.strayAdult).toBe(false);
      expect(startsAsAdult(s.lineage)).toBe(false);
      const back = startLife(p, s.lineage, s.life);
      expect(back.strayAdult).toBe(false);
      expect(back.stageId).toBe(stage);
      expect(lifeRecord(back, [], false).joined).toBe('egg');
    }
  });

  it('an extinct Wild line waiting on the stray offer, with its archive: the archive keeps its order and contents, and the stray now comes in as an adult', () => {
    const p = params('wild');
    const dead = extinctWild();
    const older = [extinctWild(41), extinctWild(42), extinctWild(43)];
    // The extinction screen's save: the line, its archive, and (as App writes it) the dead fish's life.
    const w = lifeAt(p, dead, 'fry', 0);
    w.die('trout');
    const before = save(dead, w, { archive: [dead, ...older] });
    const s = migrate(asV9(before));
    expect(s.lineage.extinct).toBe(true);
    expect(s.archive.map((a) => a.id)).toEqual(before.archive.map((a) => a.id));
    for (const [i, a] of s.archive.entries()) {
      expect(a.strayAdult).toBe(false);
      expect(a.records.every((r) => r.joined === 'egg')).toBe(true);
      expect(a.records.map(({ joined: _j, ...r }) => r)).toEqual(clone(before.archive[i]!.records).map(({ joined: _j, ...r }) => r));
    }
    const next = foundFromStray(p, s.lineage, 77, 'Rill');
    expect(next.strayAdult).toBe(true);
    expect(startLife(p, next, null).stageId).toBe('return');
  });

  it('a Field guide line with the offspring choice pending: the choice, the records and the coming life are unchanged', () => {
    const p = params('fieldGuide');
    const l = foundLineage(p, { preset: 'quick', sex: 'F', name: 'Alder', difficulty: 'fieldGuide', seed: 4 });
    const parent = l.current;
    recordLife(l, { ...lostRecord(l, 'spawn'), spawned: true, deaths: [], result: { eggs: 3000, young: 30, relativeFitness: 1.1, detail: '' } });
    const kids = offerOffspring(p, l, parent);
    const before = buildSave({ lineage: l, world: null, lifeSeed: 1, deaths: [], pendingKids: kids, archive: [], now: new Date(0) })!;
    const s = migrate(asV9(before));
    expect(s.life).toBeNull();
    expect(s.pendingOffspring).toEqual(clone(kids));
    expect(s.lineage.records[0]!.offspring).toEqual(clone(l.records[0]!.offspring));
    expect(s.lineage.records[0]!.joined).toBe('egg');
    advanceGeneration(p, s.lineage, s.pendingOffspring![0]!, 'Fern');
    const w = startLife(p, s.lineage, null);
    expect(w.stageId).toBe('egg');
    expect(w.firstLife).toBe(false);
  });

  it('a changing river keeps its mode and every year of change', () => {
    const p = params('wild');
    const l = foundLineage(p, { preset: 'quick', sex: 'F', name: 'Alder', difficulty: 'wild', seed: 4, riverMode: 'changing' });
    const s = migrate(asV9(save(l, lifeAt(p, l, 'return', 1))));
    expect(s.lineage.riverMode).toBe('changing');
    expect(s.lineage.population).toEqual(clone(l.population));
    expect(s.lineage.conditions).toEqual(clone(l.conditions));
  });

  it('a version 1 file imported today reaches schema 10 with both new fields', () => {
    const l = foundLineage(params(), { preset: 'quick', sex: 'F', name: 'Alder', difficulty: 'fieldGuide', seed: 4 }) as unknown as Record<string, unknown>;
    for (const k of ['ancestor', 'population', 'riverMode', 'strayAdult']) delete l[k];
    const s = migrate(clone({ schemaVersion: 1, savedAt: '', game: 'homewater', lineage: { ...l, records: [] }, life: null, archive: [] }));
    expect(s.schemaVersion).toBe(10);
    expect(s.lineage.strayAdult).toBe(false);
    expect(s.lineage.riverMode).toBe('healthy');
  });

  it('a version 10 save loads unchanged, a second load changes nothing, and a newer one is refused without touching it', () => {
    const p = params('wild');
    const l = foundFromStray(p, extinctWild(), 9, 'Drift');
    const now = save(l, lifeAt(p, l, 'return', 2));
    const once = migrate(clone(now));
    expect(once).toEqual(clone(now));
    expect(migrate(clone(once))).toEqual(once);
    const newer = { ...clone(now), schemaVersion: 11 };
    const copy = clone(newer);
    expect(() => migrate(newer)).toThrow(/newer version/);
    expect(newer).toEqual(copy);
  });

  it('the upgrade leaves the version 9 copy it was given as it was (readSave tries the other copy if one fails)', () => {
    const p = params('wild');
    const l = foundLineage(p, { preset: 'quick', sex: 'F', name: 'Alder', difficulty: 'wild', seed: 4 });
    recordLife(l, lostRecord(l, 'fry'));
    const v9 = asV9(save(l, null));
    const copy = clone(v9);
    migrate(v9);
    expect(v9).toEqual(copy);
  });
});

describe('the stray adult across siblings, reloads and generations', () => {
  const p = params('wild');
  const founded = (seed = 9) => foundFromStray(p, extinctWild(), seed, 'Drift');

  it('resumed at each return checkpoint as a sibling, and after a save and reload, it is the same stray adult in the same place', () => {
    for (const marker of [0, 1, 2, 3]) {
      const l = founded();
      const w = lifeAt(p, l, 'return', marker);
      const kept = clone(w.checkpoint.progress);
      expect(kept.imprint).toBe(p.get('imprint.strayAdult'));
      // A sibling.
      w.die('bear');
      w.continueWithSibling('Eddy');
      expect([w.strayAdult, w.stageId, w.checkpoint.marker]).toEqual([true, 'return', marker]);
      expect(w.progress).toEqual(kept);
      expect(w.fish.isStray).toBe(true);
      // A reload of the sibling's life (the save written at the sibling's card).
      const s = migrate(clone(save(l, w)));
      expect(s.lineage.current.name).toBe('Eddy');
      const back = startLife(p, s.lineage, s.life);
      expect([back.strayAdult, back.stageId, back.checkpoint.marker, back.siblingsLeft]).toEqual([true, 'return', marker, w.siblingsLeft]);
      expect(back.progress).toEqual(kept);
      expect(lifeRecord(back, [], false).joined).toBe('return');
    }
  });

  it('a reload on the grounds keeps the stray adult (its card, record and map say so)', () => {
    const l = founded();
    const w = lifeAt(p, l, 'spawn', 0);
    const back = startLife(p, migrate(clone(save(l, w))).lineage, save(l, w).life);
    expect([back.strayAdult, back.stageId]).toEqual([true, 'spawn']);
    expect(layoutLifeMap(mapFromLife(back, [], null)).strayIn).toBe(true);
  });

  it('a line of stray adult, then egg-born young, over several generations: records, maps, score and records hall', () => {
    const l = founded();
    const founder = startLife(p, l, null);
    expect(founder.stageId).toBe('return');
    founder.spawnResult = { eggs: 3000, young: 30, relativeFitness: 1, detail: '' };
    recordLife(l, lifeRecord(founder, [], true));
    for (let g = 2; g <= 4; g++) {
      const kids = offerOffspring(p, l, l.current);
      advanceGeneration(p, l, kids[0]!, `G${g}`);
      const w = startLife(p, l, null, g);
      expect([w.stageId, w.strayAdult, w.firstLife]).toEqual(['egg', false, false]);
      w.spawnResult = { eggs: 3000, young: 30, relativeFitness: 1, detail: '' };
      recordLife(l, lifeRecord(w, [], true));
    }
    expect(l.records.map((r) => r.joined)).toEqual(['return', 'egg', 'egg', 'egg']);
    expect(l.records.map((r) => layoutLifeMap(mapFromRecord(r)).strayIn)).toEqual([true, false, false, false]);
    expect(lineageScore(p, l).spawns).toBe(4 * p.get('lineage.score.perSpawn'));
    expect(summarize(l).strays).toBe(1);
    expect(hallOfRecords(p, [l]).longestLine?.value).toBe(4);
    // Through a save, as Continue reads it.
    const s = migrate(clone(save(l, null)));
    expect(s.lineage.records.map((r) => r.joined)).toEqual(['return', 'egg', 'egg', 'egg']);
    expect(startsAsAdult(s.lineage)).toBe(false);
  });

  it('a stray adult line that dies out: its record says it came in at the return, and the next stray is an adult again', () => {
    const l = founded();
    const w = startLife(p, l, null);
    w.die('gillnet');
    recordLife(l, lifeRecord(w, [{ name: w.fish.name, stage: 'return', cause: 'gillnet' }], false));
    markExtinct(l);
    const s = migrate(clone(save(l, null, { archive: [l] })));
    expect(s.lineage.records[0]!.joined).toBe('return');
    const next = foundFromStray(p, s.lineage, 3, 'Rill');
    expect([next.strayAdult, next.ancestor?.id]).toEqual([true, l.id]);
  });

  it('Field guide and Running dry never play a stray adult', () => {
    const fg = params('fieldGuide');
    const l = foundLineage(fg, { preset: 'quick', sex: 'F', name: 'Alder', difficulty: 'fieldGuide', seed: 4 });
    recordLife(l, lostRecord(l, 'smolt'));
    strayRescue(fg, l, 'Moss');
    expect(l.strayAdult).toBe(false);
    expect(startLife(fg, l, null).stageId).toBe('egg');
    const dry = new World(p, { ...challengeSetup('dryRun', 'wild', 1), strayAdult: true });
    expect(dry.strayAdult).toBe(false);
  });
});

describe("review 10's life-end save: recorded and saved exactly once", () => {
  /** The parts of App that recordFinishedLife uses, with a save that keeps what it would write. */
  function fakeApp(l: Lineage, w: World) {
    const written: SaveFile[] = [];
    const app = {
      mode: 'playing', ending: false, lineage: l, deaths: [] as LifeRecord['deaths'], params: params(l.difficulty), pendingKids: null as unknown,
      input: { releaseLock: () => undefined }, setHudVisible: () => undefined,
      save: async () => void written.push(clone(buildSave({ lineage: l, world: w, lifeSeed: 1, deaths: app.deaths, pendingKids: app.pendingKids as never, archive: [] })!)),
    };
    return { app, written };
  }

  for (const stray of [false, true]) {
    it(`${stray ? 'a stray adult' : 'an egg-born fish'}: one record, the offspring saved with no life, and a reload opens the choice without recording again`, () => {
      const p = params('wild');
      const l = stray ? foundFromStray(p, extinctWild(), 9, 'Drift') : foundLineage(p, { preset: 'quick', sex: 'F', name: 'Alder', difficulty: 'wild', seed: 4 });
      const w = lifeAt(p, l, 'spawn', 0);
      w.finishLife({ eggs: 3000, young: 30, relativeFitness: 1, detail: '' });
      const { app, written } = fakeApp(l, w);
      const done = recordFinishedLife(app as never, w)!;
      expect(l.records).toHaveLength(1);
      expect(done.rec.joined).toBe(stray ? 'return' : 'egg');
      expect(written).toHaveLength(1);
      const disk = migrate(clone(written[0]!));
      expect(disk.life).toBeNull();
      expect(disk.pendingOffspring?.map((k) => k.id)).toEqual(done.kids.map((k) => k.id));
      expect(disk.lineage.records).toHaveLength(1);
      expect(disk.lineage.records[0]!.offspring.map((o) => o.id)).toEqual(done.kids.map((k) => k.id));
      // Continue after a reload (App.continueSave): pending offspring and a last record open the choice; nothing records.
      expect(disk.life ? null : disk.pendingOffspring).not.toBeNull();
      expect(startsAsAdult(disk.lineage)).toBe(false);
    });
  }
});
