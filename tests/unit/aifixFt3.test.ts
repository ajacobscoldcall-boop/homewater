/**
 * After the AI first-timer's third playtest (12 Dec; docs/aiplay/firsttimer3.md, docs/aiplay/fixes-firsttimer3.md):
 * the lake that killed five fish in a row, the smolt pressed against a bank for 140 s, "dive" where diving can't help,
 * the Field guide box going stale, and the coast's scent lines contradicting each other. Each fix is checked as a player
 * who reads only the screen would meet it (the literal player, tests/unit/player.ts, a screen-reading time late).
 */
import { describe, expect, it } from 'vitest';
import { fryView } from '../../src/sim/stages/fry';
import { smoltView } from '../../src/sim/stages/smolt';
import { activeThreats, fryEscapes, smoltEscapes, FRY_ESCAPE } from '../../src/render/threats';
import { foodMarks, FOOD_MARKS } from '../../src/render/foodMarks';
import { fryBirdChip } from '../../src/ui/vitals';
import { MARK_WORDS } from '../../src/ui/hudConfig';
import { fryCoverChip, smoltBirdChip, SmoltWayWatch } from '../../src/ui/riverWay';
import { homeMouthPoint } from '../../src/ui/coastWay';
import { advanceGuide, countGuideEvents, freshGuideState, guideKey, guideSnapshot, guideSteps, noteFryLessons, onboardedBefore, type GuideSnapshot } from '../../src/ui/tutorial';
import { scentClarity, scentLevel } from '../../src/sim/imprint';
import { returnLayout, returnUpstream, trackView } from '../../src/sim/stages/return';
import { NO_INTENT, type EntityKind, type SimEvent } from '../../src/sim/types';
import { breathe, newWorld, params } from './helpers';
import { lakeWorld, playLake } from './lakeScreen';
import { Player, SEC, type Key } from './player';
import captions from '../../src/data/captions.json';
import claims from '../../src/data/claims.json';

/** A screen-only player: sees a warning, and acts on it this long after (s). */
const SCREEN = 0.8;
const kill = (w: ReturnType<typeof lakeWorld>, kind: EntityKind) => {
  for (const e of w.live(kind)) e.alive = false;
};

// ---------------------------------------------------------------- 1. the lake

