import { describe, expect, it } from 'vitest';
import { challengeSetup } from '../../src/sim/challenges';
import { dryView } from '../../src/sim/challenges/dryRun';
import { World } from '../../src/sim/world';
import { FieldJournal } from '../../src/ui/journal';
import { intent, params } from './helpers';

// Review of Running dry (after its merge). Each test fails on the code before the fix.
describe('Running dry review', () => {
  it('each try is its own fish, so nothing keyed on the fish carries from one try to the next', () => {
    expect(challengeSetup('dryRun', 'fieldGuide', 1).fish.id).not.toBe(challengeSetup('dryRun', 'fieldGuide', 2).fish.id);
  });

  it('a challenge unlocks only its own journal entry, not the lineage entries its deaths share', () => {
    const j = new FieldJournal(null);
    const heat = [{ type: 'death' as const, key: 'death.heat', t: 0 }, { type: 'death' as const, key: 'death.exhaustion', t: 0 }];
    expect(j.recordEvents(heat, {}, 'dry.runningDry')).toEqual([]);
    expect([...j.unlocked]).toEqual([]);
    expect(j.recordEvents([{ type: 'death', key: 'death.stranded', t: 0 }], {}, 'dry.runningDry').map((e) => e.id)).toEqual(['dry.runningDry']);
    // Outside a challenge the same deaths unlock as before.
    expect(new FieldJournal(null).recordEvents(heat).length).toBeGreaterThan(0);
  });

  it('the water view is worked out once per sim step and still follows the sim', () => {
    const w = new World(params(), challengeSetup('dryRun', 'fieldGuide', 7));
    const a = dryView(w)!;
    expect(dryView(w)).toBe(a);
    for (let i = 0; i < 600; i++) w.step(intent());
    const b = dryView(w)!;
    expect(b).not.toBe(a);
    expect(b.level).toBe((w.stage as unknown as { dry: { level: number } }).dry.level);
  });
});
