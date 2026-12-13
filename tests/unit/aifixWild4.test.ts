/**
 * The fourth Wild playtest from the screen (docs/aiplay/wildgamer4.md; fixes in docs/aiplay/fixes-wild4.md): each
 * problem the AI player met, and what a person reading the screen can now do, checked with the literal player
 * (tests/unit/player.ts) following only the marks, chips and lines, a screen-only player's reaction time late.
 */
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import claimsFile from '../../src/data/claims.json';
import { alevinView } from '../../src/sim/stages/egg';
import { fallsView } from '../../src/sim/stages/falls';
import { forkHome, forkWay, returnLayout } from '../../src/sim/stages/return';
import { lakeView, lakeState } from '../../src/sim/stages/returnLake';
import { World } from '../../src/sim/world';
import { wrapAngle } from '../../src/sim/vec';
import { captionTier, SUPERSEDES } from '../../src/app/captionConfig';
import { FALLS_LABELS, FallsWay } from '../../src/ui/fallsWay';
import { lakeFatChip } from '../../src/ui/lakeFat';
import { hidePoint, sculpinChipId } from '../../src/ui/sculpinWay';
import { returnMarkers, trackForMarks } from '../../src/ui/vitals';
import { BranchMemory, HOME_LABELS, homeMark, homeWay, StuckWatch, STUCK, TRIED_LABEL } from '../../src/ui/wayCues';
import { breathe, intent, newWorld } from './helpers';
import { Player, SEC } from './player';

const CAPTIONS = captionsFile.captions as Record<string, string>;
const CLAIMS = (claimsFile as unknown as { captions: Record<string, unknown> }).captions;

/** A screen-only player sees a mark move, or a line, and acts on it this long after (s). */
const SCREEN = 0.8;

type Rs = { homeMouth: number; homeSide: 1 | -1; falls: { passed: boolean; above?: boolean } };
const rs = (w: World) => w.stage as unknown as Rs;

/** A return with no bears, lures or migrants about. */
function quietReturn(seed: number, difficulty: 'wild' | 'fieldGuide' = 'wild') {
  const { w } = newWorld({ startStage: 4, seed, difficulty });
  for (const b of w.live('bear')) b.alive = false;
  for (const l of w.live('lure')) l.alive = false;
  for (const m of w.live('migrant')) m.alive = false;
  return w;
}

/** A point the player saw SCREEN seconds ago (a mark it is steering for). */
class Lagged<T> {
  private seen: (T | null)[] = [];
  push(v: T | null): T | null {
    this.seen.push(v);
    const lag = Math.round(SCREEN * SEC);
    return this.seen.length > lag ? this.seen[this.seen.length - 1 - lag]! : null;
  }
}

// ---------------------------------------------------------------- 1. the fork

