/**
 * The always-visible minimal HUD and the screen-space threat cues.
 *
 * - `Vitals`: energy (yolk for the alevin) and, on the return, fat (strength on the spawning grounds) as two thin
 *   rings in a fixed corner (in the lake a third, the spawning colours coming on), with an early fat warning from the recent rate of burn; on the return a water
 *   temperature chip that shows only when the water is near the heat-stress threshold. Written through HudView,
 *   so the DOM changes only when what is shown changes. The H details panel keeps the rest.
 * - `threatMarkers`: labelled rings and edge arrows for the default view.
 * - `edgeShadow`: Documentary view's cue for a threat off screen, a soft darkening at that edge.
 *
 * Tuning: hudConfig.ts.
 */
import type { World } from '../sim/world';
import type { ActiveThreat } from '../render/threats';
import { clockFull, fryBirdRead, fryTwoHunters, threatFocus } from '../render/threats';
import type { HudView, ThreatMarker, VitalRing } from './hudView';
import { h } from './dom';
import { alevinView, type AlevinView } from '../sim/stages/egg';
import { wrapAngle } from '../sim/vec';
import { caption } from './text';
import { fallsView, isLipBear } from '../sim/stages/falls';
import { lakeView } from '../sim/stages/returnLake';
import { heatStress, returnWaterView } from '../sim/stages/returnWater';
import { lethalTemp } from '../sim/stages/heatToll';
import type { TrackView } from '../sim/stages/return';
import { markerKeys, type NetPointers } from './markerLayout';
import { DRY_GRAVEL, dryDrawLow, dryNeedDepth, dryView, isDryRiffle } from '../sim/challenges/dryRun';
import { smoltView } from '../sim/stages/smolt';
import { spawnState } from '../sim/stages/spawn';
import { EDGE_SHADOW, MARK_FRAME, MARK_WORDS, RISE_WORDS, MARKER_CAP, MARKER_EDGE, NET_GAP, RETURN_HINTS, VITALS } from './hudConfig';

// Where-to-go chips (AI first-timer round 2): hooked, and the egg's silt.
import { STUCK, StuckWatch, holdChipId, hookChip, inRapids, rapidsProgress, siltChipId } from './wayCues';
import { eggWayCalm, eggWayChipId } from './eggWay';
import { bankChipId } from './riverWay';
import { sculpinChipId } from './sculpinWay';
type Project = (x: number, y: number, z: number) => { x: number; y: number; behind: boolean };

export type FatLevel = 'ok' | 'low' | 'critical';

/** Watches the fat store and says how soon it would run out at the recent rate of burn. */
export class FatWatch {
  private last = NaN;
  private rate = 0;
  private watched = 0;

  reset(): void {
    this.last = NaN;
    this.rate = 0;
    this.watched = 0;
  }

  /** Feed the fat level each frame; returns seconds left at the recent burn (Infinity if not burning). */
  update(fat: number, dt: number): number {
    if (dt > 0 && Number.isFinite(this.last)) {
      const burn = Math.max(0, (this.last - fat) / dt);
      this.rate += (burn - this.rate) * (1 - Math.exp(-VITALS.burn.rateFollow * dt));
      this.watched += dt;
    }
    this.last = fat;
    return this.secondsLeft(fat);
  }

  secondsLeft(fat: number): number {
    if (this.watched < VITALS.burn.minWatch || this.rate <= 1e-6) return Infinity;
    return fat / this.rate;
  }
}

/** How worried the fat ring should look, from the level and the time left at the recent burn. */
export function fatLevel(fat: number, secondsLeft: number): FatLevel {
  const b = VITALS.burn;
  if (fat < VITALS.fat.critical || secondsLeft < b.criticalSeconds) return 'critical';
  if (fat < VITALS.fat.low || secondsLeft < b.warnSeconds) return 'low';
  return 'ok';
}

export function energyLevel(v: number): FatLevel {
  return v < VITALS.energy.critical ? 'critical' : v < VITALS.energy.low ? 'low' : 'ok';
}

/** The estuary's water chip: brackish or salt water, and whether the fish is ready for it ('' upstream). */
export function estuaryChip(w: World): string {
  const v = smoltView(w);
  if (!v || v.estuary < VITALS.salt.chipFrom) return '';
  if (v.over > w.p.get('estuary.stressShown')) return 'salt water: not ready';
  if (v.salinity >= VITALS.salt.seaAbove) return 'salt water';
  if (v.salinity >= w.p.get('estuary.brackishMin')) return 'brackish water';
  return 'fresh water';
}

/** The water chip's text, or '' when the water is comfortable (the return's heat, the estuary's salt). */
export function waterChip(w: World): string {
  if (w.stageId === 'smolt') return estuaryChip(w);
  if (w.challenge) return dryChip(w);
  const v = returnWaterView(w);
  if (!v) return '';
  const stressT = w.p.get('return.water.stressTemp');
  const shown = v.temp >= stressT - VITALS.water.showBelow || v.stress > VITALS.water.stressShown || v.oxygen < w.p.get('return.water.o2Low');
  if (!shown) return '';
  const hot = v.temp >= stressT ? ' · warm' : '';
  return `water ${Math.round(v.temp)}°C${hot}`;
}

/**
 * The return's heat ring (AI Wild playtest 9): heat stress as a ring beside energy and fat once it builds past
 * `VITALS.heat.showAbove` (until it eases below `hideBelow`); amber, then red past `critical`, and red at once in water
 * warm enough to kill a fish whose stress is full (heatToll.ts lethalTemp). `shown`: whether it was up last frame. Pure.
 */
export function heatRing(w: World, shown: boolean): VitalRing | null {
  const v = returnWaterView(w);
  if (!v) return null;
  const H = VITALS.heat;
  if (!(shown ? v.stress > H.hideBelow : v.stress > H.showAbove)) return null;
  const deadly = v.temp >= lethalTemp(w) && v.stress > H.deadlyFrom;
  return { name: 'heat', value: v.stress, level: deadly || v.stress > H.critical ? 'critical' : 'low' };
}

/**
 * The lake's bird chip (AI first-timer playtest, item 5: "deep water" could not be found under a merganser). While a
 * merganser is on the surface or diving, it says whether the fry is below the bird's reach (`fry.mergReach`, as the sim
 * reads it), within reach where a dive would get clear, or over water too shallow to get clear at all (the weed shelf).
 * `calm` is the reassuring one. Pure.
 */
export function fryBirdChip(w: World): { id: string; calm: boolean } | null {
  if (w.stageId !== 'fry') return null;
  if (!w.live('merganser').some((m) => m.state === 'warn' || m.state === 'dive' || m.state === 'chase')) return null;
  const reach = w.p.get('fry.mergReach');
  const fish = w.body.pos;
  const depth = w.arena.surfaceY - fish.y;
  // A Dolly Varden hunting the fry too (AI phone playtest 6): one order for both, or which comes first (fryTwoHunters).
  const two = fryTwoHunters(w);
  if (two && two.agree) return depth >= reach ? { id: 'fry.cue.charAway', calm: false } : { id: 'fry.cue.bothAway', calm: false };
  if (two && two.first === 'char') return { id: 'fry.cue.charFirst', calm: false };
  // The same read as the bird's mark and the deep water mark (threats.ts fryBirdRead).
  const read = fryBirdRead(w);
  return read === 'deep' ? { id: 'fry.cue.deep', calm: true } : read === 'shallow' ? { id: 'fry.cue.shallow', calm: false } : { id: 'fry.cue.dive', calm: false };
}

/**
 * "Running dry": the water level as a ring (full at full water), labelled by whether it is falling or rising,
 * plus the stranded countdown and heat stress when they matter (challenges/dryRun.ts).
 */
export function dryRings(w: World): VitalRing[] {
  const v = dryView(w);
  if (!v) return [];
  const D = VITALS.dry;
  const falling = v.trend < -D.trendShown;
  const rising = v.trend > D.trendShown;
  const level = 1 + v.level / D.range;
  const out: VitalRing[] = [
    { name: falling ? 'water ↓' : rising ? 'water ↑' : 'water', value: Math.max(0, Math.min(1, level)), level: v.stranded ? 'critical' : falling || v.phase === 'warn' ? 'low' : rising ? 'ready' : 'ok' },
  ];
  if (v.stranded) out.push({ name: 'stranded', value: Math.max(0, v.strandLeft), level: 'critical' });
  if (v.heat > D.heatShown) out.push({ name: 'heat', value: v.heat, level: v.heat > 0.6 ? 'critical' : 'low' });
  return out;
}

/**
 * Where the fish is in the dry creek, as the chip says it: a riffle, a pool or the gravel at the top. `deep` is
 * whether its spot stays deep enough through the draw: by a pool's bank or in its shallow tail it does not, and
 * calling that "a deep pool" told a fish about to be stranded it was safe (review 7). Pure.
 */
export function dryPlace(x: number, deep = true): string {
  return isDryRiffle(x) ? 'on a riffle: get to a pool' : x >= DRY_GRAVEL ? '' : deep ? 'in a deep pool' : 'shallow here: get to deep water';
}

