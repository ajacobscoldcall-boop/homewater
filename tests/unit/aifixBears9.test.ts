/**
 * Bears on the return after the AI playtests of round nine (docs/aiplay/fixes-bears9.md): the Wild home river as bear
 * after bear, the fish left facing downstream after holding its place, "go now" after the fish was past, holding the
 * place in water that kills, the lake's home bear with nothing to spare, and "A bear again" for a first bear.
 *
 * `HW_PRINT=1 npx vitest run tests/unit/aifixBears9.test.ts` prints the numbers in the write-up.
 */
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import claimsFile from '../../src/data/claims.json';
import { bearWay, bearWayLine, captionTier, goLine, SHORT_CAPTIONS, SUPERSEDES } from '../../src/app/captionConfig';
import { bearGoView, hotWaitView, returnLayout, riverWaitView } from '../../src/sim/stages/return';
import { heatStress, waterAt } from '../../src/sim/stages/returnWater';
import { lethalTemp } from '../../src/sim/stages/heatToll';
import { isLipBear } from '../../src/sim/stages/falls';
import type { Difficulty } from '../../src/sim/params';
import type { World } from '../../src/sim/world';
import { coolMark, holdChipId } from '../../src/ui/wayCues';
import { heatRing } from '../../src/ui/vitals';
import { VITALS } from '../../src/ui/hudConfig';
import { breathe, intent, newWorld } from './helpers';
import { bearsWorld, lakeBearScreen, playBears } from './bears9Play';

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;
const CLAIMS = (claimsFile as unknown as { captions: Record<string, { tag: string }> }).captions;
const PRINT = !!process.env.HW_PRINT;
const BOTH: Difficulty[] = ['fieldGuide', 'wild'];
/** This round's rule switches, off: the build before. */
const OFF = { 'return.holdFaceUp': 0, 'return.bearGoTurn': 0, 'return.bearMisses': 0, 'return.lake.bearNoticeLead': 0 };

/** A world at the home river's mouth with only its first river bear (no lures, no migrants). */
function oneBear(seed: number, d: Difficulty, set: Record<string, number> = {}) {
  set = { 'return.resumeBearGrace': 0, ...set };
  const { w } = newWorld({ startStage: 4, seed, difficulty: d, set });
  w.startStage(4, 1);
  const lay = returnLayout(w)!;
  const bear = w.live('bear').filter((b) => !isLipBear(b) && b.pos.x < lay.riverEnd).sort((a, b) => a.pos.x - b.pos.x)[0]!;
  for (const o of w.live('bear')) if (o !== bear) o.alive = false;
  for (const l of w.live('lure')) l.alive = false;
  for (const m of w.live('migrant')) m.alive = false;
  w.drainEvents();
  return { w, lay, bear };
}

/** Swim up the middle at the bear until it warns (its swipe lands ahead, where the fish was going). */
function swimToWarning(w: World, bear: { pos: { x: number }; state: string }, mid: number): void {
  w.body.pos = { x: bear.pos.x - 15, y: -1.4, z: mid };
  w.body.yaw = 0;
  for (let i = 0; i < 600 && bear.state !== 'warn'; i++) w.step(intent({ forward: 1 }));
}

