/**
 * Review 7 (docs/review7.md): fresh look 2, hunters at the lens, the flow cue and set nets, read by someone who did
 * not write them. Each case failed before its fix.
 */
import { describe, expect, it } from 'vitest';
import { challengeSetup } from '../../src/sim/challenges';
import { DRY_REACHES, dryFloor, dryLevelAt, dryView } from '../../src/sim/challenges/dryRun';
import { alevinView } from '../../src/sim/stages/egg';
import { wrapAngle } from '../../src/sim/vec';
import { World } from '../../src/sim/world';
import { guideSnapshot } from '../../src/ui/tutorial';
import { dryChip, flowRead } from '../../src/ui/vitals';
import { intent, newWorld, params } from './helpers';

const SEC = 60;

describe('Running dry: the chip never calls the shallow edge of a pool "a deep pool"', () => {
  /** Step a try (waiting in the start pool) until the pumps start. */
  function untilWarn(w: World): void {
    for (let i = 0; i < 200 * SEC && w.status === 'playing' && dryView(w)?.phase !== 'warn'; i++) w.step(intent());
  }

  it('a fish by the bank of a pool, where this draw will strand it, is told to get to deep water', () => {
    const w = new World(params('wild'), challengeSetup('dryRun', 'wild', 7));
    untilWarn(w);
    expect(dryView(w)?.phase).toBe('warn');
    // The lowest the water goes in this draw.
    let low = Infinity;
    for (let t = 0; t < 40; t += 0.25) low = Math.min(low, dryLevelAt(w, w.stageTime + t)!);
    const pool = DRY_REACHES[2]!;
    expect(pool.kind).toBe('pool');
    const x = (pool.x0 + pool.x1) / 2;
    // From the deep line out toward the bank: the first place deep enough now but left dry by the draw.
    let z = pool.zt;
    const step = Math.sign(-pool.zt || 1) * 0.05;
    while (Math.abs(z) < 4.4 && low - dryFloor(x, z) >= 0.6) z += step;
    const level = dryView(w)!.level;
    expect(level - dryFloor(x, z)).toBeGreaterThan(0.6); // reachable now (the shallows rule lets it swim there)
    expect(low - dryFloor(x, z)).toBeLessThan(0.6); // stranded once the pumps have drawn
    w.body.pos = { x, y: dryFloor(x, z) + 0.3, z };
    const chip = dryChip(w);
    expect(chip).not.toMatch(/deep pool/);
    expect(chip).toMatch(/deep water/);
    // On the deep line of the same pool it still says so.
    w.body.pos = { x, y: dryFloor(x, pool.zt) + 0.5, z: pool.zt };
    expect(dryChip(w)).toMatch(/in a deep pool/);
  });
});

describe('the egg guide\'s facing line in the flood', () => {
  it('says "not facing upstream" whenever the sim is working the alevin loose, flood tolerance included', () => {
    const { w: w0, p } = newWorld({ seed: 5, difficulty: 'fieldGuide' });
    const w = new World(p, { fish: w0.fish, conditions: w0.conditions, difficulty: 'fieldGuide', siblings: 0, seed: 5 * 31 + 7, firstLife: false });
    // Face the current and stay deep until the flood runs.
    for (let i = 0; i < 300 * SEC && w.status === 'playing'; i++) {
      const v = alevinView(w);
      if (v && v.flood === 'flood') break;
      const d = v && v.phase !== 'egg' ? wrapAngle(v.currentAngle + Math.PI - w.body.yaw) : 0;
      w.step(intent({ turn: Math.abs(d) > 0.05 ? Math.max(-1, Math.min(1, d * 3)) : 0, dive: !!v && v.height > 0.01 }));
      w.drainEvents();
    }
    const v = alevinView(w)!;
    expect(v.flood).toBe('flood');
    const alignTol = p.get('alevin.alignTolerance');
    const floodTol = p.get('alevin.floodTolerance');
    expect(floodTol).toBeLessThan(alignTol);
    // Between the two tolerances: the flood works it loose (egg.ts uses floodTolerance), and the HUD cue says turn.
    w.body.yaw = wrapAngle(v.currentAngle + Math.PI + (floodTol + alignTol) / 2);
    const read = flowRead(alevinView(w)!, w.body.yaw, alignTol, floodTol);
    expect(read.misalign).toBeGreaterThan(read.tol);
    expect(guideSnapshot(w).alevin?.aligned).toBe(false);
  });
});
