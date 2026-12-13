import { describe, expect, it } from 'vitest';
import { bankChipId, bankTurnSide, downstreamMark, SmoltWayWatch } from '../../src/ui/riverWay';
import { StuckWatch, wayOnEdgeCue } from '../../src/ui/wayCues';
import { returnLayout } from '../../src/sim/stages/return';
import { HAZARD_NAMES, NAMES, offerOffspring, suggestName } from '../../src/sim/lineage';
import { Rng } from '../../src/sim/rng';
import { caption } from '../../src/ui/text';
import { FISH_FRAME } from '../../src/ui/hudConfig';
import { breathe, newWorld } from './helpers';
import { Player } from './player';

/**
 * Review 13 (docs/review13.md): the fourth round's first-timer and phone fixes where they meet. The bank chip and the
 * way-on mark beside it named opposite keys; offspring could still be named for a hazard; "the way marked" in the
 * estuary had nothing to show in Documentary view.
 */

const SCREEN = 0.8;

describe('1. against a bank, the chip and the way-on mark name the same key', () => {
  it('the smolt run: nosed into either bank at any angle, the chip names the turn toward the sea, and following it frees the fish on its way', async () => {
    let tried = 0;
    let onWay = 0;
    for (const off of [0.4, 1.3, 1.8, 2.3, 2.7]) {
      for (const seed of [1, 2]) {
        for (const side of [1, -1] as const) {
          const { w } = newWorld({ startStage: 2, seed, set: { 'smolt.channelChoice.enabled': 0 } });
          for (const e of w.entities) if (e.kind !== 'smolt') e.alive = e.kind === 'cover' || e.kind === 'weed';
          for (const s of w.live('smolt')) s.alive = false;
          (w.stage as { birdTimer: number }).birdTimer = 1e9;
          // Pressed into the right (or left) bank; past a right angle it faces a little back up the river.
          w.body.pos = { x: 60, y: -1.2, z: side * (w.arena.max.z - 0.8) };
          w.body.yaw = side * off;
          const watch = new SmoltWayWatch();
          const p = new Player(w).hold('forward');
          let way = watch.step(w, 0);
          p.until(() => (way = watch.step(w, 1 / 60)).bank, 4);
          if (!way.bank) continue;
          tried++;
          // The downstream mark lies at +x: from this heading, the turn toward it is the turn toward yaw 0.
          const towardMark = -Math.sign(w.body.yaw) as 1 | -1;
          expect(way.downstream, `off ${off} seed ${seed} side ${side}`).not.toBeNull();
          expect(way.bankSide, `off ${off} seed ${seed} side ${side}`).toBe(towardMark);
          // Before the fix, from past a right angle the chip said the turn back up the river.
          expect(caption(bankChipId(way.bankSide, false))).toMatch(towardMark > 0 ? /turn right/ : /turn left/);
          // A person reads it, then turns that way until heading down the river, and swims on.
          p.for(SCREEN);
          const x0 = w.body.pos.x;
          p.hold('forward', way.bankSide > 0 ? 'right' : 'left').until(() => Math.cos(w.body.yaw) > 0.8, 4);
          p.hold('forward').for(2);
          if (w.body.pos.x > x0 + 3) onWay++;
        }
      }
      await breathe();
    }
    expect(tried).toBeGreaterThan(15);
    expect(onWay).toBe(tried);
  });

  it('the return: stuck in the home river facing a little downstream, the chip names the turn upstream, where its mark points', () => {
    let stuck = 0;
    for (const back of [0.1, 0.2, 0.3, 0.45]) {
      const { w } = newWorld({ startStage: 4, seed: 4 });
      const lay = returnLayout(w)!;
      for (const b of w.live('bear')) b.alive = false;
      for (const l of w.live('lure')) l.alive = false;
      for (const m of w.live('migrant')) m.alive = false;
      // Nose into the right-hand (+z) bank, a little past square, back down the river.
      w.body.pos = { x: 104, y: -1.2, z: lay.homeMouth + lay.riverHalf - 0.9 };
      w.body.yaw = Math.PI / 2 + back;
      // Upstream (+x) from a heading past +z is a turn to the left (lower yaw), wherever the open water lies.
      expect(bankTurnSide(w, true), `back ${back}`).toBe(-1);
      const watch = new StuckWatch();
      const p = new Player(w).hold('forward');
      p.until(() => (watch.step(w, 1 / 60, true), watch.stuck), 6);
      if (!watch.stuck) continue;
      stuck++;
      expect(watch.point(w)?.label).toBe('upstream');
      expect(watch.side, `back ${back}`).toBe(Math.cos(w.body.yaw + 1) >= Math.cos(w.body.yaw - 1) ? 1 : -1);
      expect(caption(bankChipId(watch.side, true))).toMatch(watch.side > 0 ? /turn right/ : /turn left/);
    }
    expect(stuck).toBeGreaterThan(0);
  });

  it('where no way-on mark shows, the side with open water still decides (a head-on bank, no mark: +x on a tie)', () => {
    const { w } = newWorld({ startStage: 2, seed: 3 });
    w.body.pos = { x: 60, y: -1.2, z: w.arena.max.z - 0.8 };
    w.body.yaw = Math.PI / 2;
    expect(bankTurnSide(w)).toBe(-1);
    expect(bankTurnSide(w, true)).toBe(-1);
  });
});

describe('2. offspring are not named for a hazard', () => {
  it('suggestName never gives Silt, Drift, Rush or Eddy, though they stay in the list a player may type from', () => {
    expect(NAMES).toContain('Silt');
    const rng = new Rng(7);
    for (let i = 0; i < 2000; i++) expect(HAZARD_NAMES.has(suggestName(rng, []))).toBe(false);
    // Every other name used: the numbered fallback leaves them out too.
    const used = NAMES.filter((n) => !HAZARD_NAMES.has(n));
    for (let i = 0; i < 200; i++) expect(HAZARD_NAMES.has(suggestName(rng, used).split(' ')[0]!)).toBe(false);
  });

  it('the young offered at the end of a life (whose name the naming screen keeps) are never so named', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { w, lineage } = newWorld({ seed }) as unknown as { w: { p: Parameters<typeof offerOffspring>[0] }; lineage: Parameters<typeof offerOffspring>[1] };
      const kids = offerOffspring(w.p, lineage, lineage.current);
      for (const k of kids) expect(HAZARD_NAMES.has(k.name), `seed ${seed}: ${k.name}`).toBe(false);
    }
  });
});

describe('3. Documentary view: the estuary\'s way out to sea has an edge light', () => {
  it('ready in the estuary, the way-on point gives an edge light while it is off screen, none on screen', () => {
    const { w } = newWorld({ startStage: 2, seed: 2 });
    w.body.pos = { x: w.p.get('smolt.estuaryStart') + 20, y: -1, z: 0 };
    const at = downstreamMark(w, true).marker;
    expect(wayOnEdgeCue(at, () => ({ x: 1.4, y: 0.5, behind: false }))).not.toBeNull();
    expect(wayOnEdgeCue(at, () => ({ x: 0.6, y: 0.5, behind: false }))).toBeNull();
    expect(wayOnEdgeCue(null, () => ({ x: 1.4, y: 0.5, behind: false }))).toBeNull();
  });
});

describe('4. the phone framing search runs only when something it reads has changed', () => {
  it('has its own least gap, and steps of a size that makes half a step a real move on screen', () => {
    expect(FISH_FRAME.every).toBeGreaterThan(0);
    expect(FISH_FRAME.every).toBeLessThan(250);
    expect(FISH_FRAME.step / 2).toBeGreaterThanOrEqual(2);
  });
});
