/**
 * Finding the way on the return, read from the screen (AI playtests 9; docs/aiplay/fixes-nav9.md).
 *
 * A literal player like the AI first-timer of round 9 above the falls (turns 663-700): it holds swim (W) all the way and
 * reads the screen once a second, as a turn; a chip or a way mark that names a turn gets a short tap of that key, one
 * that says "ahead" gets nothing; with nothing on screen it swims on, and once it has seen only bank for a while it
 * guesses a side. What it can read is what the HUD shows: the stuck, bank and current chips (wayCues.ts StuckWatch, as
 * vitals.ts words them, the side toward the way-on mark), the upstream mark (StuckWatch.point) and the fork's HOME or
 * "back out" mark (forkWay, with the tried branch remembered, BranchMemory). Its turn words come from the fish's own
 * heading, as the marks' words do (MARK_FRAME: ahead within 15 degrees).
 *
 * Counted: seconds with the nose against a bank while swimming ("pressing"), of them seconds with nothing on screen
 * ("blind"), seconds to the lake, fat spent. Pure Node.
 */
import { forkWay, returnLayout, trackView } from '../../src/sim/stages/return';
import { CoastWay } from '../../src/ui/coastWay';
import type { World } from '../../src/sim/world';
import { BranchMemory, StuckWatch, ALL_STUCK_CUES, type StuckCues } from '../../src/ui/wayCues';
import { MARK_FRAME } from '../../src/ui/hudConfig';
import { newWorld } from './helpers';
import { Player, SEC, type Key } from './player';
import { CameraRig } from '../../src/render/cameraRig';
import { aimFor, judgeFor, judgeFrame, type Flag, type Tally } from './cameraScenes';
import { playRiver, riverMouthWorld } from './river8Play';

export interface BankRun {
  outcome: 'lake' | 'time' | 'dead';
  seconds: number;
  pressing: number;
  blind: number;
  /** Longest stretch with the nose against a bank and nothing on screen (s). */
  blindRun: number;
  fat: number;
  /** Reads with the chip's turn against the mark's (both naming a turn, opposite keys). */
  disagree: number;
  reads: number;
}

/** A fish above the falls in the home river (a sibling resumed there), facing `yaw` off upstream, at `lane` u off the middle. */
export function aboveFallsWorld(seed: number, yaw: number, lane: number, imprint: number, difficulty: 'fieldGuide' | 'wild' = 'fieldGuide', x?: number): World {
  const { w } = newWorld({ startStage: 4, seed, difficulty });
  w.startStage(4, 2);
  const lay = returnLayout(w)!;
  clearRiver(w);
  const b = w.body;
  if (x !== undefined) {
    b.pos.x = x;
    b.pos.y = Math.max(-1.5, w.arena.floor(x, lay.homeMouth + lane) + 0.6);
  }
  b.pos.z = lay.homeMouth + lane;
  b.yaw = yaw;
  b.vel.x = b.vel.y = b.vel.z = 0;
  w.progress.fat = 0.6;
  w.progress.imprint = imprint;
  return w;
}

/** No bears, lures or fellow migrants: the river alone. */
export function clearRiver(w: World): void {
  for (const e of w.entities) if (e.alive && (e.kind === 'bear' || e.kind === 'lure' || e.kind === 'migrant')) e.alive = false;
}

/** Water too shallow or a wall within `ahead` u of the nose (the bank, as the screen shows it filling the view). */
export function noseToBank(w: World, ahead = 1.2): boolean {
  const b = w.body;
  const a = w.arena;
  const x = b.pos.x + Math.cos(b.yaw) * ahead;
  const z = b.pos.z + Math.sin(b.yaw) * ahead;
  if (x < a.min.x || x > a.max.x || z < a.min.z || z > a.max.z) return true;
  if (a.walls?.some((q) => x >= q.min.x && x <= q.max.x && z >= q.min.z && z <= q.max.z)) return true;
  return a.surfaceY - a.floor(x, z) < 0.9 * Math.max(0.5, b.scale);
}

