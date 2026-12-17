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
import { crowdOpening, femaleReddView, maleMateView, reddSitesView } from '../sim/stages/spawn';
import { bearSwipeAtHer } from '../sim/stages/spawn/seasonPass';
import { INTAKE_X0, INTAKE_X1 } from '../sim/challenges/dryRun';
import { fryView } from '../sim/stages/fry';
import { smoltBirdCover, smoltView } from '../sim/stages/smolt';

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
/** A large male's female: her mark's words, and how far above her it sits. */
export const MATE_LABELS = { away: 'her · get beside her', ready: 'her · ready: beside her now', beside: 'her' } as const;
const MATE_MARKER_LIFT = 0.6;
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
/** The timer each warning began with, kept per entity (a new warning starts with a higher timer). */
const warnBegan = new WeakMap<Entity, number>();

/**
 * What a full clock stands for. A bear on the return: its own warning, so the pie starts full however long the warning
 * is (AI phone and Wild playtests 6: a 1.95 s Wild bear warning against a 2.5 s full clock showed a quarter of the pie
 * gone on the first frame, and a slow reader saw three quarters gone). Others: WARN_CLOCK_FULL.
 */
export function clockFull(w: World, e: Entity): number {
  if (e.kind !== 'bear' || (w.stageId !== 'return' && w.stageId !== 'spawn')) return WARN_CLOCK_FULL;
  const began = warnBegan.get(e);
  if (began === undefined || e.timer > began + 1e-6) {
    warnBegan.set(e, e.timer);
    return Math.max(e.timer, 1e-3);
  }
  return Math.max(began, 1e-3);
}

/** Hunters whose warning timer counts down to their strike, by stage. */
const CLOCK_STAGES = new Set(['fry', 'smolt', 'ocean', 'return']);
// River bears too (AI Wild playtest 3: from the bear's mark to the swipe could not be timed).
const CLOCK_KINDS = new Set(['trout', 'merganser', 'seal', 'birdShadow', 'orca', 'shark', 'bear']);

/**
 * What to do, on the marker itself, where one answer fits every warning of that kind (AI playtests, 11 Dec: the
 * smolt run's bird and merganser came with two markers and one line, and the right move for each was not on screen).
 */
const ACTION: Partial<Record<string, Partial<Record<string, string>>>> = {
  smolt: { birdShadow: 'dive', merganser: 'burst past', trout: 'burst on' },
  fry: { merganser: 'dive deep' },
  // AI first-timer round 2: the HOOKED ring said nothing to do.
  return: { lure: 'burst' },
};

/**
 * What a hunter's mark says to do, where one answer depends on where the fish is (AI first-timer, round three):
 * - a merganser over the lake's weed shelf, or a bird over the smolt run's shallow edge, where diving only noses the fish
 *   into the bed: out to deep water first (the deep water mark), then dive;
 * - a seal while it lunges (its pie has run out; from 24-30 u off in the estuary the lunge itself is out of sight):
 *   now is the moment to burst;
 * - a gull in the estuary: dive for a moment, then back up into the brackish water (AI Wild playtest 2b).
 */
