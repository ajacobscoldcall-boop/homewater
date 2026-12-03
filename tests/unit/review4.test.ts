import { describe, expect, it } from 'vitest';
import { lakeWaitLook } from '../../src/render/lakeWait';

// Review 4 (docs/review4.md): fixes found reading the second wave's code, each with the test that showed it.

describe('review 4', () => {
  it('reduced motion: the lake wait keeps its days but the water does not run fast', () => {
    const reduced = lakeWaitLook(0.3, 1, undefined, true);
    expect(reduced.lapse).toBe(1);
    expect(reduced.light).toBeCloseTo(lakeWaitLook(0.3, 1).light, 6);
  });
});
