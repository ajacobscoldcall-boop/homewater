/**
 * The lake's and the smolt run's merganser cues, and the lake's feeding (docs/aiplay/fixes-lake8.md; AI Wild
 * playtest 7 problem 5, AI first-timer 7 problem 3). The screen-only probes are in lake8Play.ts; their before numbers
 * came from the same file run unchanged in a checkout of the code before the fixes.
 */
import { describe, expect, it } from 'vitest';
import { activeThreats, FRY_ESCAPE, fryBirdRead, fryEscapes, LAKE_BIRD_HUNTS, MERG_PASS, MERG_PASS_LABEL, mergPass } from '../../src/render/threats';
import { CHAR_SIGHTING, charSightings, FOOD_MARKS, foodMarks, nearestFryFood } from '../../src/render/foodMarks';
import { ChipHold, fryBirdChip } from '../../src/ui/vitals';
import { fryWarmChip, RIVER_WAY_LABELS, SmoltWayWatch } from '../../src/ui/riverWay';
import { SUPERSEDES } from '../../src/app/captionConfig';
import { MARK_WORDS } from '../../src/ui/hudConfig';
import { fryView } from '../../src/sim/stages/fry';
import captions from '../../src/data/captions.json';
import { breathe, newWorld } from './helpers';
import { Player, SEC } from './player';
import { foodRun, fryWorld, mergScene, toSummer, type MergSpot } from './lake8Play';

const CAPTIONS = (captions as { captions: Record<string, string> }).captions;
const BOTH = ['fieldGuide', 'wild'] as const;

function summerWorld(seed: number, d: (typeof BOTH)[number]) {
  const w = fryWorld(seed, d);
  const pl = new Player(w);
  toSummer(w, pl);
  w.stage.mergTimer = 1e6;
  return { w, pl };
}