export function actionFor(w: World, e: Entity): string | undefined {
  // The grounds bear's swipe coming at this fish (AI Wild playtest 7): a burst in any direction within about 0.8 s
  // of its warning gets clear (the literal player, 16 seeds each, both difficulties); keeping still never does.
  if (w.stageId === 'spawn' && e.kind === 'bear' && e.state === 'warn' && bearSwipeAtHer(w)) return 'burst now';
  if (w.stageId === 'smolt' && e.kind === 'birdShadow' && smoltView(w)?.section === 'estuary') return 'dive, then up';
  // A seal: which way to turn to have it beside you, then still (the smolt run) or on (at sea), and burst ahead, across
  // its path, as it lunges (AI phone playtest 6: "side-on and burst" never said which way, and the player burst
  // straight at it; at sea the literal player turning away from the lunge was taken 11 times in 60, turning to have it
  // beside first 0 times).
  if ((w.stageId === 'smolt' || w.stageId === 'ocean') && e.kind === 'seal') return sealWords(w, e);
  // A merganser in the lake, warning, diving or chasing: the one read the chip and the deep water mark use too
  // (fryBirdRead; AI Wild playtest 7: "merganser · dive deep" beside "too shallow here" once the bird had dived).
  const birdRead = w.stageId === 'fry' && e.kind === 'merganser' && LAKE_BIRD_HUNTS.has(e.state) ? fryBirdRead(w) : null;
  if (birdRead === 'shallow') return 'out to deep water';
  // A Dolly Varden hunting the fry (AI first-timer round 4: in the deep by day an unlabelled mark turned red and the
  // fry was taken): near the weeds, into them (the weeds mark shows); out in open water, swim on away from it.
  // A Dolly Varden and a merganser at once (AI phone playtest 6: "into the weeds" on the char's mark and "out past the
  // weeds… dive" on the bird's line, and the player swam into the char): fryTwoHunters.
  const two = w.stageId === 'fry' && (e.kind === 'trout' || e.kind === 'merganser') ? fryTwoHunters(w) : null;
  if (two && e.kind === 'trout' && (e.state === 'warn' || e.state === 'chase')) return two.agree ? TWO_HUNTERS.charAway : two.first === 'char' ? TWO_HUNTERS.charFirst : TWO_HUNTERS.next;
  if (two && !two.agree && e.kind === 'merganser' && two.first === 'char') return TWO_HUNTERS.next;
  if (w.stageId === 'fry' && e.kind === 'trout' && (e.state === 'warn' || e.state === 'chase')) return fryCharWay(w) === 'weeds' ? 'into the weeds' : 'swim on away';
  if (birdRead === 'deep') return 'stay deep';
  if (e.state === 'warn' && w.stageId === 'smolt' && e.kind === 'birdShadow' && tooShallowToDive(w)) return 'burst to deep water';
  // At sea an orca or a salmon shark charges in a straight line at where the fish is when its warning ends (ocean.ts
  // stepCharger): the move is to have it beside you and swim (AI first-timer round 5: "SHARK", "ORCA · ON YOUR LEFT"
  // and a caption saying "swim across its path" left a player circling, not knowing which way across was).
  if (w.stageId === 'ocean' && (e.kind === 'shark' || e.kind === 'orca') && e.state === 'warn') return acrossWords(w, e);
  return ACTION[w.stageId]?.[e.kind];
}

/** The words on the two hunters' marks in the lake (fryTwoHunters). */
/** Off for before-and-after probes (tests only): the lake's marks as they were with both hunters about. */
export const TWO_HUNTERS_ON = { on: true };
export const TWO_HUNTERS = { charFirst: 'first: into the weeds', charAway: 'swim on away, deep', next: 'next' } as const;

/**
 * A Dolly Varden and a merganser hunting the fry at once (AI phone playtest 6). Out in open water one order is true for
 * both (`agree`): swim on away from the char and deep, into the dark where it loses sight and below the bird's reach.
 * Near the weeds the two ways out are opposite (the weed bed hides a fry from a char, but the bird reaches the whole
 * shelf), so the one that strikes first (`first`: the less time left before its chase or dive) gets the marks and the
 * words, and the other's mark says "next". Null unless both hunt. Pure.
 */
