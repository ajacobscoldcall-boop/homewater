/**
 * The AI first-timer's fourth playtest from the screen (docs/aiplay/firsttimer4.md; fixes in
 * docs/aiplay/fixes-firsttimer4.md): what the screen now says and marks, and that each line works when followed
 * literally (tests/unit/player.ts) at a screen-only player's reaction time.
 */
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import claimsFile from '../../src/data/claims.json';
import { activeThreats, actionFor } from '../../src/render/threats';
import { FOOD_MARKS, foodMarks } from '../../src/render/foodMarks';
import { bearEscapeView, bearGoView, returnLayout } from '../../src/sim/stages/return';
import { isLipBear, LIP_END } from '../../src/sim/stages/falls';
import { fryView } from '../../src/sim/stages/fry';
import { oceanView } from '../../src/sim/stages/ocean';
import { smoltView } from '../../src/sim/stages/smolt';
import type { Difficulty } from '../../src/sim/params';
import { World } from '../../src/sim/world';
import { CaptionQueue, type CaptionItem } from '../../src/app/captionQueue';
import { captionTier, fatAwareLine, heldBack, SUPERSEDES } from '../../src/app/captionConfig';
import { bankChipId, bankTurnSide, fryCoverChip, RIVER_WAY_LABELS, SmoltWayWatch } from '../../src/ui/riverWay';
import { GO_LABEL, StuckWatch } from '../../src/ui/wayCues';
import { HAZARD_NAMES, nameSuggester } from '../../src/app/screens/naming';
import { NAMES } from '../../src/sim/lineage';
import { caption } from '../../src/ui/text';
import { guideSteps } from '../../src/ui/tutorial';
import { breathe, newWorld } from './helpers';
import { Player, type Key } from './player';

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;
const CLAIMS = (claimsFile as unknown as { captions: Record<string, unknown> }).captions;

/** A screen-only player sees a line or a mark and acts on it this long after (s), as in the earlier rounds. */
const SCREEN = 0.8;

// ---------------------------------------------------------------- 1. home-river bears: wait, then go

/**
 * One river bear (every other bear, lure and migrant gone) and a fish 12 u below it, swimming up the middle as the
 * playtest's fish did. `plan`: 'now' follows the lines as they are (drop back out of reach until it swipes, then on
 * "It swiped and missed. Go now" swim on past it at the go mark); 'markGone' is the old reading, with nothing said when
 * the swipe came: go once the bear's mark has gone.
 */
/** Fat and seconds spent from a bear's first warning until past it, by the last fish to get past (waitThenGo). */
const spent = { fat: 0, time: 0 };
function waitThenGo(seed: number, difficulty: Difficulty, bearIndex: number, plan: 'now' | 'markGone', set: Record<string, number> = {}, fat?: number): 'passed' | 'takenWaiting' | 'takenGoing' | 'stuck' | null {
  const { w } = newWorld({ startStage: 4, seed, difficulty, set });
  const lay = returnLayout(w)!;
  const bears = w.live('bear').filter((b) => !isLipBear(b) && b.pos.x < lay.riverEnd).sort((a, b) => a.pos.x - b.pos.x);
  const bear = bears[bearIndex];
  if (!bear) return null;
  for (const o of w.live('bear')) if (o !== bear) o.alive = false;
  for (const l of w.live('lure')) l.alive = false;
  for (const m of w.live('migrant')) m.alive = false;
  if (fat !== undefined) w.progress.fat = fat;
  const zc = (x: number) => (x > lay.fork ? lay.homeMouth + lay.homeSide * lay.riverHalf * 0.5 : lay.homeMouth);
  const x0 = Math.max(bear.pos.x - 12, bear.pos.x > LIP_END ? LIP_END + 3 : 0);
  w.body.pos = { x: x0, y: -1.2, z: zc(x0) };
  w.body.yaw = 0;
  const p = new Player(w);
  const up = () => p.toward(bear.pos.x + 8, zc(w.body.pos.x + 6), ['forward']);
  if (!p.until((pp) => pp.saw('bear'), 10, up)) return null;
  const fat0 = w.progress.fat;
  const t0 = w.stageTime;
  p.for(SCREEN, up);
  // Drop back out of its reach (the green mark), until it swipes.
  const from = p.seen.length;
  const goSaid = () => p.seen.slice(from).some((e) => e.key === 'return.bearGo');
  const swiped = plan === 'now' ? goSaid : () => bear.state !== 'warn';
  p.until(swiped, 8, () => {
    const e = bearEscapeView(w);
    if (!e || e.drift) return void p.letGo();
    p.toward(e.at.x, e.at.z, ['forward']);
  });
  // (Taken while dropping back: the out-of-reach mark's business, AI Wild playtest 3, aifixWild3.test.ts.)
  if (w.status !== 'playing') return 'takenWaiting';
  p.letGo().for(SCREEN);
  const ok = p.until(() => w.body.pos.x > bear.pos.x + 8, 15, () => {
    const g = bearGoView(w);
    if (g) p.toward(g.at.x, g.at.z, ['forward']);
    else up();
  });
  if (w.status !== 'playing') return 'takenGoing';
  spent.fat = fat0 - w.progress.fat;
  spent.time = w.stageTime - t0;
  return ok ? 'passed' : 'stuck';
}

