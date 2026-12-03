import { describe, expect, it } from 'vitest';
import { caption, deathLineId } from '../../src/ui/text';

// A fry taken by a merganser in the lake was told the ducks "chase smolts underwater" (the smolt run's line).
describe('death lines by stage', () => {
  it('a merganser in the fry stage has its own hedged line; elsewhere the general one', () => {
    expect(deathLineId('merganser', 'fry')).toBe('death.merganser.fry');
    expect(caption(deathLineId('merganser', 'fry'))).toMatch(/In the game/);
    expect(caption(deathLineId('merganser', 'fry'))).not.toMatch(/smolt/i);
    expect(deathLineId('merganser', 'smolt')).toBe('death.merganser');
    expect(deathLineId('seal', 'ocean')).toBe('death.seal');
  });
});
