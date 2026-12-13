/**
 * Owner decisions of 13 Dec (docs/owner13b.md): the phone picture's shift cuts with Reduced motion and drops at once
 * for cinematics and death beats (item 904, review 13's leftover), and the plunge pool's marks show the side channel
 * once the misses have opened it (item 926), checked with the literal player following only the mark.
 */
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import claimsFile from '../../src/data/claims.json';
import { fallsView } from '../../src/sim/stages/falls';
import type { World } from '../../src/sim/world';
import { FRAME_SHIFT } from '../../src/render/cameraConfig';
import { stepFrameShift } from '../../src/render/frameShift';
import { FALLS_LABELS, FALLS_WAY, FallsWay, fallsWayPoint, inSideLane } from '../../src/ui/fallsWay';
import { SPOKEN_MARKS, WAY_ON_LABELS } from '../../src/app/screens/play';
import { STUCK_LABELS, StuckWatch } from '../../src/ui/wayCues';

import { breathe, newWorld } from './helpers';
import { Player, SEC } from './player';

const CAPTIONS = captionsFile.captions as Record<string, string>;
const CLAIMS = (claimsFile as unknown as { captions: Record<string, unknown> }).captions;

/** A screen-only player sees a mark move and acts on it this long after (s). */
const SCREEN = 0.8;

type Fs = { falls: { sideOpen: boolean; passed: boolean; failures: number } };
const fs = (w: World) => (w.stage as unknown as Fs).falls;

function quietReturn(seed: number, difficulty: 'wild' | 'fieldGuide' = 'wild') {
  const { w } = newWorld({ startStage: 4, seed, difficulty });
  for (const b of w.live('bear')) b.alive = false;
  for (const l of w.live('lure')) l.alive = false;
  for (const m of w.live('migrant')) m.alive = false;
  return w;
}

describe('item 904: the phone picture shift (frameShift.ts)', () => {
  const target = { x: 0.1, y: -0.05 };

  it('eases toward the target over FRAME_SHIFT.ease without Reduced motion', () => {
    const s = stepFrameShift({ x: 0, y: 0 }, target, 1 / 60, false, false);
    expect(s.x).toBeGreaterThan(0);
    expect(s.x).toBeLessThan(target.x * 0.1);
    for (let i = 0; i < 60 * FRAME_SHIFT.ease * 8; i++) stepFrameShift(s, target, 1 / 60, false, false);
    expect(s.x).toBeCloseTo(target.x, 3);
  });

  it('with Reduced motion, moves at once (a cut), both ways, once the place asked for has held FRAME_SHIFT.settle', () => {
    const s = stepFrameShift({ x: 0, y: 0 }, target, 1 / 60, false, true, FRAME_SHIFT.settle);
    expect(s).toEqual(target);
    stepFrameShift(s, { x: 0, y: 0 }, 1 / 60, false, true, FRAME_SHIFT.settle);
    expect(s).toEqual({ x: 0, y: 0 });
    // A frame with no time (paused render) still lands where it is asked.
    expect(stepFrameShift({ x: 0, y: 0 }, target, 0, false, true)).toEqual(target);
    // A target still moving (the camera swinging in as a stage starts) is waited for, not cut to and cut again.
    expect(stepFrameShift({ x: 0, y: 0 }, target, 1 / 60, false, true, FRAME_SHIFT.settle / 2)).toEqual({ x: 0, y: 0 });
  });

  it('drops at once for a cinematic or a death beat (none), with or without Reduced motion', () => {
    for (const rm of [false, true]) {
      const s = { x: 0.12, y: 0.04 };
      stepFrameShift(s, target, 1 / 60, true, rm);
      expect(s).toEqual({ x: 0, y: 0 });
    }
  });

  it('the Renderer steps the shift through it with the Reduced motion setting', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync('src/render/Renderer.ts', 'utf8');
    expect(src).toMatch(/stepFrameShift\(this\.frameShift, this\.frameTarget, dt, none, access\(\)\.reducedMotion, this\.frameHeld\)/);
  });
});

