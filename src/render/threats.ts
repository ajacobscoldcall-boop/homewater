/**
 * Which threats are live right now, read from sim state (render and UI only).
 *
 * One list feeds three things:
 * - the HUD's threat markers and edge arrows (App.updateThreats), or, in Documentary view, the edge shadow;
 * - the play camera's soft look toward a hot threat (cameraRig.ts `CameraAim.threat`);
 * - the fish's startle and, in Documentary view, the shadow under a predator (Renderer).
 *
 * The warning times are the sim's: this only reads which state each predator is in.
 */
import type { World } from '../sim/world';
import type { Entity } from '../sim/types';
import { dist } from '../sim/vec';
import { crowdOpening, femaleReddView, reddSitesView } from '../sim/stages/spawn';
import { INTAKE_X0, INTAKE_X1 } from '../sim/challenges/dryRun';
import { fryView } from '../sim/stages/fry';
import { smoltView } from '../sim/stages/smolt';

/** "Running dry": the intake is marked while it warns or pumps and the fish is within this many units of its screen. */
export const INTAKE_MARKER_RANGE = 16;
/** ...and hot (an attack in progress) within this many. */
const INTAKE_HOT = 4.5;

/** Predator states that are an attack in progress. */
export const HOT = new Set(['chase', 'strike', 'lunge', 'charge', 'dive', 'hooked']);
/** Predator states worth a warning (an attack included). */
export const WARN = new Set(['warn', ...HOT]);
/** A swinging lure within this many units gets a marker. */
export const LURE_MARKER_RANGE = 9;
/** The redd-site choice's marker labels, and how far above the bed they sit (a little over the gravel). */
export const SITE_LABELS = { busy: 'best gravel · busy', quiet: 'fine gravel · quiet' } as const;
const SITE_MARKER_LIFT = 0.8;
/** A sculpin probing this close to the fish is marked hot (egg stage units). */
const SCULPIN_NEAR = 0.6;
/**
 * A rival on the grounds closer than this to the player's fish is marked this far out on its side instead, so its ring
 * sits beside the fish rather than over it (AI Wild playtest 2: rival rings drawn on the player's own female).
 */
export const RIVAL_BESIDE = 1.6;

export interface ActiveThreat {
  /** Entity id, or -1 for a synthetic cue (the spawning "now"). */
  id: number;
  kind: string;
  /** Where the marker goes (for strikes from above: over the strike spot at the fish's depth). */
  marker: { x: number; y: number; z: number };
  /** Where the animal itself is (the camera looks toward this). */
  at: { x: number; y: number; z: number };
  label: string;
  hot: boolean;
  /** An opening for the player (green), not a threat. */
  opening?: boolean;
  /** A lure on the swing: a tell, not yet an attack. */
  tell?: boolean;
  /**
   * While a hunter warns in the lake, the smolt run or the sea: how much of its warning is left (1 full, 0 when it
   * comes), drawn as a pie inside the marker's ring that empties as the strike nears (AI playtests, 11 Dec: "as it
   * comes" and "as it closes in" could not be timed from the screen).
   */
  left?: number;
}

/** Seconds of warning a full clock stands for: a warning longer than this shows full until it is this close. */
export const WARN_CLOCK_FULL = 2.5;
/** Hunters whose warning timer counts down to their strike, by stage. */
const CLOCK_STAGES = new Set(['fry', 'smolt', 'ocean']);
const CLOCK_KINDS = new Set(['trout', 'merganser', 'seal', 'birdShadow', 'orca', 'shark']);

/**
 * What to do, on the marker itself, where one answer fits every warning of that kind (AI playtests, 11 Dec: the
 * smolt run's bird and merganser came with two markers and one line, and the right move for each was not on screen).
 */
const ACTION: Partial<Record<string, Partial<Record<string, string>>>> = {
  smolt: { birdShadow: 'dive', merganser: 'burst past', seal: 'still, burst on lunge', trout: 'burst on' },
  fry: { merganser: 'dive deep' },
  // AI first-timer round 2: the HOOKED ring said nothing to do.
  return: { lure: 'burst' },
};

/** The labels on markers, by entity kind. */
export function labelFor(w: World, kind: string): string | undefined {
  const LABEL: Partial<Record<string, string>> = { lure: 'hooked', shark: 'shark', trout: w.stageId === 'fry' ? 'dolly varden' : 'char', birdShadow: 'bird', merganser: 'merganser', seal: 'seal', orca: 'orca', bear: 'bear', rival: 'rival', gull: 'gull', sculpin: 'sculpin' };
  return LABEL[kind];
}

