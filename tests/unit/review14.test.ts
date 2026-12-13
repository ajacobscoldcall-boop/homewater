import { describe, expect, it } from 'vitest';
import type { World } from '../../src/sim/world';
import { World as WorldClass } from '../../src/sim/world';
import { fallsView } from '../../src/sim/stages/falls';
import { forkWay, returnLayout } from '../../src/sim/stages/return';
import { alevinView } from '../../src/sim/stages/egg';
import { FALLS_LABELS, FallsWay, fallsWayPoint } from '../../src/ui/fallsWay';
import { hideMark, hidePoint, sculpinChipId } from '../../src/ui/sculpinWay';
import { BranchMemory, homeWay, StuckWatch, upstreamEdgeCue } from '../../src/ui/wayCues';
import { directionCues } from '../../src/app/screens/play';
import { guideSteps } from '../../src/ui/tutorial';
import { caption } from '../../src/ui/text';
import { wrapAngle } from '../../src/sim/vec';
import captionsFile from '../../src/data/captions.json';
import { breathe, newWorld } from './helpers';
import { Player, SEC, type Key } from './player';

/**
 * Review 14 (docs/review14.md): the Wild round-four fixes and their merge with the phone and first-timer fixes.
 * A mark that took turns with another, a line that said "(marked)" with nothing marked, a chip that said "hidden"
 * where the sim's rule did not, two marks on one place, a spoken direction that named the wrong thing.
 */

const SCREEN = 0.8;
type Rs = { homeMouth: number; homeSide: 1 | -1; falls: { passed: boolean } };
const rs = (w: World) => w.stage as unknown as Rs;

function quietReturn(seed: number, difficulty: 'wild' | 'fieldGuide' = 'wild'): World {
  const { w } = newWorld({ startStage: 4, seed, difficulty });
  for (const b of w.live('bear')) b.alive = false;
  for (const l of w.live('lure')) l.alive = false;
  for (const m of w.live('migrant')) m.alive = false;
  return w;
}

const depthKeys = (w: World, y: number): Key[] => (w.body.pos.y < y - 0.3 ? ['rise'] : w.body.pos.y > y + 0.3 ? ['dive'] : []);

describe('1. the plunge pool: "leap here" stays while the fish heads for it from the foot', () => {
  it('swimming at the ring (no burst) from the foot: never "run from here" before it reaches the launch spot', () => {
    for (const d of ['wild', 'fieldGuide'] as const) {
      for (const seed of [1, 2, 3, 4]) {
        const w = quietReturn(seed, d);
        const f = fallsView(w)!;
        w.body.pos = { x: f.poolStart + 1, y: w.arena.surfaceY - 1, z: f.notchZ };
        w.body.yaw = 0;
        w.progress.fat = 1;
        const fw = new FallsWay();
        const p = new Player(w);
        const labels = new Set<string>();
        p.until(() => w.body.pos.x > f.waveX - 0.3 || w.status !== 'playing', 6, () => {
          const u = fw.point(w);
          if (u) labels.add(u.label);
          if (u) p.toward(u.at.x, u.at.z, ['forward', ...depthKeys(w, u.at.y)], 0.3);
        });
        expect(w.body.pos.x, `${d} ${seed}: reached the launch spot`).toBeGreaterThan(f.waveX - 0.3);
        // Before the fix the mark went back to the foot about 2 u into the swim, the fish turned back, and the two
        // marks took turns every second or two.
        expect([...labels], `${d} ${seed}`).toEqual([FALLS_LABELS.leap]);
      }
    }
  });

  it('a fish up the pool that never came from the foot is still sent to the foot first (the round-four rule)', () => {
    const w = quietReturn(2);
    const f = fallsView(w)!;
    w.body.pos = { x: f.poolStart + 4, y: -1.5, z: f.notchZ };
    w.body.yaw = 0;
    w.body.vel = { x: 2, y: 0, z: 0 };
    expect(new FallsWay().point(w)?.label).toBe(FALLS_LABELS.run);
    expect(fallsWayPoint(w)?.label).toBe(FALLS_LABELS.run);
  });
});

