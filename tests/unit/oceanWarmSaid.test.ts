/** Bug hunt 5: in a warm sea year "ocean.warmYear" was sent at every season's skip (four times in about 70 s). */
import { describe, expect, it } from 'vitest';
import { STAGE_IDS } from '../../src/sim/types';
import { intent, newWorld } from './helpers';

describe('ocean warmth caption', () => {
  it('is said at most once per sea year, even when every year is warm', () => {
    const oi = STAGE_IDS.indexOf('ocean' as never);
    let worlds = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const { w } = newWorld({ seed, sex: 'F' });
      w.debugJumpTo(oi);
      (w.stage as unknown as { warmth: string[] }).warmth = ['warm', 'warm', 'warm'];
      let said = 0;
      let skips = 0;
      for (let i = 0; i < 60 * 900 && w.status === 'playing' && w.stageId === 'ocean'; i++) {
        w.step(intent());
        for (const e of w.drainEvents()) {
          if (e.type !== 'caption') continue;
          if (e.key === 'ocean.warmYear') said++;
          if (/^ocean\.(winter|spring|summer|autumnLater|shelf|turnHome)$/.test(e.key ?? '')) skips++;
        }
      }
      if (skips < 3) continue; // died early: too few seasons to tell
      worlds++;
      expect(said).toBeGreaterThan(0);
      expect(said).toBeLessThanOrEqual(3); // at most one per year at sea (1-3 years)
      expect(said).toBeLessThan(skips);
    }
    expect(worlds).toBeGreaterThan(0);
  }, 180000);
});
