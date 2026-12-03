/**
 * "Running dry" (src/sim/challenges/dryRun.ts): the level's cycles, riffles closing and staying winnable,
 * stranding and the flop, the intake's pull and screen, the win, and that a challenge World stays outside
 * the life (no stage after it, no siblings). Also the best results kept in localStorage (challengeStore.ts).
 */
import { describe, expect, it } from 'vitest';
import { better, clock, parseBests, type ChallengeResult } from '../../src/app/challengeStore';
import { challengeSetup } from '../../src/sim/challenges';
import { DRY_GRAVEL, DRY_HALF, DRY_REACHES, dryFloor, dryLevelAt, dryView, INTAKE_X0, INTAKE_X1, intakePull, levelAt, type DryState } from '../../src/sim/challenges/dryRun';
import type { Difficulty } from '../../src/sim/params';
import { World } from '../../src/sim/world';
import { DryBot, DRY_SKILLS } from '../../scripts/balance/dryBot';
import { intent, params, run } from './helpers';

const dryWorld = (d: Difficulty = 'fieldGuide', seed = 7) => new World(params(d), challengeSetup('dryRun', d, seed));
const state = (w: World) => (w.stage as unknown as { dry: DryState }).dry;
const NEED = 0.6;

/** Stage time at the middle of the first cycle's phase. */
function phaseTime(w: World, phase: string, cycle = 0): number {
  for (let t = 0; t < 600; t += 0.1) {
    const L = levelAt(w, state(w), t);
    if (L.phase === phase && L.cycle === cycle && L.phaseT > 0.5) return t;
  }
  throw new Error(`no ${phase}`);
}

describe('Running dry: the water', () => {
  it('starts full and calm, warns before each draw, falls, holds and comes back a little lower each time', () => {
    for (const d of ['fieldGuide', 'wild'] as Difficulty[]) {
      const w = dryWorld(d);
      const s = state(w);
      expect(dryView(w)!.level).toBe(0);
      const lows: number[] = [];
      const bases: number[] = [];
      let last = 'calm';
      for (let t = 0; t < 400; t += 0.05) {
        const L = levelAt(w, s, t);
        if (L.phase !== last) {
          // Every draw is warned: the phase after calm is always the warning.
          if (last === 'calm') expect(L.phase).toBe('warn');
          if (L.phase === 'recover') lows.push(L.level);
          if (last === 'recover') bases.push(L.level);
          last = L.phase;
        }
      }
      expect(lows.length).toBeGreaterThan(4);
      for (let i = 1; i < bases.length; i++) expect(bases[i]!).toBeLessThanOrEqual(bases[i - 1]! + 1e-9);
      expect(bases[0]!).toBeLessThan(0);
      expect(Math.min(...bases)).toBeGreaterThanOrEqual(-w.p.get('dry.trendMax') - 1e-9);
    }
  });

  it('closes every riffle at the bottom of a draw and keeps every riffle open between draws, however dry the creek gets', () => {
    for (const d of ['fieldGuide', 'wild'] as Difficulty[]) {
      const w = dryWorld(d);
      const p = w.p;
      const lowest = -p.get('dry.trendMax');
      for (const r of DRY_REACHES.filter((q) => q.kind === 'riffle')) {
        // Open at full water and at the driest base level (the challenge can always be won)...
        expect(r.depth, `riffle at ${r.x0}`).toBeGreaterThan(NEED);
        expect(r.depth + lowest, `riffle at ${r.x0}, dry base`).toBeGreaterThan(NEED);
        // ...and closed when the pumps draw a typical draw (Field guide's gentlest may leave the first riffle just open).
        expect(r.depth - p.get('dry.drawDepth'), `riffle at ${r.x0}, drawn`).toBeLessThan(NEED + 0.02);
      }
      // Pools stay deep at the lowest level.
      for (const r of DRY_REACHES.filter((q) => q.kind === 'pool')) expect(r.depth + lowest - p.get('dry.drawDepth') * (1 + p.get('dry.jitter'))).toBeGreaterThan(1);
    }
  });

  it('moves the arena surface with the level, so the shallows rule closes a riffle', () => {
    const w = dryWorld();
    const r = DRY_REACHES.find((q) => q.kind === 'riffle')!;
    w.stageTime = phaseTime(w, 'hold') - w.dt;
    w.body.pos = { x: r.x0 - 4, y: -1.5, z: r.zt };
    w.body.yaw = 0;
    w.step(intent());
    expect(w.arena.surfaceY).toBeCloseTo(dryView(w)!.level, 6);
    expect(w.arena.surfaceY).toBeLessThan(-0.3);
    run(w, 60 * 6, () => intent({ forward: 1 }));
    // Held back below the riffle's crest: it can't swim up onto stones with too little water over them.
    expect(w.body.pos.x).toBeLessThan((r.x0 + r.x1) / 2);
    expect(dryView(w)!.stranded).toBe(false);
  });
});