describe('2. carried out of the pool after a miss: one mark, not "upstream" beside "run from here"', () => {
  it('charging the falls and then letting the current take it: never both marks', () => {
    let both = 0;
    let runs = 0;
    for (const d of ['wild', 'fieldGuide'] as const) {
      for (let seed = 1; seed <= 12; seed++) {
        const w = quietReturn(seed, d);
        const f = fallsView(w)!;
        w.body.pos = { x: f.poolStart + 3, y: -1.5, z: f.notchZ };
        w.body.yaw = 0;
        w.progress.fat = 1;
        const p = new Player(w);
        const sw = new StuckWatch();
        p.until(() => w.status !== 'playing' || fallsView(w)!.passed, 25, () => {
          sw.step(w, 1 / SEC, true);
          if (fallsWayPoint(w) && sw.point(w)) both++;
          const v = fallsView(w)!;
          if (v.failures === 0) p.toward(v.face, v.notchZ, ['forward', 'burst'], 0.25);
          else p.letGo();
        });
        runs++;
      }
    }
    expect(runs).toBe(24);
    // Before: 221 frames over 40 runs (three of them), between 4 u and 1 u below the pool's foot.
    expect(both).toBe(0);
  });
});

describe('3. up the wrong branch: "back out (marked)" has a mark all the way to the dead end', () => {
  it('the back-out mark shows wherever the line can be said, and following it then HOME takes the fish home', async () => {
    let home = 0;
    let n = 0;
    for (const d of ['wild', 'fieldGuide'] as const) {
      for (const seed of [3, 7]) {
        for (const up of [12, 20, 28]) {
          const w = quietReturn(seed, d);
          const lay = returnLayout(w)!;
          rs(w).falls.passed = true;
          const s = rs(w);
          // Deep up the wrong branch, nosed toward its dead end, the wrong branch already tried (a faint scent too).
          w.body.pos = { x: lay.fork + up, y: -1.5, z: s.homeMouth - s.homeSide * 4 };
          w.body.yaw = 0;
          const branches = new BranchMemory();
          expect(branches.note(w)).toBe(true);
          const way = forkWay(w, true);
          // Before: null past the fork + return.forkMarkPast (10 u); the line says "(marked)" from 6 u to the dead end.
          expect(way?.back, `${d} ${seed} ${up}`).toBe(true);
          expect(homeWay(w, true)?.back).toBe(true);
          n++;
          const p = new Player(w);
          p.until(() => w.body.pos.x > lay.fork + 8 && Math.sign(w.body.pos.z - s.homeMouth) === s.homeSide, 40, () => {
            const known = branches.note(w);
            const u = homeWay(w, known);
            if (u) p.toward(u.at.x, u.at.z, ['forward', ...depthKeys(w, u.at.y)], 0.25);
            else p.hold('forward');
          });
          if (w.body.pos.x > lay.fork + 8 && Math.sign(w.body.pos.z - s.homeMouth) === s.homeSide) home++;
        }
      }
      await breathe();
    }
    expect(home).toBe(n);
  });

  it('read aloud, the back-out mark is "Back out …", not "The smell of home is …"', () => {
    const w = quietReturn(3);
    const project = () => ({ x: 0.5, y: 0.5, behind: true });
    const back = directionCues(w, [], [], null, '', project, { showPull: true, pull: { x: 0, y: -1, z: 0 }, back: true });
    expect(back.find((c) => c.key === 'backOut')?.what).toBe('Back out');
    expect(back.some((c) => c.id === 'return.cue.home')).toBe(false);
    const home = directionCues(w, [], [], null, '', project, { showPull: true, pull: { x: 0, y: -1, z: 0 } });
    expect(home.some((c) => c.id === 'return.cue.home')).toBe(true);
  });
});

describe('4. "home is upstream (marked)" in Documentary view', () => {
  it('heading back down the home river toward the mouth: the line comes and the upstream point has an edge light', () => {
    const w = quietReturn(4);
    const lay = returnLayout(w)!;
    const s = rs(w);
    w.body.pos = { x: lay.coast + 40, y: -1.8, z: s.homeMouth };
    w.body.yaw = Math.PI;
    const watch = new StuckWatch();
    const p = new Player(w).hold('forward');
    let leaving = false;
    p.until(() => leaving || w.body.pos.x < lay.coast + 2, 20, () => {
      watch.step(w, 1 / SEC, true);
      if (watch.leaving) leaving = true;
    });
    expect(leaving).toBe(true);
    expect(caption('return.leavingHome')).toMatch(/\(marked\)/);
    // The upstream point is behind the fish swimming down: Documentary view shows it as a light at the edge.
    const cue = upstreamEdgeCue(watch, w, () => ({ x: 0.5, y: 0.6, behind: true }));
    expect(cue).not.toBeNull();
    // On screen there is no edge light (the mark would be there in the plain view).
    expect(upstreamEdgeCue(watch, w, () => ({ x: 0.5, y: 0.5, behind: false }))).toBeNull();
    // And none where the upstream mark does not show.
    expect(upstreamEdgeCue(new StuckWatch(), w, () => ({ x: 0.5, y: 0.6, behind: true }))).toBeNull();
  });
});