function tally(difficulty: Difficulty, plan: 'now' | 'markGone', set: Record<string, number> = {}, fat?: number) {
  const out = { passed: 0, takenWaiting: 0, takenGoing: 0, stuck: 0, n: 0, fat: 0, seconds: 0 };
  for (let seed = 1; seed <= 12; seed++) {
    for (let i = 0; i < 4; i++) {
      const r = waitThenGo(seed, difficulty, i, plan, set, fat);
      if (!r) continue;
      out[r]++;
      out.n++;
      if (r === 'passed') {
        out.fat += spent.fat;
        out.seconds += spent.time;
      }
    }
  }
  return out;
}

describe('1. a home-river bear: waiting out of reach until it swipes, then going on, is a real way past', () => {
  it.each(['fieldGuide', 'wild'] as const)('following the lines at a screen reaction, the fish gets past (%s)', async (difficulty) => {
    const after = tally(difficulty, 'now');
    await breathe();
    // (Before also without the sixth Wild playtest's longer warnings and out-of-reach rules, which this round predates.)
    const before = tally(difficulty, 'markGone', { 'return.bearRestMax': 0, 'return.bearReact': 0.9, 'return.bearWarningMax': 2.6, 'return.escapePath': 0 });
    if (process.env.HW_PRINT) console.log(`${difficulty} wait, then go: before ${JSON.stringify(before)}, after ${JSON.stringify(after)}`);
    expect(after.n).toBeGreaterThan(30);
    // Before: the bear fished again before a fish that had waited and then swam on was past it.
    expect(before.takenGoing / before.n).toBeGreaterThan(0.15);
    // Now the go window lets every one of them by.
    expect(after.takenGoing).toBe(0);
    expect(after.stuck).toBe(0);
  });

  it('low on fat, the line offers only the wait, and the wait ends: the fish gets past without a burst', async () => {
    expect(fatAwareLine('return.bear', 'return', 0.3)).toBe('return.bearLowFat');
    expect(CAPTIONS['return.bearLowFat']).toMatch(/until it swipes, then swim on past/);
    expect(CAPTIONS['return.bearLowFat']).not.toMatch(/dash|burst/);
    const r = tally('wild', 'now', {}, 0.3);
    expect(r.takenGoing).toBe(0);
    expect(r.passed / r.n).toBeGreaterThan(0.8);
    // The wait is bounded: one swipe, then the way past. Per bear, from its warning until past it.
    const perBear = { fat: r.fat / r.passed, seconds: r.seconds / r.passed };
    if (process.env.HW_PRINT) console.log(`Wild, low fat, wait then go: per bear ${perBear.seconds.toFixed(1)} s and ${(perBear.fat * 100).toFixed(2)}% fat`);
    expect(perBear.seconds).toBeLessThan(12);
    expect(perBear.fat).toBeLessThan(0.09);
    await breathe();
  });

  it('the swipe that missed is said and marked: "go now · past the bear", with a pie that empties as the bear rests', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const { w } = newWorld({ startStage: 4, seed, difficulty: 'wild' });
      const lay = returnLayout(w)!;
      const bear = w.live('bear').filter((b) => !isLipBear(b)).sort((a, b) => a.pos.x - b.pos.x)[0]!;
      for (const o of w.live('bear')) if (o !== bear) o.alive = false;
      for (const m of w.live('migrant')) m.alive = false;
      for (const l of w.live('lure')) l.alive = false;
      w.body.pos = { x: bear.pos.x - 9, y: -1.2, z: lay.homeMouth };
      const p = new Player(w);
      expect(p.until(() => bear.state === 'rest', 8)).toBe(true);
      expect(p.saw('return.bearGo')).toBe(true);
      const g = bearGoView(w)!;
      expect(g).not.toBeNull();
      expect(g.at.x).toBeGreaterThan(bear.pos.x + 4);
      expect(g.left).toBeGreaterThan(0.9);
      // Long enough to swim the way past at the reckoned headway, after a reaction.
      const way = bear.pos.x + w.p.get('return.bearGoPast') - w.body.pos.x;
      expect(bear.timer).toBeGreaterThanOrEqual(Math.min(w.p.get('return.bearRestMax'), w.p.get('return.bearReact') + way / w.p.get('return.bearGoSpeed')) - 0.05);
      p.for(2);
      expect(bearGoView(w)!.left).toBeLessThan(g.left);
    }
    expect(GO_LABEL).toMatch(/go now/);
    expect(captionTier('return.bearGo')).toBe('warning');
    expect(SUPERSEDES['return.bearGo']).toEqual(expect.arrayContaining(['return.bear', 'return.bearAgain', 'return.bearLowFat']));
    expect((CLAIMS['return.bearGo'] as { tag: string }).tag).toBe('device');
  });

  it('switched off (return.bearRestMax 0), a bear rests as before and nothing is said', () => {
    const { w } = newWorld({ startStage: 4, seed: 2, difficulty: 'wild', set: { 'return.bearRestMax': 0 } });
    const lay = returnLayout(w)!;
    const bear = w.live('bear').filter((b) => !isLipBear(b)).sort((a, b) => a.pos.x - b.pos.x)[0]!;
    for (const m of w.live('migrant')) m.alive = false;
    w.body.pos = { x: bear.pos.x - 9, y: -1.2, z: lay.homeMouth };
    const p = new Player(w);
    p.until(() => bear.state === 'rest', 8);
    expect(bear.timer).toBeCloseTo(w.p.get('return.bearRest'), 1);
    expect(p.saw('return.bearGo')).toBe(false);
    expect(bearGoView(w)).toBeNull();
  });
});