export function fryTwoHunters(w: World): { first: 'char' | 'merganser'; agree: boolean } | null {
  if (w.stageId !== 'fry' || !TWO_HUNTERS_ON.on) return null;
  const chars = w.live('trout').filter((t) => t.state === 'warn' || t.state === 'chase');
  const birds = w.live('merganser').filter((m) => m.state === 'warn' || m.state === 'dive' || m.state === 'chase');
  if (!chars.length || !birds.length) return null;
  const way = fryCharWay(w);
  if (!way) return null;
  const tc = Math.min(...chars.map((t) => (t.state === 'chase' ? 0 : Math.max(0, t.timer))));
  // A merganser's warning ends in a dive before its chase (fry.ts: 0.5 s).
  const tm = Math.min(...birds.map((m) => (m.state === 'warn' ? Math.max(0, m.timer) + FRY_DIVE_TIME : 0)));
  return { first: tc <= tm ? 'char' : 'merganser', agree: way === 'away' };
}
const FRY_DIVE_TIME = 0.5;

/** The sea's chargers: a turn this small (rad) or less counts as already across its path. */
export const ACROSS = {
  /** Within this of having the hunter square beside it (rad), the fish is already across: "swim on". */
  done: 0.5,
  /** Within this of the hunter straight ahead or behind (rad), either turn is as good: each hunter keeps one side (by id). */
  tie: 0.35,
} as const;

/**
 * Which way to turn to swim across a charger's path: put it square beside the fish (the smaller turn), or swim on if it
 * is already there. Pure. +1 right (the steerRight key raises the yaw), -1 left, 0 swim on.
 */
export function acrossTurn(w: World, e: Entity): -1 | 0 | 1 {
  const fish = w.body.pos;
  const bearing = Math.atan2(e.pos.z - fish.z, e.pos.x - fish.x);
  const b = wrap(bearing - w.body.yaw);
  // Heading square to the line to the hunter: b - π/2 (turn right) or b + π/2 (turn left), as turns from now.
  const right = wrap(b - Math.PI / 2);
  const left = wrap(b + Math.PI / 2);
  const best = Math.abs(right) <= Math.abs(left) ? right : left;
  if (Math.abs(best) <= ACROSS.done) return 0;
  const ahead = Math.abs(b) < ACROSS.tie || Math.abs(b) > Math.PI - ACROSS.tie;
  if (ahead) return e.id % 2 ? 1 : -1;
  return best > 0 ? 1 : -1;
}

/** The words for acrossTurn. */
export const ACROSS_WORDS = { left: 'turn left: put it beside you', right: 'turn right: put it beside you', on: 'beside you: swim on across' } as const;

/** A seal's words (sealWords), on the smolt run (hold still side-on) and at sea (keep swimming with it beside you). */
export const SEAL_WORDS = {
  smolt: { left: 'turn left, side-on, still', right: 'turn right, side-on, still', on: 'side-on: still, burst on lunge' },
  ocean: { left: 'turn left: put it beside you', right: 'turn right: put it beside you', on: 'beside you: burst on lunge' },
  lunge: 'lunging: burst ahead',
} as const;

/**
 * Which way to turn to be side-on to a seal on the smolt run: square to the line to it, facing the side with more
 * water (away from the nearer bank: the move the estuary's literal player lived by, aifixWild2.test.ts), or the
 * smaller turn mid-river. +1 right, -1 left, 0 already side-on (within ACROSS.done). Pure.
 */
export function sealSideTurn(w: World, e: Entity): -1 | 0 | 1 {
  const fish = w.body.pos;
  const b = Math.atan2(e.pos.z - fish.z, e.pos.x - fish.x);
  const toRight = wrap(b - Math.PI / 2 - w.body.yaw);
  const toLeft = wrap(b + Math.PI / 2 - w.body.yaw);
  // The heading's sideways (z) share: the side-on heading that points away from the nearer bank (toward z 0).
  const open = (h: number) => -Math.sin(w.body.yaw + h) * Math.sign(fish.z);
  const pick = Math.abs(fish.z) > SEAL_SIDE.mid ? (open(toRight) >= open(toLeft) ? toRight : toLeft) : Math.abs(toRight) <= Math.abs(toLeft) ? toRight : toLeft;
  if (Math.abs(pick) <= ACROSS.done) return 0;
  return pick > 0 ? 1 : -1;
}