describe('1. the fork: the HOME mark and the line agree, and following the mark never meets the divider', () => {
  /** The rule before (AI first-timer round 2): a point up the home branch, wherever the fish was. */
  const oldMark = (w: World) => {
    const at = forkHome(w);
    if (!at) return null;
    const s = rs(w);
    return { x: Math.max(179, w.body.pos.x + 5), z: s.homeMouth + s.homeSide * 3.5 };
  };

  /**
   * The literal player at the fork: arrives from below at speed, steers with the keys for the HOME (or back out) mark
   * as it saw it SCREEN s ago, and with a faint scent and no mark takes a branch, the wrong one (the worst case), until
   * "This branch is not home" says to back out.
   */
  function atFork(o: { seed: number; d: 'wild' | 'fieldGuide'; clear: boolean; x: number; side: number; old?: boolean }) {
    const w = quietReturn(o.seed, o.d);
    rs(w).falls.passed = true;
    w.progress.imprint = o.clear ? 1 : 0;
    w.fish.z.homing = o.clear ? 1.5 : -1.5;
    const s = rs(w);
    w.body.pos = { x: o.x, y: -1.6, z: s.homeMouth + s.homeSide * o.side };
    w.body.vel = { x: 4, y: 0, z: 0 };
    w.body.yaw = 0;
    const p = new Player(w);
    const memory = new BranchMemory();
    const lag = new Lagged<{ x: number; z: number }>();
    let wrongDeep = false;
    let told = false;
    p.for(40, () => {
      const known = memory.note(w);
      const now = o.old ? oldMark(w) : (homeWay(w, known)?.at ?? null);
      const seen = lag.push(now ? { x: now.x, z: now.z } : null);
      const f = w.body.pos;
      if (f.x > 177 && Math.sign(f.z - s.homeMouth) !== s.homeSide) wrongDeep = true;
      if (p.saw('return.wrongBranch')) told = true;
      if (f.x > 192 && Math.sign(f.z - s.homeMouth) === s.homeSide) return true;
      if (seen) p.toward(seen.x, seen.z, ['forward'], 0.2);
      // No mark: on up the home branch past the marks' reach; with a faint scent and nothing tried yet, up the wrong
      // branch, as the line allows, until told to back out.
      else if (f.x > 175 && Math.sign(f.z - s.homeMouth) === s.homeSide) p.toward(f.x + 6, f.z, ['forward'], 0.2);
      else if (!told) p.toward(f.x + 6, s.homeMouth - s.homeSide * 3.5, ['forward'], 0.2);
      else p.toward(f.x - 6, f.z, ['forward'], 0.2);
    });
    const f = w.body.pos;
    return { home: f.x > 192 && Math.sign(f.z - s.homeMouth) === s.homeSide, wrongDeep, w };
  }

  it('a clear scent: coming up to the fork anywhere across the river, the mark leads round the divider and up home, never up the wrong branch', async () => {
    let n = 0;
    let wrongNow = 0;
    let wrongBefore = 0;
    let homeNow = 0;
    for (const d of ['wild', 'fieldGuide'] as const)
      for (const seed of [5, 6, 7, 8])
        for (const x of [160, 164, 168, 170])
          for (const side of [-5, -3, -1.5, 0, 2, 4]) {
            n++;
            const now = atFork({ seed, d, clear: true, x, side });
            if (now.wrongDeep) wrongNow++;
            if (now.home) homeNow++;
            if (atFork({ seed, d, clear: true, x, side, old: true }).wrongDeep) wrongBefore++;
          }
    if (process.env.HW_PRINT) console.log(`fork, clear scent, mark follower 0.8 s late: up the wrong branch ${wrongBefore}/${n} before, ${wrongNow}/${n} now; home ${homeNow}/${n}`);
    expect(wrongNow).toBe(0);
    expect(homeNow).toBe(n);
    expect(wrongBefore).toBeGreaterThan(n / 4);
    await breathe();
  }, 120_000);

  it('a faint scent: after the wrong branch is tried, the back-out mark and then the HOME mark lead home', async () => {
    let n = 0;
    let home = 0;
    for (const d of ['wild', 'fieldGuide'] as const)
      for (const seed of [5, 6, 7, 8])
        for (const side of [-3, 0, 3]) {
          n++;
          const r = atFork({ seed, d, clear: false, x: 166, side });
          expect(r.wrongDeep, `${d} ${seed} ${side}`).toBe(true);
          if (r.home) home++;
        }
    expect(home).toBe(n);
    await breathe();
  }, 120_000);

  it('up the wrong branch the mark says "back out" and lies below the divider on the fish\'s own side; the tried mark never reads "home"', () => {
    const w = quietReturn(7);
    rs(w).falls.passed = true;
    w.progress.imprint = 1;
    w.fish.z.homing = 1.5;
    const s = rs(w);
    w.body.pos = { x: 184, y: -1.6, z: s.homeMouth - s.homeSide * 3.5 };
    const way = forkWay(w)!;
    expect(way.back).toBe(true);
    expect(way.at.x).toBeLessThan(175);
    expect(Math.sign(way.at.z - s.homeMouth)).toBe(-s.homeSide);
    const project = () => ({ x: 0.5, y: 0.5, behind: false });
    expect(homeMark(w, project)!.label).toBe(HOME_LABELS.back);
    expect(TRIED_LABEL).not.toMatch(/home/i);
    // Below the fork on the wrong side: just below the divider's end, on the home side (a straight line misses the divider).
    w.body.pos = { x: 172, y: -1.6, z: s.homeMouth - s.homeSide * 3 };
    const round = forkWay(w)!;
    expect(round.back).toBe(false);
    expect(round.at.x).toBeLessThan(175);
    expect(Math.sign(round.at.z - s.homeMouth)).toBe(s.homeSide);
    // On the home side: up the home branch.
    w.body.pos = { x: 172, y: -1.6, z: s.homeMouth + s.homeSide * 3 };
    expect(forkWay(w)!.at.x).toBeGreaterThan(175);
  });

  it('the fork lines name the side as seen facing upstream, and the HOME mark', () => {
    for (const id of ['return.forkLeft', 'return.forkRight']) expect(CAPTIONS[id], id).toMatch(/as you face upstream.*HOME mark/);
    expect(CAPTIONS['return.wrongBranch']).toMatch(/back out \(marked\)/);
  });
});

