/** Pacing stream, render side (pure parts): the lake wait's days and fast-forward, and the fry night's share. */
import { describe, expect, it } from 'vitest';
import { nightShare } from '../../src/render/fryNight';
import { lakeWaitLook } from '../../src/render/lakeWait';
import { PACING } from '../../src/render/pacingConfig';

describe('the lake wait look', () => {
  it('starts and ends in daylight, dips to an evening each lake day and never to full night', () => {
    expect(lakeWaitLook(0, 0).light).toBeCloseTo(1, 5);
    expect(lakeWaitLook(1, 0).light).toBeCloseTo(1, 5);
    const first = lakeWaitLook(0.5 / PACING.lakeWait.days, 0);
    expect(first.light).toBeCloseTo(PACING.lakeWait.evening, 5);
    expect(first.dusk).toBeCloseTo(1, 5);
    let low = 1;
    for (let r = 0; r <= 1; r += 0.01) low = Math.min(low, lakeWaitLook(r, 0).light);
    expect(low).toBeGreaterThanOrEqual(PACING.lakeWait.evening - 1e-9);
  });

  it('runs the water clock faster only while resting', () => {
    expect(lakeWaitLook(0.3, 0).lapse).toBe(1);
    expect(lakeWaitLook(0.3, 1).lapse).toBe(PACING.lakeWait.lapse);
    expect(lakeWaitLook(0.3, 0.5).lapse).toBeGreaterThan(1);
  });
});

describe('the fry night share', () => {
  it('is 0 at dusk light and above, 1 at night light, between in the half-light', () => {
    expect(nightShare(1, 0.5, 0.1)).toBe(0);
    expect(nightShare(0.5, 0.5, 0.1)).toBe(0);
    expect(nightShare(0.1, 0.5, 0.1)).toBe(1);
    expect(nightShare(0.3, 0.5, 0.1)).toBeCloseTo(0.5, 5);
  });
});