/** Within this of the river's middle (u) either side-on heading has water enough: the smaller turn. */
export const SEAL_SIDE = { mid: 1 } as const;

function sealWords(w: World, e: Entity): string | undefined {
  if (e.state === 'lunge') return SEAL_WORDS.lunge;
  if (e.state !== 'warn') return undefined;
  const words = w.stageId === 'smolt' ? SEAL_WORDS.smolt : SEAL_WORDS.ocean;
  const t = w.stageId === 'smolt' ? sealSideTurn(w, e) : acrossTurn(w, e);
  return t < 0 ? words.left : t > 0 ? words.right : words.on;
}

function acrossWords(w: World, e: Entity): string {
  const t = acrossTurn(w, e);
  return t < 0 ? ACROSS_WORDS.left : t > 0 ? ACROSS_WORDS.right : ACROSS_WORDS.on;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** A lake merganser's hunting states (on the surface warning, diving, chasing underwater). */
export const LAKE_BIRD_HUNTS: ReadonlySet<string> = new Set(['warn', 'dive', 'chase']);

/**
 * Where the fry stands against a merganser, by the sim's own rule (fry.ts: it chases while the fry is shallower than
 * `fry.mergReach`): 'deep' below its reach, 'dive' within it over water deep enough to get below it, 'shallow' over
 * water that isn't (the weed shelf, which slopes from the shore to about the bird's reach at its edge: out to deep
 * water first). One read for the chip, the bird's mark and the deep water mark, so they never say different things
 * (AI Wild playtest 7: the chip said "deep enough" and, half a second later with no input, "too shallow here", while
 * the bird's mark said "dive deep"). Over the shelf "deep" needs `FRY_ESCAPE.shelfClear` below the reach: a fry
 * pressed on a bed at the reach rocks across it (the playtest's flicker), and swimming out is the sure way there. Pure.
 */
export function fryBirdRead(w: World, fish?: { x: number; y: number; z: number }): 'deep' | 'dive' | 'shallow' {
  const now = rawBirdRead(w, fish ?? w.body.pos);
  if (fish || FRY_ESCAPE.readHold <= 0) return now;
  // The fry's own reading is held for every reader alike (AI first-timer round 9, T136: the chip, which held its words
  // half a second against flicker, still said "the bird can reach you: dive" while the bird's mark, read afresh,
  // already said "stay deep"): "deep enough" must hold `readHold` s of sim time before it replaces a danger reading.
  // Only along the fry's own way through the water: a jump in place or time (a resume, a tool or test placing the fish)
  // reads afresh.
  const b = w.body.pos;
  const h = birdHolds.get(w);
  const dt = h ? w.time - h.last : 0;
  const moved = h ? Math.hypot(b.x - h.x, b.y - h.y, b.z - h.z) : 0;
  if (h && dt === 0 && moved === 0) return h.read;
  // A reading of danger (dive, too shallow) shows at once, so no way out is ever late; only "deep enough" waits.
  if (!h || dt <= 0 || dt > FRY_ESCAPE.readJump || moved > FRY_ESCAPE.readJumpU || h.read === now || now !== 'deep') {
    birdHolds.set(w, { read: now, cand: now, at: w.time, last: w.time, x: b.x, y: b.y, z: b.z });
    return now;
  }
  h.last = w.time;
  h.x = b.x;
  h.y = b.y;
  h.z = b.z;
  if (h.cand !== now) {
    h.cand = now;
    h.at = w.time;
  }
  if (w.time - h.at >= FRY_ESCAPE.readHold) h.read = now;
  return h.read;
}

/** The fry's held bird reading, per world (fryBirdRead): what it reads, the new reading waiting, since when, and where and when it was last read. */
const birdHolds = new WeakMap<World, { read: 'deep' | 'dive' | 'shallow'; cand: 'deep' | 'dive' | 'shallow'; at: number; last: number; x: number; y: number; z: number }>();

function rawBirdRead(w: World, fish: { x: number; y: number; z: number }): 'deep' | 'dive' | 'shallow' {
  const surf = w.arena.surfaceY;
  const reach = w.p.get('fry.mergReach');
  const depth = surf - fish.y;
  const shelf = surf - w.arena.floor(fish.x, fish.z) < reach + FRY_ESCAPE.deepMargin;
  if (shelf) return depth >= reach + FRY_ESCAPE.shelfClear ? 'deep' : 'shallow';
  return depth >= reach ? 'deep' : 'dive';
}

/** The fish can't get below the bird's reach where it is: the bed is within it (and, on the smolt run, no cover overhead). */
export function tooShallowToDive(w: World): boolean {
  const fish = w.body.pos;
  const surf = w.arena.surfaceY;
  if (w.stageId === 'fry') return fryBirdRead(w) === 'shallow';
  if (w.stageId === 'smolt') return !smoltBirdCover(w, fish) && surf - fish.y < w.p.get('smolt.birdReachDepth') && surf - w.arena.floor(fish.x, fish.z) < w.p.get('smolt.birdReachDepth') + SMOLT_ESCAPE.deepMargin;
  return false;
}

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
    const act = actionFor(w, e);
    // The spawning grounds' bear too (AI Wild playtest 7: its ring sat on her with no countdown).
    const clocked = CLOCK_STAGES.has(w.stageId) || (w.stageId === 'spawn' && e.kind === 'bear');
    const clock = e.state === 'warn' && CLOCK_KINDS.has(e.kind) && clocked ? Math.max(0, Math.min(1, e.timer / clockFull(w, e))) : undefined;
    out.push({ id: e.id, kind: e.kind, marker: { x: target.x, y, z: target.z }, at: { ...e.pos }, label: act ? `${label} · ${act}` : label, hot: HOT.has(e.state) || sculpinHot, ...(clock !== undefined ? { left: clock } : {}) });
  }
  // The jack's opening: beside a crowd pair whose males are fighting, else beside the player's own female.
  const crowdOpen = w.stageId === 'spawn' ? crowdOpening(w) : null;
  const female = w.live('female')[0];
  if (crowdOpen) out.push({ id: -1, kind: 'opening', marker: { ...crowdOpen.pos }, at: { ...crowdOpen.pos }, label: 'now', hot: true, opening: true });
  else if (female && w.stageId === 'spawn' && w.live('rival').some((r) => r.state === 'fight')) out.push({ id: -1, kind: 'opening', marker: { ...female.pos }, at: { ...female.pos }, label: 'now', hot: true, opening: true });
  // A large male's female (AI Wild playtest 3: "She is ready to spawn. Get beside her, now." with nothing on screen
  // saying which fish was her, among a crowd). While she waits for him, her ring empties as her wait runs out.
  const mate = maleMateView(w);
  if (mate) {
    const at = { x: mate.pos.x, y: mate.pos.y + MATE_MARKER_LIFT, z: mate.pos.z };
    const label = mate.near ? MATE_LABELS.beside : mate.ready ? MATE_LABELS.ready : MATE_LABELS.away;
    out.push({ id: -11, kind: 'mate', marker: at, at, label, hot: mate.ready && !mate.near, opening: true, ...(mate.left !== undefined ? { left: mate.left } : {}) });
  }
  out.push(...fryEscapes(w));
  out.push(...smoltEscapes(w));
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
  /** The fry's reading against the bird turns to "deep enough" only once that has held this long (s of sim time; 0: read afresh each time). */
  readHold: 0.5,
  /** More than this much sim time (s) or this far (u) since the last reading is a jump, not the fry swimming: read afresh. */
  readJump: 0.25,
  readJumpU: 0.6,
  /** Bed this much deeper than the reach counts as deep water (u). */
  deepMargin: 1.5,
  /** Over shallower water (the weed shelf), the fry counts as below the bird's reach only this far below it (u). */
  shelfClear: 0.15,
  /**
   * The deep water ring is drawn below the fry, never above it: `dropPerU` × its distance from the fry plus `dropBase`,
   * at most `dropMax` (u) and never under `bedClear` above the bed there. Seen from the play camera, above and behind
   * the fry (steeply so over the sloping shelf), a ring at the fry's own depth some way off shows above it on screen
   * (AI Wild playtest 7: "deep water · swim out" drawn above a fry lying on the bed read as "go up"). Its words are
   * read from where the way out is (`at`, a little below the fry), so they never say dive over the shelf (AI
   * first-timer round 3: diving there drove the fry into the slope).
   */
  dropPerU: 0.5,
  dropBase: 0.3,
  dropMax: 3.5,
  bedClear: 1,
  /** The way out (`at`) sits this far below the fry. */
  atBelow: 0.3,
  /** The weeds are marked while a Dolly Varden comes for a fry within this many units of the weed edge. */
  weedsNear: 9,
  /** The weeds mark sits this far inside the weed edge (u), so it reads as "in there", not on a fry at the edge. */
  weedsInto: 4,
  /** ...and between these heights above the bed (u): among the weeds. */
  weedsAbove: 0.6,
  weedsTop: 2.2,
  /** ...where the water over the weeds is at least this deep (u). */
  weedsDepth: 1.6,
};

