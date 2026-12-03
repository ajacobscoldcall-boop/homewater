/** The smolt run's outlet char waits out the first seconds after the stage card (coordinator, from the fresh-eyes review). */
import { describe, expect, it } from 'vitest';
import { STAGE_IDS } from '../../src/sim/types';
import { intent, newWorld, run } from './helpers';

describe('start of the smolt run', () => {
  it('no outlet char warns or strikes in the first smolt.charStartGrace seconds, even for a fish that swims straight in', () => {
    const si = STAGE_IDS.indexOf('smolt' as never);
    for (let seed = 1; seed <= 20; seed++) {
      for (const difficulty of ['fieldGuide', 'wild'] as const) {
        const { w } = newWorld({ seed, sex: 'F', difficulty });
        w.debugJumpTo(si);
        w.drainEvents();
        const grace = w.p.get('smolt.charStartGrace');
        let early = false;
        run(w, Math.floor(grace * 60) - 2, (ww) => {
          for (const e of ww.drainEvents()) if (e.type === 'warning' && e.key === 'char') early = true;
          return intent({ forward: 1 });
        });
        expect(early, `seed ${seed} ${difficulty}`).toBe(false);
        expect(w.deathCause === 'char').toBe(false);
      }
    }
  });
});