// ---------------------------------------------------------------- 2. upstream in the home river

describe('2. upstream: sooner in the home river, and a line before swimming out of it', () => {
  it('turned round by the current (no thrust), the upstream mark shows within 2 s', () => {
    const w = quietReturn(5);
    const lay = returnLayout(w)!;
    w.body.pos = { x: 125, y: -1.5, z: lay.homeMouth };
    w.body.yaw = Math.PI;
    const watch = new StuckWatch();
    const p = new Player(w);
    let at = -1;
    p.for(4, () => {
      watch.step(w, 1 / 60, true);
      if (at < 0 && watch.point(w)) at = w.stageTime;
    });
    expect(at).toBeGreaterThan(0);
    expect(at).toBeLessThan(STUCK.turnedAfter + 0.3);
  });

  it('carried back below where it had got to (facing anywhere but up), the upstream mark shows', () => {
    const w = quietReturn(6);
    const lay = returnLayout(w)!;
    const watch = new StuckWatch();
    w.body.pos = { x: 132, y: -1.5, z: lay.homeMouth };
    w.body.yaw = 0;
    watch.step(w, 1 / 60, true);
    w.body.pos = { x: 132 - STUCK.driftBack - 1, y: -1.5, z: lay.homeMouth };
    w.body.vel = { x: -1, y: 0, z: 0 };
    w.body.yaw = Math.PI / 2;
    watch.step(w, 1 / 60, true);
    expect(watch.point(w)?.label).toBe('upstream');
  });

  it('a fish swimming back down the whole river is told before the mouth, with the mark, and never in the plunge pool', () => {
    for (const seed of [3, 4, 5]) {
      const w = quietReturn(seed);
      const lay = returnLayout(w)!;
      w.body.pos = { x: 140, y: -1.5, z: lay.homeMouth };
      w.body.yaw = Math.PI;
      const watch = new StuckWatch();
      const p = new Player(w).hold('forward');
      let toldAt = -Infinity;
      let markShown = false;
      p.until(() => w.body.pos.x < lay.coast - 2, 60, () => {
        watch.step(w, 1 / 60, true);
        if (watch.leaving && toldAt === -Infinity) toldAt = w.body.pos.x;
        if (watch.point(w)) markShown = true;
      });
      expect(toldAt, `seed ${seed}`).toBeGreaterThan(lay.coast + 4);
      expect(markShown).toBe(true);
    }
    expect(captionTier('return.leavingHome')).toBe('warning');
    expect(SUPERSEDES['return.leftHome']).toContain('return.leavingHome');
    // In the plunge pool the falls' own marks lead; the sooner rules don't fire there.
    const w = quietReturn(5);
    const f = fallsView(w)!;
    const lay = returnLayout(w)!;
    w.body.pos = { x: f.poolStart + 3, y: -1.5, z: f.notchZ };
    w.body.yaw = Math.PI;
    const watch = new StuckWatch();
    const p = new Player(w);
    p.for(STUCK.turnedAfter + 0.5, () => {
      w.body.pos = { x: f.poolStart + 3, y: -1.5, z: f.notchZ };
      watch.step(w, 1 / 60, true);
    });
    expect(watch.point(w)).toBeNull();
    expect(lay.homeMouth).toBeDefined();
  });
});

// ---------------------------------------------------------------- 3. the lake wait on low fat

