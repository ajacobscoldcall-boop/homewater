/**
 * Bug hunt 4: regression tests for the bugs found after seven streams merged
 * (docs/bughunt4.md). Each test would have failed before its fix.
 */
import { describe, expect, it } from 'vitest';
import { cueForWarning, dangerLevel } from '../../src/audio/mood';
import { rainHeard } from '../../src/app/weatherSound';
import { CLEAR } from '../../src/render/weather';
import { planThreats } from '../../src/sim/stages/eggThreats';
import { LIP_END } from '../../src/sim/stages/falls';
import { heatToll } from '../../src/sim/stages/heatToll';
import { NO_INTENT, type SimEvent } from '../../src/sim/types';
import { stageCardLine } from '../../src/ui/text';
import { newWorld } from './helpers';

const steps = (w: ReturnType<typeof newWorld>['w'], n: number, events: SimEvent[] = []) => {
  for (let i = 0; i < n && w.status === 'playing'; i++) {
    w.step(NO_INTENT);
    events.push(...w.drainEvents());
  }
  return events;
};

describe('bug hunt 4', () => {
  it('a fish resumed at a later spring at sea is not rolled again for the year it already survived', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { w } = newWorld({ seed, startStage: 3, difficulty: 'wild' });
      // Index 3 is the second spring (year 2) of a three-year route: its checkpoint is set after the turn-of-year roll.
      w.restore({ stageIndex: 3, marker: 3, progress: { ...w.progress, isJack: false, oceanYears: 3, adultSize: 1 } });
      steps(w, 60);
      expect(w.deathCause, `seed ${seed}`).not.toBe('sea');
      expect((w.stage as { phase: string }).phase).toBe('season');
    }
  });

  it('the ocean stage emits its intro caption once', () => {
    const { w } = newWorld({ seed: 3 });
    w.drainEvents();
    w.debugJumpTo(3);
    const intro = w.drainEvents().filter((e) => e.key === 'ocean.intro');
    expect(intro).toHaveLength(1);
  });

  it('on Wild, a sibling resumed above the falls starts past the lip bear and is not struck at once', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const { w } = newWorld({ seed, startStage: 4, difficulty: 'wild' });
      w.restore({ stageIndex: 4, marker: 2, progress: { ...w.progress, fat: 0.7 } });
      expect(w.body.pos.x).toBeGreaterThan(LIP_END + 4);
      // An idle fish drifts back toward the lip: it gets no bear warning for its first seconds.
      const ev = steps(w, 60 * 3);
      expect(ev.filter((e) => e.type === 'warning' && e.key === 'bear'), `seed ${seed}`).toHaveLength(0);
      steps(w, 60 * 3);
      expect(w.deathCause, `seed ${seed}`).not.toBe('bear');
    }
  });

  it('a sibling resumed at the lake starts out in the lake and is not carried back into the river', () => {
    const { w, p } = newWorld({ seed: 9, startStage: 4 });
    w.restore({ stageIndex: 4, marker: 3, progress: { ...w.progress, fat: 0.7 } });
    const ev = steps(w, 60 * 6);
    expect(w.body.pos.x).toBeGreaterThan(p.get('return.length') + 6);
    const keys = ev.map((e) => e.key);
    expect(keys).not.toContain('return.pastNets');
    expect(keys).not.toContain('return.rightRiver');
    expect(keys).toContain('return.lake.wait');
  });

  it('migrants met by a sibling above the falls are above the falls too', () => {
    const { w } = newWorld({ seed: 4, startStage: 4 });
    w.restore({ stageIndex: 4, marker: 2, progress: { ...w.progress, fat: 0.7 } });
    steps(w, 30);
    const migrants = w.live('migrant');
    expect(migrants.length).toBeGreaterThan(0);
    for (const m of migrants) expect(m.pos.x).toBeGreaterThan(LIP_END);
  });

  it('a sibling resumed up the river in a hot year carries the year’s toll for the river below it', () => {
    const { w, p } = newWorld({ seed: 5, startStage: 4, difficulty: 'wild' });
    (w as { conditions: typeof w.conditions }).conditions = { ...w.conditions, flow: 0.7, temperature: 1.25 };
    w.restore({ stageIndex: 4, marker: 3, progress: { ...w.progress, fat: 0.8 } });
    const atLake = heatToll(w);
    expect(atLake).toBeGreaterThan(0);
    expect(atLake).toBeLessThanOrEqual(p.get('heat.yearToll') + 1e-9);
    expect(w.carry.heatToll).toBe(atLake);
    // In an ordinary year there is none.
    const o = newWorld({ seed: 5, startStage: 4, difficulty: 'wild' }).w;
    o.restore({ stageIndex: 4, marker: 3, progress: { ...o.progress, fat: 0.8 } });
    expect(heatToll(o)).toBe(0);
    expect(o.carry.heatToll ?? 0).toBe(0); // 0: it carries none (the return starts every fish at 0)
  });

  it('a fry sibling resumed after the first summer cannot learn the lake’s imprint share again', () => {
    const { w, p } = newWorld({ seed: 6, startStage: 1 });
    w.restore({ stageIndex: 1, marker: 2, progress: { ...w.progress, imprint: 0.6 } });
    expect(w.stage.imprintGain).toBe(p.get('imprint.fryMax'));
  });

  it('a silt year on a changing river brings silt to a later life’s egg stage', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { w } = newWorld({ seed });
      Object.assign(w, { firstLife: false, conditions: { ...w.conditions, silt: true } });
      expect(planThreats(w)).toContain('silt');
    }
  });

  it('stage cards name where a resumed sibling starts', () => {
    expect(stageCardLine('ocean', 3, 'creek', 0)).toMatch(/^Summer/);
    expect(stageCardLine('ocean', 3, 'creek', 2)).toMatch(/^Winter/);
    expect(stageCardLine('ocean', 3, 'creek', 3)).toMatch(/^Spring/);
    expect(stageCardLine('smolt', null, 'creek', 1)).toMatch(/estuary/);
    expect(stageCardLine('return', 2, 'beach', 3)).toMatch(/lake/);
    expect(stageCardLine('return', 2, 'beach', 2)).toMatch(/falls/);
  });

  it('rain on the surface is passed to the sound, except under ice', () => {
    expect(rainHeard({ ...CLEAR, rain: 0.7 })).toBe(0.7);
    expect(rainHeard({ ...CLEAR, rain: 0.7, ice: 1 })).toBe(0);
  });

  it('the sculpin and silt have sound cues and the sculpin raises the danger level', () => {
    expect(cueForWarning('sculpin')).not.toBe('sting');
    expect(cueForWarning('silt')).not.toBe('sting');
    expect(dangerLevel([{ kind: 'sculpin', state: 'probe', alive: true }])).toBeGreaterThan(0);
    expect(dangerLevel([{ kind: 'sculpin', state: 'strike', alive: true }])).toBeGreaterThan(dangerLevel([{ kind: 'sculpin', state: 'probe', alive: true }]));
  });
});