/** The z nearest `z` (toward the middle) where the water at x is at least `depth` deep. */
export function swimmableZ(w: World, x: number, z: number, depth: number): number {
  const a = w.arena;
  for (let d = 0; d <= Math.abs(z) + 0.01; d += 0.5) {
    const zz = z - Math.sign(z) * d;
    if (a.surfaceY - a.floor(x, zz) >= depth) return zz;
  }
  return 0;
}

/** The smolt run's escape cues (smoltEscapes). */
export const SMOLT_ESCAPE = {
  /** Bed this much deeper than a bird's reach counts as deep water (u). */
  deepMargin: 0.6,
  /** The mark sits this far down the river from the fish (u), in its middle. */
  ahead: 1.5,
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
  // With a Dolly Varden and a merganser at once near the weeds, only the first one's way out is marked (fryTwoHunters).
  const two = fryTwoHunters(w);
  const deepFirst = !two || two.agree || two.first === 'merganser';
  if (merg && deepFirst && fryBirdRead(w) === 'shallow') {
    const spot = nearestDeep(w, reach + FRY_ESCAPE.deepMargin);
    if (spot) {
      // Near the fry's own depth, not down in the deep (AI first-timer, round three: a mark below said "dive", and diving
      // on the shelf drove the fry into the slope), but never above it on screen (AI Wild playtest 7). It shows only
      // while the fry is over the shelf; out over the deep it goes, and the chip says dive.
      const off = Math.hypot(spot.x - fish.x, spot.z - fish.z);
      const drop = Math.min(FRY_ESCAPE.dropMax, FRY_ESCAPE.dropBase + FRY_ESCAPE.dropPerU * off);
      const low = w.arena.floor(spot.x, spot.z) + FRY_ESCAPE.bedClear;
      const marker = { x: spot.x, y: Math.min(surf - 0.4, Math.max(low, fish.y - drop)), z: spot.z };
      const at = { x: spot.x, y: Math.min(surf - 0.4, fish.y - FRY_ESCAPE.atBelow), z: spot.z };
      out.push({ id: -4, kind: 'deep', marker, at, label: 'deep water · swim out', hot: false, opening: true });
    }
  }
  if (fryCharWay(w) === 'weeds' && (!two || two.first === 'char')) {
    // Well inside the weed bed (AI first-timer, round three: 1.5 u in, the ring sat on a fry at the edge and could not
    // say where the weeds were), down among the weeds where the fry is above them, never above the water.
    // Across from the fry, but where the weed bed is deep enough to swim into: toward the lake's corners the shelf
    // runs up onto the shore, and a fry fleeing along the edge was sent at dry ground (the screen player of round three
    // died there, pinned at the weed edge).
    const x = v.weedEdge - FRY_ESCAPE.weedsInto;
    const z = swimmableZ(w, x, fish.z, FRY_ESCAPE.weedsDepth);
    const bed = w.arena.floor(x, z);
    const y = Math.max(bed + FRY_ESCAPE.weedsAbove, Math.min(fish.y, surf - 0.5, bed + FRY_ESCAPE.weedsTop));
    const at = { x, y, z };
    out.push({ id: -5, kind: 'weeds', marker: at, at, label: 'weeds', hot: false, opening: true });
  }
  return out;
}

