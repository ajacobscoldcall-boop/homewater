/**
 * Photo mode by touch, the pure part (tests/unit/touch.test.ts): how fingers
 * moving on the picture become orbit and zoom. One finger drags to orbit; two
 * fingers pinch to zoom, and their midpoint moving orbits as well.
 */
export interface FingerPoint {
  id: number;
  x: number;
  y: number;
}

export interface PinchStep {
  /** Orbit drag in pixels (the single finger, or the two fingers' midpoint). */
  dx: number;
  dy: number;
  /** Pixels the two fingers moved apart (positive: zoom in), 0 with one finger. */
  spread: number;
}

/** The change from one set of fingers to the next (same fingers, one of them moved), or null when nothing to do. */
export function pinchStep(before: readonly FingerPoint[], after: readonly FingerPoint[]): PinchStep | null {
  if (before.length !== after.length || after.length === 0 || after.length > 2) return null;
  const find = (list: readonly FingerPoint[], id: number) => list.find((p) => p.id === id);
  if (after.some((p) => !find(before, p.id))) return null;
  if (after.length === 1) {
    const a = after[0]!;
    const b = find(before, a.id)!;
    return { dx: a.x - b.x, dy: a.y - b.y, spread: 0 };
  }
  const [a1, a2] = after as [FingerPoint, FingerPoint];
  const b1 = find(before, a1.id)!;
  const b2 = find(before, a2.id)!;
  const mid = (p: FingerPoint, q: FingerPoint) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const ma = mid(a1, a2);
  const mb = mid(b1, b2);
  const spread = Math.hypot(a1.x - a2.x, a1.y - a2.y) - Math.hypot(b1.x - b2.x, b1.y - b2.y);
  return { dx: ma.x - mb.x, dy: ma.y - mb.y, spread };
}
