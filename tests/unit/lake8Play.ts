/**
 * Screen-only probes for the lake's merganser cues and its feeding (AI Wild playtest 7 problem 5, AI first-timer 7
 * problem 3; docs/aiplay/fixes-lake8.md). Only what the screen shows is read: the chip (vitals.ts fryBirdChip), the
 * marks (threats.ts activeThreats and fryEscapes, foodMarks.ts) and their words, a screen reaction (0.8 s) late.
 * Written against the code before the fixes too, so it was run there unchanged for the before numbers.
 */
import { fryView } from '../../src/sim/stages/fry';
import { activeThreats, fryEscapes } from '../../src/render/threats';
import { foodMarks } from '../../src/render/foodMarks';
import { fryBirdChip } from '../../src/ui/vitals';
import { MARK_WORDS } from '../../src/ui/hudConfig';
import { World } from '../../src/sim/world';
import type { Difficulty } from '../../src/sim/params';
import { newWorld } from './helpers';
import { Player, SEC, type Key } from './player';
import { CameraRig, type CameraProbe } from '../../src/render/cameraRig';

export const SCREEN = 0.8;

export function fryWorld(seed: number, d: Difficulty, firstLife = false): World {
  const { w: w0, p } = newWorld({ seed, difficulty: d });
  const w = new World(p, { fish: w0.fish, conditions: w0.conditions, difficulty: d, siblings: 0, seed: seed * 31 + 7, firstLife });
  w.debugJumpTo(1);
  return w;
}

/** Into the first summer's day, hunters cleared. */
export function toSummer(w: World, pl: Player): void {
  pl.until(() => fryView(w)!.phase === 'summer', 90, (p) => p.toward(-25, 0, ['forward', 'burst']));
  for (const t of w.live('trout')) t.alive = false;
  for (const m of w.live('merganser')) m.alive = false;
}

export type MergSpot = 'shelfBed' | 'shelfMid' | 'edgeBed' | 'open';

export interface MergResult {
  alive: boolean;
  /** Times the chip changed its words while the player held its keys the same. */
  chipFlips: number;
  /** Frames where the merganser's mark said one thing and the chip another (dive here against out to deep water). */
  disagree: number;
  /** Frames the "deep water" ring showed above the fish on screen (seen from the play camera, the chase view). */
  ringAbove: number;
  /** Frames a mark showed. */
  frames: number;
  /** Frames the deep water ring showed with the camera near level (the frames ringAbove counts among). */
  levelFrames: number;
}

/** A camera looking down at the fish less steeply than this (rad) counts as near level. */
const LEVEL_VIEW = 0.6;

