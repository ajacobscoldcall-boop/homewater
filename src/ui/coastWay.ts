/**
 * The coast, once the fish has been up the home river and come back out (AI first-timer, round three: a fish told
 * "This is the river" left it, was told "this doesn't feel like the right mouth", and burned 100 -> 38% of its fat
 * along the coast and up a wrong river with nothing showing which mouth was home). A "home river" mark on the home
 * mouth while the fish is out at sea or up a wrong river below the fork. Read from the sim through public helpers.
 */
import { returnLayout, returnUpstream } from '../sim/stages/return';
import type { World } from '../sim/world';
import type { ThreatMarker } from './hudView';
import { placeOnScreen } from './vitals';
import { WAY_CUES } from './wayCues';

type Project = (x: number, y: number, z: number) => { x: number; y: number; behind: boolean };

/** The mark sits this far up the home river from the coastline (u). */
export const HOME_MOUTH_IN = 4;

/** Where the home river's mouth mark goes, or null (not yet been up it, or in it now). */
export function homeMouthPoint(w: World): { x: number; y: number; z: number } | null {
  const lay = returnLayout(w);
  if (!lay || returnUpstream(w) <= 0) return null;
  const fish = w.body.pos;
  const out = fish.x < lay.coast || (fish.x < lay.fork && Math.abs(fish.z - lay.homeMouth) > lay.riverHalf + 1);
  if (!out) return null;
  const x = lay.coast + HOME_MOUTH_IN;
  const y = Math.max(w.arena.floor(x, lay.homeMouth) + 0.8, Math.min(w.arena.surfaceY - 0.6, fish.y));
  return { x, y, z: lay.homeMouth };
}

/** The "home river" mark (a place to go), or null. */
export function homeMouthMark(w: World, project: Project): ThreatMarker | null {
  const at = homeMouthPoint(w);
  if (!at) return null;
  return { ...placeOnScreen(project(at.x, at.y, at.z)), label: 'home river', hot: false, opening: true };
}

/**
 * Documentary view: the edge light toward the home river's mouth while it is off screen (review 12: "Turn back along the
 * shore to its mouth (marked)" came with no mark in Documentary view, where marks give way to edge light).
 */
export function homeMouthEdgeCue(w: World, project: Project): { angle: number; strength: number } | null {
  const at = homeMouthPoint(w);
  if (!at) return null;
  const p = placeOnScreen(project(at.x, at.y, at.z));
  return p.off ? { angle: p.angle, strength: WAY_CUES.homeEdge } : null;
}