describe('1. the Wild home river: bear after bear (wildgamer9 #1, #2)', () => {
  it('a screen-only player who waits facing downstream, as the playtests did, meets each bear about once and keeps its fat', async () => {
    const tally = (d: Difficulty, stray: boolean, set: Record<string, number>) => {
      const t = { n: 0, lake: 0, dead: 0, warnings: 0, repeats: 0, bearFat: 0, bears: 0, fatEnd: 0, goWindows: 0, goBehind: 0 };
      for (let seed = 1; seed <= 8; seed++) {
        const r = playBears(bearsWorld(seed, d, { stray, set, fat: stray ? 0.82 : 0.78 }), { facingDown: true });
        t.n++;
        if (r.outcome === 'lake') ((t.lake++), (t.fatEnd += r.fatEnd));
        if (r.outcome === 'dead') t.dead++;
        t.warnings += r.warnings;
        t.goWindows += r.goWindows;
        t.goBehind += r.goBehind;
        for (const b of r.bears) {
          if (b.lip) continue;
          t.repeats += b.warnings - 1;
          if (b.passed) ((t.bearFat += b.fat), t.bears++);
        }
      }
      return t;
    };
    for (const d of BOTH) {
      for (const stray of [false, true]) {
        const before = tally(d, stray, OFF);
        await breathe();
        const after = tally(d, stray, {});
        await breathe();
        if (PRINT) console.log(`river ${d}${stray ? ' stray' : ''}: before ${JSON.stringify(before)} after ${JSON.stringify(after)}`);
        // The go mark lay behind the fish at most go times; now ahead.
        expect(before.goBehind).toBeGreaterThan(before.goWindows / 3);
        expect(after.goBehind).toBeLessThanOrEqual(1);
        // River bears warn again at a fish that did not get past far less often, and none more than twice.
        expect(after.repeats).toBeLessThan(before.repeats);
        expect(after.dead).toBeLessThanOrEqual(before.dead);
        expect(after.bearFat / after.bears).toBeLessThan(before.bearFat / before.bears);
      }
    }
  }, 600_000);

  it('holding its place (S) with no steer key, the fish turns into the current; steering, or switched off, it keeps its heading', () => {
    for (const [set, turns] of [[{}, true], [{ 'return.holdFaceUp': 0 }, false]] as const) {
      const { w, bear } = oneBear(3, 'wild', set);
      const mid = returnLayout(w)!.homeMouth;
      w.body.pos = { x: bear.pos.x - 14, y: -1.4, z: mid };
      w.body.yaw = Math.PI;
      for (let i = 0; i < 150; i++) w.step(intent({ hold: true }));
      expect(Math.abs(Math.atan2(Math.sin(w.body.yaw), Math.cos(w.body.yaw))) < 0.3, JSON.stringify(set)).toBe(turns);
      w.body.yaw = Math.PI;
      for (let i = 0; i < 60; i++) w.step(intent({ hold: true, turn: 0.4 }));
      // Steering: its own turn only (0.4 of the turn rate for a second), not swung round to face upstream.
      expect(Math.abs(Math.atan2(Math.sin(w.body.yaw), Math.cos(w.body.yaw)))).toBeGreaterThan(1.5);
    }
  });

  it('after two missed swipes at a fish waiting below, a river bear rests long: the go line says so and its mark stays', () => {
    for (const d of BOTH) {
      for (const [set, long] of [[{}, true], [{ 'return.bearMisses': 0 }, false]] as const) {
        const { w, lay, bear } = oneBear(4, d, { ...set, 'return.resumeBearGrace': 0 });
        // Up the middle at it until it warns, then hold out of reach (S) until it swipes; never past it.
        let gos = 0;
        let last = false;
        w.body.pos = { x: bear.pos.x - 15, y: -1.4, z: lay.homeMouth };
        w.body.yaw = 0;
        for (let i = 0; i < 60 * 60 && gos < 2 && w.status === 'playing'; i++) {
          const swim = bear.state === 'idle';
          w.step(intent(swim ? { forward: 1 } : { hold: true }));
          if (w.drainEvents().some((e) => e.key === 'return.bearGo')) {
            gos++;
            last = !!bearGoView(w)?.last;
          }
          if (bear.state === 'idle' && w.body.pos.x > bear.pos.x - 9) w.body.pos = { x: bear.pos.x - 15, y: -1.4, z: lay.homeMouth };
        }
        expect(w.status, `${d}`).toBe('playing');
        expect(gos).toBe(2);
        expect(last, `${d} ${JSON.stringify(set)}`).toBe(long);
        if (long) {
          expect(bear.timer).toBeGreaterThan(w.p.get('return.bearGiveUp') - 1.5);
          expect(goLine('return.bearGo', w)).toBe('return.bearGoLast');
        } else expect(goLine('return.bearGo', w)).toBe('return.bearGo');
      }
    }
    expect(captionTier('return.bearGoLast')).toBe('warning');
    expect(SUPERSEDES['return.bearGoLast']).toEqual(expect.arrayContaining(['return.bear', 'return.bearAgain']));
    expect(CLAIMS['return.bearGoLast']?.tag).toBe('device');
    expect(CAPTIONS['return.bearGoLast']).not.toMatch(/\(marked\)/);
  });

  it('the go time allows for the turn: a fish that waited facing downstream gets the longer rest', () => {
    const rest = (yaw: number, set: Record<string, number> = {}) => {
      const { w, lay, bear } = oneBear(5, 'wild', { ...set, 'return.resumeBearGrace': 0, 'return.holdFaceUp': 0 });
      swimToWarning(w, bear, lay.homeMouth);
      for (let i = 0; i < 400 && bear.state !== 'rest' && w.status === 'playing'; i++) {
        w.body.yaw = yaw;
        w.step(intent({ hold: true }));
      }
      return bearGoView(w) ? bear.timer : null;
    };
    const up = rest(0)!;
    const down = rest(Math.PI)!;
    if (PRINT) console.log(`go time facing upstream ${up.toFixed(2)} s, facing downstream ${down.toFixed(2)} s`);
    // (Up to return.bearRestMax: a fish waiting far below already has the longest.)
    expect(down).toBeGreaterThan(up + 0.3);
    expect(Math.abs(rest(Math.PI, { 'return.bearGoTurn': 0 })! - up)).toBeLessThan(0.1);
  });
});

