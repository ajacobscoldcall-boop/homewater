/**
 * An ancestor's journey from the family tree (design audit item E): the map input built from a saved
 * life record, for spawned and dead lives, unknown lake years and deaths on the lake crossing.
 */
import { describe, expect, it } from 'vitest';
import { lifeRecord } from '../../src/app/saving';
import type { LifeRecord } from '../../src/sim/lineage';
import { ancestorJourney, journeyLabel, layoutLifeMap } from '../../src/ui/lifeMap';
import { newWorld } from './helpers';

function lineWithRecords(): { records: LifeRecord[] } {
  const { w } = newWorld({ seed: 11, startStage: 5 });
  const spawned = lifeRecord(w, [{ name: 'Rill', stage: 'smolt', cause: 'seal' }], true, 2);
  const died: LifeRecord = {
    ...lifeRecord(w, [], false, null),
    name: 'Fern',
    generation: spawned.generation + 1,
    deaths: [
      { name: 'Fern', stage: 'ocean', cause: 'orca' },
      { name: 'Sedge', stage: 'return', cause: 'bear', where: 'lake' },
    ],
  };
  // An old record (before schema 6) with no lake years at all.
  const old = { ...died, name: 'Moss', generation: died.generation + 1 } as Partial<LifeRecord>;
  delete old.lakeYears;
  return { records: [spawned, died, old as LifeRecord] };
}

describe("an ancestor's journey from the tree", () => {
  const l = lineWithRecords();
  const [spawned, died] = l.records;

  it('a spawned ancestor: the whole route, its years and eggs', () => {
    const j = ancestorJourney(l, spawned!.generation)!;
    expect(j.record).toBe(spawned);
    expect(j.input.state).toBe('spawned');
    expect(j.input.stage).toBe('spawn');
    expect(j.input.lakeYears).toBe(2);
    expect(j.input.habitat).toBe(spawned!.habitat);
    expect(j.input.sex).toBe(spawned!.sex);
    expect(j.input.eggs).toBe(spawned!.result?.eggs ?? null);
    expect(j.input.deaths).toHaveLength(1);
    expect(j.label).toBe(journeyLabel(spawned!.name));
    expect(j.label).toMatch(/^Show .+ journey$/);
  });

  it('an ancestor that died: ends where the last fish died, the lake crossing kept', () => {
    const j = ancestorJourney(l, died!.generation)!;
    expect(j.input.state).toBe('died');
    expect(j.input.stage).toBe('return');
    expect(j.input.deaths.at(-1)?.where).toBe('lake');
    expect(j.title).toBe("Fern's journey");
    const m = layoutLifeMap(j.input);
    expect(m.marks.filter((k) => k.kind === 'death')).toHaveLength(2);
  });

  it('unknown lake years (an old record) are null, drawn as one year', () => {
    const j = ancestorJourney(l, died!.generation + 1)!;
    expect(j.input.lakeYears).toBeNull();
    expect(() => layoutLifeMap(j.input)).not.toThrow();
  });

  it('no journey for a generation without a record (the fish living now)', () => {
    expect(ancestorJourney(l, 99)).toBeNull();
    expect(ancestorJourney({ records: [] }, 1)).toBeNull();
  });

  it('names end in s get a plain apostrophe', () => {
    expect(journeyLabel('Moss')).toBe("Show Moss' journey");
    expect(journeyLabel('Alder')).toBe("Show Alder's journey");
  });
});