// ---------------------------------------------------------------- 2. against a bank: which way

describe('2. against a bank, the chip says which way to turn', () => {
  it('the smolt run: nose into a bank at an angle, the chip names the open side, and holding that key frees the fish', () => {
    let tried = 0;
    let freed = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      for (const side of [1, -1] as const) {
        const { w } = newWorld({ startStage: 2, seed, set: { 'smolt.channelChoice.enabled': 0 } });
        for (const e of w.entities) if (e.kind !== 'smolt') e.alive = e.kind === 'cover' || e.kind === 'weed';
        for (const s of w.live('smolt')) s.alive = false;
        (w.stage as { birdTimer: number }).birdTimer = 1e9;
        // Pressed into the right (or left) bank, heading 50° off downstream toward it.
        w.body.pos = { x: 60, y: -1.2, z: side * (w.arena.max.z - 0.8) };
        w.body.yaw = side * 0.9;
        const watch = new SmoltWayWatch();
        const p = new Player(w).hold('forward');
        let way = watch.step(w, 0);
        p.until(() => (way = watch.step(w, 1 / 60)).bank, 4);
        if (!way.bank) continue;
        tried++;
        // The open side is away from the bank: a fish on the right bank turns left.
        expect(way.bankSide, `seed ${seed} side ${side}`).toBe(-side as 1 | -1);
        expect(bankChipId(way.bankSide, false)).toBe(side > 0 ? 'smolt.cue.bankLeft' : 'smolt.cue.bankRight');
        // The way on is marked as well.
        expect(way.downstream?.label).toBe(RIVER_WAY_LABELS.downstream);
        p.for(SCREEN);
        const key: Key = way.bankSide > 0 ? 'right' : 'left';
        p.hold('forward', key).for(0.6);
        p.hold('forward').for(1.5, () => void (way = watch.step(w, 1 / 60)));
        if (!way.bank && Math.abs(w.body.pos.z) < w.arena.max.z - 1) freed++;
      }
    }
    expect(tried).toBeGreaterThan(6);
    expect(freed).toBe(tried);
  });

  it('the return: stuck against the bank in the home river, the chip names a side with open water', () => {
    const { w } = newWorld({ startStage: 4, seed: 4 });
    const lay = returnLayout(w)!;
    for (const b of w.live('bear')) b.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    for (const m of w.live('migrant')) m.alive = false;
    // Nose into the left bank (facing +z side... here -z), upstream-ish.
    w.body.pos = { x: 104, y: -1.2, z: lay.homeMouth - lay.riverHalf + 0.9 };
    w.body.yaw = -1.1;
    const watch = new StuckWatch();
    const p = new Player(w).hold('forward');
    p.until(() => (watch.step(w, 1 / 60, true), watch.stuck), 6);
    expect(watch.stuck).toBe(true);
    // Facing the -z bank, upstream (+x) is to the right: the open water and the way on both say right.
    expect(watch.side).toBe(1);
    expect(caption(bankChipId(watch.side, true))).toMatch(/turn right/);
    expect(watch.point(w)?.label).toBe('upstream');
  });

  it('a bank met head-on: the side that turns the fish on its way (+x)', () => {
    const { w } = newWorld({ startStage: 2, seed: 3 });
    w.body.pos = { x: 60, y: -1.2, z: w.arena.max.z - 0.8 };
    w.body.yaw = Math.PI / 2;
    expect(bankTurnSide(w)).toBe(-1);
    w.body.pos = { x: 60, y: -1.2, z: -(w.arena.max.z - 0.8) };
    w.body.yaw = -Math.PI / 2;
    expect(bankTurnSide(w)).toBe(1);
  });

  it('the chips name the key, and are tagged as HUD words', () => {
    for (const id of ['smolt.cue.bankLeft', 'smolt.cue.bankRight', 'return.cue.stuckLeft', 'return.cue.stuckRight']) {
      expect(CAPTIONS[id]).toMatch(/\{key:steer(Left|Right)\}/);
      expect((CLAIMS[id] as { tag: string }).tag).toBe('device');
    }
  });
});