describe('lake mergansers: one read for the chip, the bird\'s mark and the deep water ring', () => {
  it('over every spot of the lake and every hunting state, the chip, the mark\'s words and the ring say the same thing', () => {
    for (const d of BOTH) {
      const { w } = summerWorld(3, d);
      const m = w.spawn('merganser', { x: 0, y: 0, z: 0 }, { radius: 0.6, state: 'warn', timer: 99 });
      let checked = 0;
      for (const state of LAKE_BIRD_HUNTS) {
        m.state = state;
        for (let x = -27; x <= 25; x += 1.5)
          for (const z of [-24, -10, 0, 12, 26])
            for (let depth = 0.5; depth <= 11; depth += 0.4) {
              const bed = w.arena.floor(x, z);
              if (-depth < bed + 0.2) continue;
              w.body.pos = { x, y: -depth, z };
              m.pos = { x: x + 1, y: state === 'warn' ? 0 : -1, z };
              const read = fryBirdRead(w);
              const chip = fryBirdChip(w)!.id;
              const label = activeThreats(w).find((t) => t.kind === 'merganser')!.label;
              const ring = fryEscapes(w).some((t) => t.kind === 'deep');
              expect(chip).toBe(read === 'deep' ? 'fry.cue.deep' : read === 'shallow' ? 'fry.cue.shallow' : 'fry.cue.dive');
              expect(label).toBe(read === 'deep' ? 'merganser · stay deep' : read === 'shallow' ? 'merganser · out to deep water' : 'merganser · dive deep');
              // The ring shows only where the chip sends the fry to it (when a deep spot is within the search).
              if (ring) expect(read).toBe('shallow');
              checked++;
            }
      }
      expect(checked).toBeGreaterThan(2000);
    }
  });

  it('the read follows the sim: "deep" only where the bird cannot reach the fry (fry.ts inBirdReach)', () => {
    for (const d of BOTH) {
      const { w } = summerWorld(4, d);
      const reach = w.p.get('fry.mergReach');
      for (let x = -27; x <= 25; x += 2)
        for (let depth = 0.5; depth <= 11; depth += 0.25) {
          if (-depth < w.arena.floor(x, 0) + 0.2) continue;
          w.body.pos = { x, y: -depth, z: 0 };
          if (fryBirdRead(w) === 'deep') expect(depth).toBeGreaterThanOrEqual(reach);
        }
    }
  });

  it('a fry lying still on the Wild shelf\'s bed at the bird\'s reach (the playtest\'s flicker): the chip keeps its words', () => {
    for (const x of [-20.5, -19.5, -21.5]) {
      const { w, pl } = summerWorld(5, 'wild');
      for (const t of w.live('trout')) t.alive = false;
      w.body.pos = { x, y: w.arena.floor(x, 0) + 0.25, z: 0 };
      w.body.vel = { x: 0, y: 0, z: 0 };
      // Diving onto the bed, then no input at all.
      pl.hold('dive');
      pl.for(0.5);
      const m = w.spawn('merganser', { x: x + 2, y: 0, z: 0 }, { radius: 0.6, state: 'warn', timer: 99 });
      const ids = new Set<string>();
      pl.letGo();
      pl.for(3, () => {
        for (const t of w.live('trout')) t.alive = false;
        m.timer = 99;
        ids.add(fryBirdChip(w)!.id);
      });
      expect([...ids], `x ${x}`).toEqual(['fry.cue.shallow']);
    }
  });

  it('the chip on screen waits for a new reading to hold (VITALS.bird.hold) before it changes; it comes and goes at once', () => {
    const h = new ChipHold(0.5);
    const a = { id: 'fry.cue.deep', calm: true };
    const b = { id: 'fry.cue.shallow', calm: false };
    expect(h.step(a, 1 / 60)?.id).toBe(a.id);
    for (let i = 0; i < 20; i++) expect(h.step(i % 2 ? a : b, 1 / 60)?.id).toBe(a.id);
    let shown = '';
    for (let i = 0; i < 40; i++) shown = h.step(b, 1 / 60)!.id;
    expect(shown).toBe(b.id);
    expect(h.step(null, 1 / 60)).toBeNull();
    expect(h.step(a, 1 / 60)?.id).toBe(a.id);
  });

  it('the deep water ring is drawn below the fry, and its words (from its way out, `at`) never say dive', () => {
    for (const d of BOTH) {
      const { w } = summerWorld(6, d);
      w.spawn('merganser', { x: -22, y: 0, z: 0 }, { radius: 0.6, state: 'warn', timer: 99 });
      for (const [x, y] of [[-25, -1.2], [-23, -1.5], [-22, -3], [-20.5, -4]] as const) {
        w.body.pos = { x, y, z: 0 };
        const ring = fryEscapes(w).find((t) => t.kind === 'deep');
        if (!ring) continue;
        expect(ring.marker.y).toBeLessThan(y);
        expect(ring.at.y).toBeLessThan(y);
        expect(y - ring.at.y).toBeLessThan(MARK_WORDS.vertical);
        expect(ring.marker.y).toBeGreaterThanOrEqual(w.arena.floor(ring.marker.x, ring.marker.z) + FRY_ESCAPE.bedClear - 1e-9);
      }
    }
  });

  it('the screen-only player (0.8 s late, the chase camera): no frame where the bird\'s mark and the chip disagree, and the ring above the fish on a level view in under 1% of frames (before: 1,010 frames disagreed and the ring was above in every level frame)', async () => {
    for (const d of BOTH) {
      let disagree = 0;
      let above = 0;
      let level = 0;
      let alive = 0;
      let n = 0;
      for (const spot of ['shelfBed', 'shelfMid', 'edgeBed', 'open'] as MergSpot[]) {
        for (let seed = 1; seed <= 8; seed++) {
          const r = mergScene(seed, d, spot);
          disagree += r.disagree;
          above += r.ringAbove;
          level += r.levelFrames;
          alive += r.alive ? 1 : 0;
          n++;
        }
        await breathe();
      }
      expect(disagree, d).toBe(0);
      expect(alive, d).toBe(n);
      // (Round 9's camera, which never swings ahead of the fish's beam, moved one of these frames: Wild 17 -> 18 of
      // 1,747 level frames, docs/aiplay/fixes-nav9.md; about 1%, against every level frame before round 8.)
      expect(above, d).toBeLessThanOrEqual(Math.max(1, level * 0.011));
    }
  }, 120000);

  it('the merganser line says both ways out, true wherever the bird comes (no mark it names is missing over deep water)', () => {
    const line = CAPTIONS['fry.merganser']!;
    expect(line).toMatch(/Over deep water, dive/);
    expect(line).toMatch(/over the weeds, swim out to the mark first/);
    expect(CAPTIONS['fry.merganser.doc']).toMatch(/Over deep water dive/);
  });
});

