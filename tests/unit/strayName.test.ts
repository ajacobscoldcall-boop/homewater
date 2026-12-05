import { describe, expect, it } from 'vitest';
import { nameSuggester } from '../../src/app/screens/naming';
import { namesTaken, NAMES } from '../../src/sim/lineage';

/** Bug hunt 7 (logged): a stray founding a new line in the same river could be offered a name of the line that died. */
describe('a stray from this river is offered fresh names', () => {
  const dead = { usedNames: ['Marsh', 'Hazel'], records: [{ name: 'Marsh' }, { name: 'Hazel' }, { name: 'Osprey' }], current: { name: 'Osprey' } } as unknown as Parameters<typeof namesTaken>[0];

  it('names taken cover the named fish, the records and the current fish, once each', () => {
    expect(namesTaken(dead).sort()).toEqual(['Hazel', 'Marsh', 'Osprey']);
  });

  it('the suggester never offers one of them, whatever the seed', () => {
    const taken = namesTaken(dead);
    for (let seed = 0; seed < 200; seed++) {
      const next = nameSuggester(seed, taken);
      for (let i = 0; i < 5; i++) expect(taken).not.toContain(next());
    }
    expect(NAMES.length).toBeGreaterThan(taken.length);
  });
});
