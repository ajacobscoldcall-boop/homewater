import { describe, expect, it } from 'vitest';
import { siblingWords } from '../../src/ui/text';
import { params } from './helpers';

// Owner decisions 2 Dec: Wild balance (option (e) tuned, one fewer sibling, the advisor's later-sea odds) and the setup
// page reading the sibling counts from params.json instead of saying "Three siblings" in code.
describe('owner decisions 2 Dec', () => {
  it('the setup page says the sibling counts the game uses', () => {
    expect(siblingWords(5)).toBe('Five siblings');
    expect(siblingWords(2)).toBe('Two siblings');
    expect(siblingWords(1)).toBe('One sibling');
    expect(siblingWords(params('wild').get('lineage.siblings.wild'))).toBe('Two siblings');
  });

  it('Wild keeps Field guide untouched and stays harder than it on the way home', () => {
    const fg = params('fieldGuide');
    const wild = params('wild');
    expect(fg.get('return.fatDrainBase')).toBeLessThan(wild.get('return.fatDrainBase'));
    // The later years at sea on Wild are at the advisor's figure (about half survive each extra year), no longer eased.
    expect(wild.get('life.lateOceanSurvival')).toBeCloseTo(0.5, 6);
  });
});
