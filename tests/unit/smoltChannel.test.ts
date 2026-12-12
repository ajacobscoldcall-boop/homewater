/**
 * The smolt run's choice of channel (src/sim/stages/smoltChannels.ts): the split's geometry against the sim's rules
 * (the shallows rule makes land a wall), the switch that restores the straight river, and the life map drawing the
 * way taken. The play itself is tested literally in tests/unit/instructions/smolt.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { channelBulge, channelGeometry, islandAt, islandWidth, sideCentre, SMOLT_HALF_WIDTH, waterAt } from '../../src/sim/stages/smoltChannels';
import { smoltView } from '../../src/sim/stages/smolt';
import { layoutLifeMap, RIVER_DOWN, SIDE_BRANCH, type MapInput } from '../../src/ui/lifeMap';
import { intent, newWorld, params } from './helpers';

const SMOLT = 2;

describe('the split round the island', () => {
  const p = params();
  const g = channelGeometry(p)!;

  it('lies in the river, after the outlet and before the mouth, and the arena reaches the side channel', () => {
    expect(g.x0).toBeGreaterThan(p.get('smolt.outletEnd'));
    expect(g.x1).toBeLessThan(p.get('smolt.mouthStart') - 15);
    const { w } = newWorld({ startStage: SMOLT });
    expect(w.arena.max.z).toBeGreaterThan(sideCentre(g, (g.x0 + g.x1) / 2) + g.hw);
    expect(w.arena.min.z).toBe(-SMOLT_HALF_WIDTH);
  });

  it('the side channel leaves and rejoins the river without a notch in the bank, and the island is never a thin spit', () => {
    // At its ends the side channel lies inside the main channel's water.
    expect(sideCentre(g, g.x0) + g.hw).toBeLessThanOrEqual(SMOLT_HALF_WIDTH + 1e-9);
    expect(channelBulge(g, g.x0)).toBe(0);
    expect(channelBulge(g, g.x1)).toBe(0);
    const { w } = newWorld({ startStage: SMOLT });
    const water = (x: number, z: number) => w.arena.floor(x, z) < -0.5;
    for (let x = g.x0; x <= g.x1; x += 0.5) {
      // Wherever there is land between the channels, it is at least the nose's width.
      const width = islandWidth(g, x);
      if (islandAt(g, x)) {
        expect(width).toBeGreaterThanOrEqual(g.nose);
        expect(water(x, SMOLT_HALF_WIDTH + 0.2)).toBe(false);
      } else for (let z = SMOLT_HALF_WIDTH; z < sideCentre(g, x); z += 0.1) expect(water(x, z), `x ${x} z ${z.toFixed(1)}`).toBe(true);
      // The side channel's middle is water, and so is the main channel's.
      expect(water(x, sideCentre(g, x))).toBe(true);
      expect(water(x, 0)).toBe(true);
    }
    // Beyond the side channel, and the right bank outside the split, is land.
    const mid = (g.x0 + g.x1) / 2;
    expect(water(mid, sideCentre(g, mid) + g.hw + 0.3)).toBe(false);
    expect(water(g.x0 - 5, SMOLT_HALF_WIDTH + 0.5)).toBe(false);
  });

  it('the side channel runs slow along its course; the main channel runs faster through the split', () => {
    const { w } = newWorld({ startStage: SMOLT });
    const mid = (g.x0 + g.x1) / 2;
    const side = w.arena.current({ x: mid, y: -1, z: sideCentre(g, mid) });
    const main = w.arena.current({ x: mid, y: -2, z: 0 });
    const before = w.arena.current({ x: g.x0 - 10, y: -2, z: 0 });
    expect(Math.hypot(side.x, side.z)).toBeLessThanOrEqual(p.get('smolt.channel.sideCurrent') + 1e-9);
    expect(main.x).toBeCloseTo(before.x * p.get('smolt.channel.mainCurrent'), 5);
    expect(waterAt(g, mid, sideCentre(g, mid))).toBe('side');
    expect(waterAt(g, mid, 0)).toBe('main');
  });

  it('a fish swimming into the island or the far bank slides along it (the shallows rule), never onto land', () => {
    const { w } = newWorld({ startStage: SMOLT });
    for (const t of w.live('trout')) t.alive = false;
    const s = w.stage as unknown as { birdTimer: number; mergTimer: number; sealTimer: number };
    const mid = (g.x0 + g.x1) / 2;
    for (const [z, yaw] of [
      [5, Math.PI / 2],
      [sideCentre(g, mid), Math.PI / 2],
      [sideCentre(g, mid), -Math.PI / 2],
    ] as const) {
      w.body.pos = { x: mid - 10, y: -1, z };
      w.body.yaw = yaw;
      for (let i = 0; i < 180; i++) {
        s.birdTimer = s.mergTimer = s.sealTimer = 1e9;
        w.step(intent({ forward: 1 }));
        expect(w.arena.floor(w.body.pos.x, w.body.pos.z)).toBeLessThan(-0.3);
      }
    }
  });

  it('smolt.channelChoice.enabled 0: the straight river, no side channel char, no channel in the view', () => {
    const on = newWorld({ startStage: SMOLT }).w;
    const off = newWorld({ startStage: SMOLT, set: { 'smolt.channelChoice.enabled': 0 } }).w;
    expect(off.arena.max.z).toBe(SMOLT_HALF_WIDTH);
    expect(smoltView(off)!.channel).toBeNull();
    expect(off.live('trout').length).toBe(on.live('trout').length - p.get('smolt.channel.sideChars'));
    expect(off.live('cover').length).toBeGreaterThan(on.live('cover').length);
    expect(channelGeometry(off.p)).toBeNull();
  });
});

describe('the life map draws the way taken', () => {
  const base: MapInput = { habitat: 'creek', sex: 'F', isJack: null, oceanYears: null, lakeYears: 1, stage: 'ocean', state: 'playing', deaths: [] };

  it('unknown (a record, or before the split): the river as before, no branch', () => {
    const m = layoutLifeMap(base);
    expect(m.branch).toBeNull();
    const [a, b] = m.spans.smolt;
    expect(m.route.slice(a, b + 1).some((p) => p.x === SIDE_BRANCH[2]!.x && p.y === SIDE_BRANCH[2]!.y)).toBe(false);
  });

  it('the side channel: the route goes round by the branch; the main channel: by the river, the branch drawn beside it', () => {
    const side = layoutLifeMap({ ...base, channel: 'side' });
    const [a, b] = side.spans.smolt;
    const smoltRoute = side.route.slice(a, b + 1);
    expect(side.branch).toEqual(SIDE_BRANCH);
    expect(smoltRoute.some((p) => p.x === SIDE_BRANCH[2]!.x && p.y === SIDE_BRANCH[2]!.y)).toBe(true);
    expect(smoltRoute.some((p) => p.x === RIVER_DOWN[7]!.x && p.y === RIVER_DOWN[7]!.y)).toBe(false);
    const main = layoutLifeMap({ ...base, channel: 'main' });
    expect(main.branch).toEqual(SIDE_BRANCH);
    const [c, d] = main.spans.smolt;
    expect(main.route.slice(c, d + 1).some((p) => p.x === RIVER_DOWN[7]!.x && p.y === RIVER_DOWN[7]!.y)).toBe(true);
    // Past the smolt run the way taken is an event (shown on the recap's map).
    expect(side.marks.some((k) => k.kind === 'event' && k.label === 'By the side channel')).toBe(true);
    expect(main.marks.some((k) => k.kind === 'event' && k.label === 'By the fast channel')).toBe(true);
  });
});