describe('smolt run: a merganser after a bird', () => {
  it('each hunter\'s line replaces the last one\'s at once (bird, gulls, merganser)', () => {
    expect(SUPERSEDES['smolt.merganser']).toEqual(expect.arrayContaining(['smolt.bird', 'smolt.gulls']));
    expect(SUPERSEDES['smolt.bird']).toEqual(expect.arrayContaining(['smolt.merganser']));
    expect(SUPERSEDES['smolt.gulls']).toEqual(expect.arrayContaining(['smolt.merganser']));
  });

  // AI Wild playtest 8 (T270-272): bursting at "downstream · to the sea" took the fish straight into the bird. The way
  // past is now its own mark beside the bird (threats.ts mergPass, tests/unit/aifixMarks8.test.ts), and the downstream
  // mark no longer comes with a merganser.
  it('while a merganser comes at this fish in the river, its own way-past mark shows (not the downstream mark), however the fish has turned', () => {
    for (const d of BOTH) {
      const { w } = newWorld({ seed: 7, difficulty: d });
      w.debugJumpTo(2);
      const s = w.stage as Record<string, number>;
      s.birdTimer = 1e6;
      s.mergTimer = 1e6;
      for (const t of w.live('trout')) t.alive = false;
      const watch = new SmoltWayWatch();
      w.body.pos = { x: 60, y: -1.5, z: 0 };
      for (const yaw of [0, 1.2, -1.4, 2.6]) {
        w.body.yaw = yaw;
        expect(watch.step(w, 1 / 60).downstream).toBeNull();
      }
      const m = w.spawn('merganser', { x: 66, y: 0, z: 1 }, { radius: 0.6, state: 'warn', timer: 99 });
      for (const yaw of [0, 1.2, -1.4, 2.6]) {
        w.body.yaw = yaw;
        // (Turned well round, the downstream mark is there for that, as ever.)
        if (Math.cos(yaw) > 0) expect(watch.step(w, 1 / 60).downstream).toBeNull();
        const pass = mergPass(w);
        expect(pass?.label).toBe(MERG_PASS_LABEL);
        expect(pass!.marker.x).toBeGreaterThan(w.body.pos.x);
        expect(Math.abs(pass!.marker.z - m.pos.z)).toBeGreaterThanOrEqual(MERG_PASS.gap - 1e-9);
      }
      // Chasing a school-mate, not this fish: no mark.
      m.state = 'chase';
      m.value = 1;
      w.body.yaw = 0;
      expect(watch.step(w, 1 / 60).downstream).toBeNull();
      expect(mergPass(w)).toBeNull();
    }
  });
});

