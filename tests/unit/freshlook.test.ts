// Fresh look: the pure pieces of the presentation fixes (docs/freshlook.md).
import { describe, expect, it } from 'vitest';
import { placeMarker } from '../../src/app/screens/markers';
import { MARKER_EDGE } from '../../src/ui/hudConfig';
import { outcomeLine } from '../../src/ui/recap';
import { YouGlow } from '../../src/render/youGlow';
import { YOU_GLOW } from '../../src/render/youGlowConfig';
import { scentNearFade, SCENT_LOOK } from '../../src/render/bodyConfig';

describe('off-screen threat arrows keep clear of the captions and key hints', () => {
  it('an arrow for a threat below the screen sits above the caption box', () => {
    const below = placeMarker({ x: 0.75, y: 2, behind: false });
    expect(below.off).toBe(true);
    expect(below.y).toBeLessThanOrEqual(0.5 + MARKER_EDGE.bottom + 1e-9);
    expect(below.y).toBeLessThan(0.82);
    expect(below.angle).toBeGreaterThan(0); // still points down
  });
  it('an arrow above the screen stays below the top rows, and sides keep their reach', () => {
    expect(placeMarker({ x: 0.5, y: -3, behind: false }).y).toBeGreaterThanOrEqual(0.5 - MARKER_EDGE.top - 1e-9);
    expect(placeMarker({ x: 3, y: 0.5, behind: false }).x).toBeCloseTo(0.5 + MARKER_EDGE.side);
  });
});

describe('recap headline', () => {
  it('says the eggs and, in words, how the young compare with an average spawner', () => {
    expect(outcomeLine('F', { eggs: 3635, relativeFitness: 0.04 })).toMatch(/^3,635 eggs laid\. .*far fewer young than an average female \(0\.04×\)/);
    expect(outcomeLine('M', { eggs: 2000, relativeFitness: 1 })).toMatch(/eggs fertilized.*about as many young as an average male/);
    expect(outcomeLine('F', { eggs: 4000, relativeFitness: 1.5 })).toMatch(/more young than/);
    expect(outcomeLine('F', null)).toBe('No eggs this time.');
  });
});

describe('"this is you" glow', () => {
  it('pulses at a stage start, then holds only where look-alikes crowd round', () => {
    expect(YouGlow.level(0, 0)).toBe(0);
    expect(YouGlow.level(YOU_GLOW.pulse.length / 2, 0)).toBeGreaterThan(0.5);
    expect(YouGlow.level(YOU_GLOW.pulse.length + 1, 0)).toBe(0);
    expect(YouGlow.level(60, YOU_GLOW.steady.egg)).toBeCloseTo(YOU_GLOW.steady.egg);
  });
});

describe('scent specks near the lens', () => {
  it('shrink away right in front of the camera and are whole farther out', () => {
    expect(scentNearFade(0)).toBe(0);
    expect(scentNearFade(SCENT_LOOK.nearFade[1] + 1)).toBe(1);
    expect(scentNearFade((SCENT_LOOK.nearFade[0] + SCENT_LOOK.nearFade[1]) / 2)).toBeCloseTo(0.5);
  });
});

describe('edge arrows on the same stretch of edge', () => {
  it('are spread apart, and arrows on screen are left alone', async () => {
    const { spreadEdgeMarkers } = await import('../../src/ui/vitals');
    const ms = spreadEdgeMarkers([
      { x: 0.06, y: 0.5, off: true },
      { x: 0.06, y: 0.51, off: true },
      { x: 0.4, y: 0.4, off: false },
      { x: 0.41, y: 0.4, off: false },
    ]);
    expect(Math.abs(ms[1]!.y - ms[0]!.y)).toBeGreaterThanOrEqual(0.07 - 1e-9);
    expect(ms[1]!.x).toBeCloseTo(0.06);
    expect(ms[3]!.x).toBeCloseTo(0.41);
  });
});

describe('rings on screen side by side', () => {
  it('keep their places, and only the first of two with the same label keeps it', async () => {
    const { spreadEdgeMarkers } = await import('../../src/ui/vitals');
    const ms = spreadEdgeMarkers([
      { x: 0.7, y: 0.5, off: false, label: 'RIVAL' },
      { x: 0.72, y: 0.5, off: false, label: 'RIVAL' },
      { x: 0.74, y: 0.5, off: false, label: 'GULL' },
    ]);
    expect(ms.map((m) => m.label)).toEqual(['RIVAL', '', 'GULL']);
    expect(ms[1]!.x).toBeCloseTo(0.72);
  });
});
