/**
 * Option (f) of docs/balance/wild-restart-options.md (owner decision 12 Dec): after a Wild line dies out, the stray
 * that founds a new line in the same river arrives as an adult, in from the sea, and its life starts at the return.
 * Founding, the life it plays, its record, the save migration and its route map.
 */
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import { captionTier } from '../../src/app/captionConfig';
import { CaptionQueue } from '../../src/app/captionQueue';
import { lifeRecord } from '../../src/app/saving';
import { migrate, SCHEMA_VERSION } from '../../src/save/save';
import { scentClarity, worldClarity } from '../../src/sim/imprint';
import { advanceGeneration, foundFromStray, foundLineage, markExtinct, offerOffspring, recordLife, siblingsFor, startsAsAdult, strayArrivesAdult, type Lineage } from '../../src/sim/lineage';
import { returnLayout } from '../../src/sim/stages/return';
import { STAGE_IDS } from '../../src/sim/types';
import { World } from '../../src/sim/world';
import { layoutLifeMap, mapFromLife, mapFromRecord, STRAY_IN } from '../../src/ui/lifeMap';
import { treeNote } from '../../src/ui/lineageView';
import { stageCardLine } from '../../src/ui/text';
import { playLife } from '../../scripts/balance/play';
import { breathe, intent, params } from './helpers';

const RETURN = STAGE_IDS.indexOf('return');

function extinctLine(difficulty: 'wild' | 'fieldGuide' = 'wild', seed = 31): Lineage {
  const p = params(difficulty);
  const l = foundLineage(p, { preset: 'quick', sex: 'F', name: 'Alder', difficulty, seed });
  recordLife(l, {
    fishId: l.current.id, name: 'Alder', sex: 'F', generation: 1, isJack: null, oceanYears: null, adultSize: null, conditions: l.conditions,
    deaths: [{ name: 'Alder', stage: 'fry', cause: 'trout' }], spawned: false, result: null, isStray: false, lockedJack: false,
    bv: { ...l.current.bv }, habitat: l.current.habitat, offspring: [], chosenId: null, lakeYears: null, joined: 'egg',
  });
  markExtinct(l);
  return l;
}

function strayWorld(seed = 7): { l: Lineage; w: World } {
  const p = params('wild');
  const l = foundFromStray(p, extinctLine(), seed, 'Drift');
  const w = new World(p, { fish: l.current, conditions: l.conditions, difficulty: 'wild', siblings: siblingsFor(p, l), seed, firstLife: true, strayAdult: startsAsAdult(l) });
  return { l, w };
}