describe('3. the lake wait says what it costs when fat is low', () => {
  function inLake(fat: number, d: 'wild' | 'fieldGuide' = 'wild') {
    const w = quietReturn(7, d);
    rs(w).falls.passed = true;
    const L = lakeView(w)!.layout;
    w.body.pos = { x: L.start + 3, y: -2, z: (L.inletZ0 + L.inletZ1) / 2 };
    w.body.vel = { x: 0, y: 0, z: 0 };
    w.body.yaw = 0;
    w.progress.fat = fat;
    return { w, L, p: new Player(w) };
  }

  it('coming into the lake low on fat, the wait says resting deep and still costs least; with plenty, the usual line', () => {
    const low = inLake(0.14);
    low.p.until(() => !!lakeState(low.w)?.entered, 10, () => low.p.hold('forward'));
    low.p.for(0.2);
    expect(low.p.saw('return.lake.restLowFat')).toBe(true);
    expect(low.p.saw('return.lake.rest')).toBe(false);
    const ok = inLake(0.8);
    ok.p.until(() => !!lakeState(ok.w)?.entered, 10, () => ok.p.hold('forward'));
    ok.p.for(0.2);
    expect(ok.p.saw('return.lake.rest')).toBe(true);
    expect(CLAIMS['return.lake.restLowFat']).toBeTruthy();
    expect(CLAIMS['return.cue.lakeRest']).toBeTruthy();
  });

  it('following it from 14% fat on Wild leaves fat to go home; swimming about through the wait costs far more', async () => {
    const result = (rest: boolean) => {
      const { w, L, p } = inLake(0.14);
      // Out in the open lake past the trough (where the playtester waited), then the wait.
      w.body.pos = { x: L.start + 40, y: -3, z: 0 };
      p.for(0.5);
      expect(lakeFatChip(w)?.id).toBe('return.cue.lakeRest');
      const start = w.progress.fat;
      let resting = false;
      p.until(() => (lakeView(w)?.ripe ?? 0) >= 1 || w.status !== 'playing', 120, () => {
        if (rest) {
          // "Rest deep and still": down, then let go.
          if (w.arena.surfaceY - w.body.pos.y < w.p.get('return.lake.restDepth') + 0.5) p.hold('dive');
          else p.letGo();
          if (lakeFatChip(w)?.id === 'return.cue.lakeResting') resting = true;
        } else p.hold('forward', 'right');
      });
      return { spent: start - w.progress.fat, resting, alive: w.status === 'playing' };
    };
    const rested = result(true);
    const swum = result(false);
    if (process.env.HW_PRINT) console.log(`lake wait on Wild from 14%: resting spends ${(rested.spent * 100).toFixed(1)}% fat, swimming about ${(swum.spent * 100).toFixed(1)}%`);
    expect(rested.alive).toBe(true);
    expect(rested.resting).toBe(true);
    expect(rested.spent).toBeLessThan(0.03);
    expect(swum.spent).toBeGreaterThan(rested.spent * 2);
    await breathe();
  }, 60_000);
});

// ---------------------------------------------------------------- 4. the falls

