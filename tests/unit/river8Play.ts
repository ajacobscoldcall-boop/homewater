/**
 * A literal player up the home river (AI playtests round 8, docs/aiplay/fixes-river8.md): from the river mouth, where a
 * sibling takes over, to the lake, doing what the screen says at a screen reader's reaction. It swims up the middle of
 * the river; in the rapids it makes short bursts rock to rock; at a river bear's warning it does what the bear's line
 * and the out-of-reach mark say (`reading`), and on "go now" a short burst at the go mark; hooked, it taps burst; at the
 * falls it waits for the lip bear as its line says and leaps from the pool's foot (the test pilot's run); past the
 * fork it keeps to the home branch. It records where the fat went: bear episodes, hooks, the rapids, the falls and the
 * rest of the river.
 */
import { bearEscapeView, bearGoView, hookView, returnLayout } from '../../src/sim/stages/return';
import { FACE, fallsView, isLipBear, LIP_END, POOL_START, RAPIDS_START } from '../../src/sim/stages/falls';
import { riverWaitView } from '../../src/sim/stages/return';
import type { World } from '../../src/sim/world';
import type { Difficulty } from '../../src/sim/params';
import { EscapeHold } from '../../src/ui/wayCues';
import { fallsPilot, newWorld } from './helpers';
import { Player, SEC, type Key } from './player';

/**
 * How the player reads a river bear's warning.
 * - `line`: as the bear line said before this round, whatever the mark: let go of every key until the bear swipes.
 * - `mark`: as the line says now: drift (let go) or swim to the out-of-reach mark, and once out of reach (the chip
 *   "out of reach: hold your place") hold with ease off (S) until it swipes.
 */
export type Reading = 'line' | 'mark';

export interface RiverRun {
  outcome: 'lake' | 'dead' | 'time';
  cause: string | null;
  /** Fat at the mouth and on reaching the lake (or at death). */
  fat0: number;
  fatEnd: number;
  /** Fat spent by part of the river. */
  spent: { bears: number; hooks: number; rapids: number; falls: number; river: number };
  /** Bear warnings at this fish, hooks, bear episodes passed, seconds. */
  warnings: number;
  hooks: number;
  seconds: number;
  /** Where it was when it died. */
  x: number;
}

/** A fish at the home river's mouth (a sibling taking over there), with `fat`. */
export function riverMouthWorld(seed: number, difficulty: Difficulty, set: Record<string, number> = {}, fat = 0.78): World {
  const { w } = newWorld({ startStage: 4, seed, difficulty, set });
  w.startStage(4, 1);
  w.progress.fat = fat;
  return w;
}

const REACT = 0.8;

/** Play the home river from the mouth to the lake as the screen says (see the file's comment). */
export function playRiver(w: World, reading: Reading, maxSeconds = 360): RiverRun {
  const lay = returnLayout(w)!;
  const p = new Player(w);
  const hold = new EscapeHold();
  const spent = { bears: 0, hooks: 0, rapids: 0, falls: 0, river: 0 };
  const fat0 = w.progress.fat;
  let warnings = 0;
  let hooks = 0;
  let wasWarn = false;
  let wasHooked = false;
  // The reaction since the last thing on screen changed (s), and what the player is doing.
  let lag = 0;
  let mode: 'swim' | 'bear' | 'go' | 'hook' = 'swim';
  let goT = 0;
  let burstT = 0;
  let t = 0;
  const branchZ = (x: number) => (x > lay.fork - 2 ? lay.homeMouth + lay.homeSide * lay.riverHalf * 0.5 : lay.homeMouth);
  while (w.status === 'playing' && t < maxSeconds) {
    if (w.body.pos.x > lay.riverEnd + 2) return done('lake');
    const b = w.body;
    const x = b.pos.x;
    const warn = w.live('bear').find((e) => e.state === 'warn' && !isLipBear(e) && e.pos.x < lay.riverEnd && Math.abs(e.pos.x - x) < 14);
    const lipWarn = w.live('bear').find((e) => isLipBear(e) && (e.state === 'warn' || e.state === 'strike'));
    const hooked = !!hookView(w);
    const go = bearGoView(w);
    if ((!!warn && !wasWarn) || (hooked && !wasHooked)) lag = REACT;
    if (warn && !wasWarn) warnings++;
    if (hooked && !wasHooked) hooks++;
    wasWarn = !!warn;
    wasHooked = hooked;
    const fatBefore = w.progress.fat;
    if (lag > 0) {
      lag -= 1 / SEC;
    } else if (hooked) {
      mode = 'hook';
      // Tap burst, as the hook's line says.
      if (Math.round(t * SEC) % 18 === 0) p.tap('burst');
      else p.hold('forward');
    } else if (warn) {
      mode = 'bear';
      const e = hold.view(w);
      if (reading === 'line') p.letGo();
      // Out of reach (the chip "out of its reach here: hold your place"): ease off, S.
      else if (riverWaitView(w)) p.hold('easeOff');
      else if (e && e.drift) p.letGo();
      else if (e) {
        const keys: Key[] = ['forward'];
        if (e.at.y < b.pos.y - 1) keys.push('dive');
        else if (e.at.y > b.pos.y + 1) keys.push('rise');
        p.toward(e.at.x, e.at.z, keys);
      } else p.hold('easeOff');
    } else if (go) {
      if (mode !== 'go') {
        mode = 'go';
        goT = 0;
        lag = REACT;
        continue;
      }
      goT += 1 / SEC;
      // A short burst at the go mark, then swim on.
      p.toward(go.at.x, go.at.z, goT < 1.1 ? ['forward', 'burst'] : ['forward']);
    } else if (lipWarn && x > POOL_START - 1 && x < FACE) {
      mode = 'bear';
      // "When it reaches in, drop deep into the pool and keep still."
      p.hold('dive');
    } else {
      mode = 'swim';
      if (x > RAPIDS_START - 3 && x < LIP_END && !fallsView(w)!.passed) {
        const intent = fallsPilot(w);
        if (intent && x >= POOL_START) {
          w.step(intent);
          p.seen.push(...w.drainEvents());
          account(fatBefore);
          t += 1 / SEC;
          continue;
        }
        // The rapids: short bursts rock to rock, as the rapids' line says, resting a moment between.
        burstT -= 1 / SEC;
        const z = branchZ(x);
        if (burstT <= -1.2 && b.energy > 0.55) burstT = 0.9;
        p.toward(x + 8, z, burstT > 0 ? ['forward', 'burst'] : ['forward']);
      } else {
        p.toward(x + 10, branchZ(x + 10), ['forward']);
      }
    }
    p.step();
    account(fatBefore);
    t += 1 / SEC;
  }
  return done(w.status === 'dead' ? 'dead' : 'time');

  function account(before: number): void {
    const d = before - w.progress.fat;
    const x = w.body.pos.x;
    if (hookView(w) || mode === 'hook') spent.hooks += d;
    else if (mode === 'bear' || mode === 'go') spent.bears += d;
    else if (x > RAPIDS_START - 3 && x < POOL_START) spent.rapids += d;
    else if (x >= POOL_START && x < LIP_END + 2) spent.falls += d;
    else spent.river += d;
  }
  function done(outcome: RiverRun['outcome']): RiverRun {
    return { outcome: w.status === 'dead' ? 'dead' : outcome, cause: w.deathCause ?? null, fat0, fatEnd: w.progress.fat, spent, warnings, hooks, seconds: t, x: w.body.pos.x };
  }
}