// ---------------------------------------------------------------- 3. the estuary: the way out once ready

describe('3. the estuary: once the salt ring has filled, the way to the open sea is marked', () => {
  it('ready in the estuary, the mark says "to the open sea"; not ready, no mark while holding still', () => {
    const { w } = newWorld({ startStage: 2, seed: 5, set: { 'smolt.channelChoice.enabled': 0 } });
    for (const e of w.entities) if (['birdShadow', 'seal', 'trout', 'merganser', 'gull'].includes(e.kind)) e.alive = false;
    w.body.pos = { x: w.p.get('smolt.estuaryStart') + 20, y: -1.5, z: 0 };
    w.body.yaw = 0;
    const watch = new SmoltWayWatch();
    const salt = (w.stage as { salt: { ready: number } }).salt;
    salt.ready = 0.4;
    const p = new Player(w).hold('easeOff');
    let way = watch.step(w, 0);
    p.for(2, () => void (way = watch.step(w, 1 / 60)));
    expect(smoltView(w)!.section).toBe('estuary');
    expect(way.downstream).toBeNull();
    salt.ready = 1;
    p.for(0.2, () => void (way = watch.step(w, 1 / 60)));
    expect(way.downstream?.label).toBe(RIVER_WAY_LABELS.sea);
    expect(way.downstream!.marker.x).toBeGreaterThan(w.body.pos.x);
    // Followed, it leads out of the stage.
    p.until(() => w.status !== 'playing', 60, () => {
      // (The estuary's hunters are not this test's business.)
      for (const e of w.entities) if (['birdShadow', 'seal', 'trout', 'merganser', 'gull'].includes(e.kind)) e.alive = false;
      way = watch.step(w, 1 / 60);
      if (way.downstream) p.toward(way.downstream.marker.x, way.downstream.marker.z, ['forward']);
    });
    // The smolt run is over: on to the ocean.
    expect(w.status).toBe('stageComplete');
    expect(CAPTIONS['estuary.ready.short']).toMatch(/open sea/);
  });
});