/** The challenge's water chip: what the pumps are doing, and the water's warmth when it matters. */
export function dryChip(w: World): string {
  const v = dryView(w);
  if (!v) return '';
  const pumps = v.phase === 'warn' ? 'pumps starting' : v.phase === 'fall' || v.phase === 'hold' ? 'pumps drawing' : v.phase === 'recover' ? 'pumps easing' : '';
  const warm = v.temp >= w.p.get('dry.stressTemp') - VITALS.water.showBelow ? `water ${Math.round(v.temp)}°C` : '';
  // Fresh look 2: from the low camera a pool and a riffle look alike, so while the pumps start or draw the chip
  // says which the fish is in, the one thing the lines ask of it then ("wait in a deep pool").
  const drawing = v.phase === 'warn' || v.phase === 'fall' || v.phase === 'hold';
  const b = w.body.pos;
  const deep = drawing && (dryDrawLow(w) ?? v.level) - w.arena.floor(b.x, b.z) >= dryNeedDepth(w) + VITALS.dry.deepMargin;
  const where = drawing ? dryPlace(b.x, deep) : '';
  return [pumps, where, warm].filter(Boolean).join(' · ');
}

/** The flow cue beside the yolk ring (egg stage, every life): '' none, 'into' facing into the shifting flow, 'turn' facing away. */
export type FlowCue = '' | 'into' | 'turn';

/**
 * Which way to steer to face upstream: -1 left, 1 right, 0 either (the flow is right behind the alevin) or none.
 * AI first-timer playtest: "turn into the flow" never said which way, and in the flood one wrong guess was fatal.
 */
export type FlowSide = -1 | 0 | 1;

/** The caption IDs the cue shows (captions.json); a Field guide step that already says it covers them (tutorial.ts). */
export const FLOW_CUE_IDS = { into: 'egg.cue.into', turn: 'egg.cue.turn', left: 'egg.cue.left', right: 'egg.cue.right' } as const;
/** Said (read aloud only) once the alevin has turned to face upstream after a turn cue. */
export const FLOW_FACING = 'egg.cue.facing';

/** The caption the cue shows: "turn left (A)" / "turn right (D)", or "turn into the flow" when either way serves. */
export function flowCueId(cue: FlowCue, side: FlowSide): string {
  if (cue === '') return '';
  if (cue === 'into') return FLOW_CUE_IDS.into;
  return side < 0 ? FLOW_CUE_IDS.left : side > 0 ? FLOW_CUE_IDS.right : FLOW_CUE_IDS.turn;
}

/**
 * Which way to steer from a signed error (rad, upstream minus heading; positive turns with steer right, as
 * input.ts makes D raise the yaw). Within `round` of straight behind, either way is as good: 0. Pure.
 */
export function steerSide(err: number, round: number = VITALS.flow.round): FlowSide {
  const e = wrapAngle(err);
  if (Math.abs(e) > Math.PI - round || e === 0) return 0;
  return e > 0 ? 1 : -1;
}

/** What the flow cue reads, from the alevin's view (the sim's own tolerances: alevin.alignTolerance, floodTolerance). */
export interface FlowRead {
  hatched: boolean;
  /** A surge warning, a surge, or the flood coming or running: facing matters now. */
  shifting: boolean;
  /** Another event is under way in quiet water (the pocket, the sculpin, the silt): turning to the flow is not the point. */
  busy: boolean;
  /** The yolk is spent: the alevin should swim up, not face the flow. */
  ready: boolean;
  /**
   * A surge is working the alevin loose now (a pulse, or the loosening line's bout): facing matters even once the yolk
   * is spent (keyboard-and-voice playtest 5: the last surge of a nest washed out a ready alevin with no side said).
   */
  surge?: boolean;
  /** How far (rad) the alevin faces from upstream, and the tolerance it is held to right now. */
  misalign: number;
  tol: number;
  /** Signed: upstream minus heading (rad); positive means steer right. Absent reads as no side known. */
  err?: number;
}

export function flowRead(a: AlevinView, yaw: number, alignTol: number, floodTol: number): FlowRead {
  const upstream = wrapAngle(a.currentAngle + Math.PI);
  const flooding = a.flood === 'flood';
  return {
    hatched: a.phase === 'alevin',
    shifting: a.warning || a.pulse || a.flood === 'warning' || flooding,
    busy: a.threat === 'pocket' || a.threat === 'sculpin' || a.threat === 'silt',
    ready: a.ready,
    // "Working you loose" doesn't count in the pocket (AI first-timer round 9: "turn right (D)" took the chip's place
    // beside "The water here has stopped. Crawl out"; the loosening line is held back there too, captionConfig.ts heldBack).
    surge: a.pulse || (a.loosening && a.threat !== 'pocket'),
    misalign: Math.abs(wrapAngle(yaw - upstream)),
    tol: flooding ? floodTol : alignTol,
    err: wrapAngle(upstream - yaw),
  };
}

/**
 * The flow cue over time (pure): "turn into the flow" while the alevin faces away (in quiet water only when nothing
 * else is going on and the yolk isn't spent), "into the flow" while the flow shifts and it faces right, and for a
 * moment after; held at the tolerance's edge so it doesn't flicker.
 */
export class FlowCueWatch {
  cue: FlowCue = '';
  /** While the cue says turn: which way. It holds while the alevin turns through "straight behind" (no flicker). */
  side: FlowSide = 0;
  private linger = 0;

  reset(): void {
    this.cue = '';
    this.side = 0;
    this.linger = 0;
  }

  /** The caption the cue shows now ('' for none). */
  get id(): string {
    return flowCueId(this.cue, this.side);
  }

  step(r: FlowRead, dt: number): FlowCue {
    // Once the yolk is spent the alevin should swim up, whatever the flow does (AI first-timer round 2b: "Now swim
    // straight up" in the guide beside "turn right (D)" in the chip).
    // (Keyboard-and-voice playtest 5 kept it up through a surge, which can wash the alevin out; AI first-timer round 7:
    // "turn right (D)" beside "swim straight up" and "sink deeper", and the player waited, the yolk falling to critical.
    // Rising alone, from side-on to the flow, got every alevin out in the literal player's 51 ready nests, both
    // difficulties; waiting there lost all 51 to the yolk (a probe; tests/unit/aifixFt7.test.ts plays 24).)
    if (!r.hatched || r.ready) {
      this.reset();
      return this.cue;
    }
    const away = r.misalign > (this.cue === 'turn' ? r.tol * VITALS.flow.backShare : r.tol);
    const matters = r.shifting || !!r.surge || !(r.busy || r.ready);
    // A pocket, a sculpin or silt beginning (nothing shifting the flow) takes the chip at once: the lingering "into the
    // flow" had sat beside "The water here has stopped. Crawl out" (AI first-timer round 9).
    if (r.busy && !r.shifting && !r.surge) {
      this.cue = '';
      this.side = 0;
      this.linger = 0;
      return this.cue;
    }
    if (away && matters) {
      // The side: kept while the error sits near straight behind, changed when it is clearly on the other side
      // (the flow swung across); a fresh "turn" takes the side the error is on.
      const side = steerSide(r.err ?? 0);
      if (this.cue !== 'turn' || side !== 0) this.side = side;
      this.cue = 'turn';
      this.linger = VITALS.flow.linger;
    } else if (r.shifting) {
      this.cue = 'into';
      this.side = 0;
      this.linger = VITALS.flow.linger;
    } else if (this.cue !== '' && (this.linger -= dt) > 0) {
      this.cue = 'into';
      this.side = 0;
    } else {
      this.cue = '';
      this.side = 0;
    }
    return this.cue;
  }
}

/** How the HUD is shown this frame, besides the world: Documentary view, and what the Field guide box says. */
export interface VitalsShow {
  documentary: boolean;
  /** The fork's other branch has been tried (wayCues.ts BranchMemory): the stuck chip turns toward the fork's mark. */
  knownBranch?: boolean;
  /** True if the Field guide step on screen already says this caption (its `covers`). */
  guideSays?: (id: string) => boolean;
  /** World to screen (0..1), for the egg's flow arrow; without it no arrow is drawn. */
  project?: Project;
  /** A chip from the river's way cues (riverWay.ts: the bird's reach on the smolt run, the weeds, a bank), if any. */
  wayChip?: { id: string; calm: boolean; vars?: Record<string, number> } | null;
  /** The turn the marks give toward the way on this frame (MarkWords.turnFor): the stuck chip names the same one. */
  wayTurn?: 1 | -1 | null;
  /** The coast's way mark (coastWay.ts) while it shows: out of the river the stuck chip turns toward it. */
  coastWay?: { x: number; z: number } | null;
  /** The plunge pool's mark as shown (FallsWay.shown()), for the stuck chip's turn (review 18); undefined: worked out afresh. */
  fallsWay?: { x: number; z: number } | null;
}

/**
 * The egg's flow arrow (screen space, pure): from the alevin's place on screen, `VITALS.flow.arrow.away` px out
 * toward upstream as it looks from the camera, pointing that way. Null when upstream points almost straight
 * along the line of sight (no direction to show) or the alevin is behind the camera.
 */