describe('5. the sculpin: "against the stone: keep still" only where the sim\'s rule hides the alevin', () => {
  function eggWorld(seed: number, difficulty: 'wild' | 'fieldGuide') {
    const { w: w0, p } = newWorld({ seed, difficulty });
    return new WorldClass(p, { fish: w0.fish, conditions: w0.conditions, difficulty, siblings: 0, seed: seed * 31 + 7, firstLife: true });
  }

  it('high in the gravel against a stone the chip says to get right down; following the chips, none is taken', async () => {
    let n = 0;
    let dead = 0;
    let down = 0;
    for (const d of ['wild', 'fieldGuide'] as const) {
      for (let seed = 1; seed <= 16; seed++) {
        const w = eggWorld(seed, d);
        const a = new Player(w);
        // Up at the top of the gravel when the sculpin comes (as after the silt's high gap), facing upstream.
        const ok = a.until((pl) => pl.saw('egg.sculpin'), 200, () => {
          const v = alevinView(w)!;
          if (v.threat === 'pocket' && v.flowHere < 0.9) return void a.hold('forward');
          a.hold(...(v.height < 0.98 ? (['rise'] as const) : []));
          a.faceKeys(wrapAngle(v.currentAngle + Math.PI), 0.25);
        });
        if (!ok || w.status !== 'playing') continue;
        n++;
        let seen = '';
        let since = 0;
        let acting = '';
        a.letGo();
        a.until((pl) => pl.saw('egg.sculpinGone') || w.status !== 'playing', 40, () => {
          since += 1 / SEC;
          const chip = sculpinChipId(w);
          if (chip !== seen) ((seen = chip), (since = 0));
          if (since >= SCREEN) acting = seen;
          if (acting === 'egg.cue.down') down++;
          const at = acting === 'egg.cue.open' ? hidePoint(w) : null;
          if (at) a.toward(at.x, at.z, ['forward'], 0.3);
          else if (acting === 'egg.cue.down') a.hold('dive');
          else a.letGo();
        });
        if (w.status !== 'playing') dead++;
      }
      await breathe();
    }
    expect(n).toBeGreaterThan(20);
    if (process.env.HW_PRINT) console.log('sculpin high', { n, dead, down });
    expect(down).toBeGreaterThan(0);
    // Before: told "against the stone: keep still" up high, 15 of 30 were taken on Wild and 3 of 30 on Field guide.
    expect(dead).toBe(0);
  }, 120_000);

  it('the chip and the mark: at the stone and low, hidden and no mark; at the stone and high, "get right down" and the mark low', () => {
    const w = eggWorld(3, 'wild');
    const a = new Player(w);
    const ok = a.until(() => alevinView(w)?.threat === 'sculpin' && w.live('sculpin').some((e) => e.state === 'warn' || e.state === 'probe' || e.state === 'move'), 200, () => {
      const v = alevinView(w)!;
      if (v.threat === 'pocket' && v.flowHere < 0.9) return void a.hold('forward');
      a.hold(...(v.height > 0.02 ? (['dive'] as const) : []));
      a.faceKeys(wrapAngle(v.currentAngle + Math.PI), 0.25);
    });
    expect(ok).toBe(true);
    const spot = hidePoint(w)!;
    w.body.pos.x = spot.x;
    w.body.pos.z = spot.z;
    const st = (w.stage as unknown as { height: number });
    const project = () => ({ x: 0.5, y: 0.5, behind: false });
    st.height = 0;
    w.body.pos.y = -1.55;
    expect(sculpinChipId(w)).toBe('egg.cue.hidden');
    expect(hideMark(w, project)).toBeNull();
    st.height = 1;
    w.body.pos.y = -1.05;
    expect(sculpinChipId(w)).toBe('egg.cue.down');
    expect(hideMark(w, project)).not.toBeNull();
    expect(caption('egg.cue.down')).toMatch(/down/);
    const step = guideSteps('egg', null).find((s) => s.covers?.includes('egg.sculpin'))!;
    expect(step.covers).toContain('egg.cue.down');
  });
});

describe('6. the lake\'s low-fat line names a number the params hold', () => {
  it('"three times as fast" is return.lake.restRipen', () => {
    const { p } = newWorld({});
    const text = (captionsFile.captions as Record<string, string>)['return.lake.restLowFat']!;
    expect(text).toMatch(/three times as fast/);
    expect(p.get('return.lake.restRipen')).toBe(3);
  });
});
