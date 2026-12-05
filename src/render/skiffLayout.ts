/**
 * Where the gillnet skiffs sit on the return's net lines: pure, shared by the renderer (boats.ts draws a hull
 * there) and the sound (the outboard hum comes from the same spot, audio/scene.ts), so the hum is loudest at the
 * boat on screen and there is none from a line whose boat is not drawn (review 6).
 */
import { BOATS } from './weatherConfig';

export interface NetLineEnds {
  /** The line's x (world units). */
  x: number;
  /** Half its length across the bay (world units). */
  halfWidth: number;
}

export interface SkiffSpot {
  x: number;
  z: number;
  /** Which end of its line: +1 or -1 (the bow points back along the line, toward -end). */
  end: 1 | -1;
  /** The line's index (the boat's rocking phase follows it). */
  i: number;
}

/**
 * One skiff per net line, at alternate ends so the boats spread across the bay, just past the line's end, where
 * the water is deep enough to float it (`floor` is the sim's bed, `surfaceY` the water's surface). Without a
 * `floor`, every line has its skiff.
 */
export function skiffLayout(lines: readonly NetLineEnds[], floor?: (x: number, z: number) => number, surfaceY = 0): SkiffSpot[] {
  const out: SkiffSpot[] = [];
  lines.forEach((line, i) => {
    const end: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const z = end * (line.halfWidth - BOATS.offset - BOATS.length / 2);
    const x = line.x + BOATS.beam * 0.9;
    if (floor && floor(x, z) > surfaceY - BOATS.draft - 0.6) return;
    out.push({ x, z, end, i });
  });
  return out;
}
