/**
 * Where the player's fish sits on a short touch screen (AI phone playtest 4): on a phone held sideways the fish was
 * found under the Field guide's box on the night smolt run, at the very top edge under the name line in the estuary,
 * and behind the stick or the buttons. The picture is shifted (the camera's view window, Renderer.setFrameTarget: a
 * pure 2D shift of the image, so the camera itself and everything it reads stay as they are) by the least amount that
 * puts a circle round the fish clear of every control and HUD box and inside the screen, preferring to keep the shift
 * it has (so the picture doesn't hop between two clear spots as the fish moves). Pure. Tuning: hudConfig.ts FISH_FRAME.
 */
import type { Box } from './markerLayout';
import { FISH_FRAME } from './hudConfig';

export interface Shift {
  x: number;
  y: number;
}

type Tune = { readonly [K in keyof typeof FISH_FRAME]: number };

/** How far a circle (centre and radius in px) reaches into a rectangle (px), 0 if clear. */
function into(cx: number, cy: number, r: number, b: { l: number; t: number; r: number; b: number }): number {
  const nx = Math.max(b.l, Math.min(cx, b.r));
  const ny = Math.max(b.t, Math.min(cy, b.b));
  const d = Math.hypot(cx - nx, cy - ny);
  const inside = cx > b.l && cx < b.r && cy > b.t && cy < b.b;
  return inside ? r + Math.min(cx - b.l, b.r - cx, cy - b.t, b.b - cy) : Math.max(0, r - d);
}

/**
 * The shift (shares of the window: + right, + down) that frames the fish clear of `boxes`. `fish`: where the fish
 * would be with no shift (shares of the window); `prev`: the shift chosen last time.
 */
export function fishFrameShift(fish: Shift, boxes: readonly Box[], vw: number, vh: number, prev: Shift = { x: 0, y: 0 }, tune: Tune = FISH_FRAME): Shift {
  if (vw <= 0 || vh <= 0) return { x: 0, y: 0 };
  const r = tune.radius * vh + tune.pad;
  const px = boxes.map((b) => ({ l: b.x0 * vw, t: b.y0 * vh, r: b.x1 * vw, b: b.y1 * vh }));
  const fx = fish.x * vw;
  const fy = fish.y * vh;
  const maxX = tune.maxX * vw;
  const maxY = tune.maxY * vh;
  const margin = tune.margin;
  const cost = (sx: number, sy: number): number => {
    const cx = fx + sx;
    const cy = fy + sy;
    let c = 0;
    for (const b of px) c += into(cx, cy, r, b);
    // The screen's own edges count as boxes too.
    c += Math.max(0, r + margin - cx) + Math.max(0, cx + r + margin - vw) + Math.max(0, r + margin - cy) + Math.max(0, cy + r + margin - vh);
    return c;
  };
  const px0 = prev.x * vw;
  const py0 = prev.y * vh;
  let best = { x: 0, y: 0 };
  let bestScore = Infinity;
  const step = tune.step;
  const nx = Math.floor(maxX / step);
  const ny = Math.floor(maxY / step);
  for (let i = -nx; i <= nx; i++) {
    for (let j = -ny; j <= ny; j++) {
      const sx = i * step;
      const sy = j * step;
      const c = cost(sx, sy);
      const score = c * tune.overlapWeight + Math.hypot(sx, sy) + tune.keep * Math.hypot(sx - px0, sy - py0);
      if (score < bestScore) {
        bestScore = score;
        best = { x: sx, y: sy };
      }
    }
  }
  return { x: best.x / vw, y: best.y / vh };
}

/** Whether a window is a short touch screen, where the fish is framed clear of the HUD. */
export const framesFish = (touch: boolean, vh: number): boolean => touch && vh <= FISH_FRAME.maxHeight;