describe('the lake: a newcomer who follows the screen lives', () => {
  it('a first life whose newcomer reads each controls lesson slowly (W held) gets its brood out of the lake, both difficulties', async () => {
    // Before the fixes the same player lost 43% of its fish on Field guide and 94% on Wild (read 10 s), all to the
    // teaching Dolly Varden: chased far out during the lessons, or wedged at the weed edge in the lake's corner where
    // the weeds mark (at the fry's own z) sent it onto dry ground.
    let fish = 0;
    let dead = 0;
    for (const d of ['fieldGuide', 'wild'] as const)
      for (let seed = 1; seed <= 4; seed++) {
        const r = playLake(seed, d, SCREEN, 10);
        fish += r.fish;
        dead += r.deaths.length;
        expect(r.through, `${d} ${seed}`).toBe(true);
        await breathe();
      }
    expect(dead / fish).toBeLessThanOrEqual(0.1);
  }, 240_000);

  it('the teaching char of a first life comes only near the weed edge, with a line of its own', () => {
    for (const near of [false, true]) {
      const w = lakeWorld(3, 'fieldGuide', 0);
      const pl = new Player(w);
      // Trying the keys far out in the lake past the lesson's time, then (near) back by the weeds.
      pl.for(40, () => {
        w.body.pos.x = near ? -14 : 12;
        w.body.pos.y = -3;
      });
      const warned = pl.saw('trout');
      expect(warned, `near ${near}`).toBe(near);
      if (near) expect(pl.saw('fry.lessonRings')).toBe(true);
    }
    // A later life keeps its old timing (no wait, no extra line).
    const { w } = newWorld({ seed: 3, startStage: 1 });
    const pl = new Player(w);
    pl.for(10, () => {
      w.body.pos.x = 12;
    });
    expect(pl.saw('trout')).toBe(true);
    expect(pl.saw('fry.lessonRings')).toBe(false);
  });

  it('the "weeds" mark sits well inside the weed bed, where the water is deep enough to swim in, even at the lake\'s corners', () => {
    const w = lakeWorld(2, 'fieldGuide', 0);
    const v = fryView(w)!;
    for (const z of [-29.5, -20, 0, 12, 29.5]) {
      w.body.pos = { x: v.weedEdge + 2, y: -1.5, z };
      const c = w.live('trout')[0]!;
      c.state = 'warn';
      const m = fryEscapes(w).find((t) => t.kind === 'weeds')!;
      expect(m.marker.x).toBeLessThanOrEqual(v.weedEdge - FRY_ESCAPE.weedsInto + 1e-9);
      expect(w.arena.surfaceY - w.arena.floor(m.marker.x, m.marker.z), `z ${z}`).toBeGreaterThanOrEqual(FRY_ESCAPE.weedsDepth);
      expect(m.marker.y).toBeGreaterThan(w.arena.floor(m.marker.x, m.marker.z));
      expect(m.marker.y).toBeLessThan(w.arena.surfaceY);
    }
  });

  it('over the weed shelf a merganser\'s marks never say dive: "deep water · swim out" at the fry\'s depth, "merganser · out to deep water"', () => {
    const w = lakeWorld(2, 'wild', 0);
    const pl = new Player(w);
    pl.until(() => fryView(w)!.phase === 'summer', 90, (p) => p.toward(-25, 0, ['forward']));
    kill(w, 'trout');
    w.body.pos = { x: -25, y: -1.4, z: 0 };
    w.spawn('merganser', { x: -24, y: 0, z: 0 }, { radius: 0.6, state: 'warn', timer: 2 });
    const deep = fryEscapes(w).find((m) => m.kind === 'deep')!;
    expect(deep.label).toBe('deep water · swim out');
    expect(Math.abs(deep.at.y - w.body.pos.y)).toBeLessThan(MARK_WORDS.vertical);
    expect(activeThreats(w).find((t) => t.kind === 'merganser')!.label).toBe('merganser · out to deep water');
    expect(fryBirdChip(w)!.id).toBe('fry.cue.shallow');
    // Out over the deep the mark has gone and the merganser's mark says dive deep.
    w.body.pos = { x: 0, y: -1.4, z: 0 };
    expect(fryEscapes(w).some((m) => m.kind === 'deep')).toBe(false);
    expect(activeThreats(w).find((t) => t.kind === 'merganser')!.label).toBe('merganser · dive deep');
    expect(fryBirdChip(w)!.id).toBe('fry.cue.dive');
  });

  it('a merganser over the shelf, the marks and chip followed literally (diving only where they say): every fry lives on Wild', async () => {
    // Before: the deep water mark sat down in the deep, its words said "dive (C)" from the shelf, and diving there drove
    // the fry into the slope: 68 of 120 lived on Wild (Field guide's slower merganser, 120 of 120 either way).
    let n = 0;
    let alive = 0;
    for (let seed = 1; seed <= 3; seed++)
      for (const x of [-28, -24, -20])
        for (const z of [-20, 0, 22]) {
          const w = lakeWorld(seed, 'wild', 0);
          const pl = new Player(w);
          pl.until(() => fryView(w)!.phase === 'summer', 90, (p) => p.toward(-25, 0, ['forward']));
          kill(w, 'trout');
          kill(w, 'merganser');
          w.body.pos = { x, y: -1.5, z };
          w.body.yaw = Math.PI;
          w.spawn('merganser', { x: x + 1, y: 0, z }, { radius: 0.6, state: 'warn', timer: w.p.get('fry.mergWarning') });
          n++;
          pl.for(SCREEN, () => kill(w, 'trout'));
          pl.for(10, (p) => {
            kill(w, 'trout');
            const fish = w.body.pos;
            const deep = fryEscapes(w).find((m) => m.kind === 'deep');
            const chip = fryBirdChip(w)?.id;
            const vert = (dy: number): Key[] => (dy <= -MARK_WORDS.vertical ? ['dive'] : dy >= MARK_WORDS.vertical ? ['rise'] : []);
            if (deep) p.toward(deep.marker.x, deep.marker.z, ['forward', ...vert(deep.at.y - fish.y)], 0.3);
            else if (chip === 'fry.cue.shallow') p.toward(fish.x + 10, fish.z, ['forward'], 0.3);
            else p.hold('forward', 'dive');
          });
          if (w.status === 'playing') alive++;
        }
      await breathe();
    expect(alive).toBe(n);
  }, 120_000);

  it('"in the weeds: hidden" shows while a Dolly Varden is near a fry in the weeds; by day the food mark says "deep food" for food down in the cold', () => {
    const w = lakeWorld(2, 'fieldGuide', 0);
    const v = fryView(w)!;
    w.body.pos = { x: v.weedEdge - 3, y: -2, z: 0 };
    const c = w.live('trout')[0]!;
    c.pos = { x: v.weedEdge + 2, y: -3, z: 0 };
    expect(fryCoverChip(w)).toEqual({ id: 'fry.cue.hidden', calm: true });
    c.pos = { x: 20, y: -3, z: 0 };
    c.state = 'patrol';
    expect(fryCoverChip(w)).toBeNull();
    w.body.pos.x = v.weedEdge + 3;
    c.state = 'warn';
    expect(fryCoverChip(w)).toBeNull();
    // Food: by day the mark goes on the nearest food down in the cold, and says so.
    const pl = new Player(w);
    pl.until(() => fryView(w)!.phase === 'summer' && fryView(w)!.tod === 'day', 90, (p) => p.toward(-25, 0, ['forward']));
    const m = foodMarks(w, { pointFood: true, day: true, seasonAge: Infinity })[0];
    if (m) expect(m.label).toBe(w.arena.surfaceY - m.y >= FOOD_MARKS.fryDayDepth ? 'deep food' : 'food');
  });

  it('the weed bed is drawn whole on every preset (on Low, 40% of it had left "hidden in the weeds" over bare sand)', async () => {
    const { LAKE_WEEDS } = await import('../../src/render/env/lake');
    expect(LAKE_WEEDS.filler).toBe(150);
    expect(LAKE_WEEDS.edge).toBe(60);
  });
});

