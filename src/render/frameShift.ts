/**
 * The picture's shift on a short touch screen, one frame on (Renderer.applyFrameShift; ui/fishFrame.ts picks the
 * target). Eased over FRAME_SHIFT.ease s (a time constant), except (owner, 13 Dec):
 * - with Reduced motion on, the picture moves at once to wherever it is asked to be (item 904: a picture sliding
 *   aside by itself is the kind of motion the setting is for), once that place has held for FRAME_SHIFT.settle s
 *   (`held`): as a stage starts the camera swings into place and the framing search moved the target four times in
 *   half a second, which cut as four jumps;
 * - when the shift is dropped for a cinematic shot or a death beat (and first person, photo mode), it goes at once
 *   (review 13: it had eased out over the first half second of the shot, framing it off-centre as it began).
 * Pure: `s` is changed in place and returned.
 */
import { FRAME_SHIFT } from './cameraConfig';

export interface Shift {
  x: number;
  y: number;
}

export function stepFrameShift(s: Shift, target: Shift, dt: number, none: boolean, reducedMotion: boolean, held = Infinity): Shift {
  const tx = none ? 0 : target.x;
  const ty = none ? 0 : target.y;
  const k = none ? 1 : reducedMotion ? (held >= FRAME_SHIFT.settle ? 1 : 0) : dt <= 0 ? 0 : 1 - Math.exp(-dt / FRAME_SHIFT.ease);
  s.x += (tx - s.x) * k;
  s.y += (ty - s.y) * k;
  if (Math.abs(s.x) < 1e-4 && Math.abs(s.y) < 1e-4) {
    s.x = 0;
    s.y = 0;
  }
  return s;
}
