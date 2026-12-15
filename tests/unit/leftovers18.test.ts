/**
 * Leftovers after review 18 (docs/leftovers18.md): the lake's chips in Documentary view and read aloud, food read aloud
 * less often, the Custom sliders remembered, the stuck chip at the falls agreeing with the mark shown, the Pass button
 * held by a bear, and the menu's "Loading…".
 */
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import { Vitals, fryBirdChip } from '../../src/ui/vitals';
import type { HudView } from '../../src/ui/hudView';
import { useDocWords, narrationText } from '../../src/ui/text';
import { directionCues } from '../../src/app/screens/play';
import { DirectionVoice, FoodVoice, foodGroup } from '../../src/app/directionVoice';
import { SPEECH } from '../../src/ui/speechConfig';
import { foodMarks, FOOD_MARKS } from '../../src/render/foodMarks';
import { fryView } from '../../src/sim/stages/fry';
import { parseSetup, SETUP_DEFAULTS } from '../../src/app/setupMemory';
import { fallsView } from '../../src/sim/stages/falls';
import { FALLS_LABELS, FALLS_WAY, FallsWay, fallsWayPoint } from '../../src/ui/fallsWay';
import { stuckTurnSide } from '../../src/ui/wayCues';
import { reddSitesView, seasonPassHeldByBear, seasonPassReady, spawnState } from '../../src/sim/stages/spawn';
import { PASS_NOTE } from '../../src/ui/touchConfig';
import { newWorld } from './helpers';
import { Player } from './player';
import { fryWorld, toSummer } from './lake8Play';

const CAPTIONS = captionsFile.captions as Record<string, string>;

/** A HudView that keeps what each text element was last given. */
function fakeHud(): { hud: HudView; text: Map<string, string> } {
  const text = new Map<string, string>();
  const hud = new Proxy(
    {},
    {
      get: (_t, prop) => {
        if (prop === 'text') return (id: string, v: string) => void text.set(id, v);
        return () => undefined;
      },
    },
  ) as unknown as HudView;
  return { hud, text };
}

/** A fry on the weed shelf's bed (too shallow to get below a merganser's reach) with a merganser landing by it. */
function shelfBird(seed = 41) {
  const w = fryWorld(seed, 'wild');
  toSummer(w, new Player(w));
  const z = 0;
  w.body.pos = { x: -21.5, y: w.arena.floor(-21.5, z) + 0.25, z };
  w.body.vel = { x: 0, y: 0, z: 0 };
  w.spawn('merganser', { x: w.body.pos.x + 1.5, y: 0, z: 1 }, { radius: 0.6, state: 'warn', timer: w.p.get('fry.mergWarning') });
  return w;
}

describe('1. the lake\'s chips in Documentary view', () => {
  it('the bird chip shows there, in Documentary words (the deep water is the soft green light)', () => {
    const w = shelfBird();
    expect(fryBirdChip(w)?.id).toBe('fry.cue.shallow');
    const v = new Vitals();
    const { hud, text } = fakeHud();
    useDocWords(true);
    try {
      for (let i = 0; i < 10; i++) v.update(hud, w, 1 / 60, true, { documentary: true });
    } finally {
      useDocWords(false);
    }
    expect(text.get('hud-water')).toBe(CAPTIONS['fry.cue.shallow.doc']);
    expect(text.get('hud-water')).toMatch(/soft green light/);
    expect(v.lakeChip).toEqual({ id: 'fry.cue.shallow', calm: false });
  });

  it('the cover and warm-water chips given as the way chip show there too; out of the lake no way chip does', () => {
    const w = fryWorld(41, 'wild');
    toSummer(w, new Player(w));
    const v = new Vitals();
    const { hud, text } = fakeHud();
    v.update(hud, w, 1 / 60, true, { documentary: true, wayChip: { id: 'fry.cue.warm', calm: false } });
    expect(text.get('hud-water')).toMatch(/warm water/);
    expect(v.lakeChip?.id).toBe('fry.cue.warm');
    const { w: sea } = newWorld({ startStage: 3, seed: 2 });
    const v2 = new Vitals();
    const f2 = fakeHud();
    v2.update(f2.hud, sea, 1 / 60, true, { documentary: true, wayChip: { id: 'ocean.cue.fed', calm: true } });
    expect(f2.text.get('hud-water') ?? '').toBe('');
    expect(v2.lakeChip).toBeNull();
  });
});

