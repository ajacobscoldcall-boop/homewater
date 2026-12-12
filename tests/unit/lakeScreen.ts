/**
 * A newcomer in the nursery lake who sees only the screen (AI first-timer, round three; docs/aiplay/fixes-firsttimer3.md):
 * a Field guide first life with its brood of siblings, played by the literal player (player.ts) with the keys, doing
 * what the Field guide's step on screen says and reacting to each warning a screen-reading time late:
 *
 * - the controls lessons as a newcomer does them, slowly (swimming off into the lake while trying the keys);
 * - feeding: steer at the food mark (foodMarks.ts), rising or diving to its depth;
 * - a Dolly Varden: to the "weeds" mark if there is one (diving or rising only as its words would say: more than
 *   MARK_WORDS.vertical above or below), else away from it into the dark;
 * - a merganser: to the "deep water" mark if there is one, diving only where its words say dive; with no mark, as the
 *   chip says (dive, or swim out over the deep and then dive);
 * - the lake days as the guide says (deep by day, food at dusk and dawn, rest at night), rest in winter, and leave in
 *   spring (toward the outlet).
 *
 * Only what the screen shows is read: the marks (threats.ts fryEscapes, foodMarks.ts), the chip (vitals.ts
 * fryBirdChip), the guide's step (tutorial.ts) and the warnings as they come. Used by tests/unit/aifixFt3.test.ts, and
 * copied unchanged into a checkout of the code before the fixes for the before numbers.
 */
import { fryView } from '../../src/sim/stages/fry';
import { fryEscapes } from '../../src/render/threats';
import { foodMarks } from '../../src/render/foodMarks';
import { fryBirdChip } from '../../src/ui/vitals';
import { MARK_WORDS } from '../../src/ui/hudConfig';
import * as tutorial from '../../src/ui/tutorial';
import { advanceGuide, countGuideEvents, freshGuideState, guideSnapshot, guideSteps, type GuideState } from '../../src/ui/tutorial';
import { World } from '../../src/sim/world';
import type { Difficulty } from '../../src/sim/params';
import { newWorld } from './helpers';
import { Player, SEC, type Key } from './player';

export interface LakeResult {
  /** Fish that started the lake (the first and each sibling that took over there). */
  fish: number;
  /** Their deaths in the lake, by cause. */
  deaths: string[];
  /** Whether a fish of the brood got out of the lake. */
  through: boolean;
  /** Warnings seen: Dolly Varden and mergansers. */
  chars: number;
  mergansers: number;
}

/** A Field guide (or Wild) first life at the lake, with its siblings. */
export function lakeWorld(seed: number, d: Difficulty, siblings = 5): World {
  const { w: w0, p } = newWorld({ seed, difficulty: d });
  const w = new World(p, { fish: w0.fish, conditions: w0.conditions, difficulty: d, siblings, seed: seed * 31 + 7, firstLife: true });
  w.debugJumpTo(1);
  return w;
}

/**
 * Plays the lake as a screen-only newcomer; `react` is the seconds from a warning to acting on it, `read` the seconds it
 * spends reading each controls lesson, swimming on meanwhile.
 */