describe('Running dry: stranded', () => {
  /** A fish on a riffle's shoulder when the level falls under it. */
  function strand(d: Difficulty = 'fieldGuide') {
    const w = dryWorld(d);
    const r = DRY_REACHES.find((q) => q.kind === 'riffle')!;
    w.stageTime = phaseTime(w, 'hold');
    const z = r.zt > 0 ? -DRY_HALF + 1 : DRY_HALF - 1;
    w.body.pos = { x: (r.x0 + r.x1) / 2, y: -0.3, z };
    w.step(intent());
    return w;
  }

  it('strands a fish left in water shallower than its body, and kills it if it stays', () => {
    const w = strand();
    expect(dryView(w)!.stranded).toBe(true);
    expect(dryView(w)!.strands).toBe(1);
    run(w, 60 * (w.p.get('dry.strandTime') + 2), () => intent());
    expect(w.status).toBe('dead');
    expect(w.deathCause).toBe('stranded');
  });

  it('flops toward deeper water with a burst and gets free', () => {
    const w = strand();
    let free = false;
    for (let i = 0; i < 60 * 8 && w.status === 'playing'; i++) {
      w.step(intent({ burst: i % 20 === 0, burstPressed: i % 20 === 0 }));
      if (!dryView(w)!.stranded) {
        free = true;
        break;
      }
    }
    expect(free).toBe(true);
    expect(w.status).toBe('playing');
  });

  it('lasts longer on Field guide than on Wild', () => {
    expect(params('fieldGuide').get('dry.strandTime')).toBeGreaterThan(params('wild').get('dry.strandTime'));
  });
});

describe('Running dry: the intake', () => {
  it('pulls toward its screen only while pumping', () => {
    const w = dryWorld();
    const at = { x: (INTAKE_X0 + INTAKE_X1) / 2, y: -1.5, z: DRY_HALF - 3 };
    expect(intakePull(w, at, 0)).toEqual({ x: 0, y: 0, z: 0 });
    const pull = intakePull(w, at, 1);
    expect(pull.z).toBeGreaterThan(0.3);
    // Out of reach, nothing.
    expect(intakePull(w, { x: INTAKE_X0 - 30, y: -1, z: 0 }, 1).z).toBe(0);
  });

  it('kills a fish pinned against the screen with no strength left', () => {
    const w = dryWorld();
    // From the start of a hold, with no strength left: pinned for dry.pinTime while the pumps still draw.
    w.stageTime = phaseTime(w, 'hold') - w.p.get('dry.holdTime') * 0.45;
    w.body.energy = 0;
    let dead = false;
    for (let i = 0; i < 60 * 30 && w.status === 'playing'; i++) {
      w.body.pos = { x: (INTAKE_X0 + INTAKE_X1) / 2, y: -1.6, z: DRY_HALF - 0.5 };
      w.step(intent());
      if ((w.status as string) === 'dead') dead = true;
    }
    expect(dead).toBe(true);
    expect(w.deathCause).toBe('intake');
  });

  it('marks the screen as a threat while warning or pumping', () => {
    const w = dryWorld();
    const e = w.live('intake')[0]!;
    w.stageTime = phaseTime(w, 'hold') - w.dt;
    w.step(intent());
    expect(e.state).toBe('pump');
  });
});

describe('Running dry: the run', () => {
  it('has a sump at the intake and gravel at the top, deep enough at the lowest level', () => {
    expect(dryFloor((INTAKE_X0 + INTAKE_X1) / 2, DRY_HALF - 0.4)).toBeLessThan(-2);
    expect(dryFloor(DRY_GRAVEL + 2, 0)).toBeLessThan(-1.2);
  });

  it('is won at the gravel, and a challenge World has no next stage and no siblings', () => {
    const w = dryWorld();
    expect(w.challenge).toBe('dryRun');
    expect(w.siblingsLeft).toBe(0);
    w.body.pos = { x: DRY_GRAVEL - 0.5, y: -1, z: 0 };
    run(w, 60, () => intent({ forward: 1 }));
    expect(w.status).toBe('stageComplete');
    expect(w.advance()).toBe(false);
    expect(w.canContinueWithSibling()).toBe(false);
  });

  it('a skilled bot that waits in pools during draws gets up the creek on Field guide', () => {
    let wins = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const w = dryWorld('fieldGuide', seed);
      const bot = new DryBot(DRY_SKILLS.skilled, seed);
      while (w.status === 'playing' && w.stageTime < 600) w.step(bot.act(w));
      if (w.status === 'stageComplete') wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(5);
  }, 60_000);

  it('plans: the level ahead is the level the sim reaches', () => {
    const w = dryWorld('wild', 3);
    const t = 47.3;
    const ahead = dryLevelAt(w, t)!;
    w.stageTime = t - w.dt;
    w.step(intent());
    expect(dryView(w)!.level).toBeCloseTo(ahead, 6);
  });
});

describe('challenge bests (localStorage)', () => {
  const r = (o: Partial<ChallengeResult>): ChallengeResult => ({ won: true, time: 200, closeCalls: 0, strands: 0, fat: 0.5, energy: 1, progress: 1, ...o });
  it('a win beats a loss, a faster win a slower one, a loss that got farther one that did not', () => {
    expect(better(r({}), undefined)).toBe(true);
    expect(better(r({ won: false, progress: 0.9 }), r({}))).toBe(false);
    expect(better(r({ time: 150 }), r({ time: 200 }))).toBe(true);
    expect(better(r({ time: 250 }), r({ time: 200 }))).toBe(false);
    expect(better(r({ won: false, progress: 0.6 }), r({ won: false, progress: 0.4 }))).toBe(true);
  });
  it('drops anything malformed', () => {
    expect(parseBests(null)).toEqual({});
    expect(parseBests('not json')).toEqual({});
    expect(parseBests(JSON.stringify({ dryRun: { wild: { won: 'yes' } }, other: {} }))).toEqual({});
    const ok = r({});
    expect(parseBests(JSON.stringify({ dryRun: { wild: ok } }))).toEqual({ dryRun: { wild: ok } });
  });
  it('formats times', () => {
    expect(clock(185.4)).toBe('3:05');
  });
});