describe('a Wild stray founds a line as an adult', () => {
  it('a stray founding a line on Wild arrives as an adult; founded lines and Field guide never do', () => {
    const p = params('wild');
    expect(strayArrivesAdult(p, 'wild')).toBe(true);
    expect(strayArrivesAdult(p, 'fieldGuide')).toBe(false);
    const l = foundFromStray(p, extinctLine(), 5, 'Drift');
    expect(l.strayAdult).toBe(true);
    expect(startsAsAdult(l)).toBe(true);
    expect(l.current.isStray).toBe(true);
    expect(l.ancestor?.name).toBe('Alder');
    expect(foundLineage(p, { preset: 'quick', sex: 'M', name: 'Ash', difficulty: 'wild', seed: 2 }).strayAdult).toBe(false);
    expect(foundFromStray(params(), extinctLine('fieldGuide'), 5, 'Drift').strayAdult).toBe(false);
    // Switched off, the stray's line starts as an egg as before.
    const off = params('wild');
    off.set('lineage.strayAdult.wild', 0);
    expect(foundFromStray(off, extinctLine(), 5, 'Drift').strayAdult).toBe(false);
  });

  it('its life starts at the return, nearing the coast, with its sea years, role and size decided as for any fish', () => {
    const { w } = strayWorld();
    expect(w.strayAdult).toBe(true);
    expect(w.stageId).toBe('return');
    expect(w.checkpoint).toMatchObject({ stageIndex: RETURN, marker: 0 });
    expect(w.progress.oceanYears).not.toBeNull();
    expect(w.progress.isJack).not.toBeNull();
    expect(w.progress.adultSize).toBeGreaterThan(0.5);
    expect(w.progress.fat).toBe(1);
    const L = returnLayout(w)!;
    expect(w.body.pos.x).toBeLessThan(L.coast);
    const keys = w.drainEvents().map((e) => e.key);
    expect(keys).toContain('return.introStray');
    expect(keys).not.toContain('return.intro');
    // Said before the track's line the return's start emits, so it is on screen first.
    expect(keys.indexOf('return.introStray')).toBeLessThan(keys.indexOf('return.track'));
    expect(w.siblingsLeft).toBe(params('wild').get('lineage.siblings.wild'));
  });

  it("knows this river's smell only faintly: harder to follow than an average fish's, never gone", () => {
    const p = params('wild');
    const { w } = strayWorld();
    expect(w.progress.imprint).toBe(p.get('imprint.strayAdult'));
    const c = worldClarity(w);
    expect(c).toBeLessThan(scentClarity(p, p.get('imprint.default'), w.fish.z));
    expect(c).toBeGreaterThanOrEqual(p.get('imprint.clarityMin'));
    // Near the coast its scent line says it is a stray, not that it learned home poorly.
    const L = returnLayout(w)!;
    w.body.pos.x = L.coast - 10;
    w.drainEvents();
    for (let i = 0; i < 30; i++) w.step(intent());
    const keys = w.drainEvents().map((e) => e.key);
    expect(keys).toContain('return.scent.stray');
    expect(keys.some((k) => k === 'return.scent.weak' || k === 'return.scent.fair' || k === 'return.scent.strong')).toBe(false);
  });

  it("its opening line is seen before the track's line that comes with it (it had gone to the journal unseen)", () => {
    const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;
    const item = (id: string, at: number) => ({ id, vars: {}, tier: captionTier(id), text: CAPTIONS[id] ?? id, at });
    const q = new CaptionQueue();
    q.push(item('return.introStray', 0), 0);
    q.tick(0);
    q.push(item('return.track', 0.5), 0.5);
    q.tick(0.6);
    expect(q.current?.id).toBe('return.introStray');
  });

  it('a sibling carries on at the return as a stray adult too', () => {
    const { w } = strayWorld();
    w.die('gillnet');
    w.continueWithSibling('Eddy');
    expect(w.stageId).toBe('return');
    expect(w.strayAdult).toBe(true);
    expect(w.progress.oceanYears).not.toBeNull();
  });

  it('the stage card says it is nearing the coast, and on the grounds not where it hatched', () => {
    expect(stageCardLine('return', 2, 'creek', 0, true)).toMatch(/nearing the coast/);
    expect(stageCardLine('return', 2, 'creek', 0, true)).not.toMatch(/home/);
    expect(stageCardLine('spawn', 2, 'creek', 0, true)).not.toMatch(/hatched/);
    expect(stageCardLine('spawn', 2, 'creek', 0, false)).toMatch(/hatched/);
  });

  it('its record says it began at the return; its young begin as eggs in a later life', async () => {
    const p = params('wild');
    let spawned: { l: Lineage; w: World } | null = null;
    for (let seed = 1; seed <= 8 && !spawned; seed++) {
      const l = foundFromStray(p, extinctLine(), 100 + seed, 'Drift');
      const { result, world } = playLife({ difficulty: 'wild', skill: 'skilled', fish: l.current, conditions: l.conditions, siblings: siblingsFor(p, l), seed: 100 + seed, firstLife: true, strayAdult: startsAsAdult(l) });
      // Every attempt was at the return or on the grounds: no nest, lake or smolt run for a stray adult.
      expect(result.attempts.every((a) => a.stage === 'return' || a.stage === 'spawn')).toBe(true);
      if (result.completed) spawned = { l, w: world };
      await breathe();
    }
    expect(spawned, 'a skilled bot brings a stray adult home within 8 tries').not.toBeNull();
    const { l, w } = spawned!;
    const rec = lifeRecord(w, [], true);
    expect(rec.joined).toBe('return');
    recordLife(l, rec);
    expect(startsAsAdult(l)).toBe(false);
    const kids = offerOffspring(p, l, w.fish);
    advanceGeneration(p, l, kids[0]!, 'Fry');
    expect(l.current.generation).toBe(2);
    const child = new World(p, { fish: l.current, conditions: l.conditions, difficulty: 'wild', siblings: siblingsFor(p, l), seed: 9, firstLife: l.records.length === 0, strayAdult: startsAsAdult(l) });
    expect(child.stageId).toBe('egg');
    expect(child.firstLife).toBe(false);
    expect(lifeRecord(child, [], false).joined).toBe('egg');
  });
});