/** The turn the marks' words name for a point (+1 right, -1 left, 0 ahead), from the fish's heading (MARK_FRAME). */
export function wordsTurn(w: World, at: { x: number; z: number }): 1 | -1 | 0 {
  const b = w.body;
  const want = Math.atan2(at.z - b.pos.z, at.x - b.pos.x);
  const d = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
  if (Math.abs(d) < MARK_FRAME.aheadIn) return 0;
  return d > 0 ? 1 : -1;
}

/** What the HUD shows on the river for this frame: the way mark's point (or null) and the chip (its turn, or 'current'). */
export function riverScreen(w: World, sw: StuckWatch, known: boolean): { mark: { x: number; z: number } | null; chip: 1 | -1 | 'current' | 'stuck' | null } {
  const fork = forkWay(w, known);
  const mark = fork?.at ?? sw.point(w, known)?.at ?? null;
  const markTurn = mark ? wordsTurn(w, mark) : 0;
  let chip: 1 | -1 | 'current' | 'stuck' | null = null;
  const current = (sw.stuck && sw.pinned === 'current') || (sw.noHeadway && !sw.stuck && !sw.bank);
  if (current) chip = 'current';
  else if (sw.stuck || sw.bank) chip = markTurn !== 0 ? markTurn : sw.side;
  return { mark, chip };
}

const READ = 1.0;
const TAP = 0.35;
/** Seconds of nothing but bank on screen before the player guesses a side. */
const GUESS_AFTER = 2;

/** Play from where the fish is to the lake (or `max` s), as the file's comment says. */
export function bumpUpRiver(w: World, cues: StuckCues = ALL_STUCK_CUES, max = 90, guessSeed = 1): BankRun {
  const lay = returnLayout(w)!;
  const p = new Player(w);
  const sw = new StuckWatch(cues);
  const branches = new BranchMemory();
  const fat0 = w.progress.fat;
  let t = 0;
  let next = 0;
  let tapLeft = 0;
  let tapKey: Key | null = null;
  let pressing = 0;
  let blind = 0;
  let blindNow = 0;
  let blindRun = 0;
  let disagree = 0;
  let reads = 0;
  let seenBank = 0;
  let g = guessSeed;
  const guess = (): 1 | -1 => ((g = (g * 16807) % 2147483647) % 2 === 0 ? 1 : -1);
  while (w.status === 'playing' && t < max) {
    if (w.body.pos.x > lay.riverEnd + 2) break;
    clearRiver(w);
    const known = branches.note(w);
    sw.step(w, 1 / SEC, true, known);
    const scr = riverScreen(w, sw, known);
    const against = noseToBank(w) && w.body.thrust > 0.2;
    const nothing = !scr.mark && scr.chip === null;
    if (against) pressing += 1 / SEC;
    if (against && nothing) {
      blind += 1 / SEC;
      blindNow += 1 / SEC;
      blindRun = Math.max(blindRun, blindNow);
    } else blindNow = 0;
    seenBank = against && nothing ? seenBank + 1 / SEC : against ? seenBank : 0;
    if (t >= next) {
      next = t + READ;
      reads++;
      const markTurn = scr.mark ? wordsTurn(w, scr.mark) : 0;
      if (typeof scr.chip === 'number' && markTurn !== 0 && scr.chip !== markTurn) disagree++;
      const turn = typeof scr.chip === 'number' ? scr.chip : markTurn !== 0 ? markTurn : seenBank >= GUESS_AFTER ? guess() : 0;
      if (turn !== 0) {
        tapKey = turn > 0 ? 'right' : 'left';
        tapLeft = seenBank >= GUESS_AFTER && typeof scr.chip !== 'number' && markTurn === 0 ? 0.5 : TAP;
        if (seenBank >= GUESS_AFTER) seenBank = 0;
      }
    }
    if (tapLeft > 0 && tapKey) {
      p.hold('forward', tapKey);
      tapLeft -= 1 / SEC;
    } else p.hold('forward');
    p.step();
    t += 1 / SEC;
  }
  const outcome = w.status !== 'playing' ? 'dead' : w.body.pos.x > lay.riverEnd + 2 ? 'lake' : 'time';
  return { outcome, seconds: t, pressing, blind, blindRun, fat: fat0 - w.progress.fat, disagree, reads };
}

