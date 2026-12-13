import { describe, expect, it } from 'vitest';
import type { World } from '../../src/sim/world';
import { fallsView } from '../../src/sim/stages/falls';
import { forkWay, returnLayout } from '../../src/sim/stages/return';
import { FALLS_LABELS, fallsMark } from '../../src/ui/fallsWay';
import { eggWayCalm } from '../../src/ui/eggWay';
import { StuckWatch, stuckTurnSide } from '../../src/ui/wayCues';
import { fallsWayPoint } from '../../src/ui/fallsWay';
import { guideSteps } from '../../src/ui/tutorial';
import captionsFile from '../../src/data/captions.json';
import { newWorld } from './helpers';

/**
 * The merge of the phone, first-timer and Wild fixes of 13 Dec (docs/aiplay/fixes-wild4.md, "Merged with the phone and
 * first-timer fixes"): one mark per place where the three sets met.
 */

const CAPTIONS = captionsFile.captions as Record<string, string>;
type Rs = { homeMouth: number; homeSide: 1 | -1; falls: { passed: boolean } };
const rs = (w: World) => w.stage as unknown as Rs;

function quietReturn(seed: number): World {
  const { w } = newWorld({ startStage: 4, seed, difficulty: 'wild' });
  for (const b of w.live('bear')) b.alive = false;
  for (const l of w.live('lure')) l.alive = false;
  for (const m of w.live('migrant')) m.alive = false;
  return w;
}

const onScreen = () => ({ x: 0.5, y: 0.45, behind: false });
const behind = () => ({ x: 0.5, y: 0.6, behind: true });

describe('the plunge pool: one falls mark', () => {
  it('at the foot facing the falls "leap here"; facing away "falls · leap" pointing back; never two', () => {
    const w = quietReturn(5);
    const f = fallsView(w)!;
    w.body.pos = { x: f.poolStart + 1, y: -1.5, z: f.notchZ };
    w.body.vel = { x: 0, y: 0, z: 0 };
    expect(fallsMark(w, onScreen)?.label).toBe(FALLS_LABELS.leap);
    const away = fallsMark(w, behind);
    expect(away?.label).toBe(FALLS_LABELS.unseen);
    expect(away?.off).toBe(true);
  });

  it('none while a river bear warns (the Wild rule), for the phone label too', () => {
    const { w } = newWorld({ startStage: 4, seed: 5, difficulty: 'wild' });
    const f = fallsView(w)!;
    w.body.pos = { x: f.poolStart + 1, y: -1.5, z: f.notchZ };
    const bear = w.live('bear').sort((a, b) => Math.abs(a.pos.x - f.face) - Math.abs(b.pos.x - f.face))[0]!;
    bear.state = 'warn';
    bear.pos.x = f.face;
    expect(fallsMark(w, behind)).toBeNull();
    expect(fallsMark(w, onScreen)).toBeNull();
  });

  it('the upstream mark stays out of the pool, stuck or not', () => {
    const w = quietReturn(5);
    const f = fallsView(w)!;
    w.body.pos = { x: f.poolStart + 2, y: -1.5, z: f.notchZ };
    const watch = new StuckWatch();
    watch.stuck = true;
    expect(watch.point(w)).toBeNull();
    expect(fallsMark(w, onScreen)).not.toBeNull();
  });
});

describe('the fork: "upstream" never beside the HOME or back-out mark', () => {
  it('stuck by the fork with a clear scent: the fork\'s mark only', () => {
    const w = quietReturn(7);
    const lay = returnLayout(w)!;
    rs(w).falls.passed = true;
    w.progress.imprint = 1;
    w.fish.z.homing = 1.5;
    const s = rs(w);
    w.body.pos = { x: lay.fork - 3, y: -1.5, z: s.homeMouth - s.homeSide * 2 };
    expect(forkWay(w)).not.toBeNull();
    const watch = new StuckWatch();
    watch.stuck = true;
    expect(watch.point(w)).toBeNull();
    // Further down the river, below where the fork's marks start, "upstream" shows again.
    w.body.pos = { x: lay.fork - 40, y: -1.5, z: s.homeMouth };
    expect(forkWay(w)).toBeNull();
    expect(watch.point(w)?.label).toBe('upstream');
  });
});