/**
 * The way from a Dolly Varden hunting the fry: 'weeds' in the weed-edge lesson (its char never loses a fry by distance)
 * or near the weeds, 'away' out in open water (it loses a fry in dim water: fry.chaseSight), null with none hunting or
 * the fry already in the weeds.
 */
export function fryCharWay(w: World): 'weeds' | 'away' | null {
  const v = fryView(w);
  if (!v || v.inWeeds || (v.phase !== 'summer' && v.phase !== 'second' && v.phase !== 'lesson')) return null;
  if (!w.live('trout').some((t) => t.state === 'warn' || t.state === 'chase')) return null;
  return v.phase === 'lesson' || w.body.pos.x < v.weedEdge + FRY_ESCAPE.weedsNear ? 'weeds' : 'away';
}

/**
 * The smolt run's way out from a bird (AI first-timer, round three: over the main channel's shallow edge "dive" only
 * pressed the smolt into the bed, and the bird took it): while a bird's shadow warns and the fish is where it can't get
 * below the bird's reach, a "deep water" mark on the channel's deep middle, at the fish's depth (diving there is the
 * next move, which the chip then says).
 */
export function smoltEscapes(w: World): ActiveThreat[] {
  if (w.stageId !== 'smolt') return [];
  const pass = mergPass(w);
  const out: ActiveThreat[] = pass ? [pass] : [];
  if (!w.live('birdShadow').some((b) => b.state === 'warn') || !tooShallowToDive(w)) return out;
  const fish = w.body.pos;
  // Straight across to the river's deep middle: turning across the current also takes the fish off the line the bird
  // aimed along (it leads its target), and in mid-river a dive gets below its reach. With the probe's player (round
  // three), a mark a little ahead just inside the deep water was worse: a small turn kept the fish on the bird's line.
  const x = fish.x + SMOLT_ESCAPE.ahead;
  const at = { x, y: Math.min(w.arena.surfaceY - 0.4, fish.y), z: 0 };
  // A burst across (the probe's literal player on Wild: 48 of 72 at the edge lived swimming there, 72 of 72 bursting).
  out.push({ id: -11, kind: 'deep', marker: at, at, label: 'deep water · burst across', hot: false, opening: true });
  return out;
}

