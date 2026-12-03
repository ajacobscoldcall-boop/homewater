/** Bug hunt 4's open item: a resumed stage opened with the stage's first line, wherever the fish started. */
import { describe, expect, it } from 'vitest';
import { STAGE_IDS } from '../../src/sim/types';
import { newWorld } from './helpers';

describe('a stage resumed at a mid-stage checkpoint', () => {
  it('does not open with the stage-start line; a fresh start still does', () => {
    const ri = STAGE_IDS.indexOf('return' as never);
    const { w } = newWorld({ seed: 3, sex: 'F' });
    w.debugJumpTo(ri);
    expect(w.drainEvents().some((e) => e.type === 'caption' && e.key === 'return.intro')).toBe(true);
    w.restore({ stageIndex: ri, marker: 3, progress: { ...w.progress } });
    expect(w.drainEvents().some((e) => e.type === 'caption' && e.key === 'return.intro')).toBe(false);
  });
});