/** Threats that are warning or attacking, the swinging lure near the fish, and the spawning "now". */
export function activeThreats(w: World): ActiveThreat[] {
  const out: ActiveThreat[] = [];
  const fish = w.body.pos;
  for (const e of w.entities) {
    if (!e.alive) continue;
    const label = labelFor(w, e.kind);
    if (e.kind === 'intake') {
      if (e.state === 'idle') continue;
      const sx = Math.max(INTAKE_X0, Math.min(INTAKE_X1, fish.x));
      const d = Math.hypot(sx - fish.x, e.pos.z - fish.z);
      if (d > INTAKE_MARKER_RANGE) continue;
      const at = { x: sx, y: Math.min(fish.y, w.arena.surfaceY - 0.3), z: e.pos.z };
      out.push({ id: e.id, kind: e.kind, marker: at, at, label: 'intake', hot: e.state === 'pump' && d < INTAKE_HOT });
      continue;
    }
    if (!label) continue;
    const rivalActive = (e.kind === 'rival' && e.state === 'approach') || (e.kind === 'sculpin' && e.state !== 'leave');
    if (e.kind === 'lure' && e.state === 'swing' && dist(e.pos, fish) < LURE_MARKER_RANGE) {
      out.push({ id: e.id, kind: e.kind, marker: { ...e.pos }, at: { ...e.pos }, label: 'lure', hot: false, tell: true });
      continue;
    }
    if (!WARN.has(e.state) && !rivalActive) continue;
    // Chasing a school-mate (smolt run): not this fish's danger, so no marker that would send it bursting off alone.
    if ((e.kind === 'trout' || e.kind === 'merganser') && e.state === 'chase' && e.value) continue;
    let target = e.kind === 'bear' && e.home ? e.home : e.pos;
    if (e.kind === 'rival') {
      const dx = e.pos.x - fish.x;
      const dz = e.pos.z - fish.z;
      const d = Math.hypot(dx, dz);
      if (d < RIVAL_BESIDE) {
        // Beside the fish on the rival's side (straight ahead of it if right on top).
        const k = d > 1e-3 ? RIVAL_BESIDE / d : 0;
        target = d > 1e-3 ? { x: fish.x + dx * k, y: e.pos.y, z: fish.z + dz * k } : { x: fish.x + Math.cos(w.body.yaw) * RIVAL_BESIDE, y: e.pos.y, z: fish.z + Math.sin(w.body.yaw) * RIVAL_BESIDE };
      }
    }
    // Strikes from above (bears, birds) are marked over the spot they will hit, at the fish's depth, so the marker
    // sits in view near the fish rather than up at the surface (feel pass).
    const fromAbove = e.kind === 'bear' || e.kind === 'birdShadow' || e.kind === 'gull' || (e.kind === 'merganser' && e.state === 'warn');
    const y = fromAbove ? Math.min(fish.y, w.arena.surfaceY - 0.3) : target.y;
    // A sculpin is marked at the spot it is probing; it is an attack in progress while it probes within reach of the fish.
    const sculpinHot = e.kind === 'sculpin' && (e.state === 'strike' || (e.state === 'probe' && !!e.home && Math.hypot(e.home.x - fish.x, e.home.z - fish.z) < SCULPIN_NEAR));
    // In the estuary a gull's dive is for a moment, back up into the brackish water after (AI Wild playtest 2b).
    const act = w.stageId === 'smolt' && e.kind === 'birdShadow' && smoltView(w)?.section === 'estuary' ? 'dive, then up' : ACTION[w.stageId]?.[e.kind];
    const clock = e.state === 'warn' && CLOCK_KINDS.has(e.kind) && CLOCK_STAGES.has(w.stageId) ? Math.max(0, Math.min(1, e.timer / WARN_CLOCK_FULL)) : undefined;
    out.push({ id: e.id, kind: e.kind, marker: { x: target.x, y, z: target.z }, at: { ...e.pos }, label: act ? `${label} · ${act}` : label, hot: HOT.has(e.state) || sculpinHot, ...(clock !== undefined ? { left: clock } : {}) });
  }
  // The jack's opening: beside a crowd pair whose males are fighting, else beside the player's own female.
  const crowdOpen = w.stageId === 'spawn' ? crowdOpening(w) : null;
  const female = w.live('female')[0];
  if (crowdOpen) out.push({ id: -1, kind: 'opening', marker: { ...crowdOpen.pos }, at: { ...crowdOpen.pos }, label: 'now', hot: true, opening: true });
  else if (female && w.stageId === 'spawn' && w.live('rival').some((r) => r.state === 'fight')) out.push({ id: -1, kind: 'opening', marker: { ...female.pos }, at: { ...female.pos }, label: 'now', hot: true, opening: true });
  out.push(...fryEscapes(w));
  out.push(...channelMarks(w));
  // A female's two marked redd sites, named until she begins her redd (src/sim/stages/spawn/reddChoice.ts).
  const sites = w.stageId === 'spawn' ? reddSitesView(w) : null;
  if (sites && sites.chosen === null) {
    const y = (s: { x: number; z: number }) => w.arena.floor(s.x, s.z) + SITE_MARKER_LIFT;
    out.push({ id: -2, kind: 'site', marker: { x: sites.busy.x, y: y(sites.busy), z: sites.busy.z }, at: { ...sites.busy }, label: SITE_LABELS.busy, hot: false, opening: true });
    out.push({ id: -3, kind: 'site', marker: { x: sites.quiet.x, y: y(sites.quiet), z: sites.quiet.z }, at: { ...sites.quiet }, label: SITE_LABELS.quiet, hot: false, opening: true });
  }
  // Her own redd while she is away from it (AI Wild playtest 2: after charging a rival nothing showed where it was).
  const own = femaleReddView(w);
  if (own && !own.over) {
    const at = { x: own.x, y: w.arena.floor(own.x, own.z) + SITE_MARKER_LIFT, z: own.z };
    out.push({ id: -6, kind: 'redd', marker: at, at, label: 'your redd', hot: false, opening: true });
  }
  return out;
}