describe('the sculpin: one chip, one stone mark', () => {
  it('the phone\'s stone chips are gone; the Wild set\'s are covered by the guide\'s sculpin step', () => {
    expect(CAPTIONS['egg.cue.stoneSafe']).toBeUndefined();
    expect(CAPTIONS['egg.cue.stoneOpen']).toBeUndefined();
    expect(CAPTIONS['egg.cue.pocketOut']).toMatch(/crawl out/);
    expect(eggWayCalm('egg.cue.hidden')).toBe(true);
    expect(eggWayCalm('egg.cue.open')).toBe(false);
    const steps = guideSteps('egg', null);
    const sculpin = steps.find((s) => s.covers?.includes('egg.sculpin'))!;
    expect(sculpin.covers).toEqual(expect.arrayContaining(['egg.cue.hidden', 'egg.cue.open', 'egg.cue.freeze']));
    const pocket = steps.find((s) => s.covers?.includes('egg.pocket'))!;
    expect(pocket.covers).toContain('egg.cue.pocketOut');
  });
});

describe('review 13 with the Wild marks: the stuck chip turns toward the way-on mark that shows', () => {
  /** The side a mark at (x, z) lies on as the fish faces (+1 right: steerRight raises the yaw). */
  const sideOf = (w: World, x: number, z: number) => {
    const b = w.body;
    const d = Math.atan2(z - b.pos.z, x - b.pos.x) - b.yaw;
    return Math.sin(d) >= 0 ? 1 : -1;
  };

  it('up the wrong branch, nosed into its dead end: toward the "back out" mark', () => {
    const w = quietReturn(7);
    const lay = returnLayout(w)!;
    rs(w).falls.passed = true;
    w.progress.imprint = 1;
    w.fish.z.homing = 1.5;
    const s = rs(w);
    for (const yaw of [0.4, -0.4, 2.6, -2.6]) {
      w.body.pos = { x: lay.fork + 6, y: -1.5, z: s.homeMouth - s.homeSide * 3 };
      w.body.yaw = yaw;
      const at = forkWay(w)!;
      expect(at.back).toBe(true);
      expect(stuckTurnSide(w)).toBe(sideOf(w, at.at.x, at.at.z));
    }
  });

  it('below the fork on the wrong side: toward the HOME mark round the divider', () => {
    const w = quietReturn(7);
    const lay = returnLayout(w)!;
    rs(w).falls.passed = true;
    w.progress.imprint = 1;
    w.fish.z.homing = 1.5;
    const s = rs(w);
    for (const yaw of [0.5, -0.5, 1.2, -1.2]) {
      w.body.pos = { x: lay.fork - 4, y: -1.5, z: s.homeMouth - s.homeSide * 2.5 };
      w.body.yaw = yaw;
      const at = forkWay(w)!;
      expect(at.back).toBe(false);
      expect(stuckTurnSide(w)).toBe(sideOf(w, at.at.x, at.at.z));
    }
  });

  it('in the plunge pool: toward the falls\' mark', () => {
    const w = quietReturn(5);
    const f = fallsView(w)!;
    for (const [x, yaw] of [[f.face - 1.5, Math.PI - 0.4], [f.face - 1.5, -Math.PI + 0.4], [f.poolStart + 1, 2.2], [f.poolStart + 1, -2.2]] as const) {
      w.body.pos = { x, y: -1.5, z: f.notchZ + 1 };
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.yaw = yaw;
      const u = fallsWayPoint(w)!;
      expect(stuckTurnSide(w)).toBe(sideOf(w, u.at.x, u.at.z));
    }
  });
});