describe('1. the lake\'s chips read aloud', () => {
  const w = fryWorld(41, 'wild');
  const project = () => ({ x: 0.5, y: 0.5, behind: false });
  const chipCue = (id: string, calm = false) => directionCues(w, [], [], null, '', project, null, null, [], { chip: { id, calm } }).filter((c) => c.key === 'chip');

  it('said when it shows, when it changes (not sooner than minGapMs after), and not again within againMs', () => {
    const v = new DirectionVoice();
    const said: string[] = [];
    const run = (id: string | null, from: number, to: number) => {
      for (let t = from; t < to; t += 50) for (const d of v.update(id ? chipCue(id) : [], t)) said.push(`${Math.round(t)}:${d.id}`);
    };
    run('fry.cue.dive', 0, 1000);
    expect(said).toEqual(['0:fry.cue.dive']);
    // Deep enough a moment later: said once the gap since the last chip has passed.
    run('fry.cue.deep', 1000, 4000);
    expect(said).toEqual(['0:fry.cue.dive', `${SPEECH.chip.minGapMs}:fry.cue.deep`]);
    // The bird leaves; another lands 6 s later with the fry already deep: not said again so soon.
    run(null, 4000, 10000);
    run('fry.cue.deep', 10000, 12000);
    expect(said.length).toBe(2);
    // Long after: said again.
    run(null, 12000, 30000);
    run('fry.cue.deep', 30000, 31000);
    expect(said.at(-1)).toBe('30000:fry.cue.deep');
  });

  it('every lake chip has spoken words, without keys', () => {
    for (const id of ['fry.cue.deep', 'fry.cue.dive', 'fry.cue.shallow', 'fry.cue.charAway', 'fry.cue.charFirst', 'fry.cue.bothAway', 'fry.cue.hidden', 'fry.cue.warm', 'fry.cue.warmWeeds', 'fry.cue.warmFeed']) {
      const t = narrationText(id);
      expect(t, id).toBeTruthy();
      expect(t!, id).not.toMatch(/\{|\(\s*\)/);
    }
  });

  it('a hunter\'s order goes with the way-out marks; calm and warm-water chips after them', () => {
    expect(chipCue('fry.cue.shallow')[0]!.rank).toBe(0.6);
    expect(chipCue('fry.cue.hidden', true)[0]!.rank).toBe(1.5);
  });
});

describe('2. food read aloud', () => {
  it('FoodVoice: said when the mark appears or moves on to other food, never within gapMs', () => {
    const fv = new FoodVoice({ gapMs: 30000, newPlace: 6 });
    const keys = (x: number, t: number, label = 'food') => fv.step([{ x, y: 0, z: 0, label, kind: 'food' }], t).map((k) => k.key);
    expect(keys(0, 0)).toEqual(['food:food:1']);
    // Held, and moving within a swarm: the same key (DirectionVoice says it once).
    for (let t = 500; t < 5000; t += 500) keys(t / 2500, t);
    expect(keys(2, 5000)).toEqual(['food:food:1']);
    // Gone for a while and back within the gap: left out (nothing said).
    expect(fv.step([], 6000)).toEqual([]);
    expect(keys(2, 12000)).toEqual([]);
    // After the gap: said afresh.
    for (let t = 12500; t < 30500; t += 500) keys(2, t);
    expect(keys(2, 30500)).toEqual(['food:food:2']);
    // Moved on to another swarm, within the gap: left out; after it, said afresh ("deep food" is the same food).
    expect(keys(20, 31000, 'deep food')).toEqual([]);
    for (let t = 31500; t < 61000; t += 500) keys(20, t, 'deep food');
    expect(keys(20, 61000, 'deep food')).toEqual(['food:food:3']);
    expect(foodGroup('thick food')).not.toBe(foodGroup('thin food'));
  });

  /**
   * A fry that does not eat, turning slowly through a lake day with the food mark up (as after FOOD_MARKS.fryHungry s
   * without a bite): how often "Food …" is said, the old keys against FoodVoice's.
   */
  it('a lake day with the food mark up: said about a third as often, never twice within 30 s', () => {
    const w = fryWorld(41, 'fieldGuide');
    const pl = new Player(w);
    toSummer(w, pl);
    w.body.pos = { x: -5, y: -4, z: 0 };
    const project = (x: number, _y: number, z: number) => {
      const b = w.body;
      const rel = Math.atan2(Math.sin(Math.atan2(z - b.pos.z, x - b.pos.x) - b.yaw), Math.cos(Math.atan2(z - b.pos.z, x - b.pos.x) - b.yaw));
      return { x: 0.5 + Math.sin(rel) * 0.5, y: 0.5, behind: Math.abs(rel) > Math.PI / 2 };
    };
    const oldV = new DirectionVoice();
    const newV = new DirectionVoice();
    const food = new FoodVoice();
    const saidOld: number[] = [];
    const saidNew: number[] = [];
    let keep: number | undefined;
    pl.for(180, (p) => {
      for (const t of w.live('trout')) t.alive = false;
      for (const m of w.live('merganser')) m.alive = false;
      p.hold('forward', w.time % 20 < 10 ? 'right' : 'left');
      const v = fryView(w)!;
      const marks = foodMarks(w, { pointFood: v.tod !== 'night', day: v.tod === 'day', seasonAge: Infinity, keepFood: keep });
      keep = marks.find((m) => m.kind === 'food')?.id;
      const now = w.time * 1000;
      const oldCues = directionCues(w, [], marks, null, '', project).filter((c) => c.key.startsWith('food'));
      const newCues = directionCues(w, [], marks, null, '', project, null, null, [], { food: food.step(marks, now) }).filter((c) => c.key.startsWith('food'));
      if (oldV.update(oldCues, now).length) saidOld.push(now);
      if (newV.update(newCues, now).length) saidNew.push(now);
    });
    expect(saidOld.length).toBeGreaterThan(6);
    expect(saidNew.length).toBeGreaterThan(0);
    expect(saidNew.length * 2).toBeLessThan(saidOld.length);
    for (let i = 1; i < saidNew.length; i++) expect(saidNew[i]! - saidNew[i - 1]!).toBeGreaterThanOrEqual(SPEECH.food.gapMs);
    // (For the write-up.)
    console.log(`food said in 180 s of lake days: before ${saidOld.length}, after ${saidNew.length} (mark after ${FOOD_MARKS.fryHungry} s hungry)`);
  });
});

describe('3. the Custom sliders remembered', () => {
  it('kept and read back, each to the slider\'s own steps; damaged values are average', () => {
    const custom = { ...SETUP_DEFAULTS.custom, size: 1.5, homing: -0.75 };
    const back = parseSetup(JSON.stringify({ ...SETUP_DEFAULTS, preset: 'custom', custom }));
    expect(back.preset).toBe('custom');
    expect(back.custom).toEqual(custom);
    const odd = parseSetup(JSON.stringify({ preset: 'custom', custom: { size: 9, jack: -0.6, homing: 'x', bodyDepth: null, oceanAge: Number.NaN } }));
    expect(odd.custom).toEqual({ ...SETUP_DEFAULTS.custom, size: 2, jack: -0.5 });
    expect(parseSetup(JSON.stringify({ custom: 'no' })).custom).toEqual(SETUP_DEFAULTS.custom);
    expect(parseSetup(null).custom).toEqual(SETUP_DEFAULTS.custom);
    // Not shared with the defaults (a slider moved must not change them).
    parseSetup(null).custom.size = 2;
    expect(SETUP_DEFAULTS.custom.size).toBe(0);
  });
});

describe('4. the stuck chip at the falls turns toward the mark shown', () => {
  type Fs = { falls: { sideOpen: boolean } };
  it('a fish that set off at "leap here" and stopped pushing: the chip names the leap mark\'s turn, not the side channel\'s', () => {
    const { w } = newWorld({ startStage: 4, seed: 6, difficulty: 'wild' });
    for (const k of ['bear', 'lure', 'migrant'] as const) for (const e of w.live(k)) e.alive = false;
    const f = fallsView(w)!;
    (w.stage as unknown as Fs).falls.sideOpen = true;
    const sideZ = (f.chute[0] + f.chute[1]) / 2;
    // Between the low step and the side channel, at the pool's foot, facing upstream, on a run.
    const z = (f.notchZ + sideZ) / 2;
    const way = new FallsWay();
    const project = () => ({ x: 0.5, y: 0.5, behind: false });
    w.body.pos = { x: f.poolStart + FALLS_WAY.runIn, y: -1, z };
    w.body.yaw = 0;
    w.body.vel = { x: FALLS_WAY.running + 1, y: 0, z: 0 };
    expect(way.mark(w, project)?.label).toBe(FALLS_LABELS.leap);
    // It stops pushing: worked out afresh the pool's way is now the side channel; the mark shown is still "leap here".
    w.time += 0.2;
    w.body.vel = { x: 0, y: 0, z: 0 };
    expect(way.mark(w, project)?.label).toBe(FALLS_LABELS.leap);
    expect(fallsWayPoint(w)?.label).toBe(FALLS_LABELS.side);
    const shown = way.shown()!.at;
    const toward = (at: { x: number; z: number }) => (Math.atan2(at.z - w.body.pos.z, at.x - w.body.pos.x) > 0 ? 1 : -1);
    // Before (worked out afresh) the side channel's turn; now the turn to the mark on screen.
    expect(stuckTurnSide(w)).toBe(toward(fallsWayPoint(w)!.at));
    expect(stuckTurnSide(w, false, null, shown)).toBe(toward(shown));
    expect(toward(shown)).not.toBe(toward(fallsWayPoint(w)!.at));
  });
});

describe('5. the Pass button held by a bear (read-only sim view)', () => {
  type S = { bearTimer: number; spawned: boolean; burial: number; buriedAt?: number; dig: number };
  const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
  it('held exactly when the pass would be offered but for a bear stalking or swiping at her', () => {
    const { w } = newWorld({ sex: 'F', seed: 1, habitat: 'creek', difficulty: 'wild' });
    w.debugJumpTo(5);
    const P = new Player(w);
    const s = () => spawnState(w) as unknown as S;
    const calm = () => void (s().bearTimer = 1e9);
    const at = reddSitesView(w)!.quiet;
    P.until((p) => dist(p.w.body.pos, at) < 0.8, 30, (p) => (calm(), p.toward(at.x, at.z, ['forward'])));
    P.letGo().hold('act');
    P.until(() => s().dig >= 1, 20, calm);
    P.letGo();
    P.until(() => s().spawned, 60, calm);
    P.hold('act');
    P.until(() => s().burial >= 1, 20, calm);
    P.letGo();
    expect(s().spawned).toBe(true);
    s().buriedAt = w.stageTime - 60;
    calm();
    for (const b of w.live('bear')) b.state = 'patrol';
    expect(seasonPassReady(w)).toBe(true);
    expect(seasonPassHeldByBear(w)).toBe(false);
    const bear = w.live('bear')[0]!;
    bear.state = 'stalk';
    bear.value = 0;
    bear.timer = 3;
    expect(seasonPassReady(w)).toBe(false);
    expect(seasonPassHeldByBear(w)).toBe(true);
    bear.state = 'warn';
    bear.home = { ...w.body.pos };
    expect(seasonPassHeldByBear(w)).toBe(true);
    bear.state = 'rest';
    expect(seasonPassHeldByBear(w)).toBe(false);
    expect(seasonPassReady(w)).toBe(true);
    // Not yet guarding long enough: neither offered nor held.
    s().buriedAt = w.stageTime;
    bear.state = 'stalk';
    expect(seasonPassHeldByBear(w)).toBe(false);
    expect(PASS_NOTE.first.length).toBeGreaterThan(0);
  });
});