export function playLake(seed: number, d: Difficulty = 'fieldGuide', react = 0.8, read = 1.5, maxSeconds = 900): LakeResult {
  const w = lakeWorld(seed, d);
  const pl = new Player(w);
  const note = (tutorial as unknown as { noteFryLessons?: (w: World) => void }).noteFryLessons;
  let guide: GuideState = freshGuideState('');
  let seen = 0;
  let fishStarted = w.stageTime;
  let fishes = 1;
  const deaths: string[] = [];
  const queue: { at: number; key: string }[] = [];
  let char = 0;
  let merg = 0;
  /** Seconds into the current onboarding step (a newcomer takes its time). */
  let stepTime = 0;
  let stepIndex = -1;
  const t0 = w.time;
  while (w.time - t0 < maxSeconds) {
    if (w.status === 'dead') {
      deaths.push(w.deathCause ?? '?');
      if (process.env.DBG) console.log('DEATH', seed, w.deathCause, fryView(w)?.phase, w.stageTime.toFixed(1), w.body.pos.x.toFixed(1), w.body.pos.y.toFixed(1), w.body.pos.z.toFixed(1), 'step', guide.index, 'char', char.toFixed(2), JSON.stringify(fryEscapes(w).map((m) => m.kind)));
      if (!w.canContinueWithSibling() || w.stageId !== 'fry') break;
      w.continueWithSibling(`Sib${fishes}`);
      fishes++;
      fishStarted = w.stageTime;
      guide = freshGuideState('');
      queue.length = 0;
      char = merg = 0;
      continue;
    }
    if (w.status !== 'playing' || w.stageId !== 'fry') break;
    void fishStarted;
    note?.(w);
    const snap = guideSnapshot(w);
    guide = advanceGuide(countGuideEvents(guide, pl.seen.slice(seen)), snap, 1 / SEC);
    const fresh = pl.seen.slice(seen);
    seen = pl.seen.length;
    for (const e of fresh) if (e.type === 'warning' && (e.key === 'trout' || e.key === 'merganser')) queue.push({ at: w.stageTime + react, key: e.key });
    while (queue.length && queue[0]!.at <= w.stageTime) {
      const q = queue.shift()!;
      if (q.key === 'trout') char = 8;
      else merg = 8;
    }
    const v = fryView(w)!;
    const fish = w.body.pos;
    const liveChar = w.live('trout').some((t) => t.state === 'warn' || t.state === 'chase');
    const liveMerg = w.live('merganser').some((m) => m.state === 'warn' || m.state === 'dive' || m.state === 'chase');
    if (!liveChar) char = 0;
    if (!liveMerg) merg = 0;
    char = Math.max(0, char - 1 / SEC);
    merg = Math.max(0, merg - 1 / SEC);
    const vertical = (dy: number): Key[] => (dy <= -MARK_WORDS.vertical ? ['dive'] : dy >= MARK_WORDS.vertical ? ['rise'] : []);
    if (v.phase === 'skip') pl.letGo();
    else if (char > 0) {
      const weeds = fryEscapes(w).find((m) => m.kind === 'weeds');
      const c = w.live('trout').find((t) => t.state === 'warn' || t.state === 'chase');
      if (weeds) pl.toward(weeds.marker.x, weeds.marker.z, ['forward', 'burst', ...vertical(weeds.marker.y - fish.y)], 0.3);
      else if (c) pl.toward(fish.x + (fish.x - c.pos.x) * 5, fish.z + (fish.z - c.pos.z) * 5, ['forward', 'burst'], 0.3);
    } else if (merg > 0) {
      const deep = fryEscapes(w).find((m) => m.kind === 'deep');
      const chip = fryBirdChip(w)?.id;
      if (deep) pl.toward(deep.marker.x, deep.marker.z, ['forward', ...vertical(deep.marker.y - fish.y)], 0.3);
      else if (chip === 'fry.cue.shallow') pl.toward(fish.x + 10, fish.z, ['forward'], 0.3);
      else pl.hold('forward', 'dive');
    } else {
      const steps = guideSteps('fry', null, snap.flags);
      const step = steps[guide.index];
      if (guide.index !== stepIndex) {
        stepIndex = guide.index;
        stepTime = 0;
      }
      stepTime += 1 / SEC;
      const text = step?.text ?? '';
      const food = foodMarks(w, { pointFood: true, day: v.tod === 'day', seasonAge: Infinity })[0];
      const toFood = () => (food ? pl.toward(food.x, food.z, ['forward', ...(food.y > fish.y + 0.6 ? (['rise'] as Key[]) : food.y < fish.y - 0.6 ? (['dive'] as Key[]) : [])], 0.25) : pl.hold('forward'));
      if (/^(Swim|Change depth|Now a burst)/.test(text) && stepTime < read) {
        // Reading the step, swimming on as it was (as the playtester did: W held while reading).
        pl.hold('forward');
      } else if (/^Swim/.test(text)) {
        // Trying the keys: off into the lake, three seconds each way.
        pl.hold('forward', stepTime % 6 < 3 ? 'left' : 'right');
      } else if (/^Change depth/.test(text)) pl.hold('forward', stepTime % 4 < 2 ? 'dive' : 'rise');
      else if (/^Now a burst/.test(text)) pl.hold('forward', ...(stepTime > 1.5 && stepTime < 1.7 ? (['burst'] as Key[]) : []));
      else if (v.phase === 'winter') pl.letGo();
      else if (v.phase === 'decide') pl.toward(30, 0, ['forward'], 0.25);
      else if (v.tod === 'night') pl.letGo();
      else if (v.tod === 'day' && !/^Feed/.test(text)) {
        // Deep into dark, cold open water.
        if (fish.x < 0) pl.toward(5, fish.z, ['forward', ...(fish.x > v.weedEdge + 4 ? (['dive'] as Key[]) : [])], 0.3);
        else pl.hold(...(w.arena.surfaceY - fish.y < 6 ? (['dive', 'forward'] as Key[]) : []));
      } else toFood();
    }
    pl.step();
  }
  const warned = (k: string) => pl.seen.filter((e) => e.type === 'warning' && e.key === k).length;
  return { fish: fishes, deaths, through: w.status === 'stageComplete' || (w.stageId !== 'fry' && w.status === 'playing'), chars: warned('trout'), mergansers: warned('merganser') };
}