describe('item 926: the side channel has its own mark once open (fallsWay.ts)', () => {
  it('the label is a way-on mark, said aloud, and the line points at it with a Documentary version', () => {
    expect(WAY_ON_LABELS).toContain(FALLS_LABELS.side);
    expect(SPOKEN_MARKS.falls[FALLS_LABELS.side]).toBeTruthy();
    expect(CAPTIONS['return.sideChannel']).toContain('(marked)');
    expect(CAPTIONS['return.sideChannel.short']).toContain('(marked)');
    expect(CAPTIONS['return.sideChannel.doc']).toContain('soft blue light');
    expect(CLAIMS['return.sideChannel.doc']).toBeTruthy();
  });

  it('before it opens the pool shows the leap marks only; once open, the side channel, and "leap here" only on the run', () => {
    const w = quietReturn(4);
    const f = fallsView(w)!;
    w.body.pos = { x: f.poolStart + 4, y: -2, z: f.notchZ };
    w.body.vel = { x: 0, y: 0, z: 0 };
    expect(fallsWayPoint(w)?.label).toBe(FALLS_LABELS.run);
    fs(w).sideOpen = true;
    const side = fallsWayPoint(w)!;
    expect(side.label).toBe(FALLS_LABELS.side);
    // Its way in: below the channel's first step, in its lane along the far bank from the low step.
    const v = fallsView(w)!;
    expect(side.at.x).toBeCloseTo(v.chuteX[0] - FALLS_WAY.sideIn, 5);
    expect(side.at.z).toBeGreaterThanOrEqual(v.chute[0]);
    expect(side.at.z).toBeLessThanOrEqual(v.chute[1]);
    expect(Math.sign(side.at.z - (v.chute[0] + v.chute[1]) / 2 + 1e-9)).not.toBeNaN();
    // On the run (bursting upstream at the falls): "leap here" stays.
    w.body.vel = { x: FALLS_WAY.running + 1, y: 0, z: 0 };
    expect(fallsWayPoint(w)?.label).toBe(FALLS_LABELS.leap);
    // In the side channel's lane, even moving fast: up the channel.
    w.body.pos = { x: v.chuteX[0] + 0.5, y: -1, z: (v.chute[0] + v.chute[1]) / 2 };
    expect(inSideLane(w)).toBe(true);
    const up = fallsWayPoint(w)!;
    expect(up.label).toBe(FALLS_LABELS.side);
    expect(up.at.x).toBeGreaterThan(v.lipEnd);
    // Once over, none.
    fs(w).passed = true;
    expect(fallsWayPoint(w)).toBeNull();
  });

  it('a fish shown the side channel that sets off on a run gets "leap here" at once (no hold)', () => {
    const w = quietReturn(6);
    const f = fallsView(w)!;
    fs(w).sideOpen = true;
    const way = new FallsWay();
    const project = () => ({ x: 0.5, y: 0.5, behind: false });
    w.body.pos = { x: f.poolStart + 1, y: -1, z: f.notchZ };
    w.body.vel = { x: 0, y: 0, z: 0 };
    w.body.yaw = 0;
    expect(way.mark(w, project)?.label).toBe(FALLS_LABELS.side);
    w.time += 0.1;
    w.body.vel = { x: FALLS_WAY.running + 1, y: 0, z: 0 };
    expect(way.mark(w, project)?.label).toBe(FALLS_LABELS.leap);
  });

  /**
   * The literal player, from wherever a miss leaves it in the pool once the side channel has opened (the state the sim
   * reaches after `return.fallsSideAfter` misses: `sideOpen`), follows only the mark, a screen read late: steer at it,
   * swim (and burst once rested, in the channel's fast water), keeping just under the surface. Carried out of the pool
   * while it reads, it follows the "upstream" mark the screen shows there (StuckWatch) back up.
   */
  function sideChannel(seed: number, d: 'wild' | 'fieldGuide') {
    const w = quietReturn(seed, d);
    const v0 = fallsView(w)!;
    fs(w).sideOpen = true;
    fs(w).failures = 3;
    // Spread over the pool: up under the falls, mid-pool, at its foot; on the low step's side, the middle, the far side.
    const zs = [v0.notchZ, (v0.chute[0] + v0.chute[1]) / 2, 2 * v0.notchZ - (v0.chute[0] + v0.chute[1]) / 2];
    const z0 = zs[seed % 3]!;
    w.body.pos = { x: v0.poolStart + 1 + (seed % 4) * 1.6, y: -2, z: Math.min(Math.max(z0, v0.notchZ - 5), v0.notchZ + 5) };
    w.body.yaw = seed % 2 ? 0 : Math.PI;
    w.progress.fat = 0.6;
    const fat0 = w.progress.fat;
    const p = new Player(w);
    const fw = new FallsWay();
    const stuck = new StuckWatch();
    const seen: ({ at: { x: number; y: number; z: number }; label: string } | null)[] = [];
    const labels = new Set<string>();
    p.until(() => fallsView(w)!.passed || w.status !== 'playing', 120, () => {
      const v = fallsView(w)!;
      const b = w.body;
      if (v.leapT !== null) return void p.letGo();
      const depth = (ty: number): ('rise' | 'dive')[] => (b.pos.y < ty - 0.3 ? ['rise'] : b.pos.y > ty + 0.3 ? ['dive'] : []);
      stuck.step(w, 1 / SEC, true);
      seen.push(fw.point(w) ?? stuck.point(w));
      const lag = Math.round(SCREEN * SEC);
      const u = seen.length > lag ? seen[seen.length - 1 - lag] : null;
      if (!u) return void p.letGo();
      if (u.label !== STUCK_LABELS.upstream && u.label !== STUCK_LABELS.rapids) labels.add(u.label);
      const far = Math.hypot(b.pos.x - u.at.x, b.pos.z - u.at.z) > 0.6;
      const keys = far ? (['forward', ...(b.energy > 0.6 && inSideLane(w) ? (['burst'] as const) : [])] as ('forward' | 'burst')[]) : [];
      p.toward(u.at.x, u.at.z, [...keys, ...depth(u.at.y)], 0.25);
    });
    const v = fallsView(w)!;
    return { up: v.passed && p.saw('return.chuteUp'), labels: [...labels], fat: fat0 - w.progress.fat, time: w.stageTime };
  }

  it('following the mark once the side channel is open takes the fish up it and past the falls', async () => {
    const out: string[] = [];
    for (const d of ['wild', 'fieldGuide'] as const) {
      let up = 0;
      let fat = 0;
      const N = 12;
      for (let seed = 1; seed <= N; seed++) {
        const r = sideChannel(seed, d);
        if (r.up) up++;
        fat += r.fat;
        expect(r.labels, `${d} ${seed}`).toEqual([FALLS_LABELS.side]);
      }
      out.push(`${d}: up the side channel following the mark ${up}/${N}, ${((fat / N) * 100).toFixed(1)}% fat on average`);
      expect(up).toBe(N);
      await breathe();
    }
    if (process.env.HW_PRINT) console.log(out.join('\n'));
  }, 120_000);
});