export function flowArrow(
  at: { x: number; y: number; z: number },
  upstream: number,
  project: Project,
  view: { w: number; h: number } = { w: typeof window === 'undefined' ? 1280 : window.innerWidth, h: typeof window === 'undefined' ? 720 : window.innerHeight },
): { x: number; y: number; angle: number } | null {
  const A = VITALS.flow.arrow;
  const p0 = project(at.x, at.y, at.z);
  const p1 = project(at.x + Math.cos(upstream) * A.probe, at.y, at.z + Math.sin(upstream) * A.probe);
  if (p0.behind || p1.behind) return null;
  const dx = (p1.x - p0.x) * view.w;
  const dy = (p1.y - p0.y) * view.h;
  const len = Math.hypot(dx, dy);
  if (len < A.minPx) return null;
  return { x: p0.x + (dx / len) * (A.away / view.w), y: p0.y + (dy / len) * (A.away / view.h), angle: Math.atan2(dy, dx) };
}

/**
 * Where the flow arrow's word sits: `VITALS.flow.arrow.tag` px below the arrow's middle, upright (pure). Beyond its tip
 * it ran onto the Field guide's box when upstream lay up and to the left.
 */
export function arrowTagAt(a: { x: number; y: number; angle: number }, view: { w: number; h: number } = { w: typeof window === 'undefined' ? 1280 : window.innerWidth, h: typeof window === 'undefined' ? 720 : window.innerHeight }): { x: number; y: number } {
  return { x: a.x, y: a.y + VITALS.flow.arrow.tag / view.h };
}

/** The leap ring's name while the bear on the falls' lip reaches in. */
export const LIP_WAIT = 'bear: wait for its swipe';
/** The leap ring's name while the bear on the lip rests after a swipe: the moment to leap. */
export const LIP_GO = 'leap now: bear resting';

/** Seconds the marks must name the other turn before the stuck chip changes side (AI Wild playtest 6). */
const VITALS_CHIP_HOLD = 1;

/** A chip whose words wait `hold` s before a new reading replaces them; it comes and goes at once. */
export class ChipHold {
  private shown: { id: string; calm: boolean } | null = null;
  private cand = '';
  private candFor = 0;
  constructor(private readonly hold: number) {}

  step(next: { id: string; calm: boolean } | null, dt: number): { id: string; calm: boolean } | null {
    if (!next || !this.shown || next.id === this.shown.id) {
      this.shown = next;
      this.cand = '';
      this.candFor = 0;
      return next;
    }
    if (next.id !== this.cand) {
      this.cand = next.id;
      this.candFor = 0;
    }
    this.candFor += dt;
    if (this.candFor >= this.hold) {
      this.shown = next;
      this.cand = '';
      this.candFor = 0;
    }
    return this.shown;
  }
}

export class Vitals {
  private fat = new FatWatch();
  private stageKey = '';
  private o2Shown = false;
  private holdShown = false;
  /** The return's heat ring is up (heatRing: shown and hidden at different stresses, so it doesn't flicker). */
  private heatShown = false;
  private leapLast: number | null = null;
  private leapAge = 0;
  private flow = new FlowCueWatch();
  /** Swimming on the spot, or heading down the home river (wayCues.ts): the chip here, the upstream mark in play.ts. */
  readonly stuck = new StuckWatch();
  /** The stuck chip's side as shown (+1 right, -1 left, 0 none) and how long the marks have said the other. */
  private chipSide: -1 | 0 | 1 = 0;
  private chipOther = 0;
  /** The lake's bird chip, held against a reading that changes for a moment (AI Wild playtest 7). */
  private readonly birdHold = new ChipHold(VITALS.bird.hold);
  /**
   * The flow cue's caption while it says turn, and "Facing upstream" once the alevin has turned to it while the flow
   * shifts ('' otherwise), for the spoken direction (screens/play.ts). Keyboard-and-voice playtest 5: "turn right" was
   * said, the guide showed "facing upstream" a second later, and a listener turned on past it.
   */
  flowTurnId = '';
  /**
   * The lake's chip on screen (the bird, the weeds' cover or warm water), for reading it aloud (screens/play.ts;
   * review 18: no chip was read), or null.
   */
  lakeChip: { id: string; calm: boolean } | null = null;
  /** A turn was asked for in this shift of the flow (so "Facing upstream" may follow). */
  private turnAsked = false;
  /** Seconds the alevin has faced the flow since the last turn cue (said as facing only once it holds a moment). */
  private facingFor = 0;

