/**
 * Where to go, shown on screen (AI first-timer round 2, docs/aiplay/fixes-firsttimer2.md). Pure, given the world and a
 * projection; screens/play.ts adds the marks to the threat markers and vitals.ts the chips.
 *
 * - The fork above the falls: for a clear home scent, a soft blue "home" ring up the home branch (return.ts forkHome).
 * - The lake's home water: once the colours are on and the fish has lost the home plume for a while (longer for an
 *   unclear scent), a soft blue "home" ring on the nearest point of the plume, or an arrow at the edge toward it
 *   (returnLake.ts lakeHomeView). In Documentary view a blue light at the edge instead, as for the magnetic track.
 * - A warning river bear: a green "out of reach" mark on the nearest spot its swipe would not reach (return.ts
 *   bearEscape), so "drop back into the pool below" is findable.
 * - The practice ledge: an "ledge · hop" mark while the Field guide's step about it is up.
 * - Hooked: how many more bursts tear the hook free (return.ts hookView).
 * - Silt in the egg: the nearest stone's open gap, marked "moving water", and a chip by the yolk ring while the alevin
 *   lies in still water (eggThreats.ts gravelFlow), saying whether the stream is higher or lower.
 */
import { alevinView } from '../sim/stages/egg';
import { fallsView } from '../sim/stages/falls';
import { bearEscape, forkHome, hookView, returnLayout } from '../sim/stages/return';
import { lakeHomeView } from '../sim/stages/returnLake';
import type { World } from '../sim/world';
import type { ThreatMarker } from './hudView';
import { placeOnScreen } from './vitals';

type Project = (x: number, y: number, z: number) => { x: number; y: number; behind: boolean };

export const WAY_CUES = {
  /** The alevin counts as in still water during the silt below this flow (FLOWING in tutorial.ts is 0.6). */
  stillBelow: 0.5,
  /** The silt has to be this thick before the gap is marked. */
  siltFrom: 0.25,
  /** Above or below the gap's height by more than this (share of the gravel's height), the chip says which way. */
  heightTol: 0.18,
  /** The fork: "up a branch" is this far past the fork; the tried mark shows within `branchNear` of it. */
  branchIn: 6,
  branchNear: 12,
  /** Documentary view: how strong the edge light toward the home water is. */
  homeEdge: 0.55,
} as const;

/** The home water's mark in the lake (null unless the fish has lost it long enough). */
export function homeMark(w: World, project: Project): ThreatMarker | null {
  const at = homePoint(w);
  if (!at) return null;
  return { ...placeOnScreen(project(at.x, at.y, at.z)), label: 'home', hot: false, pull: true };
}

/** Where the home mark points: the home branch at the fork (a clear scent), or the lake's home plume once lost. */
export function homePoint(w: World): { x: number; y: number; z: number } | null {
  const v = lakeHomeView(w);
  if (v?.showPull) return v.pull;
  return forkHome(w);
}

/** Documentary view: the edge light toward the home water while it is off screen. */
export function homeEdgeCue(w: World, project: Project): { angle: number; strength: number } | null {
  const at = homePoint(w);
  if (!at) return null;
  const p = placeOnScreen(project(at.x, at.y, at.z));
  return p.off ? { angle: p.angle, strength: WAY_CUES.homeEdge } : null;
}

/** The out-of-reach mark while a river bear warns (null otherwise). */
export function escapeMark(w: World, project: Project): ThreatMarker | null {
  const at = bearEscape(w);
  if (!at) return null;
  return { ...placeOnScreen(project(at.x, at.y, at.z)), label: 'out of reach', hot: false, opening: true };
}

/** The practice ledge's mark (shown while the guide's step about it is up). */
export function ledgeMark(w: World, project: Project): ThreatMarker | null {
  const f = fallsView(w);
  if (!f || f.practiced || f.passed) return null;
  const x = (f.practiceX[0] + f.practiceX[1]) / 2;
  const z = (f.practiceZ[0] + f.practiceZ[1]) / 2;
  return { ...placeOnScreen(project(x, w.arena.surfaceY - 0.5, z)), label: 'ledge · hop', hot: false, opening: true };
}