/** The threat the camera should bring on screen: the nearest attack, else the nearest warning (no tells, openings or rivals). */
export function threatFocus(list: readonly ActiveThreat[], fish: { x: number; y: number; z: number }): { threat: ActiveThreat; weight: number } | null {
  let best: ActiveThreat | null = null;
  let bestScore = Infinity;
  for (const t of list) {
    if (t.tell || t.opening || t.kind === 'rival') continue;
    const d = Math.hypot(t.at.x - fish.x, t.at.y - fish.y, t.at.z - fish.z);
    const score = d * (t.hot ? 0.5 : 1);
    if (score < bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best ? { threat: best, weight: best.hot ? 1 : 0.6 } : null;
}

/** Predators that swim (their shadow on the bed is a Documentary-view cue). */
export const SWIMMERS: ReadonlySet<string> = new Set(['trout', 'seal', 'orca', 'shark', 'merganser', 'sculpin']);

export type { Entity };

/** The lake's escape cues (fryEscapes): how far round the fish to look for deep water, and how fine. */
export const FRY_ESCAPE = {
  /** Look this far (u) for water deeper than the merganser's reach. */
  searchRadius: 16,
  /** Bed this much deeper than the reach counts as deep water (u). */
  deepMargin: 1.5,
  /** The weeds are marked while a Dolly Varden comes for a fry within this many units of the weed edge. */
  weedsNear: 9,
};

/**
 * Where to go, marked in the lake (green "opening" markers, not threats): "deep water" at the nearest water deeper
 * than a merganser can follow while one hunts a fry that can't get clear where it is (over the weed shelf), and
 * "weeds" at the weed edge while a Dolly Varden comes for a fry near it. AI playtests (11 Dec): "out past the weeds"
 * and "dart into the weeds" could not be found from the screen; with the way known, the literal player escaped every
 * merganser from the middle of the shelf, even a second late.
 */
export function fryEscapes(w: World): ActiveThreat[] {
  const v = fryView(w);
  // Spring's choice (AI Wild playtest 2: lost in the shallows, a fry stayed a year by accident): the way out and the
  // weeds to wait in are both marked, so leaving and staying are each something the player does.
  if (v?.phase === 'decide') {
    const y = w.body.pos.y;
    const out: ActiveThreat[] = [];
    const exit = { x: v.outletX, y, z: 0 };
    out.push({ id: -7, kind: 'outlet', marker: exit, at: exit, label: 'outlet · leave', hot: false, opening: true });
    if (!v.inWeeds) {
      const weeds = { x: v.weedEdge - 1.5, y, z: w.body.pos.z };
      // Its own kind: not the escape's "weeds", whose appearance the sound hears as a way out from a hunter (review 10).
      out.push({ id: -8, kind: 'stay', marker: weeds, at: weeds, label: 'weeds · stay', hot: false, opening: true });
    }
    return out;
  }
  if (!v || (v.phase !== 'summer' && v.phase !== 'second' && v.phase !== 'lesson')) return [];
  const out: ActiveThreat[] = [];
  const fish = w.body.pos;
  const surf = w.arena.surfaceY;
  const reach = w.p.get('fry.mergReach');
  const merg = w.live('merganser').some((m) => m.state === 'warn' || m.state === 'dive' || m.state === 'chase');
  if (merg && surf - fish.y < reach && surf - w.arena.floor(fish.x, fish.z) < reach + FRY_ESCAPE.deepMargin) {
    const spot = nearestDeep(w, reach + FRY_ESCAPE.deepMargin);
    if (spot) {
      const at = { x: spot.x, y: surf - reach - 1, z: spot.z };
      out.push({ id: -4, kind: 'deep', marker: at, at, label: 'deep water', hot: false, opening: true });
    }
  }
  const char = w.live('trout').some((t) => t.state === 'warn' || t.state === 'chase');
  // In the weed-edge lesson always (its char never loses a fry by distance: the weeds are the way out), else near them.
  if (char && !v.inWeeds && (v.phase === 'lesson' || fish.x < v.weedEdge + FRY_ESCAPE.weedsNear)) {
    const at = { x: v.weedEdge - 1.5, y: fish.y, z: fish.z };
    out.push({ id: -5, kind: 'weeds', marker: at, at, label: 'weeds', hot: false, opening: true });
  }
  return out;
}

/**
 * The smolt run's split (AI Wild playtest 2b: at night the island, the roots and the second channel could not be seen,
 * and holding right three times came out in the main channel): while the split's line is up and no channel is taken,
 * a mark on the side channel's water ahead and one on the main channel's middle, each saying what it is.
 */
export function channelMarks(w: World): ActiveThreat[] {
  const c = smoltView(w)?.channel;
  if (!c || !c.ahead || c.chosen) return [];
  const fish = w.body.pos;
  // On the side channel's own water: at its start while the fish comes up to the split (fixed, so steering at it
  // gets there), then `lead` u ahead along it, up to the island's nose where the choice is made.
  if (fish.x > c.mouth.x + CHANNEL_MARK.into) return [];
  const x = Math.min(c.mouth.x + CHANNEL_MARK.into, Math.max(c.x0 + CHANNEL_MARK.start, fish.x + CHANNEL_MARK.lead));
  const side = { x, y: Math.max(w.arena.floor(x, c.sideZ(x)) + 0.6, Math.min(-0.8, fish.y)), z: c.sideZ(x) };
  const main = { x, y: Math.max(w.arena.floor(x, 0) + 0.6, Math.min(-0.8, fish.y)), z: 0 };
  return [
    { id: -9, kind: 'channel', marker: side, at: side, label: 'side channel · slow, roots', hot: false, opening: true },
    { id: -10, kind: 'channel', marker: main, at: main, label: 'main channel · fast, open', hot: false, opening: true },
  ];
}

/** Where the split's marks sit: from `start` u into the split, `lead` u ahead of the fish, to `into` u past the island's nose. */
export const CHANNEL_MARK = { start: 3, lead: 8, into: 2 };

/** The nearest point (x, z) within FRY_ESCAPE.searchRadius whose bed is at least `depth` below the surface, or null. */
function nearestDeep(w: World, depth: number): { x: number; z: number } | null {
  const fish = w.body.pos;
  const a = w.arena;
  for (let r = 1; r <= FRY_ESCAPE.searchRadius; r += 1) {
    let best: { x: number; z: number } | null = null;
    let bestBed = Infinity;
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const x = fish.x + Math.cos(ang) * r;
      const z = fish.z + Math.sin(ang) * r;
      if (x < a.min.x || x > a.max.x || z < a.min.z || z > a.max.z) continue;
      const bed = a.floor(x, z);
      // A little past the drop-off, so the mark is out over the deep, not on its lip.
      const x2 = x + Math.cos(ang) * 2;
      const z2 = z + Math.sin(ang) * 2;
      if (a.surfaceY - bed >= depth && a.surfaceY - a.floor(x2, z2) >= depth && bed < bestBed) {
        bestBed = bed;
        best = { x: x2, z: z2 };
      }
    }
    if (best) return best;
  }
  return null;
}
