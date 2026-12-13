/**
 * Documentary view's quiet cues (AI Documentary playtest 6, docs/aiplay/fixes-documentary6.md). The view draws no
 * marks, so lines that said "(marked)", "the HOME mark" or "out of its reach" pointed at nothing. Here every place the
 * marks would show gets the cue the tester praised for the magnetic track: a soft light at the screen's edge toward it
 * while it is off screen, and, while it is on screen, a soft glow over the spot itself (no ring, no words).
 *
 * - way (blue): the way on: home at the fork or across the lake, the coast's home river, upstream in the home river,
 *   the falls' run and leap, the practice ledge, the smolt run's way to the sea, the egg's moving water and stone.
 * - safe (green): the way out of a danger: out of a bear's reach, past it while it rests, the lake's weeds or deep
 *   water while a hunter comes.
 * - food (gold): food out of sight (the lake's nearest swarm, the sea's thick patch or the nearest bite).
 *
 * Threats get their own edge (`docThreatEdge`): a bear's warning a rust-red light toward the bear, on screen or off,
 * distinct from the amber flash every warning and low fat share; a hunter's lunge a pale flash toward it, the moment to
 * burst that the marks' clocks show in the other view; any other threat off screen the old soft shadow.
 *
 * Pure, given a projection; screens/play.ts calls it each frame in Documentary view only. Tuning in `DOC_CUES`.
 */
import { threatFocus, type ActiveThreat } from '../render/threats';
import { placeOnScreen } from './vitals';
import { EDGE_SHADOW } from './hudConfig';

type Project = (x: number, y: number, z: number) => { x: number; y: number; behind: boolean };
type P3 = { x: number; y: number; z: number };

export type DocKind = 'way' | 'safe' | 'food';

export const DOC_CUES = {
  /** How strong the edge light is (opacity), by kind. */
  edge: { way: 0.75, safe: 0.9, food: 0.7 } as Record<DocKind, number>,
  /** The glow over a place on screen: its opacity by kind. */
  glow: { way: 0.8, safe: 0.9, food: 0.7 } as Record<DocKind, number>,
  /** A bear's warning: the rust-red edge toward it, and stronger as it strikes. */
  bear: 0.7,
  bearHot: 0.95,
  /** A hunter's lunge (or a char's chase): the pale flash toward it. */
  lunge: 0.85,
  /** Hunters whose attack is the moment to burst (smolt run, sea, lake). */
  lungeKinds: ['seal', 'orca', 'shark', 'trout', 'merganser'] as readonly string[],
  /** A place within this many units (u) of the fish is reached: no cue. */
  reached: 1.2,
  /** Fry: food is pointed to only while none lies within this many units (u). */
  fryFoodNear: 8,
} as const;

/** One place the marks would show, in priority order (the first that applies is the one cued). */
export interface DocWay {
  at: P3;
  kind: DocKind;
  /** Drawn in the world already while on screen (the track's glows, a food swarm's glow): only its edge light. */
  edgeOnly?: boolean;
  strength?: number;
}

export interface DocCue {
  edge: { angle: number; strength: number; kind: DocKind } | null;
  glow: { x: number; y: number; kind: DocKind; strength: number } | null;
}

/** The cue for the first place that applies: an edge light while it is off screen, else a glow over it. Pure. */
export function docWayCue(ways: readonly (DocWay | null | undefined)[], project: Project, fish?: P3): DocCue {
  for (const w of ways) {
    if (!w) continue;
    // Reached: the fish is there, so there is nothing to show (nor anything further down the list).
    if (fish && Math.hypot(w.at.x - fish.x, w.at.y - fish.y, w.at.z - fish.z) < DOC_CUES.reached) return { edge: null, glow: null };
    const p = placeOnScreen(project(w.at.x, w.at.y, w.at.z));
    if (p.off) return { edge: { angle: p.angle, strength: w.strength ?? DOC_CUES.edge[w.kind], kind: w.kind }, glow: null };
    if (w.edgeOnly) continue;
    return { edge: null, glow: { x: p.x, y: p.y, kind: w.kind, strength: DOC_CUES.glow[w.kind] } };
  }
  return { edge: null, glow: null };
}

/**
 * The world point a mark function would put its mark on (the marks project their one point once): lets the
 * Documentary cues use the same places as the marks without drawing them.
 */
export function markPoint(mark: (project: Project) => unknown): P3 | null {
  let at: P3 | null = null;
  const shown = mark((x, y, z) => {
    at = { x, y, z };
    return { x: 0.5, y: 0.5, behind: false };
  });
  return shown ? at : null;
}

/** A threat's edge in Documentary view (see the file's comment), or null. Pure. */
export function docThreatEdge(list: readonly ActiveThreat[], fish: P3, project: Project): { angle: number; strength: number; kind: 'bear' | 'lunge' | 'shadow' } | null {
  const f = threatFocus(list, fish);
  if (!f) return null;
  const t = f.threat;
  const p = placeOnScreen(project(t.at.x, t.at.y, t.at.z));
  if (t.kind === 'bear') return { angle: p.angle, strength: t.hot ? DOC_CUES.bearHot : DOC_CUES.bear, kind: 'bear' };
  if (t.hot && DOC_CUES.lungeKinds.includes(t.kind)) return { angle: p.angle, strength: DOC_CUES.lunge, kind: 'lunge' };
  if (!p.off) return null;
  return { angle: p.angle, strength: t.hot ? EDGE_SHADOW.hot : EDGE_SHADOW.warn, kind: 'shadow' };
}

/** The lake's nearest food while none is close (Documentary view: nothing else points to a swarm out of sight). */
export function fryFoodWay(food: readonly { alive: boolean; state?: string; pos: P3 }[], fish: P3): DocWay | null {
  let best: P3 | null = null;
  let bd = Infinity;
  for (const e of food) {
    if (!e.alive || e.state === 'winter') continue;
    const d = Math.hypot(e.pos.x - fish.x, e.pos.y - fish.y, e.pos.z - fish.z);
    if (d < bd) {
      bd = d;
      best = e.pos;
    }
  }
  return best && bd > DOC_CUES.fryFoodNear ? { at: best, kind: 'food' } : null;
}