/** The merganser's way past (mergPass): its words. */
export const MERG_PASS_LABEL = 'past it · burst';

/**
 * Where to burst past a merganser on the smolt run (AI Wild playtest 8, T270-272: told to "burst past it downstream",
 * the player turned toward "downstream · to the sea" and burst, the bird right in its way, and was taken 1.5 s after
 * the warning). While a merganser warns, dives or chases this fish, a green mark down the river and off to the side
 * away from the bird's line (MERG_PASS; the other side if that is bank), moving on with the fish, so a player bursting
 * at it swims past the bird to one side instead of into it. Pure.
 */
export function mergPass(w: World): ActiveThreat | null {
  if (w.stageId !== 'smolt' || smoltView(w)?.section === 'estuary') {
    passLatch.delete(w);
    return null;
  }
  const fish = w.body.pos;
  const m = w.live('merganser').find((e) => e.state === 'warn' || e.state === 'dive' || (e.state === 'chase' && !e.value));
  if (!m) {
    passLatch.delete(w);
    return null;
  }
  // Once shown, the spot stays put for this bird's hunt (AI Wild playtest 9, death 1: worked out afresh each frame from
  // the bird and the fish, the mark moved three times while the player burst at it, right and up, then left, then
  // ahead and down). It goes once the fish has reached it or gone past it.
  const held = MERG_PASS.hold ? passLatch.get(w) : undefined;
  if (held && held.bird === m.id) {
    if (held.done) return null;
    if (Math.hypot(held.at.x - fish.x, held.at.z - fish.z) < MERG_PASS.reached || fish.x > held.at.x + MERG_PASS.past) {
      held.done = true;
      return null;
    }
    return { id: -13, kind: 'pass', marker: held.at, at: held.at, label: MERG_PASS_LABEL, hot: false, opening: true };
  }
  // Level with the bird, or a little down the river if the fish is already past it.
  const x = Math.max(m.pos.x, fish.x + MERG_PASS.ahead);
  // Open water all the way there (not the island, the side channel's roots or a bank).
  const open = (z: number) => {
    for (let i = 1; i <= 4; i++) {
      const px = fish.x + ((x - fish.x) * i) / 4;
      const pz = fish.z + ((z - fish.z) * i) / 4;
      if (w.arena.surfaceY - w.arena.floor(px, pz) < MERG_PASS.water) return false;
    }
    return true;
  };
  const off = fish.z - m.pos.z;
  let z = fish.z;
  if (Math.abs(off) < MERG_PASS.clear) {
    // Away from its line (toward the river's middle when right on it); the other way if that side is bank.
    const side = Math.abs(off) > 0.2 ? Math.sign(off) : fish.z > 0 ? -1 : 1;
    const a = m.pos.z + side * MERG_PASS.gap;
    const b = m.pos.z - side * MERG_PASS.gap;
    z = open(a) ? a : open(b) ? b : a;
  }
  const at = { x, y: Math.max(w.arena.floor(x, z) + 0.6, Math.min(w.arena.surfaceY - 0.6, fish.y)), z };
  if (MERG_PASS.hold) passLatch.set(w, { bird: m.id, at, done: false });
  return { id: -13, kind: 'pass', marker: at, at, label: MERG_PASS_LABEL, hot: false, opening: true };
}

