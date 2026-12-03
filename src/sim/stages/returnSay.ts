/**
 * Lines that should come back each time the situation does (instruction audit): a second wrong river, a
 * second loss of the track, coming home to the lake again before the colours are on. `say` emits a caption
 * when `now` turns true, at most once every `gap` seconds of stage time. State lives in the stage scratch
 * (not saved).
 */
import type { World } from '../world';

interface SayState {
  said?: Record<string, { on: boolean; t: number }>;
}

export function say(w: World, key: string, now: boolean, gap: number): void {
  const s = w.stage as unknown as SayState;
  const said = (s.said ??= {});
  const m = (said[key] ??= { on: false, t: -Infinity });
  if (now && !m.on && w.stageTime - m.t >= gap) {
    m.t = w.stageTime;
    w.emit('caption', key);
  }
  m.on = now;
}