  update(hud: HudView, w: World, dt: number, playing: boolean, show: VitalsShow = { documentary: false }): void {
    const key = `${w.fish.id}|${w.stageIndex}`;
    if (key !== this.stageKey) {
      this.stageKey = key;
      this.fat.reset();
      this.o2Shown = false;
      this.holdShown = false;
      this.heatShown = false;
      this.leapLast = null;
      this.flow.reset();
      this.turnAsked = false;
      this.facingFor = 0;
    }
    const rings: VitalRing[] = [];
    const alevin = alevinView(w);
    if (alevin) {
      rings.push({ name: 'yolk', value: w.progress.yolk, level: energyLevel(w.progress.yolk) });
      // The water around the alevin while it is short of oxygen or still recovering (eggThreats.ts): oxygen, and strength.
      const lowest = Math.min(alevin.o2, alevin.vigour);
      this.o2Shown = this.o2Shown ? lowest < VITALS.oxygen.hideAbove : lowest < VITALS.oxygen.showBelow;
      if (this.o2Shown) {
        rings.push({ name: 'oxygen', value: alevin.o2, level: alevin.o2 < w.p.get('alevin.o2Low') ? 'critical' : alevin.o2 < VITALS.oxygen.low ? 'low' : 'ok' });
        rings.push({ name: 'strength', value: alevin.vigour, level: energyLevel(alevin.vigour) });
      }
      // How firmly it still holds in the gravel while the current works it loose (the flood and surges).
      const H = VITALS.hold;
      this.holdShown = this.holdShown ? alevin.drift > H.hideBelow : alevin.drift > H.showAbove;
      if (this.holdShown) rings.push({ name: 'hold', value: 1 - alevin.drift, level: alevin.drift > H.critical ? 'critical' : alevin.drift > H.low ? 'low' : 'ok' });
    }
    else rings.push({ name: 'energy', value: w.body.energy, level: energyLevel(w.body.energy) });
    if (w.stageId === 'return') {
      const fat = w.progress.fat;
      const left = this.fat.update(fat, playing ? dt : 0);
      rings.push({ name: 'fat', value: fat, level: fatLevel(fat, left) });
      // In the lake: how far the spawning colours have come on (full when ready to go home).
      const lake = lakeView(w);
      // It glows while the fish rests deep and still and the time goes faster (pacing stream, returnLake.ts restRate).
      if (lake?.entered) rings.push({ name: 'colours', value: lake.ripe, level: lake.rest > 0.5 && lake.ripe < 1 ? 'ready' : 'ok' });
      // Heat stress, once it builds, beside fat (AI Wild playtest 9: it showed only in the H panel, and a fish waiting
      // out a bear in 25 °C water died of it with one warning line a moment before).
      const heat = heatRing(w, this.heatShown);
      this.heatShown = !!heat;
      if (heat) rings.push(heat);
      // In the plunge pool below the falls: how good a leap from here, at this speed, would be (full: enough to clear).
      // In the air the reading stops: keep the ring for a moment at its last value, so it doesn't blink out and back.
      let power = fallsView(w)?.leapPower ?? null;
      if (power !== null) {
        this.leapLast = power;
        this.leapAge = 0;
      } else if (this.leapLast !== null && (this.leapAge += playing ? dt : 0) < VITALS.leap.linger) power = this.leapLast;
      else this.leapLast = null;
      // Not "ready" while the bear on the lip is reaching in (AI Wild playtest 3: the ring read "100% (ready)" under the
      // line to drop back, the fish leapt and was taken in the air): the ring says wait until it has swiped.
      const lip = power !== null ? w.live('bear').find((b) => isLipBear(b) && (b.state === 'warn' || b.state === 'strike' || b.state === 'rest')) : undefined;
      // Waiting, the ring is the bear's own clock to its swipe, emptying (AI Wild playtest 6: it showed the leap's power
      // under "wait: bear", "0% (critical)" climbing to 25% with no meaning given); while it rests after the swipe it
      // says the moment to leap.
      if (power !== null && lip && lip.state !== 'rest') rings.push({ name: LIP_WAIT, value: lip.state === 'warn' ? Math.max(0, Math.min(1, lip.timer / clockFull(w, lip))) : 0, level: 'critical' });
      else if (power !== null) rings.push({ name: lip ? LIP_GO : 'leap', value: power, level: power >= 1 ? 'ready' : 'ok' });
    }
    // The smolt run's last stretch: readiness for salt water, from the river mouth on.
    const sv = smoltView(w);
    if (sv && sv.estuary >= VITALS.salt.ringFrom) {
      const level = sv.over > w.p.get('estuary.stressShown') ? 'critical' : sv.ready < sv.readyDone ? 'low' : 'ok';
      rings.push({ name: 'salt ready', value: sv.ready / sv.readyDone, level });
    }
    if (w.challenge) rings.push(...dryRings(w));
    const s = spawnState(w);
    if (s) rings.push({ name: 'strength', value: s.vigour, level: energyLevel(s.vigour) });
    hud.rings('hud-vitals', rings);
    // Beside the yolk ring: whether the alevin faces into the flow, in every life (off in Documentary view, and while
    // the Field guide's step on screen says it already).
    const cue = alevin && playing ? this.flow.step(flowRead(alevin, w.body.yaw, w.p.get('alevin.alignTolerance'), w.p.get('alevin.floodTolerance')), dt) : '';
    const id = this.flow.id;
    if (cue === 'turn') {
      this.turnAsked = true;
      this.facingFor = 0;
    } else if (cue === '') this.turnAsked = false;
    else if (playing) this.facingFor += dt;
    // "Facing upstream" once it has held a moment, not on a flicker at the tolerance's edge (it had chattered with
    // "turn right" in the flood's swings).
    const facing = cue === 'into' && this.turnAsked && this.facingFor >= VITALS.flow.facingHold;
    this.flowTurnId = show.documentary ? '' : cue === 'turn' ? id : facing ? FLOW_FACING : '';
    let flowText = id && !show.documentary && !show.guideSays?.(id) ? (caption(id) ?? '') : '';
    let flowClass: string = cue;
    // In the silt, with no flow cue up: whether the alevin lies in still water and which way the open gap is
    // (AI first-timer round 2: the gap's stream could not be found; wayCues.ts).
    if (!flowText && playing && !show.documentary) {
      const silt = siltChipId(w);
      if (silt) {
        flowText = caption(silt) ?? '';
        flowClass = silt === 'egg.cue.stream' ? 'into' : 'turn';
      } else {
        // The pocket (AI phone playtest 4; eggWay.ts), and a sculpin about: hidden against a stone, in the open, or in
        // the open with it probing right there (AI Wild playtest 4; sculpinWay.ts). One chip at a time.
        const way = eggWayChipId(w) || sculpinChipId(w);
        if (way) {
          flowText = caption(way) ?? '';
          flowClass = eggWayCalm(way) ? 'into' : 'turn';
        }
      }
    }
    hud.children('hud-flow', `${flowClass}|${flowText}`, () => (flowText ? [h('span', { class: `flow-${flowClass}` }, flowText)] : []));
    hud.hidden('hud-flow', flowText === '');
    // The flow arrow beside the alevin: which way upstream is on screen, whenever the cue is up (guide or not), so the
    // picture says it too (AI first-timer: the flood was a coin toss). Off in Documentary view.
    const arrow = alevin && cue && show.project && !show.documentary ? flowArrow(w.body.pos, alevin.currentAngle + Math.PI, show.project) : null;
    // Its word says what it shows: where upstream is, not a way to swim (AI phone playtest 6).
    const tagAt = arrow ? arrowTagAt(arrow) : null;
    hud.flowArrow('flow-arrow', arrow ? { ...arrow, turn: cue === 'turn', label: caption('egg.cue.upstream') ?? '', lx: tagAt!.x, ly: tagAt!.y } : null);
    // In the lake, while a merganser is about: whether the fry is deep enough. The lake's chips show in Documentary
    // view too, in its words (review 18: there the bird, cover and warm-water chips were simply gone; the deep water
    // they name is the soft green light there, docCues.ts); the other way chips stay off there.
    const lake = w.stageId === 'fry';
    const bird = playing && (!show.documentary || lake) ? (this.birdHold.step(fryBirdChip(w), dt) ?? show.wayChip ?? null) : null;
    // Hooked: how many more bursts tear the hook free (AI first-timer round 2: the HOOKED ring said nothing to do).
    const hook = playing ? hookChip(w) : null;
    // Swimming on the spot (AI Wild playtest 3: 70 s nose into a bank with nothing on screen while the fat ran down).
    this.stuck.step(w, dt, playing, !!show.knownBranch, show.coastWay ?? null, show.fallsWay);
    // In the rapids, getting nowhere while facing upstream: what works there, not a turn (AI Wild and phone playtests 6:
    // the stuck chip said turn left, then turn right, every read, to a fish already facing the right way).
    const rapids = playing && inRapids(w) && (this.stuck.noHeadway || (this.stuck.stuck && Math.cos(w.body.yaw) > STUCK.upCos));
    // Elsewhere in the river, held by the current with open water ahead (or making no headway): what works there, not a
    // turn (AI Wild playtest 9: a weak, heat-stressed fish mid-river was told "stuck: turn right, away from the bank"
    // with no bank in sight while every mark said "ahead"; the current is slower by the banks). Heat-stressed, it says to
    // rest in deep, cool water first, as the heat line does (the water by the banks is shallow and warmer).
    const current = playing && !rapids && ((this.stuck.stuck && this.stuck.pinned === 'current') || (this.stuck.noHeadway && !this.stuck.stuck && !this.stuck.bank));
    // In Documentary view too (AI Documentary playtest 6: no sense of upstream there); its turn is toward the upstream light.
    const stuck = playing && this.stuck.stuck && !rapids && !current;
    // Against the bank but sliding along it (AI first-timer 9: above the falls nosed into one bank after another with
    // nothing on screen): the turn toward the way on, as the marks name it.
    const bank = playing && this.stuck.bank && !stuck && !rapids && !current;
    // The chip's side holds while it shows; the marks' turn changes it only once it has held the other way a moment (AI
    // Wild playtest 6: "stuck: turn left" and "turn right" alternated every 0.4 s read for ten reads).
    const want = stuck || bank ? (show.wayTurn ?? this.stuck.side) : 0;
    // (Gone, it forgets the time the other side had held: review 16, a stale count let the next chip change side at once.)
    if (!stuck && !bank) {
      this.chipSide = 0;
      this.chipOther = 0;
    } else if (this.chipSide === 0) this.chipSide = want;
    else if (want !== this.chipSide) {
      this.chipOther += dt;
      if (this.chipOther >= VITALS_CHIP_HOLD) {
        this.chipSide = want;
        this.chipOther = 0;
      }
    } else this.chipOther = 0;
    this.lakeChip = lake && bird && !hook && !rapids && !stuck && !bank && !current ? { id: bird.id, calm: !!bird.calm } : null;
    // A bear warns but cannot reach the fish here: hold the place (AI playtests round 8; wayCues.ts outOfReachHere).
    const hold = playing && !hook ? holdChipId(w) : null;
    // Up the rapids, with nothing else to say: how far up (AI Wild playtest 8: no sense of progress there).
    const up = playing && !hook && !hold && !rapids && !stuck && !bank && !current && !bird ? rapidsProgress(w) : null;
    const water = up === null ? waterChip(w) : '';
    const side = this.chipSide >= 0 ? 1 : -1;
    const chip = hook ? (caption(hook.id, hook.vars) ?? '') : hold ? (caption(hold) ?? '') : rapids ? (caption('return.cue.rapids') ?? '') : current ? (caption(heatStress(w) > w.p.get('return.water.stressCaption') ? 'return.cue.currentHot' : 'return.cue.current') ?? '') : stuck ? (caption(bankChipId(side, true)) ?? '') : bank ? (caption(side > 0 ? 'return.cue.bankRight' : 'return.cue.bankLeft') ?? '') : bird ? (caption(bird.id, (bird as { vars?: Record<string, number> }).vars ?? {}) ?? '') : water || (up !== null ? (caption('return.cue.rapidsUp', { pct: up }) ?? '') : '');
    hud.text('hud-water', chip);
    // (Out of its reach is good news: the calm look, as the rapids' progress.)
    hud.toggle('hud-water', 'calm', !hook && (!!hold || !!bird?.calm || (up !== null && !water)));
    hud.toggle('hud-water', 'hooked', !!hook || (!hold && (stuck || rapids || current)));
    hud.hidden('hud-water', chip === '');
  }
}

/** Screen position of a world point, clamped to the edge (with an arrow) when off screen. */
function place(project: Project, px: number, py: number, pz: number): { x: number; y: number; off: boolean; angle: number; behind: boolean } {
  return placeOnScreen(project(px, py, pz));
}

/**
 * A projected point's marker position: on the point if on screen, else pinned to a box inside the edge
 * (`MARKER_EDGE`: clear of the captions and key hints at the bottom), pointing at it.
 */
export function placeOnScreen(s: { x: number; y: number; behind: boolean; at?: { x: number; y: number; z: number } }): { x: number; y: number; off: boolean; angle: number; behind: boolean; lateral: number; at?: { x: number; y: number; z: number } } {
  const at = s.at;
  // A point in the camera's own plane projects to infinity, and an edge pin of infinity is NaN (AI first-timer and Wild
  // playtests 7: a NaN angle read as "turn right" while the browser kept the arrow's last rotation and place). Such a
  // point is taken as straight behind, where MarkWords keeps the side it had.
  let x = Number.isFinite(s.x) ? s.x : 0.5;
  let y = Number.isFinite(s.y) ? s.y : 0.5;
  if (!Number.isFinite(s.x) || !Number.isFinite(s.y)) s = { ...s, behind: true };
  if (s.behind) {
    x = 1 - x;
    y = 1 - y;
  }
  const off = s.behind || x < 0.04 || x > 0.96 || y < 0.06 || y > 0.94;
  const dx = x - 0.5;
  const dy = y - 0.5;
  if (off) {
    const half = dy < 0 ? MARKER_EDGE.top : MARKER_EDGE.bottom;
    const k = Math.min(MARKER_EDGE.side / Math.max(Math.abs(dx), 1e-3), half / Math.max(Math.abs(dy), 1e-3));
    x = 0.5 + dx * k;
    y = 0.5 + dy * k;
  }
  // How far to one side the point is before it is pinned to an edge (shares of the width; MarkWords' hold for a thing
  // behind the camera, which is pinned to whichever edge its small sideways offset points at).
  // The world point, where the projection carried it (screens/play.ts): MarkWords' turn words from the fish's heading.
  return { x, y, off, angle: Math.atan2(dy, dx), behind: s.behind, lateral: dx, ...(at ? { at } : {}) };
}