/** The way-past spot as first shown, per world, for the merganser hunting now (mergPass). */
const passLatch = new WeakMap<World, { bird: number; at: { x: number; y: number; z: number }; done: boolean }>();

/** Forget the held way-past spot (tests that move the fish to see where a fresh one would go). */
export function forgetMergPass(w: World): void {
  passLatch.delete(w);
}

/**
 * mergPass: while the fish is within `clear` u of the merganser's line, the mark lies `gap` u to one side of the bird,
 * level with it (or `ahead` u down the river from a fish already past it); past that, straight on. `water`: open water
 * at least this deep (u) all the way there. The literal screen player (a lone fish on Wild, every other hunter gone,
 * reading 0.8 s late): following "downstream · to the sea" as before, taken 6 times in 24; following this mark, once
 * (tests/unit/aifixMarks8.test.ts). A mark that moved on with the fish, 34 degrees off straight down, did worse (4 in 24):
 * the turn took the fish off its run. `hold` (AI Wild playtest 9): the spot is kept from its first showing for that
 * bird's hunt, until the fish is within `reached` u of it or `past` u beyond it, then the mark goes (false: worked out
 * afresh every frame, as before).
 */
export const MERG_PASS = { gap: 4, ahead: 4, clear: 4, water: 1.2, hold: true, reached: 1.5, past: 0.5 };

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