describe('4. the falls: "run from here" and "leap here" marks in the plunge pool', () => {
  /**
   * From wherever a miss leaves it in the pool: `marks` follows them (to the foot, rest, then forward and burst held
   * toward "leap here", near the surface); `charge` bursts straight at the falls whenever it has the energy, as the
   * playtester did after each miss.
   */
  function falls(seed: number, d: 'wild' | 'fieldGuide', mode: 'marks' | 'charge') {
    const w = quietReturn(seed, d);
    const v0 = fallsView(w)!;
    w.body.pos = { x: v0.poolStart + 2 + (seed % 5), y: -2.2, z: v0.notchZ + ((seed % 3) - 1) * 2 };
    w.body.yaw = 0;
    w.progress.fat = 1;
    const p = new Player(w);
    const fw = new FallsWay();
    let rested = false;
    let fails = 0;
    p.until(() => fallsView(w)!.passed || fallsView(w)!.sideOpen || w.status !== 'playing', 90, () => {
      const v = fallsView(w)!;
      const b = w.body;
      if (v.leapT !== null) return void p.letGo();
      if (v.failures !== fails) ((fails = v.failures), (rested = false));
      const depth = (ty: number): ('rise' | 'dive')[] => (b.pos.y < ty - 0.3 ? ['rise'] : b.pos.y > ty + 0.3 ? ['dive'] : []);
      if (mode === 'charge') {
        if (b.energy < 0.5) return void p.letGo();
        return void p.toward(v.face, v.notchZ, ['forward', 'burst', ...depth(-1)], 0.25);
      }
      const u = fw.point(w);
      if (!u) return void p.letGo();
      if (u.label === FALLS_LABELS.run) return void p.toward(u.at.x, u.at.z, Math.hypot(b.pos.x - u.at.x, b.pos.z - u.at.z) > 0.8 ? ['forward', ...depth(u.at.y)] : depth(u.at.y), 0.3);
      if (!rested && b.energy < 0.85) return void p.toward(u.at.x, u.at.z, b.pos.x < v.poolStart + 0.5 ? ['forward', ...depth(u.at.y)] : depth(u.at.y), 0.4);
      rested = true;
      p.toward(u.at.x + 3, u.at.z, ['forward', 'burst', ...depth(u.at.y)], 0.25);
    });
    const v = fallsView(w)!;
    return { leapt: v.passed && !v.sideOpen, tries: v.failures + (v.passed ? 1 : 0), fat: 1 - w.progress.fat };
  }

  it('following the marks clears by a leap far more often than charging the falls from where a miss left the fish (Wild)', async () => {
    const out: string[] = [];
    for (const d of ['wild', 'fieldGuide'] as const) {
      const sum = { marks: { leapt: 0, tries: 0, fat: 0 }, charge: { leapt: 0, tries: 0, fat: 0 } };
      const N = 20;
      for (let seed = 1; seed <= N; seed++)
        for (const mode of ['marks', 'charge'] as const) {
          const r = falls(seed, d, mode);
          sum[mode].leapt += r.leapt ? 1 : 0;
          sum[mode].tries += r.tries;
          sum[mode].fat += r.fat;
        }
      out.push(`${d}: marks leapt ${sum.marks.leapt}/${N}, ${(sum.marks.tries / N).toFixed(2)} tries, ${((sum.marks.fat / N) * 100).toFixed(1)}% fat; charge leapt ${sum.charge.leapt}/${N}, ${(sum.charge.tries / N).toFixed(2)} tries, ${((sum.charge.fat / N) * 100).toFixed(1)}% fat`);
      if (d === 'wild') {
        expect(sum.marks.leapt).toBeGreaterThanOrEqual(N * 0.8);
        expect(sum.charge.leapt).toBeLessThan(N * 0.3);
        expect(sum.marks.fat).toBeLessThan(sum.charge.fat);
      }
      await breathe();
    }
    if (process.env.HW_PRINT) console.log(out.join('\n'));
  }, 120_000);

  it('the marks show in the pool only, not once over, and not while a bear warns', () => {
    const w = quietReturn(4);
    const f = fallsView(w)!;
    const fw = new FallsWay();
    w.body.pos = { x: f.poolStart + 4, y: -2, z: f.notchZ };
    expect(fw.point(w)?.label).toBe(FALLS_LABELS.run);
    w.body.pos = { x: f.poolStart + 1, y: -2, z: f.notchZ };
    expect(fw.point(w)?.label).toBe(FALLS_LABELS.leap);
    w.body.pos = { x: f.rapidsStart - 4, y: -2, z: f.notchZ };
    expect(fw.point(w)).toBeNull();
    rs(w).falls.passed = true;
    w.body.pos = { x: f.poolStart + 1, y: -2, z: f.notchZ };
    expect(fw.point(w)).toBeNull();
  });
});

// ---------------------------------------------------------------- 5. the nets

describe('5. crowded nets: the track never points away from the gap ring, the next gap never sits on a ring', () => {
  const project = (x: number, _y: number, z: number) => ({ x: 0.5 + (z - 0) * 0.02, y: 0.5 - (x - 60) * 0.004, behind: false });
  const track = { off: 3, sense: 0.5, lost: false, pull: { x: 74, y: -2, z: -6 } };

  it('while a gap ring shows, the TRACK pull is that gap (and so no separate TRACK mark)', () => {
    const net = { gap: { x: 63, y: -2, z: 4 }, mesh: null };
    const t = trackForMarks(track, net)!;
    expect(t.pull).toEqual(net.gap);
    const ms = returnMarkers(t, net, project);
    expect(ms.some((m) => m.label === 'track')).toBe(false);
    expect(ms.some((m) => m.label === 'gap')).toBe(true);
    // No gap ring: the track as it was.
    expect(trackForMarks(track, { gap: null, mesh: null })!.pull).toEqual(track.pull);
  });

  it('the faint next gap is left out while mesh is right ahead, and when it would sit on the gap ring', () => {
    const withMesh = returnMarkers(null, { gap: { x: 63, y: -2, z: 4 }, mesh: { x: 63, y: -2, z: -1 }, next: { x: 74, y: -2, z: -1 } }, project);
    expect(withMesh.some((m) => m.label === 'next gap')).toBe(false);
    expect(withMesh.some((m) => m.label === 'net')).toBe(true);
    const onRing = returnMarkers(null, { gap: { x: 63, y: -2, z: 4 }, mesh: null, next: { x: 66, y: -2, z: 5 } }, project);
    expect(onRing.some((m) => m.label === 'next gap')).toBe(false);
    const apart = returnMarkers(null, { gap: { x: 63, y: -2, z: 4 }, mesh: null, next: { x: 74, y: -2, z: -10 } }, project);
    expect(apart.some((m) => m.label === 'next gap')).toBe(true);
  });
});

