/**
 * Review finding: a sibling or a reload in the ocean re-rolled the warmth of the years at sea, so a warm year could
 * turn typical (and its caption change) under the player. The warmth rolled when the life first reached the sea is
 * now kept on the World for siblings (`World.seaWarmth`) and in the save with the life (saves schema 9).
 */
import { describe, expect, it } from 'vitest';
import { buildSave } from '../../src/app/saving';
import { migrate, SCHEMA_VERSION } from '../../src/save/save';
import { oceanView } from '../../src/sim/stages/ocean';
import { AFTER_REVEAL, fullPlan } from '../../src/sim/stages/oceanRoute';
import { STAGE_IDS } from '../../src/sim/types';
import { World } from '../../src/sim/world';
import { foundLineage } from '../../src/sim/lineage';
import { intent, newWorld, params } from './helpers';

const OI = STAGE_IDS.indexOf('ocean' as never);
const YEARS = 3;
const warmthOf = (w: World) => [...(w.stage as unknown as { warmth: string[] }).warmth];

/** Every checkpoint a 3-year fish sets at sea: the stage start, the first winter, and each later spring. */
function oceanMarkers(): number[] {
  const plan = fullPlan(YEARS, false);
  const out = [0];
  plan.forEach((pl, i) => {
    if (i === AFTER_REVEAL || (i > AFTER_REVEAL && pl.season === 'spring' && pl.encounter !== 'home')) out.push(i);
  });
  return out;
}

/** A fish at sea whose route is decided, with its checkpoint at `marker`. */
function atSea(seed: number, marker: number) {
  const made = newWorld({ seed, sex: 'F' });
  const { w } = made;
  w.debugJumpTo(OI);
  const rolled = warmthOf(w);
  w.progress = { ...w.progress, isJack: false, oceanYears: YEARS, adultSize: 1, growthPerf: 0.5 };
  w.checkpoint = { stageIndex: OI, marker, progress: { ...w.progress } };
  return { ...made, rolled };
}

describe('ocean warmth across a resume', () => {
  it('covers each ocean checkpoint', () => {
    expect(oceanMarkers()).toEqual([0, 2, 3, 7]);
  });

  it('a fresh arrival at sea keeps what it rolled on the world', () => {
    const { w } = newWorld({ seed: 5, sex: 'F' });
    expect(w.seaWarmth).toBeNull();
    w.debugJumpTo(OI);
    expect(w.seaWarmth).toEqual(warmthOf(w));
    expect(w.seaWarmth).toHaveLength(4);
  });

  it('a sibling resumed at each ocean checkpoint keeps every sea year\'s warmth', () => {
    for (const marker of oceanMarkers()) {
      for (let seed = 1; seed <= 25; seed++) {
        const { w, rolled } = atSea(seed, marker);
        w.die('orca');
        w.continueWithSibling('Sib');
        expect(w.stageId).toBe('ocean');
        expect(warmthOf(w)).toEqual(rolled);
        expect(w.seaWarmth).toEqual(rolled);
        const v = oceanView(w);
        const year = fullPlan(marker > 0 ? YEARS : null, false)[marker]!.year;
        expect(v?.warmth).toBe(rolled[year - 1]);
      }
    }
  });

  it('without the kept warmth a sibling would roll again (the bug the test guards)', () => {
    let changed = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const { w, rolled } = atSea(seed, 3);
      w.seaWarmth = null;
      w.die('orca');
      w.continueWithSibling('Sib');
      if (JSON.stringify(warmthOf(w)) !== JSON.stringify(rolled)) changed++;
    }
    expect(changed).toBeGreaterThan(0);
  });

  it('a sibling draws as many random numbers as before (the kept years replace the roll, not the draws)', () => {
    const a = atSea(9, 3);
    const b = atSea(9, 3);
    b.w.seaWarmth = null;
    for (const { w } of [a, b]) {
      w.die('orca');
      w.continueWithSibling('Sib');
    }
    expect(a.w.rng.state).toBe(b.w.rng.state);
  });

  it('a save written at each ocean checkpoint, then loaded, keeps every sea year\'s warmth', () => {
    for (const marker of oceanMarkers()) {
      for (let seed = 1; seed <= 25; seed++) {
        const { w, lineage, rolled, p } = atSea(seed, marker);
        const file = buildSave({ lineage, world: w, lifeSeed: seed, deaths: [], pendingKids: null, archive: [] });
        expect(file?.life?.seaWarmth).toEqual(rolled);
        const save = migrate(JSON.parse(JSON.stringify(file)));
        const life = save.life!;
        // As App.startLife does on Continue.
        const again = new World(p, { fish: save.lineage.current, conditions: w.conditions, difficulty: 'fieldGuide', siblings: life.siblingsLeft, seed: life.seed, firstLife: life.firstLife });
        again.drainEvents();
        again.restore(life.checkpoint, life.seaWarmth ?? null);
        expect(again.stageId).toBe('ocean');
        expect(warmthOf(again)).toEqual(rolled);
        // A sibling after the reload keeps them too.
        again.die('shark');
        again.continueWithSibling('Sib');
        expect(warmthOf(again)).toEqual(rolled);
      }
    }
  });

  it('a save made before the life reached the sea keeps none, and the sea rolls fresh', () => {
    const { w, lineage } = newWorld({ seed: 3, sex: 'F' });
    const file = buildSave({ lineage, world: w, lifeSeed: 3, deaths: [], pendingKids: null, archive: [] });
    expect(file?.life?.seaWarmth).toBeNull();
  });

  it('a played fish reaching the first winter, then a sibling and a reload, keep the years', () => {
    let checked = 0;
    for (let seed = 1; seed <= 12 && checked < 2; seed++) {
      const { w, lineage, p } = newWorld({ seed, sex: 'F' });
      w.debugJumpTo(OI);
      const rolled = warmthOf(w);
      for (let i = 0; i < 60 * 200 && w.status === 'playing' && w.checkpoint.marker < AFTER_REVEAL; i++) w.step(intent());
      if (w.status !== 'playing' || w.checkpoint.marker !== AFTER_REVEAL) continue;
      checked++;
      const file = migrate(JSON.parse(JSON.stringify(buildSave({ lineage, world: w, lifeSeed: seed, deaths: [], pendingKids: null, archive: [] }))));
      w.die('orca');
      w.continueWithSibling('Sib');
      expect(warmthOf(w)).toEqual(rolled);
      const again = new World(p, { fish: file.lineage.current, conditions: w.conditions, difficulty: 'fieldGuide', siblings: 3, seed, firstLife: false });
      again.restore(file.life!.checkpoint, file.life!.seaWarmth ?? null);
      expect(warmthOf(again)).toEqual(rolled);
    }
    expect(checked).toBeGreaterThan(0);
  }, 60000);
});

