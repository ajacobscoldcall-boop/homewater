/**
 * Crowded gillnets on the return (docs/aiplay/fixes-nets-crowded.md): a screen-only playtest of the Wild stray adult
 * lost four of six fish to the nets in "more nets" years (a big run, a changing river's set nets). Each cause and its
 * fix, and the proof: a literal player who sees only the screen (tests/unit/netsScreen.ts: the real play camera and
 * the real gap pointer, 0.8 s to notice a ring that jumps) follows the GAP ring through the lines.
 */
import { describe, expect, it } from 'vitest';
import { fishWay, glancesOff, netAhead, netLineUp, netLineXs } from '../../src/sim/stages/return';
import { CameraRig, type CameraProbe } from '../../src/render/cameraRig';
import { CAMERA } from '../../src/render/cameraConfig';
import { NetGapPointer, routeToGap, type NetLines } from '../../src/ui/markerLayout';
import { NET_GAP } from '../../src/ui/hudConfig';
import { returnMarkers } from '../../src/ui/vitals';
import { netLines } from '../../src/app/screens/play';
import type { Difficulty } from '../../src/sim/params';
import { breathe, newWorld, params } from './helpers';
import { Player, SEC } from './player';
import { OLD_RULES, screenRun, yearFor, type NetYear } from './netsScreen';
import { foundLineage } from '../../src/sim/lineage';
import { World } from '../../src/sim/world';

/** A world at the return in a given year's nets. */
function coast(year: NetYear, d: Difficulty = 'wild', seed = 3, set: Record<string, number> = {}) {
  const p = params(d);
  for (const [k, v] of Object.entries(set)) p.set(k, v);
  const lineage = foundLineage(p, { preset: 'quick', sex: 'F', name: 'Test', difficulty: d, seed });
  const w = new World(p, { fish: lineage.current, conditions: yearFor(p, year), difficulty: d, siblings: 0, seed, startStage: 0 });
  w.debugJumpTo(4);
  for (const b of w.live('bear')) b.alive = false;
  return w;
}

const lines = (fish: { x: number; y: number; z: number }, xs: number[], gaps: { x: number; z: number }[], way = { x: 1, z: 0 }): NetLines => ({
  fish,
  lines: xs,
  gaps: gaps.map((g) => ({ ...g, radius: 1.8 })),
  ahead: null,
  range: 20,
  way,
});

describe('4. the lines stand far enough apart to line up for the next gap', () => {
  it('netLineXs: spread over 52-74 as before while that leaves them return.netLineSpacing apart; more lines reach out to sea', () => {
    expect(netLineXs(1, 11)).toEqual([60]);
    expect(netLineXs(2, 11)).toEqual([52, 74]);
    expect(netLineXs(3, 11)).toEqual([52, 63, 74]);
    expect(netLineXs(5, 11)).toEqual([30, 41, 52, 63, 74]);
    // 0: the old even spread (5.5 u apart for five lines).
    expect(netLineXs(5, 0)).toEqual([52, 57.5, 63, 68.5, 74]);
  });

  it('a typical year keeps its two lines where they were; a changing river\'s big run has five, every one 11 u from the next', () => {
    expect(coast('typical').live('netLine').map((n) => n.pos.x).sort((a, b) => a - b)).toEqual([52, 74]);
    const xs = coast('changing').live('netLine').map((n) => n.pos.x).sort((a, b) => a - b);
    expect(xs).toHaveLength(5);
    for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!).toBeGreaterThanOrEqual(params('wild').get('return.netLineSpacing'));
    // Still well clear of the start (x 3) and of the coast (x 90).
    expect(xs[0]).toBeGreaterThan(15);
  });
});