/**
 * A food mark's words as drawn (AI first-timer and Wild playtests 9): at sea, once the fish is at the place a bite will
 * pass (foodMarks.ts seaMeeting), "food · stop and wait (S): it comes to you"; else its own label. `compact`: a short touch
 * screen's words, without the key. Pure.
 */
export function foodMarkLabel(m: { label: string; wait?: boolean }, compact = false): string {
  return m.wait ? `${m.label} · ${caption(compact ? 'hud.mark.waitWord' : 'hud.mark.wait') ?? ''}` : m.label;
}

/**
 * Markers for things behind the camera say so (bug hunt 8, the AI playtest's "behind you" arrow): such a marker is
 * pinned to an edge, mostly the bottom, and its arrow pointing down was read as "below". Its label gains " · behind"
 * (a bare arrow gets "behind"), as read-aloud's "behind you" says (directionVoice.ts whereOnScreen). Pure; returns
 * the same list.
 */
export function behindLabels<T extends { label: string; behind?: boolean }>(ms: T[]): T[] {
  for (const m of ms) if (m.behind && !/\bbehind$/.test(m.label)) m.label = m.label ? `${m.label} · behind` : 'behind';
  return ms;
}

/**
 * An edge arrow drawn to agree with its turn words (AI phone playtest 6; pure, in place). A thing behind the camera is
 * reached by turning, so its arrow sits at the middle of the side edge the words name and points straight out that
 * way: pinned to the top or bottom edge it had pointed up or down, read as "ahead" or "below". A thing in front but off
 * the top or bottom edge keeps its arrow's up or down, leaning at least `MARK_WORDS.lean` toward the named side (its
 * side can be held for a moment against a lean the other way: MarkWords' hold).
 */
export function agreeArrow(m: { x: number; y: number; angle: number; behind?: boolean }, side: number, mirror = false): void {
  const s = side < 0 ? -1 : 1;
  // Pinned to the side edge opposite its words (with `mirror`: turn words from the fish's heading, which the chase
  // camera beside the fish can put on the other side of the screen): drawn on the words' edge, pointing out that way.
  if (mirror && !m.behind && Math.abs(m.x - 0.5) >= MARKER_EDGE.side - 1e-6 && Math.sign(m.x - 0.5) !== s) {
    m.x = 0.5 + s * MARKER_EDGE.side;
    m.angle = Math.PI - m.angle;
  }
  if (m.behind) {
    const band = MARK_WORDS.behindBand;
    m.x = 0.5 + s * MARKER_EDGE.side;
    m.y = Math.min(0.5 + MARKER_EDGE.bottom * band, Math.max(0.5 - MARKER_EDGE.top * band, m.y));
    m.angle = s < 0 ? Math.PI : 0;
    return;
  }
  const c = Math.cos(m.angle);
  if (Math.sign(c) === s && Math.abs(c) >= MARK_WORDS.lean) return;
  const cx = s * Math.max(Math.abs(c), MARK_WORDS.lean);
  const sy = Math.sin(m.angle) < 0 ? -1 : 1;
  m.angle = Math.atan2(sy * Math.sqrt(Math.max(0, 1 - cx * cx)), cx);
}

/** Off for before-and-after probes (tests only): edge arrows drawn as before AI playtests 9 (only their side agreed). */
export const ARROWS_AS_SAID = { on: true };

/**
 * An edge arrow drawn the way its words say (AI first-timer and Wild playtests 9; pure, in place). Its side was already
 * leaned to its turn words (agreeArrow); now its up or down follows "rise" and "dive" (an arrow pinned to the top or
 * bottom edge against them goes to the other edge), and one that says only "ahead" (with or without rise or dive) points
 * straight up from the top edge's middle, or down from the bottom's with "dive": "food · rise (Space)" had pointed down
 * from the bottom edge (the camera above and ahead of the fish, looking down and back) and "home · ahead" left from the
 * left edge (the camera swung beside the fish). Within `AHEAD_BAND` of the middle it keeps its place across the edge.
 */
export function drawAsSaid(m: { x: number; y: number; angle: number; behind?: boolean }, says: { side: number; v: number; ahead: boolean }): void {
  const top = 0.5 - MARKER_EDGE.top;
  const bottom = 0.5 + MARKER_EDGE.bottom;
  if (says.ahead && !says.side) {
    const up = says.v >= 0;
    m.x = 0.5 + Math.max(-AHEAD_BAND, Math.min(AHEAD_BAND, m.x - 0.5));
    m.y = up ? top : bottom;
    m.angle = up ? -Math.PI / 2 : Math.PI / 2;
    return;
  }
  // Turn words on an arrow pinned to the top or bottom edge: it goes to the side edge they name (AI Wild playtest 9 #5:
  // with the camera looking down at sea every food and hunter mark sat along the top edge, "turn right" among "turn
  // left"), kept within `MARK_WORDS.behindBand` of the edge's middle, still leaning up or down as it did.
  if (says.side && (Math.abs(m.y - top) < 1e-6 || Math.abs(m.y - bottom) < 1e-6)) {
    const band = MARK_WORDS.behindBand;
    m.x = 0.5 + (says.side < 0 ? -1 : 1) * MARKER_EDGE.side;
    m.y = m.y < 0.5 ? 0.5 - MARKER_EDGE.top * band : 0.5 + MARKER_EDGE.bottom * band;
  }
  if (!says.v) return;
  // Up (negative screen y) for rise, down for dive; a sideways arrow (a thing behind the camera, straight out to its
  // side) says neither and stays.
  const sy = Math.sin(m.angle);
  if (Math.abs(sy) < 1e-6) return;
  if (Math.sign(sy) === -Math.sign(says.v)) return;
  m.angle = Math.atan2(-sy, Math.cos(m.angle));
  if (Math.abs(m.y - top) < 1e-6 || m.y < top) m.y = says.v < 0 ? bottom : m.y;
  else if (Math.abs(m.y - bottom) < 1e-6 || m.y > bottom) m.y = says.v > 0 ? top : m.y;
  else if (Math.abs(m.x - 0.5) >= MARKER_EDGE.side - 1e-6) m.y = 0.5 + (says.v > 0 ? -MARKER_EDGE.top : MARKER_EDGE.bottom) * MARK_WORDS.behindBand;
}

/** How near an edge (share of the screen) an arrow counts as on it, for agreeDrawn (the layout steps arrows a little). */
export const EDGE_SLACK = 0.03;

/** An "ahead" arrow stays within this share of the width of the top edge's middle. */
export const AHEAD_BAND = 0.12;

/**
 * A sea hunter's turn words ("turn left: put it beside you": threats.ts ACROSS_WORDS and SEAL_WORDS.ocean) set to the
 * side said for it, while it lies within `MARK_FRAME.backHold` of straight behind the fish, where either turn puts it
 * beside the fish. Pure.
 */
export function acrossToSide(label: string, side: number, at: { x: number; z: number } | undefined, fish: MarkFish): string {
  if (!at || !/turn (left|right): put it beside you/.test(label)) return label;
  const b = wrapAngle(Math.atan2(at.z - fish.pos.z, at.x - fish.pos.x) - fish.yaw);
  if (Math.PI - Math.abs(b) > MARK_FRAME.backHold) return label;
  return label.replace(/turn (left|right): put it beside you/, `turn ${side < 0 ? 'left' : 'right'}: put it beside you`);
}

/**
 * The turn words an edge arrow's label carries: -1 "left", 1 "right", 0 none (vitals.ts MarkWords writes them from
 * `hud.mark.*`).
 */
export function wordsSide(label: string): -1 | 0 | 1 {
  const left = new RegExp(` (${[caption('hud.mark.left'), caption('hud.mark.onLeft')].filter(Boolean).join('|')})`).test(label);
  const right = new RegExp(` (${[caption('hud.mark.right'), caption('hud.mark.onRight')].filter(Boolean).join('|')})`).test(label);
  return left === right ? 0 : left ? -1 : 1;
}

/**
 * The last word before drawing (AI first-timer and Wild playtests 7: "falls · leap · turn left (A)" under an arrow
 * pointing right, "TRACK · TURN RIGHT (D)" under one pointing up-left, after the phone round's 2,000-mark sweep said
 * every arrow agreed). MarkWords leans each arrow to its words, but the layout runs after it and can make an edge arrow
 * of a ring it moves off a box, pointing back at its target; and a projection of infinity gave a NaN angle the
 * browser drew as the arrow's last rotation, at its last place. Run on the list as it will be drawn, so every edge
 * arrow with turn words is leaned toward the side they name (at least `MARK_WORDS.lean`, as agreeArrow) and drawn at a
 * real place. Pure, in place; returns the same list.
 */