/** A merganser lands by a fry at `spot`; the player does what the chip and marks say, `react` s late. */
export function mergScene(seed: number, d: Difficulty, spot: MergSpot, react = SCREEN): MergResult {
  const w = fryWorld(seed, d);
  const pl = new Player(w);
  toSummer(w, pl);
  const killChars = () => {
    for (const t of w.live('trout')) t.alive = false;
  };
  const b = w.body;
  const z = ((seed * 7) % 13) - 6;
  const place = (x: number, y: number) => {
    b.pos.x = x;
    b.pos.z = z;
    b.pos.y = y;
    b.vel = { x: 0, y: 0, z: 0 };
    b.yaw = ((seed * 1.3) % 6.28) - 3.14;
  };
  const bed = (x: number) => w.arena.floor(x, z) + 0.25;
  // The weed shelf slopes from the shore down to about 6 u deep at its edge (fry.ts floor): a Wild merganser reaches 6.
  if (spot === 'shelfBed') place(-21.5, bed(-21.5));
  else if (spot === 'shelfMid') place(-23, -1.5);
  else if (spot === 'edgeBed') place(-19.5, bed(-19.5));
  else place(0, -2);
  for (const m of w.live('merganser')) m.alive = false;
  // The play camera has been following the fish (as in play), not easing in from where it was.
  const rig = new CameraRig();
  const a = w.arena;
  const probe: CameraProbe = { surfaceY: a.surfaceY, ground: (x, zz) => a.floor(x, zz), walls: a.walls ?? [] };
  for (let i = 0; i < 240; i++) rig.update({ pos: b.pos, vel: b.vel, yaw: b.yaw, pitch: b.pitch, scale: b.scale }, 1 / SEC, probe, false, {});
  w.spawn('merganser', { x: b.pos.x + 1.5, y: 0, z: b.pos.z + 1 }, { radius: 0.6, state: 'warn', timer: w.p.get('fry.mergWarning') });
  const out: MergResult = { alive: true, chipFlips: 0, disagree: 0, ringAbove: 0, frames: 0, levelFrames: 0 };
  let lastChip = fryBirdChip(w)?.id ?? '';
  /** The chip's words over the last second: a return to one of them is a flip back (words changing to and fro). */
  const recent: { t: number; id: string }[] = [];
  let readAt = w.time + react;
  let plan: { keys: Key[]; to: { x: number; z: number } | null } = { keys: ['easeOff'], to: null };
  const vertical = (dy: number): Key[] => (dy <= -MARK_WORDS.vertical ? ['dive'] : dy >= MARK_WORDS.vertical ? ['rise'] : []);
  const t0 = w.time;
  while (w.time - t0 < 10 && w.status === 'playing') {
    killChars();
    const hunting = w.live('merganser').some((m) => m.state === 'warn' || m.state === 'dive' || m.state === 'chase');
    if (!hunting) break;
    const chip = fryBirdChip(w)?.id ?? '';
    const deep = fryEscapes(w).find((m) => m.kind === 'deep');
    const merg = activeThreats(w).find((t) => t.kind === 'merganser');
    out.frames++;
    rig.update({ pos: b.pos, vel: b.vel, yaw: b.yaw, pitch: b.pitch, scale: b.scale }, 1 / SEC, probe, false, {});
    if (chip !== lastChip) {
      if (recent.some((r) => r.id === chip && w.time - r.t < 1)) out.chipFlips++;
      recent.push({ t: w.time, id: lastChip });
      lastChip = chip;
    }
    const says = merg?.label ?? '';
    const markOut = /out to deep/.test(says);
    const markDive = /dive/.test(says) && !markOut;
    if ((markOut && chip !== 'fry.cue.shallow') || (markDive && chip === 'fry.cue.shallow')) out.disagree++;
    if (deep) {
      const cam = rig.pos;
      const elev = (q: { x: number; y: number; z: number }) => Math.atan2(q.y - cam.y, Math.hypot(q.x - cam.x, q.z - cam.z));
      // Seen from a camera looking down steeply (over the sloping shelf), up the screen is only farther off; from a
      // camera near level, a ring higher on screen than the fish reads as "go up" (the playtest's reading).
      if (elev(b.pos) > -LEVEL_VIEW && elev(deep.marker) > elev(b.pos) + 0.02) out.ringAbove++;
      if (elev(b.pos) > -LEVEL_VIEW) out.levelFrames++;
    }
    if (w.time >= readAt) {
      readAt = w.time + 0.25;
      if (deep) plan = { keys: ['forward', ...vertical(deep.at.y - b.pos.y)], to: { x: deep.marker.x, z: deep.marker.z } };
      else if (chip === 'fry.cue.shallow') plan = { keys: ['forward'], to: { x: b.pos.x + 10, z: b.pos.z } };
      else if (chip === 'fry.cue.dive') plan = { keys: ['forward', 'dive'], to: null };
      else if (chip === 'fry.cue.deep') plan = { keys: ['easeOff'], to: null };
    }
    if (plan.to) pl.toward(plan.to.x, plan.to.z, plan.keys, 0.3);
    else pl.hold(...plan.keys);
    pl.step();
  }
  out.alive = w.status === 'playing';
  return out;
}

export interface FoodResult {
  /** Growth over the first summer (end minus start). */
  grew: number;
  bites: number;
  /** Frames the mark read "deep food" while that food was above the fry (a mark among the frames it showed). */
  deepAbove: number;
  markFrames: number;
}

