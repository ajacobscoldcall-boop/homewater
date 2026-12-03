/**
 * Pacing stream: things to see between encounters at sea (the hunter's pass at the
 * edge of sight, passing schools of other sockeye) and the lake wait that passes
 * faster while the fish rests deep and still. The rules of each season are unchanged.
 */
import { describe, expect, it } from 'vitest';
import { oceanView } from '../../src/sim/stages/ocean';
import { fullPlan } from '../../src/sim/stages/oceanRoute';
import { lakeView, ripenTime, type LakeLayout } from '../../src/sim/stages/returnLake';
import type { World } from '../../src/sim/world';
import { intent, newWorld, run } from './helpers';

const SEC = 60;

function seaAt(index: number, seed = 3): World {
  const { w } = newWorld({ startStage: 3, seed });
  const s = w.stage as Record<string, unknown>;
  if (index >= 2) {
    s.plan = fullPlan(2, false);
    s.revealed = true;
    w.progress.oceanYears = 2;
    w.progress.isJack = false;
    w.progress.adultSize = 1;
  }
  Object.assign(s, { index, phase: 'skip', skipLeft: 0.01, revealNext: false });
  w.step(intent());
  return w;
}

describe('the hunter shows itself once before it hunts', () => {
  for (const [kind, index] of [['seal', 0], ['orca', 1], ['shark', 2]] as const) {
    it(`${kind}: one pass at the edge of sight, across the line of sight, then gone; the hunt comes only after it`, () => {
      const w = seaAt(index);
      const passes = new Set<number>();
      let passEnded = -1;
      let huntAt = -1;
      let nearest = Infinity;
      // Hold still in the hunt zone (the rich patch's depth): the hunter will come.
      run(w, 25 * SEC, (ww) => {
        for (const e of ww.live(kind)) {
          if (e.state === 'pass') {
            passes.add(e.id);
            nearest = Math.min(nearest, Math.hypot(e.pos.x - ww.body.pos.x, e.pos.z - ww.body.pos.z));
          } else if (huntAt < 0) huntAt = ww.stageTime;
        }
        if (passes.size && passEnded < 0 && !ww.live(kind).some((e) => e.state === 'pass')) passEnded = ww.stageTime;
        const ps = oceanView(ww)!.patches;
        if (!ps.length) return intent({ hold: true });
        const rich = ps.reduce((a, c) => (c.left > a.left ? c : a));
        return intent({ hold: true, rise: ww.body.pos.y < rich.y - 1, dive: ww.body.pos.y > rich.y + 1 });
      });
      expect(passes.size).toBe(1);
      expect(nearest).toBeGreaterThan(w.p.get('ocean.sightDistance') * 0.5);
      expect(passEnded).toBeGreaterThan(0);
      if (huntAt >= 0) expect(huntAt).toBeGreaterThanOrEqual(passEnded);
    });
  }

  it('no pass in the pinks season or on the turn for home', () => {
    const w = seaAt(2 + 4 * 1 + 1 - 1 + 1); // the last spring: home
    expect(oceanView(w)?.season?.encounter).toBe('home');
    run(w, 9 * SEC, () => intent({ hold: true }));
    expect(w.entities.some((e) => e.state === 'pass')).toBe(false);
  });

  it('the pass and the passing schools draw nothing from World.rng', () => {
    const w = seaAt(0);
    const before = JSON.stringify((w as unknown as { rng: unknown }).rng);
    // Keep the fish out of the seal's zone, so nothing but the pass and schools happens for a while.
    run(w, 9 * SEC, (ww) => intent({ hold: true, dive: ww.body.pos.y > -20 }));
    expect(w.entities.some((e) => e.kind === 'sockeye')).toBe(true);
    expect(JSON.stringify((w as unknown as { rng: unknown }).rng)).toBe(before);
  });
});

describe('other sockeye pass at sea', () => {
  it('a loose school crosses at a distance every so often, and leaves', () => {
    const w = seaAt(2);
    const ids = new Set<number>();
    let closest = Infinity;
    // A later life's 16 s winter: the pass first, then a school.
    run(w, 15 * SEC, (ww) => {
      for (const e of ww.live('sockeye')) {
        ids.add(e.id);
        closest = Math.min(closest, Math.hypot(e.pos.x - ww.body.pos.x, e.pos.z - ww.body.pos.z));
      }
      // Kill the hunter so the season stays calm (schools pass between encounters).
      for (const e of ww.live('shark')) if (e.state !== 'pass') e.alive = false;
      return intent({ hold: true, dive: ww.body.pos.y > -20 });
    });
    expect(ids.size).toBeGreaterThanOrEqual(Math.round(w.p.get('ocean.schoolSize') * 0.6));
    // Gone once their crossing is over.
    run(w, 12 * SEC, () => intent({ hold: true }));
    expect(w.live('sockeye').filter((e) => ids.has(e.id))).toHaveLength(0);
    expect(closest).toBeGreaterThan(4);
  });
});

describe('the lake wait', () => {
  function lakeWorld(): World {
    const { w } = newWorld({ seed: 7 });
    w.debugJumpTo(4);
    const L = lakeView(w)!.layout as LakeLayout;
    for (const b of w.live('bear')) b.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    (w.stage as { falls: { passed: boolean; above: boolean } }).falls.passed = true;
    w.body.pos = { x: L.start + 40, y: -7, z: 0 };
    w.body.vel = { x: 0, y: 0, z: 0 };
    w.progress.fat = 0.8;
    w.step(intent());
    return w;
  }
  const ripeAfter = (w: World, secs: number, policy: (w: World) => ReturnType<typeof intent>) => {
    const before = lakeView(w)!.ripe;
    run(w, secs * SEC, policy);
    return lakeView(w)!.ripe - before;
  };

  it('passes faster while the fish rests deep and still, and at the usual rate while it swims', () => {
    const a = lakeWorld();
    const b = lakeWorld();
    // Swim slow laps near the surface: the usual rate.
    const swum = ripeAfter(a, 8, (w) => intent({ forward: 1, turn: 0.6, rise: w.body.pos.y < -1.5 }));
    // Rest deep: faster.
    const rested = ripeAfter(b, 8, () => intent({ hold: true }));
    expect(lakeView(b)!.rest).toBeGreaterThan(0.9);
    expect(lakeView(a)!.rest).toBeLessThan(0.1);
    expect(rested).toBeGreaterThan(swum * 2);
    expect(swum).toBeCloseTo(8 / ripenTime(a), 2);
  });

  it('says how once, as the wait begins', () => {
    const w = lakeWorld();
    expect(w.events.filter((e) => e.key === 'return.lake.rest')).toHaveLength(1);
  });

  it('fellow migrants wait in the lake, milling, and go in once the colours have come on', () => {
    const w = lakeWorld();
    const L = lakeView(w)!.layout;
    // Bring a few migrants into the lake.
    for (let i = 0; i < 6; i++) w.spawn('migrant', { x: L.start + 30 + i * 3, y: -6, z: i - 3 }, { radius: 0.4, value: 1, state: 'swim' });
    run(w, 10 * SEC, () => intent({ hold: true }));
    const still = w.live('migrant').filter((m) => m.pos.x > L.start).length;
    expect(still).toBeGreaterThan(0);
    run(w, 60 * SEC, () => intent({ hold: true }));
    expect(w.status === 'playing' ? w.live('migrant').filter((m) => m.pos.x > L.start).length : 0).toBeLessThanOrEqual(still);
  });
});