// ---------------------------------------------------------------- 2-3. the smolt run

describe('the smolt run: the bank, the way downstream and the bird at the edge', () => {
  it('a smolt holding forward into the side channel\'s outer bank where it curves slides along it and gets out (it stuck for good before)', () => {
    for (const slide of [0, 1]) {
      let out = 0;
      let n = 0;
      for (const yaw of [20, 40, 60, 80])
        for (const x of [168, 173.3, 179]) {
          const { w } = newWorld({ startStage: 2, seed: 3, set: slide ? {} : { 'smolt.bankSlide': 0 } });
          kill(w, 'smolt');
          for (const e of w.entities) if (e.kind === 'trout') e.alive = false;
          const c = smoltView(w)!.channel!;
          w.body.pos = { x, y: -1.5, z: c.sideZ(x) + c.hw - 0.15 };
          w.body.yaw = (yaw * Math.PI) / 180;
          w.body.vel = { x: 0, y: 0, z: 0 };
          const pl = new Player(w);
          pl.hold('forward');
          pl.for(20, () => {
            kill(w, 'birdShadow');
            kill(w, 'merganser');
            kill(w, 'trout');
          });
          n++;
          if (Math.abs(w.body.pos.x - x) > 8) out++;
        }
      if (slide) expect(out).toBe(n);
      else expect(out).toBeLessThan(n / 2);
    }
  });

  it('turned upstream or pressed into a bank, the HUD shows a "downstream" mark down its own channel and "against the bank"', () => {
    const { w } = newWorld({ startStage: 2, seed: 3 });
    const s = w.stage as unknown as { birdTimer: number; mergTimer: number };
    s.birdTimer = 1e6;
    s.mergTimer = 1e6;
    for (const e of w.entities) if (e.kind === 'trout') e.alive = false;
    const watch = new SmoltWayWatch();
    const pl = new Player(w);
    // Swimming downstream: no mark.
    w.body.pos = { x: 60, y: -3, z: 0 };
    pl.hold('forward');
    pl.for(4, () => void watch.step(w, 1 / SEC));
    expect(watch.step(w, 0).downstream).toBeNull();
    // Turned upstream and swimming: the mark comes, ahead down the river at the fish's depth.
    w.body.yaw = Math.PI;
    let shown = 0;
    pl.for(2.5, () => {
      if (watch.step(w, 1 / SEC).downstream) shown++;
    });
    const way = watch.step(w, 0).downstream!;
    expect(shown).toBeGreaterThan(0);
    expect(way.label).toBe('downstream · to the sea');
    expect(way.marker.x).toBeGreaterThan(w.body.pos.x);
    // Facing downstream again it goes.
    w.body.yaw = 0;
    pl.for(6, () => void watch.step(w, 1 / SEC));
    expect(watch.step(w, 0).downstream).toBeNull();
    // Pushing into the bank: the chip.
    w.body.pos = { x: 70, y: -1, z: -7.6 };
    w.body.yaw = -Math.PI / 2;
    let bank = false;
    pl.for(1.5, () => {
      bank = watch.step(w, 1 / SEC).bank || bank;
      w.body.yaw = -Math.PI / 2;
    });
    expect(bank).toBe(true);
    // In the estuary the fish holds on purpose: no downstream mark there.
    w.body.pos = { x: 300, y: -2, z: 0 };
    w.body.yaw = Math.PI;
    pl.for(4, () => void watch.step(w, 1 / SEC));
    expect(watch.step(w, 0).downstream).toBeNull();
  });

  it('a bird over the main channel\'s shallow edge: "too shallow to dive", a "deep water · burst across" mark, and bursting to it escapes on both difficulties', async () => {
    // Before (the bird's mark said "dive" and diving at the edge only pressed the fish into the bed): 48 of 72 lived on
    // either difficulty with the same player; swimming to the mark without a burst, 48 of 72 on Wild.
    for (const d of ['fieldGuide', 'wild'] as const) {
      let alive = 0;
      let n = 0;
      for (let seed = 1; seed <= 4; seed++)
        for (const z of [-7.6, 7])
          for (const x of [120, 160]) {
            const { w } = newWorld({ startStage: 2, seed, difficulty: d });
            kill(w, 'smolt');
            for (const e of w.entities) if (e.kind === 'trout') e.alive = false;
            const st = w.stage as unknown as { birdTimer: number; mergTimer: number; lastWarnAt?: number; channel: { seen: boolean; chosen: string | null } };
            st.birdTimer = 99;
            st.mergTimer = 99;
            w.body.pos = { x: x - 8, y: -0.8, z };
            w.body.yaw = 0;
            const pl = new Player(w);
            pl.hold('forward');
            pl.for(2, () => {
              w.body.pos.z = z;
              w.body.pos.y = -0.8;
              kill(w, 'merganser');
            });
            st.channel.seen = true;
            st.channel.chosen = 'main';
            st.birdTimer = 0;
            st.lastWarnAt = undefined;
            pl.step();
            if (n === 0) {
              expect(smoltBirdChip(w)?.id).toBe('smolt.cue.shallow');
              expect(smoltEscapes(w)[0]?.label).toBe('deep water · burst across');
              expect(activeThreats(w).find((t) => t.kind === 'birdShadow')?.label).toBe('bird · burst to deep water');
            }
            n++;
            pl.for(SCREEN, () => kill(w, 'merganser'));
            pl.for(3, (p) => {
              kill(w, 'merganser');
              const fish = w.body.pos;
              const deep = smoltEscapes(w)[0];
              const chip = smoltBirdChip(w)?.id;
              if (deep) p.toward(deep.marker.x, deep.marker.z, ['forward', 'burst'], 0.25);
              else if (chip === 'smolt.cue.shallow') p.toward(fish.x + 6, 0, ['forward'], 0.25);
              else p.hold('forward', 'dive');
            });
            if (w.status === 'playing') alive++;
          }
      expect(alive, d).toBe(n);
      await breathe();
    }
  }, 60_000);

  it('a seal\'s mark says "lunging: burst" while it lunges (from the estuary\'s 24-30 u the lunge itself is out of sight)', () => {
    const { w } = newWorld({ startStage: 2, seed: 3 });
    w.body.pos = { x: 290, y: -2.5, z: 0 };
    const sl = w.spawn('seal', { x: 316, y: -5.5, z: 3 }, { radius: 1.2, state: 'warn', timer: 1 });
    // Which way to turn to be side-on to it (AI phone playtest 6), then the burst as it lunges.
    expect(activeThreats(w).find((t) => t.kind === 'seal')!.label).toMatch(/^seal · turn (left|right), side-on, still$/);
    sl.state = 'lunge';
    const t = activeThreats(w).find((x) => x.kind === 'seal')!;
    expect(t.label).toBe('seal · lunging: burst ahead');
    expect(t.hot).toBe(true);
  });
});