describe('saves schema 10', () => {
  it('upgrades a version 9 save: lines are not founded by a stray adult and every recorded life began as an egg, stray founders included', () => {
    const p = params('wild');
    const dead = extinctLine();
    const oldStray = foundFromStray(p, dead, 9, 'Drift');
    const rec = lifeRecord(strayWorld().w, [], false);
    // A version 9 save knew neither field.
    const strip = (l: Lineage) => {
      const { strayAdult: _a, ...rest } = l;
      return { ...rest, records: l.records.map(({ joined: _j, ...r }) => r) };
    };
    const old = { ...oldStray, records: [{ ...rec, name: 'Drift', isStray: true, deaths: [{ name: 'Drift', stage: 'egg' as const, cause: 'silt' as const }] }], extinct: true };
    const v9 = { schemaVersion: 9, savedAt: '', game: 'homewater', lineage: strip(old as Lineage), life: null, pendingOffspring: null, archive: [strip(dead)] };
    const s = migrate(JSON.parse(JSON.stringify(v9)));
    expect(s.schemaVersion).toBe(SCHEMA_VERSION);
    expect(SCHEMA_VERSION).toBe(10);
    expect(s.lineage.strayAdult).toBe(false);
    expect(s.lineage.records[0]!.joined).toBe('egg');
    expect(s.archive[0]!.strayAdult).toBe(false);
    expect(s.archive[0]!.records[0]!.joined).toBe('egg');
    // The old stray founder is still drawn from its nest.
    const m = layoutLifeMap(mapFromRecord(s.lineage.records[0]!));
    expect(m.strayIn).toBe(false);
    expect(m.stops.find((x) => x.id === 'nest')!.sub[0]!.text).toMatch(/egg/);
    // An extinct line waiting on the stray offer still offers it, and on Wild its stray now comes in as an adult.
    expect(s.lineage.extinct).toBe(true);
    const next = foundFromStray(p, s.lineage, 77, 'Rill');
    expect(next.strayAdult).toBe(true);
    expect(next.ancestor?.id).toBe(s.lineage.id);
  });

  it('keeps a stray adult line and its record through a JSON round trip', () => {
    const { l, w } = strayWorld();
    recordLife(l, lifeRecord(w, [{ name: w.fish.name, stage: 'return', cause: 'bear' }], false));
    const save = { schemaVersion: SCHEMA_VERSION, savedAt: '', game: 'homewater', lineage: l, life: null, pendingOffspring: null, archive: [] };
    const s = migrate(JSON.parse(JSON.stringify(save)));
    expect(s.lineage.strayAdult).toBe(true);
    expect(s.lineage.records[0]!.joined).toBe('return');
  });
});

describe("a stray adult's route map", () => {
  it('starts at sea: no nest, lake years or sea laps here, and the bar says it was born elsewhere', () => {
    const { w } = strayWorld();
    const m = layoutLifeMap(mapFromLife(w, [], null));
    expect(m.strayIn).toBe(true);
    expect(m.route[0]).toEqual(STRAY_IN[0]);
    expect(m.route[0]!.x).toBeGreaterThan(900);
    expect(m.seaLaps).toHaveLength(0);
    expect(m.years).toHaveLength(0);
    expect(m.stops.find((x) => x.id === 'nest')!.label).toMatch(/grounds/);
    expect(m.stops.find((x) => x.id === 'sea')!.sub.map((x) => x.text).join(' ')).toMatch(/stray/);
    expect(m.timeline.map((x) => x.id)).toEqual(['sea', 'home']);
    // At the start of the return the fish is where the way in from the sea meets the coast.
    expect(m.fish).toEqual(m.route[m.spans.return[0]]);
  });

  it('a recorded stray adult that spawned: the route runs in from the sea to the grounds, with no smolt or lake events', () => {
    const { w } = strayWorld();
    const rec = { ...lifeRecord(w, [], true), result: { eggs: 3200, young: 30, relativeFitness: 1, detail: '' } };
    const m = layoutLifeMap(mapFromRecord(rec));
    expect(m.strayIn).toBe(true);
    expect(m.reached).toBe(m.route.length - 1);
    const events = m.marks.filter((k) => k.kind === 'event').map((k) => k.label);
    expect(events.some((e) => /Strayed in/.test(e))).toBe(true);
    expect(events.some((e) => /first light|second year|channel/.test(e))).toBe(false);
    expect(events).toContain('Past the falls');
  });
});

describe('the family tree', () => {
  it("names a line's stray adult founder, and an older stray founder as before", () => {
    const l = { ancestor: { id: 'L1', name: 'Alder' }, strayAdult: true };
    expect(treeNote(l)).toMatch(/stray adult, in from the sea/);
    expect(treeNote({ ...l, strayAdult: false })).toBe('Founded by a stray after the Alder line died out here.');
  });
});