export function agreeDrawn<T extends { x: number; y: number; angle: number; off: boolean; label: string }>(ms: T[]): T[] {
  for (const m of ms) {
    if (!Number.isFinite(m.x)) m.x = 0.5;
    if (!Number.isFinite(m.y)) m.y = 0.5;
    if (!Number.isFinite(m.angle)) m.angle = -Math.PI / 2;
    if (!m.off) continue;
    const side = wordsSide(m.label);
    if (side) agreeArrow({ x: m.x, y: m.y, get angle() { return m.angle; }, set angle(v: number) { m.angle = v; } }, side);
    // Up or down as the words say, after the layout too (AI playtests 9): only turned, not moved, here.
    const says = (m as { says?: { side: number; v: number; ahead: boolean } }).says;
    // Only an arrow on an edge, pointing off the screen: a ring the layout moved off a box points back at its target
    // nearby (markerLayout.ts), which its words then match better than any turn of the arrow.
    const onEdge = Math.abs(m.x - 0.5) >= MARKER_EDGE.side - EDGE_SLACK || m.y <= 0.5 - MARKER_EDGE.top + EDGE_SLACK || m.y >= 0.5 + MARKER_EDGE.bottom - EDGE_SLACK;
    if (says && onEdge && ARROWS_AS_SAID.on) {
      const v = says.ahead && !says.side ? (says.v < 0 ? -1 : 1) : says.v;
      const sy = Math.sin(m.angle);
      if (v && Math.abs(sy) > 1e-6 && Math.sign(sy) === Math.sign(v)) m.angle = Math.atan2(-sy, Math.cos(m.angle));
      if (says.ahead && !says.side) m.angle = v > 0 ? -Math.PI / 2 : Math.PI / 2;
    }
  }
  return ms;
}

/**
 * Turn words on marks (AI Wild playtest 2b: the chase camera turns with the fish, so steering at an edge arrow only
 * moves it to another edge; most of that player's lake deaths came of it). An arrow at the screen's edge gains the
 * way to turn in the player's keys, as the egg's flow chip does: "turn left (A)" on a place to go (an opening, food,
 * the track's pull), "on your left" on a hunter. The side is held while the arrow is near the middle of the top or
 * bottom edge (`MARK_WORDS.hold`), so it doesn't flip as the fish turns. A place to go well above or below the fish
 * (`MARK_WORDS.vertical` u) also says "rise (Space)" or "dive (C)", on screen or not: from below, the camera looks up
 * and "lower on screen" is not "deeper". Not in Documentary view (no marks there).
 */
export class MarkWords {
  private sides = new Map<string, number>();
  /** Frames since each remembered side was last used (kept a moment through a blink on screen or a lost frame). */
  private unseen = new Map<string, number>();
  /** Whether each mark is shown as behind the camera, and for how many frames the other reading has held. */
  private behindShown = new Map<string, { shown: boolean; other: number }>();
  /** Whether each place to go said dive (-1) or rise (1) last frame. */
  private vertical = new Map<string, number>();
  /** The turn each place to go was given this frame, by its label (without " · behind"): `turnFor`. */
  private turns = new Map<string, 1 | -1>();
  /** Each mark's reading from the fish's heading last frame (`MARK_FRAME`): ahead, behind, the side said. */
  private frames = new Map<string, FishFrameMemo>();
  /**
   * Short words for a short touch screen (AI phone playtest 6: on a 360 px tall phone labels wrapped to three lines and
   * ran onto the thumb buttons): turn words without the key ("turn left", not "turn left (stick left)": the stick is
   * under the thumb), and no "behind" on an edge arrow, whose sideways arrow and turn words already say it. Set by
   * screens/play.ts each frame (the same test as the picture's shift, fishFrame.ts framesFish).
   */
  compact = false;
  /**
   * When a place to go says rise or dive (from the fish's heading): `lead` s of the fish's own climb or sink allowed for,
   * at least `vertical` u up or down, or `vMin` u and steeper than `MARK_FRAME.elev`. `RISE_WORDS.sea` at sea, set by
   * screens/play.ts each frame (AI playtests 9).
   */
  rise: { lead: number; vertical: number; vMin: number } = RISE_WORDS.play;

  /**
   * `fishFrame` (the default): a mark whose world point is known (`ThreatMarker.at`) and a fish given to `apply` take
   * their words from the fish's own heading (`MARK_FRAME`; AI playtests 8): "ahead" within a narrow cone of its nose,
   * else "turn left" or "turn right", "behind" past its flank, on an edge arrow and on a ring alike for a place to go.
   * Off, or with no point or fish, the words come from where the arrow is on the screen, as before (kept for marks the
   * HUD makes without a point, and for the before numbers in tests/unit/aifixMarks8.test.ts).
   */
  constructor(private readonly fishFrame = true) {}

  /**
   * The turn the marks give toward one of these places this frame (the first found), or null if none shows turn words:
   * a chip that also says which way to turn takes it, so the two agree (keyboard-and-voice playtest 5: "against the
   * bank: turn right (D)" beside "to the open sea · behind · turn left (A)").
   */
  turnFor(labels: readonly string[]): 1 | -1 | null {
    for (const l of labels) {
      const t = this.turns.get(l);
      if (t) return t;
    }
    return null;
  }

  /**
   * Where a place lies from the fish's nose (pure but for this mark's memory): within `MARK_FRAME.aheadIn` ahead,
   * past `behindIn` behind, each kept out to its own `Out`; the side kept until it lies `sideHold` the other way
   * (`backHold` past straight back); nearer than `near` body lengths there is nothing to turn for.
   */
  private reading(key: string, at: { x: number; z: number }, fish: MarkFish): { ahead: boolean; behind: boolean; side: number; near: boolean; flat: number } {
    const r = readFromFish(this.frames.get(key), at, fish);
    this.frames.set(key, r.memo);
    return r;
  }