// ---------------------------------------------------------------- 4. the Field guide box

const snap = (over: Partial<GuideSnapshot>): GuideSnapshot => ({
  fishId: 'a',
  stage: 'fry',
  role: null,
  alevin: null,
  yolk: 1,
  thrust: 0,
  depth: 1,
  x: 0,
  fryGrowth: 0.5,
  fryPhase: 'summer',
  smoltSection: null,
  schoolNear: 0,
  salt: null,
  coast: null,
  spawn: null,
  yaw: 0,
  burst: false,
  ...over,
});

describe('the Field guide box stays current', () => {
  it('a sibling taking over in the lake skips the controls lessons its life has had', () => {
    const w = lakeWorld(4, 'fieldGuide', 2);
    expect(onboardedBefore(w)).toBe(false);
    noteFryLessons(w);
    expect(onboardedBefore(w)).toBe(false);
    w.die('trout');
    w.continueWithSibling('Sib');
    expect(onboardedBefore(w)).toBe(true);
    const s = guideSnapshot(w);
    expect(s.onboarded).toBe(true);
    const st = advanceGuide(freshGuideState(guideKey(s)), s, 1 / SEC);
    expect(guideSteps('fry', null)[st.index]!.text).toMatch(/^Feed:/);
    // The first fish of a life has them.
    const w2 = lakeWorld(5, 'fieldGuide', 2);
    noteFryLessons(w2);
    const s2 = guideSnapshot(w2);
    expect(guideSteps('fry', null)[advanceGuide(freshGuideState(guideKey(s2)), s2, 1 / SEC).index]!.text).toMatch(/^Swim/);
  });

  it('spring\'s step goes when a second summer begins, and the second summer has its own step with the lake days\' readout', () => {
    const steps = guideSteps('fry', null);
    const spring = steps.findIndex((s) => /^Spring/.test(s.text));
    let st = { ...freshGuideState(guideKey(snap({}))), index: spring };
    st = advanceGuide(st, snap({ fryPhase: 'decide' }), 0.1);
    expect(st.index).toBe(spring);
    st = advanceGuide(st, snap({ fryPhase: 'second', fryTod: 'day', fryGrowth: 0.2 }), 0.1);
    expect(steps[st.index]!.text).toMatch(/^A second summer/);
    expect(steps[st.index]!.progress!(snap({ fryPhase: 'second', fryTod: 'day', fryGrowth: 0.2 }), {})).toBe('day: stay deep (C) in the cold, dark water · grown 20% of a good summer');
  });

  it('"grown X% of a good summer" says why it falls while the fry is in warm water', () => {
    const days = guideSteps('fry', null).find((s) => /lake days/.test(s.text))!;
    expect(days.progress!(snap({ fryTod: 'day', fryGrowth: 0.7, fryWarm: true }), {})).toBe('day: stay deep (C) in the cold, dark water · grown 70% of a good summer · warm water here burns it: the cold deep costs less');
    expect(days.progress!(snap({ fryTod: 'dusk', fryGrowth: 0.7, fryWarm: false }), {})).toBe('dusk: rise (Space) to the gold swarms and feed now · grown 70% of a good summer');
    // The world's snapshot reads it from the lake (warm near the surface by day).
    const w = lakeWorld(2, 'fieldGuide', 0);
    const pl = new Player(w);
    pl.until(() => fryView(w)!.phase === 'summer', 90, (p) => p.toward(-25, 0, ['forward']));
    w.body.pos = { x: 0, y: -0.3, z: 0 };
    expect(guideSnapshot(w).fryWarm).toBe(fryView(w)!.warm);
  });

  it('at sea, "Feed 0 / 5" goes when the first season does; the patch lesson then shows through the first autumn', () => {
    const steps = guideSteps('ocean', null);
    const s = snap({ stage: 'ocean', fryPhase: null });
    const ev = (key: string): SimEvent => ({ type: 'caption', key }) as SimEvent;
    let st = advanceGuide(freshGuideState(guideKey(s)), s, 0.1);
    expect(st.index).toBe(0);
    st = advanceGuide(countGuideEvents(st, [ev('ocean.shelf')]), s, 0.1);
    expect(steps[st.index]!.text).toMatch(/^Each season/);
    st = advanceGuide(countGuideEvents(st, [ev('ocean.winter')]), s, 0.1);
    expect(st.index).toBe(2);
  });
});