/** The hooked chip's caption and vars, or null when not hooked. */
export function hookChip(w: World): { id: string; vars: { left: number } } | null {
  const h = hookView(w);
  if (!h) return null;
  return { id: 'return.cue.hook', vars: { left: Math.max(1, h.need - h.pulls) } };
}

/** The nearest large stone's open gap during the silt: where it is, and how high, or null. */
export function siltGap(w: World): { x: number; y: number; z: number; h: number } | null {
  const a = alevinView(w);
  if (!a || a.threat !== 'silt' || a.silt.level < WAY_CUES.siltFrom || a.phase !== 'alevin') return null;
  const fish = w.body.pos;
  const gw = w.p.get('alevin.gapWidth');
  let best: { x: number; y: number; z: number; h: number } | null = null;
  let bestD = Infinity;
  for (const s of a.stones) {
    const dx = fish.x - s.x;
    const dz = fish.z - s.z;
    const d = Math.hypot(dx, dz) || 1e-6;
    // The side of the stone facing the alevin, a little out from its surface, at its gap's height.
    const out = s.r + gw * 0.4;
    const x = s.x + (dx / d) * out;
    const z = s.z + (dz / d) * out;
    const y = -1.55 + s.gap * 0.5;
    const dist = Math.hypot(x - fish.x, (s.gap - a.height) * 0.5, z - fish.z);
    if (dist < bestD) {
      bestD = dist;
      best = { x, y, z, h: s.gap };
    }
  }
  return best;
}

/** The gap's mark ("moving water") while the alevin is in still water in the silt. */
export function siltMark(w: World, project: Project): ThreatMarker | null {
  const a = alevinView(w);
  const g = siltGap(w);
  if (!a || !g || a.flowHere >= WAY_CUES.stillBelow) return null;
  return { ...placeOnScreen(project(g.x, g.y, g.z)), label: 'moving water', hot: false, opening: true };
}

/** The silt chip beside the yolk ring: still water and which way the stream is, or in moving water. */
export function siltChipId(w: World): string {
  const a = alevinView(w);
  const g = siltGap(w);
  if (!a || !g) return '';
  if (a.flowHere >= WAY_CUES.stillBelow) return 'egg.cue.stream';
  const dh = g.h - a.height;
  return dh > WAY_CUES.heightTol ? 'egg.cue.stillHigher' : dh < -WAY_CUES.heightTol ? 'egg.cue.stillLower' : 'egg.cue.still';
}

/**
 * The fork's branch already tried (AI first-timer round 2b: "This branch is not home" came twice for the same branch,
 * which looks just like the other from inside): once the fish has been up the other branch, a pale "tried · not home"
 * mark at its mouth while the fish is near the fork. Remembered per fish.
 */
export class BranchMemory {
  private fish = '';
  private tried = false;

  /** Note this frame; returns whether the wrong branch has been tried. */
  note(w: World): boolean {
    const lay = returnLayout(w);
    if (w.fish.id !== this.fish) {
      this.fish = w.fish.id;
      this.tried = false;
    }
    if (!lay) return this.tried;
    const f = w.body.pos;
    if (f.x > lay.fork + WAY_CUES.branchIn && f.x < lay.riverEnd && Math.sign(f.z - lay.homeMouth) === -lay.homeSide) this.tried = true;
    return this.tried;
  }

  /** The mark, while near the fork after the wrong branch was tried. */
  mark(w: World, project: Project): ThreatMarker | null {
    if (!this.note(w)) return null;
    const lay = returnLayout(w);
    if (!lay) return null;
    const f = w.body.pos;
    if (f.x < lay.fork - WAY_CUES.branchNear || f.x > lay.fork + WAY_CUES.branchNear || Math.abs(f.z - lay.homeMouth) > lay.riverHalf) return null;
    const x = lay.fork + WAY_CUES.branchIn;
    const z = lay.homeMouth - lay.homeSide * lay.riverHalf * 0.5;
    return { ...placeOnScreen(project(x, Math.min(-0.8, f.y), z)), label: 'tried · not home', hot: false, kind: 'sighting' };
  }
}