  apply<T extends ThreatMarker>(ms: T[], fish?: MarkFish): T[] {
    // Keyed without " · behind" (AI phone playtest 4: a food mark crossing between behind and in front of the camera
    // started afresh and flipped "turn left" / "turn right" from one moment to the next).
    const base = (m: T) => m.label.replace(/ · behind$|^behind$/, '');
    const keys = markerKeys(ms.map((m) => ({ label: m.memo ?? `${m.kind ?? (m.opening ? 'opening' : m.pull ? 'pull' : 'threat')}:${base(m)}` })));
    const seen = new Set<string>();
    this.turns.clear();
    ms.forEach((m, i) => {
      const goal = !!m.opening || m.kind === 'food' || !!m.pull;
      const words: string[] = [];
      const key = keys[i]!;
      const label = base(m);
      const dy = m.dy ?? (fish && m.at ? m.at.y - fish.pos.y : undefined);
      if (this.fishFrame && fish && m.at) {
        // From the fish's nose (AI playtests 8): the screen's sides, middle and "behind the camera" are the camera's.
        seen.add(key);
        const r = this.reading(key, m.at, fish);
        // "Behind" on a place to go, ring or arrow, and on a hunter's edge arrow; none on a short touch screen's arrow.
        const sayBehind = r.behind && (goal || m.off) && !(this.compact && m.off);
        m.label = sayBehind ? (label ? `${label} · behind` : 'behind') : label;
        // A drift back with the current needs no turn: its mark says so itself (wayCues.ts escapeMark). A mark saying to keep
        // still (the sea's "stop and wait") needs none either (AI playtests 9).
        // What the words say, for the arrow drawn with them (AI playtests 9): a side, rise or dive, straight ahead.
        const says = { side: 0, v: 0, ahead: false };
        if (m.kind !== 'drift' && !m.still && !r.near) {
          if (goal) {
            if (r.ahead) {
              words.push(caption('hud.mark.ahead') ?? '');
              says.ahead = true;
            } else {
              this.turns.set(label, r.side < 0 ? -1 : 1);
              words.push(caption(r.side < 0 ? (this.compact ? 'hud.mark.left' : 'hud.mark.turnLeft') : this.compact ? 'hud.mark.right' : 'hud.mark.turnRight') ?? '');
              says.side = r.side < 0 ? -1 : 1;
            }
          } else if (m.off && !r.ahead) {
            words.push(caption(r.side < 0 ? 'hud.mark.onLeft' : 'hud.mark.onRight') ?? '');
            says.side = r.side < 0 ? -1 : 1;
          }
        }
        // A sea hunter nearly straight behind: its own words name either turn as the way to put it beside the fish
        // (threats.ts acrossTurn), which near straight back is as good as the other, and the side said for where it is
        // is held there (`MARK_FRAME.backHold`); the turn takes the side said (AI first-timer 9, T406-407: "orca · turn
        // left: put it beside you · behind · on your right").
        if (!goal && r.behind && says.side && ARROWS_AS_SAID.on) m.label = acrossToSide(m.label, says.side, m.at, fish);
        // The arrow on the words' side: a place ahead keeps its up or down; one behind the camera goes to the side
        // edge of the way to turn (as before); one pinned to the other side edge moves to this one.
        if (m.off && m.kind !== 'drift' && (m.behind || !(r.near || r.ahead))) agreeArrow(m, r.side, true);
        let vSaid = 0;
        if (goal && m.kind !== 'drift' && !m.still && dy !== undefined) {
          // Where the place will be against the fish once it has acted on the words: a fish already climbing (or
          // sinking) toward it goes on doing so for a while after rise is let go (swim.ts eases the pitch back slowly),
          // so the words lead by its climb (AI Wild playtest 8: the lake's food read rise, then dive, every read).
          const v = this.rise;
          const lead = dy - (fish.vel?.y ?? 0) * v.lead;
          const vWas = this.vertical.get(key);
          const keep = vWas !== undefined && Math.sign(lead) === vWas;
          const steep = Math.abs(Math.atan2(lead, Math.max(1e-6, r.flat)));
          const vNow = Math.abs(lead) >= v.vertical * (keep ? MARK_WORDS.verticalKeep : 1) || (Math.abs(lead) >= v.vMin * (keep ? MARK_WORDS.verticalKeep : 1) && steep >= (keep ? MARK_FRAME.elevKeep : MARK_FRAME.elev)) ? Math.sign(lead) : 0;
          if (vNow) this.vertical.set(key, vNow);
          else this.vertical.delete(key);
          if (vNow) words.push(caption(vNow < 0 ? (this.compact ? 'hud.mark.diveWord' : 'hud.mark.dive') : this.compact ? 'hud.mark.riseWord' : 'hud.mark.rise') ?? '');
          vSaid = vNow;
        }
        says.v = vSaid;
        // An edge arrow is drawn the way its words say (AI first-timer and Wild playtests 9): "rise" never points down,
        // "dive" never up, and "ahead" points up from the top edge's middle, not out of a side or the bottom.
        if (m.off && m.kind !== 'drift' && ARROWS_AS_SAID.on) drawAsSaid(m, says);
        m.says = says;
        const w = words.filter(Boolean);
        if (w.length) m.label = [m.label, ...w].filter(Boolean).join(' · ');
        return;
      }
      // "Behind" holds a moment before it changes (keyboard-and-voice playtest 5: the lake's food and weeds marks went
      // between "behind" and not from one second to the next while the fry turned in a chase).
      const b = this.behindShown.get(key);
      const now = !!m.behind;
      if (!b) this.behindShown.set(key, { shown: now, other: 0 });
      else if (b.shown === now) b.other = 0;
      else if (++b.other >= MARK_WORDS.behindDwell) this.behindShown.set(key, { shown: now, other: 0 });
      const shownBehind = this.behindShown.get(key)!.shown;
      if (m.off && shownBehind !== now) m.label = shownBehind ? (label ? `${label} · behind` : 'behind') : label;
      // A drift back with the current needs no turn: its mark says so itself (wayCues.ts escapeMark).
      if (m.off && m.kind !== 'drift') {
        seen.add(key);
        // The side the arrow points to, not where it is pinned (AI Wild playtest 3: "BEAR · ON YOUR RIGHT" with its
        // arrow pointing left, an arrow the layout had stepped along the top edge to keep its label clear).
        const dx = Math.cos(m.angle) * MARK_WORDS.hold * 2;
        const prev = this.sides.get(key);
        let side = dx < 0 ? -1 : 1;
        if (prev !== undefined && side !== prev && Math.abs(dx) < MARK_WORDS.hold) side = prev;
        // Behind the camera, nearly straight back: either turn is right, so the one said is kept until the thing is
        // clearly off to the other side (AI phone playtest 4: "behind · turn left" and "behind · turn right" swapped
        // every moment while the fish turned, the arrow pinned to one side edge and then the other).
        // (The arrow is then drawn on the side the words name: agreeArrow below; keyboard-and-voice playtest 5.)
        if (m.behind && prev !== undefined && side !== prev && m.lateral !== undefined && Math.abs(m.lateral) < MARK_WORDS.behindHold) side = prev;
        this.sides.set(key, side);
        if (goal) this.turns.set(label, side < 0 ? -1 : 1);
        // The arrow says what the words say (AI phone playtest 6: "SCULPIN · BEHIND · ON YOUR LEFT" under an arrow pointing
        // straight up, "food · behind · turn left" under one pointing right, "BEAR · BEHIND · ON YOUR LEFT" up and right).
        agreeArrow(m, side);
        if (this.compact) m.label = label;
        const id = goal ? (side < 0 ? (this.compact ? 'hud.mark.left' : 'hud.mark.turnLeft') : this.compact ? 'hud.mark.right' : 'hud.mark.turnRight') : side < 0 ? 'hud.mark.onLeft' : 'hud.mark.onRight';
        words.push(caption(id) ?? '');
      }
      // "dive" / "rise" hold until the place is well within reach of the fish's depth (AI Wild playtest 5: the weeds mark
      // gained and lost "dive" and "rise" from one half second to the next in a chase).
      const vWas = this.vertical.get(key);
      const vNow = goal && m.dy !== undefined && Math.abs(m.dy) >= (vWas !== undefined && Math.sign(m.dy) === vWas ? MARK_WORDS.vertical * MARK_WORDS.verticalKeep : MARK_WORDS.vertical) ? Math.sign(m.dy) : 0;
      if (vNow) this.vertical.set(key, vNow);
      else this.vertical.delete(key);
      if (vNow) words.push(caption(vNow < 0 ? (this.compact ? 'hud.mark.diveWord' : 'hud.mark.dive') : this.compact ? 'hud.mark.riseWord' : 'hud.mark.rise') ?? '');
      const w = words.filter(Boolean);
      if (w.length) m.label = [m.label, ...w].filter(Boolean).join(' · ');
    });
    for (const k of [...this.behindShown.keys()]) if (!keys.includes(k)) this.behindShown.delete(k);
    // A side (and a reading from the fish's nose) is remembered for `forget` frames after its mark last showed.
    for (const k of new Set([...this.sides.keys(), ...this.frames.keys()])) {
      if (seen.has(k)) this.unseen.delete(k);
      else {
        const n = (this.unseen.get(k) ?? 0) + 1;
        if (n > MARK_WORDS.forget) {
          this.sides.delete(k);
          this.frames.delete(k);
          this.unseen.delete(k);
        } else this.unseen.set(k, n);
      }
    }
    return ms;
  }
}

/** What MarkWords keeps of a place's reading from the fish's nose between frames. */
export interface FishFrameMemo {
  ahead: boolean;
  behind: boolean;
  side: number;
}

/**
 * Where a place lies from the fish's nose, given last frame's reading of it (`was`): within `MARK_FRAME.aheadIn`
 * ahead, past `behindIn` behind, each kept out to its own `Out`; the side kept until it lies `sideHold` the other way
 * (`backHold` past straight back); nearer than `near` body lengths there is nothing to turn for. The marks' words
 * (MarkWords) and the spoken directions (directionVoice.ts FishWhere; review 20) both read it. Pure.
 */
export function readFromFish(was: FishFrameMemo | undefined, at: { x: number; z: number }, fish: MarkFish): { ahead: boolean; behind: boolean; side: number; near: boolean; flat: number; memo: FishFrameMemo } {
  const F = MARK_FRAME;
  const dx = at.x - fish.pos.x;
  const dz = at.z - fish.pos.z;
  const flat = Math.hypot(dx, dz);
  const b = wrapAngle(Math.atan2(dz, dx) - fish.yaw);
  const a = Math.abs(b);
  const near = flat < Math.max(F.nearMin, F.near * (fish.scale ?? 1));
  const ahead = !near && (was?.ahead ? a < F.aheadOut : a < F.aheadIn);
  const behind = !near && !ahead && (was?.behind ? a > F.behindOut : a > F.behindIn);
  let side = b < 0 ? -1 : 1;
  if (was?.side && side !== was.side && (behind ? Math.PI - a < F.backHold : a < F.sideHold)) side = was.side;
  return { ahead, behind, side, near, flat, memo: { ahead, behind, side: near ? (was?.side ?? side) : side } };
}

/** The fish as MarkWords measures from it: where it is, which way its nose points (yaw), and its size (body lengths). */
export interface MarkFish {
  pos: { x: number; y: number; z: number };
  yaw: number;
  scale?: number;
  /** Its velocity (rise and dive words lead by its climb or sink: `MARK_FRAME.lead`). */
  vel?: { x: number; y: number; z: number };
}

/** The default view's markers: a labelled ring on each threat, an arrow at the edge for ones off screen. */
/**
 * Where a mark's words are read from (its rise or dive words, and where it is said to be read aloud): the lake's deep
 * water ring is drawn below its way out (threats.ts FRY_ESCAPE), so its words come from the way out itself (review 18:
 * read aloud, the lowered ring was said to be "below" while the line said swim out, not dive, over the shelf).
 */
export const wordsPoint = (t: ActiveThreat): { x: number; y: number; z: number } => (t.kind === 'deep' && t.id === -4 ? t.at : t.marker);
const wordsY = (t: ActiveThreat): number => wordsPoint(t).y;

export function threatMarkers(list: readonly ActiveThreat[], project: Project, fish?: { x: number; y: number; z: number }, guideBox: ScreenBox | null = null): ThreatMarker[] {
  return clearOfBox(spreadEdgeMarkers(capMarkers(list, fish).slice(0, 8).map((t) => ({ ...place(project, t.marker.x, t.marker.y, t.marker.z), label: t.label, hot: t.hot, opening: t.opening, ...(t.left !== undefined ? { left: t.left } : {}), ...(fish ? { dy: wordsY(t) - fish.y } : {}) }))), guideBox);
}

/** A box on screen (shares of the width and height), e.g. the Field guide's. */
export interface ScreenBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Markers that would sit on the Field guide box move to just below it, at the same x (AI first-timer playtest: a
 * merganser's red marker was drawn over the guide's words). `pad` is the share of the screen kept clear round the
 * box. Pure; markers outside the box are untouched.
 */