// ---------------------------------------------------------------- 5. the lake: a Dolly Varden in the deep

describe('5. a Dolly Varden in the deep by day: its mark and a chip say what to do', () => {
  it('out in open water: "dolly varden · swim on away" and the chip; near the weeds: "into the weeds"', () => {
    const { w: w0, p } = newWorld({ seed: 4 });
    const w = new World(p, { fish: w0.fish, conditions: w0.conditions, difficulty: 'fieldGuide', siblings: 0, seed: 99, firstLife: false });
    w.debugJumpTo(1);
    const a = new Player(w);
    a.until(() => fryView(w)!.phase === 'summer', 60, (pp) => pp.toward(-25, 0, ['forward', 'burst']));
    expect(fryView(w)!.phase).toBe('summer');
    for (const m of w.live('merganser')) m.alive = false;
    const t = w.live('trout')[0]!;
    w.body.pos = { x: 6, y: -7, z: 0 };
    t.pos = { x: 3, y: -7, z: 1 };
    t.state = 'warn';
    t.timer = 1.6;
    expect(actionFor(w, t)).toBe('swim on away');
    expect(activeThreats(w).find((x) => x.kind === 'trout')!.label).toBe('dolly varden · swim on away');
    expect(fryCoverChip(w)).toEqual({ id: 'fry.cue.charAway', calm: false });
    expect(caption('fry.cue.charAway')).toMatch(/swim on away/);
    // Near the weed edge: into the weeds (and the weeds mark shows).
    w.body.pos = { x: fryView(w)!.weedEdge + 2, y: -3, z: 0 };
    expect(actionFor(w, t)).toBe('into the weeds');
    expect(fryCoverChip(w)).toBeNull();
    expect(activeThreats(w).some((x) => x.kind === 'weeds')).toBe(true);
  });
});

// ---------------------------------------------------------------- 6. the falls: over at once

describe('6. over the falls: said at once, and the misses and the lip bear\'s line go', () => {
  const item = (id: string, at: number): CaptionItem => ({ id, vars: {}, tier: captionTier(id), text: CAPTIONS[`${id}.short`] ?? CAPTIONS[id] ?? id, at });
  it('"Too slow" on screen and the lip bear\'s line waiting: "Over the falls!" replaces both at once', () => {
    const q = new CaptionQueue();
    q.push(item('return.leapMiss.slow', 0), 0);
    q.tick(0);
    q.push(item('return.lipBear', 1000), 1000);
    q.tick(1000);
    q.push(item('return.firstLeap', 1500), 1500);
    const shown: string[] = [];
    for (let t = 1500; t < 1600; t += 50) for (const ev of q.tick(t)) if (ev.type === 'show') shown.push(ev.item.id);
    expect(shown[0]).toBe('return.firstLeap');
    expect(q.waiting.some((x) => x.id === 'return.lipBear' || x.id === 'return.leapMiss.slow')).toBe(false);
  });
});