describe('1. the GAP ring keeps to the line the fish is crossing, and shows the next gap faintly', () => {
  const xs = [30, 41, 52];
  const gaps = [{ x: 30, z: 0 }, { x: 30, z: 20 }, { x: 41, z: 8 }, { x: 41, z: -15 }, { x: 52, z: 12 }, { x: 52, z: -20 }];

  it('stays on the first line until the fish\'s middle is past it, then moves to the gap it showed faintly; back only once the fish drifts back across', () => {
    const ptr = new NetGapPointer();
    let p = ptr.step(lines({ x: 26, y: -3, z: 0 }, xs, gaps), 1 / SEC);
    expect(p.gap).toMatchObject({ x: 30, z: 0 });
    // The next line stands 11 u behind it: its gap nearest the way through this one, faint.
    expect(p.next).toMatchObject({ x: 41, z: 8 });
    // In the gap, not yet past: still this line.
    p = ptr.step(lines({ x: 29.9, y: -3, z: 0.2 }, xs, gaps), 1 / SEC);
    expect(p.gap).toMatchObject({ x: 30 });
    // Through: the ring moves on, to where the faint ring was.
    p = ptr.step(lines({ x: 30.05, y: -3, z: 0.2 }, xs, gaps), 1 / SEC);
    expect(p.gap).toMatchObject({ x: 41, z: 8 });
    // A step back over the line does not bring it back at once...
    p = ptr.step(lines({ x: 29.8, y: -3, z: 0.2 }, xs, gaps), 1 / SEC);
    expect(p.gap).toMatchObject({ x: 41 });
    // ...drifting clearly back across it does.
    p = ptr.step(lines({ x: 30 - NET_GAP.behind - 0.1, y: -3, z: 0.2 }, xs, gaps), 1 / SEC);
    expect(p.gap).toMatchObject({ x: 30 });
  });

  it('the faint gap is picked by where the fish\'s way through this gap meets the next line, as the ring then picks it', () => {
    const ptr = new NetGapPointer();
    // Heading through the gap at z 0 toward +z at 30 degrees: the way meets the next line near z 6, so 8 not -15.
    let p = ptr.step(lines({ x: 26, y: -3, z: 0 }, xs, gaps, { x: Math.cos(0.5), z: Math.sin(0.5) }), 1 / SEC);
    expect(p.next).toMatchObject({ x: 41, z: 8 });
    // Heading the other way, the other gap.
    const ptr2 = new NetGapPointer();
    p = ptr2.step(lines({ x: 26, y: -3, z: 0 }, xs, gaps, { x: Math.cos(0.9), z: -Math.sin(0.9) }), 1 / SEC);
    expect(p.next).toMatchObject({ x: 41, z: -15 });
  });

  it('no faint ring while the next line is further than NET_GAP.nextWithin behind', () => {
    const ptr = new NetGapPointer();
    const p = ptr.step(lines({ x: 26, y: -3, z: 0 }, [30, 30 + NET_GAP.nextWithin + 2], [{ x: 30, z: 0 }, { x: 30 + NET_GAP.nextWithin + 2, z: 3 }]), 1 / SEC);
    expect(p.gap).toBeTruthy();
    expect(p.next ?? null).toBeNull();
  });

  it('on screen: a faint "next gap" ring (kind next) beside the gap ring; left out when lined up right behind it, or off screen', () => {
    // A camera at the origin looking down +x: x ahead, z to the right, y up; a 90 degree view.
    const project = (x: number, y: number, z: number) => ({ x: 0.5 + (0.5 * z) / Math.max(1e-3, Math.abs(x)), y: 0.5 - (0.5 * y) / Math.max(1e-3, Math.abs(x)), behind: x < 0 });
    const beside = returnMarkers(null, { gap: { x: 10, y: 0, z: 0 }, mesh: null, next: { x: 21, y: 0, z: 6 } }, project);
    expect(beside.map((m) => m.label)).toEqual(['gap', 'next gap']);
    expect(beside[1]).toMatchObject({ kind: 'next', opening: true, hot: false, off: false });
    const lined = returnMarkers(null, { gap: { x: 10, y: 0, z: 0 }, mesh: null, next: { x: 21, y: 0, z: 0.5 } }, project);
    expect(lined.map((m) => m.label)).toEqual(['gap']);
    const off = returnMarkers(null, { gap: { x: 10, y: 0, z: 0 }, mesh: null, next: { x: 21, y: 0, z: 40 } }, project);
    expect(off.map((m) => m.label)).toEqual(['gap']);
  });

  it('the detour by way of open water is off by default, and when on it never points back past the line just crossed', () => {
    const fish = { x: 31, y: -3, z: 0 };
    const n = lines(fish, xs, gaps);
    expect(routeToGap(n, { x: 41, y: -3, z: 8 }, false)).toEqual({ at: { x: 41, y: -3, z: 8 }, via: false });
    const on = { ...NET_GAP, routeWithin: Infinity };
    const r = routeToGap(lines({ x: 39.5, y: -3, z: -2 }, xs, gaps), { x: 41, y: -3, z: 8 }, false, on);
    expect(r.via).toBe(true);
    expect(r.at.x).toBeGreaterThanOrEqual(30 + NET_GAP.prevClear - 1e-9);
  });
});