export function clearOfBox<T extends { x: number; y: number }>(ms: T[], box: ScreenBox | null, pad: number = MARKER_EDGE.guidePad): T[] {
  if (!box) return ms;
  for (const m of ms) {
    if (m.x > box.x0 - pad && m.x < box.x1 + pad && m.y > box.y0 - pad && m.y < box.y1 + pad) m.y = box.y1 + pad;
  }
  return ms;
}

/**
 * Markers that would sit on the Field guide's box (screen fractions; AI first-timer playtest: a red marker drew over
 * the guide's text) are moved just past it: down below it on the left edge, else along to its right. Pure.
 */
export function clearOfGuide<T extends { x: number; y: number }>(ms: T[], box: { left: number; top: number; right: number; bottom: number } | null): T[] {
  if (!box) return ms;
  const pad = MARKER_EDGE.gap / 2;
  for (const m of ms) {
    if (m.x < box.left - pad || m.x > box.right + pad || m.y < box.top - pad || m.y > box.bottom + pad) continue;
    // Nearer the box's bottom than its right side: go below; else to its right.
    if (box.bottom + pad - m.y < box.right + pad - m.x) m.y = box.bottom + pad * 1.5;
    else m.x = box.right + pad * 1.5;
  }
  return ms;
}

/**
 * Markers that would sit under the caption box (bottom right; keyboard-and-voice playtest: with the largest caption
 * size the box hid food and a Dolly Varden's marker sat on its words) move to just above it, at the same x. Pure.
 */
export function clearOfCaptions<T extends { x: number; y: number }>(ms: T[], box: { left: number; top: number; right: number; bottom: number } | null): T[] {
  if (!box) return ms;
  const pad = MARKER_EDGE.gap / 2;
  for (const m of ms) {
    if (m.x < box.left - pad || m.x > box.right + pad || m.y < box.top - pad || m.y > box.bottom + pad) continue;
    m.y = Math.max(pad, box.top - pad * 1.5);
  }
  return ms;
}

/**
 * Of the labels in `MARKER_CAP`, only the nearest few to the fish keep a marker (fresh look 2: a crowd of "RIVAL"
 * markers on the spawning bed); a hot one is always kept. The list's order is otherwise unchanged. Pure.
 */
export function capMarkers(list: readonly ActiveThreat[], fish?: { x: number; y: number; z: number }): ActiveThreat[] {
  if (!fish) return [...list];
  const keep = new Set<ActiveThreat>();
  for (const [label, max] of Object.entries(MARKER_CAP)) {
    const same = list.filter((t) => t.label === label && !t.hot);
    same.sort((a, b) => Math.hypot(a.at.x - fish.x, a.at.y - fish.y, a.at.z - fish.z) - Math.hypot(b.at.x - fish.x, b.at.y - fish.y, b.at.z - fish.z));
    for (const t of same.slice(0, max)) keep.add(t);
  }
  return list.filter((t) => t.hot || !(t.label in MARKER_CAP) || keep.has(t));
}

/**
 * Edge arrows pinned to the same stretch of edge are spread apart (fresh look: two "RIVAL" arrows sat on top of
 * each other, labels overlapping): each one too close to an earlier one steps along the edge by `MARKER_EDGE.gap`.
 */
export function spreadEdgeMarkers<T extends { x: number; y: number; off: boolean }>(ms: T[]): T[] {
  const placed: T[] = [];
  const g = MARKER_EDGE.gap;
  const clash = (x: number, y: number) => placed.some((p) => p.off && Math.abs(p.x - x) < g && Math.abs(p.y - y) < g);
  for (const m of ms) {
    // Rings on screen stay on their threats; a second ring with the same label right beside one drops its label.
    if (!m.off && 'label' in m && placed.some((p) => !p.off && (p as { label?: string }).label === (m as { label?: string }).label && Math.abs(p.x - m.x) < g && Math.abs(p.y - m.y) < g / 2)) {
      (m as { label?: string }).label = '';
    }
    if (m.off && clash(m.x, m.y)) {
      const side = Math.abs(m.x - 0.5) >= MARKER_EDGE.side - 1e-6; // on a side edge: step along it, up or down
      const [x0, y0] = [m.x, m.y];
      for (const k of [1, -1, 2, -2, 3, -3, 4, -4]) {
        const x = side ? x0 : Math.min(0.5 + MARKER_EDGE.side, Math.max(0.5 - MARKER_EDGE.side, x0 + k * g));
        const y = side ? Math.min(0.5 + MARKER_EDGE.bottom, Math.max(0.5 - MARKER_EDGE.top, y0 + k * g)) : y0;
        if (!clash(x, y)) {
          m.x = x;
          m.y = y;
          break;
        }
      }
    }
    placed.push(m);
  }
  return ms;
}

/**
 * The track's pull as the HUD shows it: while a gap ring shows, the gap itself (AI Wild playtest 4: TRACK pointed into
 * the mesh on one side while GAP pointed the other way; the track's own gap is the one nearest the track, the ring's
 * the one nearest the fish's way, and the ring is what to follow at the line). Pure.
 */
export function trackForMarks<T extends { pull: { x: number; y: number; z: number } }>(track: T | null, net: NetPointers | null): T | null {
  return track && net?.gap ? { ...track, pull: net.gap } : track;
}

/** The gap ring's words while the fish's way already leads through the gap (AI Wild playtest 5). */
export const NET_GAP_ON_COURSE = 'gap · on course';

/**
 * The return's coast (AI first-timer fixes). The magnetic track's pull: while the fish has lost the track, a soft
 * blue ring on the track ahead (or an arrow at the edge toward it); while it still senses the track but the track
 * ahead is out of view, the arrow. The nets (AI phone playtest): a steady green "gap" ring on the gap to swim for in
 * the next line (an arrow at the edge while it is out of view), and a hot "net" ring only where the fish is about to
 * meet mesh (markerLayout.ts NetGapPointer chooses both). Pure, given a projection; the track reads the sim's
 * `trackView` (return.ts). Not shown in Documentary view (see `trackEdgeCue`).
 */
export function returnMarkers(track: TrackView | null, net: NetPointers | null, project: Project): ThreatMarker[] {
  const out: ThreatMarker[] = [];
  if (net?.mesh) out.push({ ...place(project, net.mesh.x, net.mesh.y, net.mesh.z), label: 'net', hot: true });
  // The track's pull at the same spot as the gap ring (both leading to the same gap): the gap ring says it.
  const same = !!net?.gap && !!track && Math.hypot(track.pull.x - net.gap.x, track.pull.z - net.gap.z) < 1.5;
  if (track && !same) {
    const p = place(project, track.pull.x, track.pull.y, track.pull.z);
    if (track.lost || p.off) out.push({ ...p, label: 'track', hot: false, pull: true });
  }
  // By way of open water first (markerLayout.ts routeToGap): the ring says so, not to look for the gap there.
  // Heading through it already (AI Wild playtest 5): the ring says so, so the player keeps straight.
  if (net?.gap) out.push({ ...place(project, net.gap.x, net.gap.y, net.gap.z), label: net.gapVia ? 'to gap' : net.onCourse ? NET_GAP_ON_COURSE : 'gap', hot: false, opening: true });
  // The next line's gap close behind, faint, and only while it is on screen and not right behind the gap ring (crowded
  // nets): where to go once through. Lined up behind the first, it says nothing the gap ring doesn't.
  if (net?.next) {
    const p = place(project, net.next.x, net.next.y, net.next.z);
    const g = net.gap ? place(project, net.gap.x, net.gap.y, net.gap.z) : null;
    const behindRing = !!g && !g.off && Math.abs(p.x - g.x) < NET_GAP.nextApart && Math.abs(p.y - g.y) < NET_GAP.nextApart * 2;
    // Never while mesh is right ahead (AI Wild playtest 4: the faint ring sat on the red NET ring, and the only thing
    // to do then is make for this line's gap), nor on top of the NET ring or the gap ring wherever they are.
    const m = net.mesh ? place(project, net.mesh.x, net.mesh.y, net.mesh.z) : null;
    const onRing = (q: { x: number; y: number; off: boolean } | null) => !!q && !q.off && Math.hypot(p.x - q.x, (p.y - q.y) * NET_GAP.nextAspect) < NET_GAP.nextClear;
    if (!p.off && !behindRing && !m && !onRing(g)) out.push({ ...p, label: 'next gap', hot: false, opening: true, kind: 'next' });
  }
  return out;
}

/** Documentary view: a soft blue light at the screen edge toward the track while the track ahead is out of view. */
export function trackEdgeCue(track: TrackView | null, project: Project): { angle: number; strength: number } | null {
  if (!track) return null;
  const p = place(project, track.pull.x, track.pull.y, track.pull.z);
  if (!p.off) return null;
  return { angle: p.angle, strength: track.lost ? RETURN_HINTS.edgeLost : RETURN_HINTS.edgeSensed };
}

/** Documentary view: a soft shadow at the screen edge toward the most pressing threat, only while it is off screen. */
export function edgeShadow(list: readonly ActiveThreat[], fish: { x: number; y: number; z: number }, project: Project): { angle: number; strength: number } | null {
  const f = threatFocus(list, fish);
  if (!f) return null;
  const p = place(project, f.threat.at.x, f.threat.at.y, f.threat.at.z);
  if (!p.off) return null;
  return { angle: p.angle, strength: f.threat.hot ? EDGE_SHADOW.hot : EDGE_SHADOW.warn };
}