// ---------------------------------------------------------------- 6. the sculpin

describe('6. the sculpin: the chip and mark say when the alevin is against the stone', () => {
  function eggWorld(seed: number, difficulty: 'wild' | 'fieldGuide') {
    const { w: w0, p } = newWorld({ seed, difficulty });
    return new World(p, { fish: w0.fish, conditions: w0.conditions, difficulty, siblings: 0, seed: seed * 31 + 7, firstLife: true });
  }
  /** Face upstream (and crawl out of the pocket) until the sculpin's line. */
  function toSculpin(w: World, a: Player): boolean {
    return a.until((p) => p.saw('egg.sculpin'), 200, () => {
      const v = alevinView(w)!;
      if (v.threat === 'pocket' && v.flowHere < 0.9) return void a.hold('forward');
      a.hold(...(v.height > 0.02 ? (['dive'] as const) : []));
      a.faceKeys(wrapAngle(v.currentAngle + Math.PI), 0.25);
    });
  }

  it('following the chip and the "stone · hide" mark 0.8 s late, no alevin is taken; stopping a little short of the stone, many are', async () => {
    const out: string[] = [];
    for (const d of ['wild', 'fieldGuide'] as const) {
      let chipDead = 0;
      let shortDead = 0;
      let n = 0;
      for (let seed = 1; seed <= 30; seed++) {
        for (const mode of ['chip', 'short'] as const) {
          const w = eggWorld(seed, d);
          const a = new Player(w);
          if (!toSculpin(w, a) || w.status !== 'playing') continue;
          if (mode === 'chip') n++;
          let seen = '';
          let since = 0;
          let acting = '';
          let stone: { x: number; z: number; r: number } | null = null;
          a.letGo();
          a.until((p) => p.saw('egg.sculpinGone') || w.status !== 'playing', 40, () => {
            const v = alevinView(w)!;
            const dive = v.height > 0.01 ? (['dive'] as const) : [];
            since += 1 / SEC;
            if (mode === 'chip') {
              const chip = sculpinChipId(w);
              if (chip !== seen) ((seen = chip), (since = 0));
              if (since >= SCREEN) acting = seen;
              const at = acting === 'egg.cue.open' ? hidePoint(w) : null;
              if (at) a.toward(at.x, at.z, ['forward', ...dive], 0.3);
              else a.hold(...dive);
            } else {
              // The playtester's reading: crawl to the nearest big stone and stop when it looks close, 0.3 u out.
              if (since < SCREEN) return void a.letGo();
              stone ??= [...v.stones].sort((s, t) => Math.hypot(s.x - w.body.pos.x, s.z - w.body.pos.z) - s.r - (Math.hypot(t.x - w.body.pos.x, t.z - w.body.pos.z) - t.r))[0]!;
              if (Math.hypot(stone.x - w.body.pos.x, stone.z - w.body.pos.z) - stone.r > 0.3) a.toward(stone.x, stone.z, ['forward', ...dive], 0.3);
              else a.hold(...dive);
            }
          });
          if (w.status !== 'playing') {
            if (mode === 'chip') chipDead++;
            else shortDead++;
          }
        }
      }
      out.push(`${d}: following the chip ${chipDead}/${n} taken; stopping 0.3 u short ${shortDead}/${n}`);
      expect(n).toBeGreaterThan(20);
      expect(chipDead).toBe(0);
      expect(shortDead).toBeGreaterThan(0);
      await breathe();
    }
    if (process.env.HW_PRINT) console.log(out.join('\n'));
  }, 180_000);

  it('the chip words, tagged, and the near line no longer tells an alevin in the open it is against its stone', () => {
    for (const id of ['egg.cue.hidden', 'egg.cue.open', 'egg.cue.freeze']) {
      expect(CAPTIONS[id], id).toBeTruthy();
      expect(CLAIMS[id], id).toBeTruthy();
    }
    expect(CAPTIONS['egg.sculpinNear']).not.toMatch(/low against your stone/);
    expect(CAPTIONS['egg.sculpinNear']).toMatch(/stone/);
    expect(intent().forward).toBe(0);
  });
});
