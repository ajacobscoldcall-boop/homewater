/**
 * Bug hunt 5 (docs/bughunt5.md): one test per fixed finding. Each fails on the code before its fix.
 */
import { describe, expect, it } from 'vitest';
import { World } from '../../src/sim/world';
import { NO_INTENT, type SimEvent } from '../../src/sim/types';
import { result } from '../../src/sim/stages/spawn/result';
import { st } from '../../src/sim/stages/spawn/shared';
import { caption } from '../../src/ui/text';
import { skipHint } from '../../src/ui/endSequence';
import { newWorld } from './helpers';

const steps = (w: World, n: number, events: SimEvent[] = [], each?: () => void) => {
  for (let i = 0; i < n && w.status === 'playing'; i++) {
    each?.();
    w.step(NO_INTENT);
    events.push(...w.drainEvents());
  }
  return events;
};

describe('bug hunt 5', () => {
  it('the death beat and the post-spawn sequence say "Tap to skip" on a touch screen', () => {
    expect(skipHint(true)).toBe('Tap to skip');
    expect(skipHint(false)).toBe('Any key to skip');
  });

  it("a first life's teaching Dolly Varden does not come before fry.lessonMinFirst, even after early bites", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const { w: w0, p } = newWorld({ seed });
      const w = new World(p, { fish: w0.fish, conditions: w0.conditions, difficulty: 'fieldGuide', siblings: 0, seed: seed * 31 + 7, firstLife: true });
      w.debugJumpTo(1);
      // The fry has taken its lesson bites in its first second, while trying the controls.
      (w.stage as { lessonFedAt?: number; lessonBites?: number }).lessonFedAt = 0.5;
      (w.stage as { lessonFedAt?: number; lessonBites?: number }).lessonBites = p.get('fry.lessonBites');
      // Out at the plankton, past the weed edge, where the teaching char can see it.
      const out = () => void Object.assign(w.body.pos, { x: -14, y: -4, z: 0 });
      const ev = steps(w, Math.floor(60 * (p.get('fry.lessonMinFirst') - 0.5)), [], out);
      expect(ev.filter((e) => e.type === 'warning'), `seed ${seed}`).toHaveLength(0);
      // ...and it does come soon after.
      const later = steps(w, 60 * 6, [], out);
      expect(later.some((e) => e.type === 'warning'), `seed ${seed}`).toBe(true);
    }
  });

  it("a male's eggs fertilized are his share of a clutch; his score is his share against an average male's", () => {
    const { w, p } = newWorld({ sex: 'M', startStage: 5 });
    const s = st(w);
    s.spawned = true;
    s.role = 'largeMale';
    s.firstShare = 1;
    s.secondShare = 0;
    const r = result(w);
    expect(r.eggs).toBe(p.get('spawn.eggCountBase'));
    // Owner decision 2 Dec: males are measured against an average male (spawn.meanMaleShare), not a female's young.
    expect(r.relativeFitness).toBeCloseTo(1 / p.get('spawn.meanMaleShare'), 6);
  });

  it('an average male reads about 1x, like an average female; a jack with a small share reads below it', () => {
    const { w, p } = newWorld({ sex: 'M', startStage: 5 });
    const s = st(w);
    s.spawned = true;
    s.role = 'largeMale';
    s.firstShare = p.get('spawn.meanMaleShare');
    s.secondShare = 0;
    expect(result(w).relativeFitness).toBeCloseTo(1, 6);
    expect(result(w).young).toBeCloseTo(p.get('spawn.eggCountBase') * p.get('spawn.meanEggShare'), 6);
    s.role = 'jack';
    s.share = p.get('spawn.meanMaleShare') / 2;
    expect(result(w).relativeFitness).toBeCloseTo(0.5, 6);
  });

  it('counted lines read right for one fish ("1 were torn out", "1 are still here")', () => {
    for (const id of ['egg.floodOver', 'egg.floodOver.short', 'egg.siltOver', 'smolt.salt', 'smolt.salt.short']) {
      const text = caption(id, { lost: 1, left: 1, total: 12 }) ?? '';
      expect(text, id).toContain('1 of the 12');
      expect(text, id).not.toMatch(/\b1 (were|are)\b/);
    }
  });
});