describe('2. with a net line ahead the chase camera is lined up behind the fish, whichever way the fish faces', () => {
  it('netLineUp: 1 from a line within return.netWarnDistance ahead until 3 u past the last, facing any way; 0 out at sea and past them', () => {
    const w = coast('changing');
    const xs = w.live('netLine').map((n) => n.pos.x).sort((a, b) => a - b);
    const range = w.p.get('return.netWarnDistance');
    const at = (x: number, yaw: number) => {
      w.body.pos = { x, y: -3, z: 0 };
      w.body.yaw = yaw;
      w.body.vel = { x: Math.cos(yaw) * 3, y: 0, z: Math.sin(yaw) * 3 };
      return netLineUp(w, CAMERA.netLineUpPast);
    };
    expect(at(xs[0]! - range - 1, 0)).toBe(0);
    expect(at(xs[0]! - range + 1, 0)).toBe(1);
    // Between two lines facing along them (turning toward the next gap): the old rule (netAhead) let go here.
    expect(at((xs[0]! + xs[1]!) / 2, Math.PI / 2)).toBe(1);
    expect(netAhead(w)).toBeNull();
    // Facing back out to sea between the lines: still lined up.
    expect(at((xs[1]! + xs[2]!) / 2, Math.PI)).toBe(1);
    expect(at(xs[xs.length - 1]! + CAMERA.netLineUpPast - 0.5, 0)).toBe(1);
    expect(at(xs[xs.length - 1]! + CAMERA.netLineUpPast + 0.5, 0)).toBe(0);
  });

  it('lined up, the chase camera comes round straight behind the fish within a second and a half (side offset near 0)', () => {
    const probe: CameraProbe = { surfaceY: 0, ground: () => -12 };
    const offTail = (rig: CameraRig, yaw: number) => {
      const a = Math.atan2(rig.pos.z, rig.pos.x) - (yaw + Math.PI);
      return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    };
    const fish = { pos: { x: 0, y: -4, z: 0 }, vel: { x: 0, y: 0, z: 3 }, yaw: Math.PI / 2, pitch: 0, scale: 1 };
    const side = new CameraRig();
    const lined = new CameraRig();
    for (let i = 0; i < 90; i++) {
      side.update(fish, 1 / SEC, probe, false, { lineUp: 0 });
      lined.update(fish, 1 / SEC, probe, false, { lineUp: 1 });
    }
    expect(offTail(side, fish.yaw)).toBeGreaterThan(0.35);
    expect(offTail(lined, fish.yaw)).toBeLessThan(0.08);
  });
});