// ---------------------------------------------------------------- 7. food at sea

describe('7. at sea: the nearest bite is marked at a patch, and each bite is counted on screen', () => {
  /** A first life's first season at sea, the hunters gone; the player swims to the thin patch's mark, then as told. */
  const season = (seed: number, difficulty: Difficulty, follow: boolean): number => {
    const { w } = newWorld({ startStage: 3, seed, difficulty, firstLife: true });
    const p = new Player(w);
    let eats = 0;
    let lastBites = 0;
    let since = 0;
    p.for(26, () => {
      for (const e of w.entities) if (['seal', 'orca', 'shark'].includes(e.kind)) e.alive = false;
      const v = oceanView(w)!;
      if (v.phase !== 'season') return void p.letGo();
      if (v.bites > lastBites) since = 0;
      else since += 1 / 60;
      lastBites = v.bites;
      const marks = foodMarks(w, { pointFood: follow, day: false, seasonAge: w.stageTime, sinceBite: follow ? since : 0 });
      const bite = follow ? marks.find((m) => m.label === 'food') : undefined;
      const patch = v.patches.find((q) => !q.rich) ?? v.patches[0]!;
      const t = bite ?? patch;
      const f = w.body.pos;
      if (!bite && Math.hypot(t.x - f.x, t.z - f.z) < 2) return void p.hold('easeOff');
      const keys: Key[] = ['forward'];
      if (t.y < f.y - 1) keys.push('dive');
      else if (t.y > f.y + 1) keys.push('rise');
      p.toward(t.x, t.z, keys);
    });
    eats = p.seen.filter((e) => e.type === 'eat').length;
    return eats;
  };
  it.each(['fieldGuide', 'wild'] as const)('following the food mark, a first season brings several bites; waiting at the patch\'s middle, hardly any (%s)', async (difficulty) => {
    let follow = 0;
    let wait = 0;
    for (let seed = 1; seed <= 8; seed++) {
      follow += season(seed, difficulty, true);
      wait += season(seed, difficulty, false);
      await breathe();
    }
    if (process.env.HW_PRINT) console.log(`${difficulty} first season at sea, bites per fish: at the middle ${(wait / 8).toFixed(1)}, following the food mark ${(follow / 8).toFixed(1)}`);
    expect(follow / 8).toBeGreaterThanOrEqual(3);
    expect(follow).toBeGreaterThanOrEqual(wait * 2);
  });

  it('the Field guide\'s feed step points at food, and the marks need the fish at a patch', () => {
    const feed = guideSteps('ocean', null)[0]!;
    expect(feed.point).toBe('food');
    expect(FOOD_MARKS.seaNear).toBeGreaterThan(4);
    expect(caption('ocean.cue.fed', { n: 3 })).toBe('eaten this season: 3');
  });
});

// ---------------------------------------------------------------- 8. smaller

describe('8. smaller things', () => {
  it('in the pocket, "sink deeper" is held back (the way out is to crawl)', () => {
    const { w } = newWorld({ seed: 2, firstLife: true });
    const th = (w.stage as { threats: { pocket: { phase: string } } }).threats;
    th.pocket.phase = 'still';
    expect(heldBack('egg.loosening', w)).toBe(true);
    th.pocket.phase = 'none';
    expect(heldBack('egg.loosening', w)).toBe(false);
    expect(heldBack('egg.pocket', w)).toBe(false);
  });

  it('no suggested name is a word the game uses for a danger', () => {
    const next = nameSuggester(1, []);
    for (let i = 0; i < 300; i++) expect(HAZARD_NAMES.has(next())).toBe(false);
    expect(NAMES).toContain('Silt');
  });
});
