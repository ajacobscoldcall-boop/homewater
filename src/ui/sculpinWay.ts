/**
 * The sculpin in the egg, read from the screen (AI Wild playtest 4: a first fish did what the line said, crawled
 * toward a big stone and kept still, and was taken; it had stopped short, about a third of a body length from the
 * stone, where the sculpin's head still gets in, and nothing on screen said whether it was close enough).
 *
 * While a sculpin is in the nest: a "stone · hide" mark on the near side of the nearest big stone, low in the gravel,
 * until the alevin lies against it; and a chip by the yolk ring saying whether the alevin is hidden against a stone,
 * in the open (crawl to the marked stone), or in the open with the sculpin probing right beside it (keep still: moving
 * then is what it finds). Pure, given the world and a projection.
 */
import { alevinView } from '../sim/stages/egg';
import type { World } from '../sim/world';
import type { ThreatMarker } from './hudView';
import { placeOnScreen } from './vitals';

type Project = (x: number, y: number, z: number) => { x: number; y: number; behind: boolean };

export const SCULPIN_WAY = {
  /** At or above this much of a stone's cover (alevinView().cover, 0..1) the alevin counts as hidden against it. */
  hidden: 0.6,
  /** The hiding spot lies this far out from the stone's surface (u; full cover is within about 0.1). */
  spot: 0.05,
} as const;

/** The mark's words. */
export const SCULPIN_LABEL = 'stone · hide';

/** The sculpin is in the nest (gliding in, probing or moving between probes), not leaving. */
function sculpinAbout(w: World): boolean {
  const a = alevinView(w);
  if (!a || a.threat !== 'sculpin') return false;
  return w.live('sculpin').some((e) => e.state === 'warn' || e.state === 'probe' || e.state === 'move');
}

/** The hiding spot: the near side of the nearest big stone, at the bottom of the gravel. Null when no sculpin is about. */
export function hidePoint(w: World): { x: number; y: number; z: number } | null {
  if (!sculpinAbout(w)) return null;
  const a = alevinView(w)!;
  const f = w.body.pos;
  let best: { x: number; y: number; z: number } | null = null;
  let bestD = Infinity;
  for (const s of a.stones) {
    const dx = f.x - s.x;
    const dz = f.z - s.z;
    const d = Math.hypot(dx, dz) || 1e-6;
    const gap = d - s.r;
    if (gap < bestD) {
      bestD = gap;
      const out = s.r + SCULPIN_WAY.spot;
      best = { x: s.x + (dx / d) * out, y: -1.5, z: s.z + (dz / d) * out };
    }
  }
  return best;
}

/**
 * Hidden by the sim's own rule (eggThreats.ts sculpinExposure): close against a stone, and low enough in the gravel
 * that height gives nothing away (`alevin.sculpinSafeHeight`). Review 14: against a stone but high up, the chip had
 * said "against the stone: keep still", and an alevin that kept still there was taken 15 times in 30 on Wild.
 */
function hidden(w: World, a: { cover: number; height: number }): boolean {
  return a.cover >= SCULPIN_WAY.hidden && a.height <= w.p.get('alevin.sculpinSafeHeight');
}

/** The chip's caption id while a sculpin is about ('' otherwise). */
export function sculpinChipId(w: World): string {
  if (!sculpinAbout(w)) return '';
  const a = alevinView(w)!;
  if (a.cover >= SCULPIN_WAY.hidden) return hidden(w, a) ? 'egg.cue.hidden' : 'egg.cue.down';
  return a.sculpinNear ? 'egg.cue.freeze' : 'egg.cue.open';
}

/** The hiding spot's mark (low in the gravel), until the alevin lies hidden there. */
export function hideMark(w: World, project: Project): ThreatMarker | null {
  const at = hidePoint(w);
  const a = alevinView(w);
  if (!at || !a || hidden(w, a)) return null;
  return { ...placeOnScreen(project(at.x, at.y, at.z)), label: SCULPIN_LABEL, hot: false, opening: true };
}