/** The build before round 9: no bank cue, no current chip. */
export const BEFORE_NAV9: StuckCues = { bank: false, current: false };

export interface PinRun {
  /** Seconds to the first chip, and which it was ('current', or a turn away from a bank). */
  firstChip: number;
  chip: 'current' | 'turn' | null;
  /** Seconds a chip named a turn with no bank ahead of the nose (a wrong "away from the bank"). */
  wrongTurn: number;
  /** u gained over the run. */
  gained: number;
}

/**
 * A weak, heat-stressed fish (`fat`, heat stress 1) mid-river below the rapids at `x0`, facing upstream and holding swim
 * for `seconds` (AI Wild playtest 9, turns 2105-2135: fat under 15% and full heat stress, about 0.3 u/s up the river
 * or carried back). `follow`: once the current chip shows, it does what the chip says and swims up near the nearer bank
 * (1.5 u off it), a tap a second toward it as the marks' words would name it. What the screen says, and how far it gets.
 */
export function pinnedByCurrent(seed: number, x0: number, fat: number, cues: StuckCues = ALL_STUCK_CUES, seconds = 10, follow = false, stress = 1): PinRun {
  const { w } = newWorld({ startStage: 4, seed, difficulty: 'wild' });
  w.startStage(4, 1);
  const lay = returnLayout(w)!;
  const s = w.stage as unknown as { homeMouth: number; heatStress?: number };
  clearRiver(w);
  const b = w.body;
  b.pos.x = x0;
  b.pos.z = lay.homeMouth;
  b.pos.y = Math.max(-1.5, w.arena.floor(x0, lay.homeMouth) + 0.6);
  b.yaw = 0;
  b.vel.x = b.vel.y = b.vel.z = 0;
  const p = new Player(w);
  const sw = new StuckWatch(cues);
  let t = 0;
  let firstChip = -1;
  let chip: PinRun['chip'] = null;
  let wrongTurn = 0;
  let next = 0;
  let tap = 0;
  let key: Key = 'left';
  const side = (seed % 2) * 2 - 1;
  while (w.status === 'playing' && t < seconds) {
    clearRiver(w);
    s.heatStress = stress;
    w.progress.fat = fat;
    const scr = riverScreen(w, sw, false);
    if (scr.chip !== null && firstChip < 0) {
      firstChip = t;
      chip = scr.chip === 'current' ? 'current' : 'turn';
    }
    if (typeof scr.chip === 'number' && !noseToBank(w)) wrongTurn += 1 / SEC;
    if (follow && firstChip >= 0 && t >= next) {
      next = t + READ;
      const turn = wordsTurn(w, { x: b.pos.x + 4, z: lay.homeMouth + side * (lay.riverHalf - 1.5) });
      if (turn !== 0) {
        key = turn > 0 ? 'right' : 'left';
        tap = TAP;
      }
    }
    if (tap > 0) {
      p.hold('forward', key);
      tap -= 1 / SEC;
    } else p.hold('forward');
    p.step();
    sw.step(w, 1 / SEC, true);
    t += 1 / SEC;
  }
  return { firstChip, chip, wrongTurn, gained: b.pos.x - x0 };
}

export interface CoastRun {
  /** Seconds nosed into the bank with no mark on screen (no track pull, no coast mark), and to the first mark. */
  blind: number;
  firstMark: number;
  /** Into the home river within the run. */
  home: boolean;
  seconds: number;
}

/**
 * At the coast beside the home mouth, nosed into the coastline's bank (AI first-timer 9, T610): the fish at `x0`, `dz`
 * u off the home mouth's middle, facing `yaw`. The player holds swim and, once a mark shows, steers at it (a tap a
 * second, as the marks' words say). `pressing` off: the build before (the coast's mark took no notice of a fish
 * pressed into the bank).
 */