describe('3. a fish turning away from the mesh, or carried into it tail first, glances off', () => {
  const p = params('wild');
  const deg = (d: number) => (d * Math.PI) / 180;
  it('glancesOff: head on caught; at a slant past 60 degrees off, or turning away past about 18, or tail first, it slides off', () => {
    // Crossing upstream (+x, dir 1).
    expect(glancesOff(p, deg(10), deg(10), 1)).toBe(false);
    expect(glancesOff(p, deg(40), deg(40), 1)).toBe(false); // driving in at 40 degrees: caught
    expect(glancesOff(p, deg(65), deg(65), 1)).toBe(true); // a slant
    expect(glancesOff(p, deg(25), deg(23), 1)).toBe(true); // turning away at 25 degrees
    expect(glancesOff(p, deg(15), deg(13), 1)).toBe(false); // nearly head on, even turning
    expect(glancesOff(p, deg(25), deg(27), 1)).toBe(false); // turning into it
    expect(glancesOff(p, deg(180), deg(180), 1)).toBe(true); // tail first
    // The old rule caught all of these but the slant.
    const old = params('wild');
    for (const [k, v] of Object.entries(OLD_RULES)) old.set(k, v);
    expect(glancesOff(old, deg(25), deg(23), 1)).toBe(false);
    expect(glancesOff(old, deg(180), deg(180), 1)).toBe(false);
  });

  it('a fish stopped between two lines and carried back by the current tail first is not caught by the line behind it (it was)', () => {
    for (const rules of ['new', 'old'] as const) {
      let caught = 0;
      for (let seed = 1; seed <= 6; seed++) {
        const w = coast('changing', 'wild', seed, rules === 'old' ? { ...OLD_RULES, 'return.netLineSpacing': 11 } : {});
        const x1 = Math.min(...w.live('netLine').map((n) => n.pos.x));
        let z = -30;
        while (w.live('netGap').some((g) => Math.abs(g.pos.x - x1) < 0.5 && Math.abs(g.pos.z - z) < g.radius + 2)) z += 1;
        w.body.pos = { x: x1 + 0.4, y: -4, z };
        w.body.vel = { x: -0.5, y: 0, z: 0 };
        w.body.yaw = 0.05; // facing upstream, as a fish waiting to turn would
        (w.stage as { prevX: number }).prevX = w.body.pos.x;
        const pl = new Player(w);
        pl.for(3, () => w.body.pos.x < x1 - 1);
        if (w.status === 'dead') caught++;
      }
      if (rules === 'new') expect(caught).toBe(0);
      else expect(caught).toBeGreaterThan(3);
    }
  });

  it('probe: Wild, coming at the mesh 20-50 degrees off head on, turning away 0.8 s after the NET ring shows: mostly slides off (the old rule caught every one)', async () => {
    const tally = { new: { n: 0, caught: 0 }, old: { n: 0, caught: 0 }, straight: { n: 0, caught: 0 } };
    for (const angle of [20, 30, 40, 50])
      for (let seed = 1; seed <= 10; seed++) {
        if (seed === 5) await breathe();
        for (const mode of ['new', 'old', 'straight'] as const) {
          const { w } = newWorld({ startStage: 4, seed, difficulty: 'wild', sex: seed % 2 ? 'M' : 'F', set: mode === 'old' ? { ...OLD_RULES } : {} });
          for (const b of w.live('bear')) b.alive = false;
          const line = Math.min(...w.live('netLine').map((e) => e.pos.x));
          let z = -20;
          while (w.live('netGap').some((g) => Math.abs(g.pos.x - line) < 0.5 && Math.abs(g.pos.z - z) < g.radius + 8)) z += 1;
          const side = seed % 4 < 2 ? 1 : -1;
          const a = side * deg(angle);
          w.body.pos = { x: line - 9 * Math.cos(a), y: -4, z: z - 9 * Math.sin(a) };
          w.body.yaw = a;
          w.body.vel = { x: 5.5 * Math.cos(a), y: 0, z: 5.5 * Math.sin(a) };
          (w.stage as { prevX: number }).prevX = w.body.pos.x;
          const pl = new Player(w);
          let seenAt = -1;
          pl.for(4, () => {
            if (w.body.pos.x > line + 1) return true;
            const na = netAhead(w);
            if (seenAt < 0 && na && !na.gap && na.dist < NET_GAP.meshAhead) seenAt = w.stageTime;
            if (mode !== 'straight' && seenAt >= 0 && w.stageTime - seenAt >= 0.8) pl.hold('forward', side > 0 ? 'right' : 'left');
            else pl.hold('forward');
          });
          tally[mode].n++;
          if (w.status === 'dead') tally[mode].caught++;
        }
      }
    if (process.env.HW_DEBUG) console.log('glance probe', JSON.stringify(tally));
    expect(tally.old.caught).toBe(tally.old.n);
    expect(tally.new.caught / tally.new.n).toBeLessThan(0.2);
    // Driving straight on into the mesh is still a catch.
    expect(tally.straight.caught).toBe(tally.straight.n);
  }, 120_000);
});

describe('proof: a player who sees only the screen follows the GAP ring through the nets', () => {
  it('fishWay reads the way through the water as netAhead does', () => {
    const w = coast('typical');
    w.body.vel = { x: 3, y: 0, z: 4 };
    expect(fishWay(w)).toEqual({ x: 0.6, z: 0.8 });
    w.body.vel = { x: 0, y: 0, z: 0 };
    w.body.yaw = 0;
    expect(fishWay(w)).toEqual({ x: 1, z: 0 });
    expect(netLines(w).way).toEqual({ x: 1, z: 0 });
  });

  // 20 seeds per cell; the old rules, camera and pointer beside them for comparison.
  for (const d of ['wild', 'fieldGuide'] as Difficulty[])
    it(`${d}: typical, big run and changing river (2, 3 and 5 lines), 0.8 s to notice a moved ring: nearly every fish gets through; with the old nets most crowded-year fish were caught`, async () => {
      const out: Record<string, { n: number; dead: number }> = {};
      for (const year of ['typical', 'big', 'changing'] as NetYear[])
        for (const old of [false, true]) {
          const k = `${year}${old ? ' old' : ''}`;
          out[k] = { n: 0, dead: 0 };
          for (let seed = 1; seed <= 20; seed++) {
            if (seed % 7 === 0) await breathe();
            const r = screenRun(seed, d, year, { old });
            out[k]!.n++;
            if (r.dead) out[k]!.dead++;
          }
        }
      if (process.env.HW_DEBUG) console.log('screen', d, JSON.stringify(out));
      for (const year of ['typical', 'big', 'changing']) expect(out[year]!.dead, `${d} ${year}`).toBeLessThanOrEqual(1);
      expect(out['changing old']!.dead, `${d} changing, old`).toBeGreaterThanOrEqual(15);
      expect(out['big old']!.dead, `${d} big, old`).toBeGreaterThanOrEqual(5);
    }, 240_000);
});