describe('2. heat while waiting out a bear (wildgamer9 #4)', () => {
  /** A hot, low-water year in the afternoon, the fish out of reach below the first bear as it warns. */
  function hotWait(seed: number, stress: number) {
    const { w, lay, bear } = oneBear(seed, 'wild');
    (w as { conditions: World['conditions'] }).conditions = { ...w.conditions, flow: 0.7, temperature: 1.25 };
    w.stageTime = 180;
    swimToWarning(w, bear, lay.homeMouth);
    w.body.pos.y = Math.min(w.body.pos.y, w.arena.surfaceY - 0.4);
    (w.stage as { heatStress?: number }).heatStress = stress;
    return { w, lay, bear };
  }

  it('out of its reach in water that kills, the chip and the line send the fish to cooler water (marked), never "hold your place"', () => {
    let hot = 0;
    let found = 0;
    for (let seed = 1; seed <= 16; seed++) {
      for (const y of [-0.4, -1, -1.6]) {
        const { w } = hotWait(seed, 0.6);
        w.body.pos.y = Math.max(w.arena.floor(w.body.pos.x, w.body.pos.z) + 0.4, y);
        if (!riverWaitView(w)) continue;
        const temp = waterAt(w, w.body.pos).temp;
        const deadly = temp >= lethalTemp(w) - w.p.get('return.hotWaitMargin') || (temp >= w.p.get('return.water.stressTemp') && heatStress(w) >= w.p.get('return.hotWaitStress'));
        if (!deadly) continue;
        hot++;
        const h = hotWaitView(w);
        expect(h).not.toBeNull();
        if (!h!.cool) continue;
        found++;
        expect(h!.cool.temp).toBeLessThanOrEqual(temp - w.p.get('return.hotWaitCooler'));
        expect(holdChipId(w)).toBe('return.cue.holdHot');
        expect(bearWay(w)).toBe('hot');
        for (const id of ['return.bear', 'return.bearAgain', 'return.bearLowFat']) expect(bearWayLine(id, 'hot', w.body.pos.x)).toBe('return.bearHot');
        expect(coolMark(w, () => ({ x: 0.5, y: 0.5, behind: false }))?.label).toMatch(/^cool water/);
      }
    }
    if (PRINT) console.log(`hot waits ${hot}, cooler water found ${found}`);
    expect(hot).toBeGreaterThan(10);
    expect(found).toBeGreaterThanOrEqual(hot * 0.9);
  });

  it('in an ordinary year, or switched off, the hold chip says hold your place as before', () => {
    const { w, lay, bear } = oneBear(2, 'wild');
    swimToWarning(w, bear, lay.homeMouth);
    for (let i = 0; i < 20; i++) w.step(intent({ hold: true }));
    if (riverWaitView(w)) {
      expect(hotWaitView(w)).toBeNull();
      expect(holdChipId(w)).toBe('return.cue.hold');
    }
    const off = oneBear(2, 'wild', { 'return.hotWaitReach': 0 }).w;
    expect(hotWaitView(off)).toBeNull();
  });

  it('heat stress shows as a ring beside fat once it builds, red in water that kills', () => {
    const { w } = hotWait(1, 0);
    const st = w.stage as { heatStress?: number };
    st.heatStress = VITALS.heat.showAbove - 0.01;
    expect(heatRing(w, false)).toBeNull();
    st.heatStress = VITALS.heat.showAbove + 0.01;
    const ring = heatRing(w, false)!;
    expect(ring.name).toBe('heat');
    // Hysteresis: once up, it stays until below hideBelow.
    st.heatStress = (VITALS.heat.showAbove + VITALS.heat.hideBelow) / 2;
    expect(heatRing(w, true)).not.toBeNull();
    expect(heatRing(w, false)).toBeNull();
    st.heatStress = VITALS.heat.critical + 0.05;
    expect(heatRing(w, true)!.level).toBe('critical');
  });

  it('every new line is tagged, has its short line, and the doc lines name no mark', () => {
    for (const id of ['return.bearHot.short', 'return.bearHot.doc', 'return.cue.holdHot', 'return.cue.holdHot.doc', 'return.bearGoLast']) {
      expect(CAPTIONS[id], id).toBeTruthy();
      expect(CLAIMS[id]?.tag, id).toBe('device');
    }
    expect(SHORT_CAPTIONS['return.bearHot']).toBe('return.bearHot.short');
    expect(CAPTIONS['return.bearHot.doc']).not.toMatch(/marked|\bmark\b/);
    expect(CAPTIONS['return.cue.holdHot.doc']).not.toMatch(/marked|\bmark\b/);
    expect(CAPTIONS['return.bearHot']).not.toMatch(/hold your place \{key:easeOff\} until it swipes, then/);
  });
});