/**
 * The first summer, hunters cleared: `mark` follows the food mark (as on screen: turn to it, rise or dive by where it
 * sits against the fish) whenever one shows and otherwise does what the guide's lake-days line says (deep by day, rest
 * at night); `wander` swims about the lake at random depths.
 */
export function foodRun(seed: number, d: Difficulty, mode: 'mark' | 'wander' | 'none' | 'hungry', marks: (w: World) => { x: number; y: number; z: number; label?: string }[] = defaultMarks): FoodResult {
  const w = fryWorld(seed, d);
  const pl = new Player(w);
  toSummer(w, pl);
  const g0 = fryView(w)!.growth;
  let bites = 0;
  let next = 0;
  let wanderTo = { x: 0, y: -4, z: 0 };
  let i = 0;
  let deepAbove = 0;
  let markFrames = 0;
  let biteAt = w.time;
  while (w.status === 'playing' && fryView(w)?.phase === 'summer') {
    for (const t of w.live('trout')) t.alive = false;
    for (const m of w.live('merganser')) m.alive = false;
    const v = fryView(w)!;
    const fish = w.body.pos;
    if (mode === 'none' && v.tod !== 'day' && v.tod !== 'night') {
      // At dusk and dawn the line says rise to the gold swarms: up near the surface, about the open water.
      if (w.time >= next) {
        next = w.time + 4;
        const r = (k: number) => Math.abs(Math.sin(seed * 12.9898 + i * 78.233 + k)) % 1;
        i++;
        wanderTo = { x: -15 + r(1) * 35, y: -2, z: -18 + r(3) * 36 };
      }
      pl.toward(wanderTo.x, wanderTo.z, ['forward', ...(wanderTo.y > fish.y + 0.6 ? (['rise'] as Key[]) : wanderTo.y < fish.y - 0.6 ? (['dive'] as Key[]) : [])], 0.3);
    } else if (mode === 'wander') {
      if (w.time >= next) {
        next = w.time + 4;
        const r = (k: number) => Math.abs(Math.sin(seed * 12.9898 + i * 78.233 + k)) % 1;
        i++;
        wanderTo = { x: -22 + r(1) * 44, y: -1 - r(2) * 8, z: -20 + r(3) * 40 };
      }
      pl.toward(wanderTo.x, wanderTo.z, ['forward', ...(wanderTo.y > fish.y + 0.6 ? (['rise'] as Key[]) : wanderTo.y < fish.y - 0.6 ? (['dive'] as Key[]) : [])], 0.3);
    } else {
      const shown = mode === 'mark' || (mode === 'hungry' && w.time - biteAt >= 8);
      const f = v.tod === 'night' || mode === 'none' || !shown ? undefined : marks(w)[0];
      if (f) {
        markFrames++;
        if (f.label === 'deep food' && f.y > fish.y + 0.6) deepAbove++;
      }
      if (f) pl.toward(f.x, f.z, ['forward', ...(f.y > fish.y + 0.6 ? (['rise'] as Key[]) : f.y < fish.y - 0.6 ? (['dive'] as Key[]) : [])], 0.25);
      else if (v.tod === 'day') pl.toward(5, fish.z, ['forward', ...(w.arena.surfaceY - fish.y < 6 ? (['dive'] as Key[]) : [])], 0.3);
      else pl.letGo();
    }
    const before = pl.seen.length;
    pl.step();
    for (const e of pl.seen.slice(before)) if (e.type === 'eat') {
      bites++;
      biteAt = w.time;
    }
    if (w.time > 600) break;
  }
  return { grew: (fryView(w)?.growth ?? 0) - g0, bites, deepAbove, markFrames };
}

/** The food mark as the screen shows it while the guide's step asks to feed (kept to the bite marked last frame). */
const kept = new WeakMap<World, number | undefined>();
function defaultMarks(w: World): { x: number; y: number; z: number; label?: string }[] {
  const v = fryView(w);
  const m = foodMarks(w, { pointFood: true, day: v?.tod === 'day', seasonAge: Infinity, keepFood: kept.get(w) }).filter((k) => k.kind === 'food');
  kept.set(w, m[0]?.id);
  return m;
}