// ---------------------------------------------------------------- 5. the coast's scent lines

describe('the coast says one thing about the fish\'s sense of home', () => {
  it('the coast\'s line is read from the scent\'s clarity, the same measure as "a fish with a faint sense of home"', () => {
    const p = params();
    for (let imprint = 0; imprint <= 1; imprint += 0.05)
      for (let homing = -2; homing <= 2; homing += 0.25) {
        const c = scentClarity(p, imprint, { homing });
        const level = scentLevel(p, c);
        // Faint here is exactly where a wrong river's smell reads as home (returnScent.ts): never "clearly" and that.
        expect(level === 'weak', `${imprint} ${homing}`).toBe(c < p.get('imprint.confusedBelow'));
      }
    // The playtest's stray: a strong imprint but a poor homing trait now reads faint, not "knows it well".
    expect(scentLevel(p, scentClarity(p, 0.8, { homing: -0.9 }))).toBe('weak');
    const text = (captions as unknown as { captions: Record<string, string> }).captions;
    expect(text['return.scent.strong']).not.toMatch(/learned/);
    expect(text['return.strayScent']).toMatch(/faint sense of home/);
    expect(text['return.scent.weak']).toMatch(/faint sense of home/);
    for (const id of ['return.leftHome', 'fry.lessonRings', 'fry.cue.hidden', 'smolt.cue.bank', 'smolt.cue.deep', 'smolt.cue.dive', 'smolt.cue.shallow']) {
      expect(text[id], id).toBeTruthy();
      expect((claims as unknown as { captions: Record<string, { tag: string }> }).captions[id]?.tag, id).toBe('device');
    }
  });

  it('back out at the coast after the home river: "Back out at the coast…" (not "this doesn\'t feel like the right mouth"), a "home river" mark, and no track', () => {
    const { w } = newWorld({ startStage: 4, seed: 15 });
    for (const b of w.live('bear')) b.alive = false;
    const lay = returnLayout(w)!;
    w.body.pos = { x: lay.coast + 3, y: -1.5, z: lay.homeMouth };
    w.step(NO_INTENT);
    expect(returnUpstream(w)).toBeGreaterThan(0);
    expect(homeMouthPoint(w)).toBeNull();
    w.body.pos = { x: lay.coast - 6, y: -1.6, z: lay.homeMouth + 18 };
    w.drainEvents();
    for (let i = 0; i < 30; i++) w.step(NO_INTENT);
    const keys = w.drainEvents().map((e) => e.key);
    expect(keys).toContain('return.leftHome');
    expect(keys).not.toContain('return.overshoot');
    expect(keys).not.toContain('return.lostTrack');
    expect(trackView(w)).toBeNull();
    const at = homeMouthPoint(w)!;
    expect(at.z).toBe(lay.homeMouth);
    expect(at.x).toBeGreaterThan(lay.coast);
    // A fish that never found the home river still hears the overshoot line, and still has its track.
    const { w: w2 } = newWorld({ startStage: 4, seed: 15 });
    const lay2 = returnLayout(w2)!;
    w2.body.pos = { x: lay2.coast - 6, y: -1.6, z: lay2.homeMouth + 18 };
    w2.drainEvents();
    for (let i = 0; i < 30; i++) w2.step(NO_INTENT);
    expect(w2.drainEvents().map((e) => e.key)).toContain('return.overshoot');
    expect(homeMouthPoint(w2)).toBeNull();
  });
});