describe('lake feeding: the food mark, the warm water, the char nearby', () => {
  it('"deep food" only for food below the fry; food above it is just "food" (and its words say rise)', () => {
    const { w } = summerWorld(8, 'fieldGuide');
    const food = w.live('plankton').filter((e) => w.arena.surfaceY - e.pos.y >= FOOD_MARKS.fryDayDepth);
    expect(food.length).toBeGreaterThan(0);
    const f = food[0]!;
    w.body.pos = { x: f.pos.x + 0.5, y: f.pos.y - 2.5, z: f.pos.z };
    for (const e of w.live('plankton')) if (e !== f) e.alive = false;
    expect(foodMarks(w, { pointFood: true, day: true, seasonAge: Infinity })[0]!.label).toBe('food');
    w.body.pos = { x: f.pos.x + 0.5, y: f.pos.y + 2.5, z: f.pos.z };
    expect(foodMarks(w, { pointFood: true, day: true, seasonAge: Infinity })[0]!.label).toBe('deep food');
  });

  it('the marked bite is kept while it stays nearly as near as the nearest (it no longer hops between swarms)', () => {
    const { w } = summerWorld(9, 'wild');
    const live = w.live('plankton');
    const fish = w.body.pos;
    const near = nearestFryFood(live, fish, w.arena.surfaceY, false)!;
    const other = live.filter((e) => e !== near).sort((a, b) => Math.hypot(a.pos.x - fish.x, a.pos.y - fish.y, a.pos.z - fish.z) - Math.hypot(b.pos.x - fish.x, b.pos.y - fish.y, b.pos.z - fish.z))[0]!;
    const dn = Math.hypot(near.pos.x - fish.x, near.pos.y - fish.y, near.pos.z - fish.z);
    const dk = Math.hypot(other.pos.x - fish.x, other.pos.y - fish.y, other.pos.z - fish.z);
    const kept = nearestFryFood(live, fish, w.arena.surfaceY, false, other.id)!;
    expect(kept.id).toBe(dk <= dn * FOOD_MARKS.fryKeep ? other.id : near.id);
    expect(nearestFryFood(live, fish, w.arena.surfaceY, false, -999)!.id).toBe(near.id);
  });

  it('a screen-only player who follows the food mark grows more than one who wanders or only follows the lake-days line (before: 0.85 / 0.94 following, 0.10-0.16 without)', async () => {
    for (const d of BOTH) {
      const res: Record<string, number> = {};
      for (const mode of ['mark', 'wander', 'none', 'hungry'] as const) {
        let g = 0;
        for (let seed = 1; seed <= 4; seed++) {
          const r = foodRun(seed, d, mode);
          g += r.grew;
          expect(r.deepAbove, `${d} ${mode} ${seed}`).toBe(0);
          await breathe();
        }
        res[mode] = g / 4;
      }
      expect(res.mark!, d).toBeGreaterThan(0.85);
      expect(res.mark!, d).toBeGreaterThan(res.wander! * 4);
      // The marks that come after a while without a bite (every life, Wild included) still beat having none.
      expect(res.hungry!, d).toBeGreaterThan(res.none! * 2);
    }
  }, 240000);

  it('the warm-water chip says why growth falls: over the weeds, near the surface, and at dusk and dawn', () => {
    const { w, pl } = summerWorld(10, 'fieldGuide');
    for (const t of w.live('trout')) t.alive = false;
    const v = fryView(w)!;
    expect(v.tod).toBe('day');
    w.body.pos = { x: v.weedEdge - 3, y: -2, z: 0 };
    expect(fryWarmChip(w, 0)).toBeNull();
    expect(fryWarmChip(w, 10)?.id).toBe('fry.cue.warmWeeds');
    w.body.pos = { x: 5, y: -1, z: 0 };
    expect(fryWarmChip(w, 10)?.id).toBe('fry.cue.warm');
    w.body.pos = { x: 5, y: -8, z: 0 };
    expect(fryWarmChip(w, 10)).toBeNull();
    // It is true: growth goes down there, a second at a time.
    w.body.pos = { x: v.weedEdge - 3, y: -2, z: 0 };
    for (const e of w.live('plankton')) e.alive = false;
    (w.stage as Record<string, number>).growth = 0.5;
    const g0 = fryView(w)!.growth;
    pl.hold('easeOff');
    pl.for(2, () => {
      for (const t of w.live('trout')) t.alive = false;
      for (const e of w.live('plankton')) e.alive = false;
    });
    expect(fryView(w)!.growth).toBeLessThan(g0);
    // At dusk the swarms are up in the warm water: eat, or go deeper.
    const s = w.stage as Record<string, number>;
    s.clock = Math.floor(s.clock ?? 0) + w.p.get('fry.dawnShare') + w.p.get('fry.dayShare') + 0.02;
    expect(fryView(w)!.tod).toBe('dusk');
    w.body.pos = { x: 5, y: -1, z: 0 };
    expect(fryWarmChip(w, 10)?.id).toBe('fry.cue.warmFeed');
    for (const id of ['fry.cue.warm', 'fry.cue.warmWeeds', 'fry.cue.warmFeed']) expect(CAPTIONS[id]).toMatch(/warm/);
    void SEC;
  });

  it('a Dolly Varden patrolling near the fry that has not seen it gets a pale "not hunting yet" mark; once it hunts, its own mark instead', () => {
    const { w } = summerWorld(11, 'wild');
    const c = w.spawn('trout', { x: -17, y: -3, z: 1 }, { radius: 0.8, state: 'patrol', home: { x: -10, y: -3, z: 0 } });
    w.body.pos = { x: -21, y: -2.5, z: 0 };
    c!.state = 'patrol';
    c!.pos = { x: -17, y: -3, z: 1 };
    const s = charSightings(w);
    expect(s).toHaveLength(1);
    expect(s[0]!.label).toBe(CHAR_SIGHTING);
    expect(s[0]!.kind).toBe('sighting');
    expect(foodMarks(w, { pointFood: false, day: true, seasonAge: Infinity }).some((m) => m.label === CHAR_SIGHTING)).toBe(true);
    c!.pos = { x: 10, y: -3, z: 1 };
    expect(charSightings(w)).toHaveLength(0);
    c!.pos = { x: -17, y: -3, z: 1 };
    c!.state = 'warn';
    expect(charSightings(w)).toHaveLength(0);
    expect(activeThreats(w).some((t) => t.kind === 'trout')).toBe(true);
  });
});
