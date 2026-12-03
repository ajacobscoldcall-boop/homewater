/** Review fix: a reload or sibling at a later-spring ocean checkpoint must not roll the year's unseen risk again. */
import { describe, expect, it } from 'vitest';
import { STAGE_IDS } from '../../src/sim/types';
import { intent, newWorld, run } from './helpers';

describe('ocean checkpoints', () => {
  it('resuming at the spring of year two never dies of the unseen roll on arrival', () => {
    const oi = STAGE_IDS.indexOf('ocean' as never);
    let seaDeaths = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const { w } = newWorld({ seed, sex: 'F' });
      w.debugJumpTo(oi);
      const progress = { ...w.progress, isJack: false, oceanYears: 2, adultSize: 1, growthPerf: 0.5 };
      w.restore({ stageIndex: oi, marker: 3, progress });
      run(w, 5, () => intent({}));
      if (w.status === 'dead' && w.deathCause === 'sea') seaDeaths++;
    }
    expect(seaDeaths).toBe(0);
  });
});