export function coastPress(seed: number, x0: number, dz: number, yaw: number, imprint: number, pressing = true, max = 30): CoastRun {
  const { w } = newWorld({ startStage: 4, seed });
  w.startStage(4, 1);
  const lay = returnLayout(w)!;
  clearRiver(w);
  for (const e of w.entities) if (e.kind === 'netLine' || e.kind === 'netGap') e.alive = false;
  w.progress.imprint = imprint;
  const b = w.body;
  b.pos.x = x0;
  b.pos.z = lay.homeMouth + dz;
  b.pos.y = Math.max(-2, w.arena.floor(x0, b.pos.z) + 0.8);
  b.yaw = yaw;
  b.vel.x = b.vel.y = b.vel.z = 0;
  const p = new Player(w);
  const sw = new StuckWatch(pressing ? ALL_STUCK_CUES : BEFORE_NAV9);
  const coast = new CoastWay();
  let t = 0;
  let next = 0;
  let tap = 0;
  let key: Key = 'left';
  let blind = 0;
  let firstMark = -1;
  while (w.status === 'playing' && t < max) {
    if (b.pos.x > lay.coast + 6 && Math.abs(b.pos.z - lay.homeMouth) < lay.riverHalf) break;
    const m = coast.step(w, 1 / SEC, sw.bank);
    sw.step(w, 1 / SEC, true, false, m?.at ?? null);
    const track = trackView(w);
    const shown = !!m || (!!track && !track.lost);
    if (m && firstMark < 0) firstMark = t;
    if (!shown && noseToBank(w) && b.thrust > 0.2) blind += 1 / SEC;
    if (t >= next) {
      next = t + READ;
      const turn = m ? wordsTurn(w, m.at) : 0;
      if (turn !== 0) {
        key = turn > 0 ? 'right' : 'left';
        tap = TAP;
      }
    }
    if (tap > 0) {
      p.hold('forward', key);
      tap -= 1 / SEC;
    } else p.hold('forward');
    p.step();
    t += 1 / SEC;
  }
  return { blind, firstMark, home: b.pos.x > lay.coast + 6 && Math.abs(b.pos.z - lay.homeMouth) < lay.riverHalf, seconds: t };
}

/**
 * The home river with its bears, as river8Play's literal player swims it from the mouth to the lake (out of reach and
 * holding on a bear's warning, a short burst on "go now"), the play camera (the real rig and the return's scenery probe)
 * judged every frame by cameraScenes.ts (AI Wild playtest 9 item 6: the fish seen head-on while bears warned). Pure Node.
 */
export function riverBearsCamera(seed: number, difficulty: 'fieldGuide' | 'wild', view: 'chase' | 'high', tally: Tally, seconds = 200): void {
  const w = riverMouthWorld(seed, difficulty, {}, 0.6);
  const j = judgeFor(w, 0);
  const rig = new CameraRig();
  rig.view = view;
  const orig = w.step.bind(w);
  let n = 0;
  const seen = new Set<Flag>();
  (w as unknown as { step: World['step'] }).step = (i) => {
    orig(i);
    if (++n % 2) return;
    const aim = aimFor(w);
    rig.update(w.body, 1 / 30, j.probe, false, aim);
    if (n < 40) return;
    tally.frames++;
    for (const f of judgeFrame(j, rig, w, view, (aim.side ?? 0) > 0.3)) {
      tally.counts[f]++;
      seen.add(f);
      if (tally.why) {
        const r = rig as unknown as { swing: number; nose: number; dodge: number; sideOnShare: number };
        const key = `${f}:${rig.sideOnShare > 0.3 ? 'framed' : Math.abs(r.swing) > 0.3 ? 'threat' : r.nose > 0.3 ? 'nose' : Math.abs(r.dodge) > 0.3 ? 'dodge' : 'other'}`;
        tally.why[key] = (tally.why[key] ?? 0) + 1;
      }
    }
  };
  playRiver(w, 'mark', seconds);
  tally.runs++;
  for (const f of seen) tally.runsWith[f]++;
}