describe('3. the lake home stream: a fish swimming at its bear is warned in time (wildgamer9 #8)', () => {
  it('read 0.8-1.2 s late and followed from the screen, no fish is taken; before, about half were on Wild', async () => {
    for (const d of BOTH) {
      const t = { before: { taken: 0, n: 0 }, after: { taken: 0, n: 0 } };
      for (const late of [0.8, 1.2]) {
        for (const out of [14, 8]) {
          for (let seed = 1; seed <= 8; seed++) {
            const b = lakeBearScreen(seed, d, true, 0.08, out, late, { 'return.lake.bearNoticeLead': 0 });
            const a = lakeBearScreen(seed, d, true, 0.08, out, late);
            t.before.n++;
            t.after.n++;
            if (b.out === 'taken') t.before.taken++;
            if (a.out === 'taken') t.after.taken++;
          }
          await breathe();
        }
      }
      if (PRINT) console.log(`lake home bear ${d}: ${JSON.stringify(t)}`);
      expect(t.after.taken).toBe(0);
      if (d === 'wild') expect(t.before.taken).toBeGreaterThan(t.before.n / 4);
    }
  }, 300_000);

  it('noticed early, it swipes when it would have: a fish that keeps on swimming past it gets home as before', () => {
    for (const d of BOTH) {
      for (let seed = 1; seed <= 8; seed++) {
        for (const out of [14, 8]) expect(lakeBearScreen(seed, d, true, 0.3, out, 99).out, `${d} ${seed} ${out}`).toBe('home');
      }
    }
  }, 300_000);
});
