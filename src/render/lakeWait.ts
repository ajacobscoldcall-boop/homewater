/**
 * The lake wait on the return (pacing stream, render only): while the spawning colours
 * come on (lakeView().ripe), the weeks pass as a few lake days, so the light warms to an
 * evening and back; while the fish rests deep and still (lakeView().rest) the water's own
 * clock runs faster, a gentle fast-forward. Pure, unit tested; tuning in pacingConfig.ts.
 */
import { PACING } from './pacingConfig';

export interface LakeWaitLook {
  /** 0..1 of daylight. */
  light: number;
  /** 0..1: how far the sky has gone toward dusk. */
  dusk: number;
  /** Multiplier on the water's clock (1 = real time). */
  lapse: number;
}

/** The look for this much ripeness and rest (both 0..1). Full daylight at 0 and at 1. Reduced motion: no fast-forward (review 4). */
export function lakeWaitLook(ripe: number, rest: number, out?: LakeWaitLook, reducedMotion = false): LakeWaitLook {
  const o = out ?? { light: 1, dusk: 0, lapse: 1 };
  const C = PACING.lakeWait;
  const r = Math.min(1, Math.max(0, ripe));
  // One evening per day: 0 at midday, 1 at the evening's lowest light.
  const e = 0.5 - 0.5 * Math.cos(r * C.days * Math.PI * 2);
  const ev = e * e * (3 - 2 * e);
  o.dusk = ev;
  o.light = 1 - (1 - C.evening) * ev;
  o.lapse = reducedMotion ? 1 : 1 + (C.lapse - 1) * Math.min(1, Math.max(0, rest));
  return o;
}