describe('save migration 8 -> 9', () => {
  const lineage = () => foundLineage(params(), { preset: 'quick', sex: 'F', name: 'Alder', difficulty: 'fieldGuide', seed: 4 });

  it('a life saved before then does not know its sea years (null): a reload at sea rolls them as before', () => {
    const l = lineage();
    const v8 = { schemaVersion: 8, savedAt: '', game: 'homewater', lineage: l, life: { checkpoint: { stageIndex: OI, marker: 3, progress: { isJack: false, oceanYears: 2, adultSize: 1 } }, siblingsLeft: 2, firstLife: false, seed: 1, deaths: [], lakeYears: 1 }, pendingOffspring: null, archive: [] };
    const s = migrate(JSON.parse(JSON.stringify(v8)));
    expect(s.schemaVersion).toBe(SCHEMA_VERSION);
    expect(s.schemaVersion).toBeGreaterThanOrEqual(9);
    expect(s.life?.seaWarmth).toBeNull();
    expect(s.life?.lakeYears).toBe(1);
    expect(s.life?.checkpoint).toEqual(v8.life.checkpoint);
  });

  it('a save with no life in progress is unchanged', () => {
    const v8 = { schemaVersion: 8, savedAt: '', game: 'homewater', lineage: lineage(), life: null, pendingOffspring: null, archive: [] };
    const s = migrate(JSON.parse(JSON.stringify(v8)));
    expect(s.life).toBeNull();
  });

  it('a restore with unknown or damaged sea years rolls them as a resume always did', () => {
    const ref = atSea(7, 3);
    const roll = (kept: unknown) => {
      const { w } = newWorld({ seed: 7, sex: 'F' });
      w.restore({ stageIndex: OI, marker: 3, progress: { ...ref.w.progress } }, kept as never);
      return warmthOf(w);
    };
    const unknown = roll(null);
    expect(roll(['warm'])).toEqual(unknown);
    expect(roll(['hot', 'cool', 'cool', 'cool'])).toEqual(unknown);
    expect(roll(['warm', 'warm', 'warm', 'warm'])).toEqual(['warm', 'warm', 'warm', 'warm']);
  });
});
