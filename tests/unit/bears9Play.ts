/**
 * A screen-only literal player up the home river (AI playtests round 9, docs/aiplay/fixes-bears9.md): from the river
 * mouth, where a sibling takes over, to the lake, following the bears' marks as they are drawn (marksScreen.ts: the real
 * play camera, the marks laid out as play.ts lays them, read `lag` s late every half second; turn words are taps).
 *
 * Between bears it swims up the middle of the river (rapids in short bursts rock to rock, the falls with the test pilot,
 * a hook tapped off), as river8Play.ts does. At a river bear's warning it follows the out-of-reach mark ("let go of every
 * key, drift back" lets go; a swim mark is steered at), and once the hold chip shows (bearOutOfReach) holds its place
 * with ease off (S); on "It has swiped. Go now" it follows the go mark with a short burst. It counts every warning at it
 * by the bear that gave it, and the fat each bear cost from its first warning until the fish was past it.
 */
import { foundLineage } from '../../src/sim/lineage';
import type { Difficulty } from '../../src/sim/params';
import { World } from '../../src/sim/world';
import { bearEscapeView, bearOutOfReach, bearGoView, hookView, hotWaitView, returnLayout } from '../../src/sim/stages/return';
import { lakeHomeView, plumeAt, siteWater } from '../../src/sim/stages/returnLake';
import { activeThreats } from '../../src/render/threats';
import { threatMarkers } from '../../src/ui/vitals';
import { COOL_LABEL, coolMark, EscapeHold, escapeMark, goMark } from '../../src/ui/wayCues';
import { atLake } from './ft5Play';
import { FACE, fallsView, isLipBear, LIP_END, POOL_START, RAPIDS_START } from '../../src/sim/stages/falls';
import { returnWaterView } from '../../src/sim/stages/returnWater';
import type { ThreatMarker } from '../../src/ui/hudView';
import { fallsPilot, intent, params } from './helpers';
import { bearSource, MarkScreen, ScreenReader, type Source } from './marksScreen';
import { SEC, type Key } from './player';

export interface BearTally {
  id: number;
  x: number;
  lip: boolean;
  warnings: number;
  /** Fat spent from its first warning until the fish was past it (or died, or reached the lake). */
  fat: number;
  passed: boolean;
}

export interface BearsRun {
  outcome: 'lake' | 'dead' | 'time';
  cause: string | null;
  fat0: number;
  fatEnd: number;
  warnings: number;
  bears: BearTally[];
  seconds: number;
  x: number;
  /** Seconds of "go now" spent facing away from the go mark (more than 90 degrees off) before the fish turned to it. */
  goTurn: number;
  goWindows: number;
  /** Go windows whose mark lay more than 90 degrees off the fish's heading as "Go now" came. */
  goBehind: number;
  /** Highest heat stress, and seconds held (S) in water at or past the lethal temperature. */
  stressMax: number;
}

export interface RiverStart {
  set?: Record<string, number>;
  fat?: number;
  /** A stray adult (lineage.strayAdult), a sibling taking over at the river mouth. */
  stray?: boolean;
  /** Year conditions (flow, temperature) other than ordinary. */
  year?: { flow: number; temperature: number };
}

/** A fish at the home river's mouth (marker 1, where a sibling takes over), with `fat`. */
export function bearsWorld(seed: number, d: Difficulty, o: RiverStart = {}): World {
  const p = params(d);
  for (const [id, v] of Object.entries(o.set ?? {})) p.set(id, v);
  const l = foundLineage(p, { preset: 'quick', sex: 'F', name: 'Test', difficulty: d, seed });
  const w = new World(p, {
    fish: l.current,
    conditions: { flow: o.year?.flow ?? 1, temperature: o.year?.temperature ?? 1, oceanCrowding: 1, runSize: 1 },
    difficulty: d,
    siblings: 3,
    seed,
    startStage: 0,
    ...(o.stray ? { strayAdult: true } : {}),
  });
  if (!o.stray) w.debugJumpTo(4);
  w.startStage(4, 1);
  w.progress.fat = o.fat ?? 0.78;
  w.drainEvents();
  return w;
}

export interface PlayOpts {
  lag?: number;
  /** Seconds between reads, and how long a turn word's key is held (a person's turn at the keys). */
  period?: number;
  tap?: number;
  maxSeconds?: number;
  /**
   * As the playtests' players did (AI Wild playtest 9, T1614-1657): it reaches the out-of-reach spot swimming, so it
   * waits facing downstream (it turns to face down the river before it holds), and at "go now" it loses `goLost` s
   * circling before it reads the go mark rightly.
   */
  facingDown?: boolean;
  goLost?: number;
}

/** The bear's marks as play.ts draws them, with the cool-water mark (AI Wild playtest 9). */
export const bearsSource: Source = (w, project, s) => {
  const out = bearSource(w, project, s);
  const cool = coolMark(w, project);
  if (cool) out.push(cool);
  return out;
};

export function playBears(w: World, o: PlayOpts = {}): BearsRun {
  const lay = returnLayout(w)!;
  const screen = new MarkScreen(false);
  const r = new ScreenReader(w, screen, { lag: o.lag ?? 0.8, period: o.period ?? 0.5, tap: o.tap ?? 0.25 });
  const maxSeconds = o.maxSeconds ?? 420;
  const fat0 = w.progress.fat;
  const bears = new Map<number, BearTally & { fatAt: number }>();
  let warnings = 0;
  let phase: 'up' | 'wait' | 'go' = 'up';
  let goAt = -1;
  let goTurn = 0;
  let goWindows = 0;
  let goBehind = 0;
  let burstT = 0;
  let stressMax = 0;
  let held = false;
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const t0 = w.time;
  const branchZ = (x: number) => (x > lay.fork - 2 ? lay.homeMouth + lay.homeSide * lay.riverHalf * 0.5 : lay.homeMouth);
  const upKeys = (): Key[] => {
    const b = w.body;
    const x = b.pos.x;
    if (hookView(w)) return Math.round(w.time * SEC) % 18 === 0 ? [] : ['forward', 'burst'];
    const k: Key[] = ['forward'];
    let tx = x + 10;
    if (x > RAPIDS_START - 3 && x < POOL_START) {
      burstT -= 1 / SEC;
      if (burstT <= -1.2 && b.energy > 0.55) burstT = 0.9;
      if (burstT > 0) k.push('burst');
      tx = x + 8;
    }
    const want = Math.atan2(branchZ(tx) - b.pos.z, tx - x);
    let dd = want - b.yaw;
    while (dd > Math.PI) dd -= 2 * Math.PI;
    while (dd < -Math.PI) dd += 2 * Math.PI;
    if (Math.abs(dd) > 0.15) k.push(dd > 0 ? 'right' : 'left');
    if (b.pos.y < -2.5) k.push('rise');
    else if (b.pos.y > -0.9) k.push('dive');
    return k;
  };
  while (w.status === 'playing' && w.time - t0 < maxSeconds) {
    const b = w.body;
    const x = b.pos.x;
    if (x > lay.riverEnd + 2) break;
    const fatBefore = w.progress.fat;
    stressMax = Math.max(stressMax, returnWaterView(w)?.stress ?? 0);
    const lipWarn = w.live('bear').find((e) => isLipBear(e) && (e.state === 'warn' || e.state === 'strike'));
    const inFalls = x > RAPIDS_START - 3 && x < LIP_END && !fallsView(w)!.passed;
    if (phase === 'up' && inFalls && x >= POOL_START - 0.5) {
      // The plunge pool: the lip bear's line ("drop deep into the pool"), else the test pilot's run and leap.
      screen.frame(w, bearsSource);
      const pilot = lipWarn && x < FACE ? intent({ dive: true }) : fallsPilot(w);
      if (pilot) {
        w.step(pilot);
        r.pl.seen.push(...w.drainEvents());
      } else {
        r.step(bearsSource, () => undefined, () => upKeys());
      }
    } else {
      const n = r.pl.seen.length;
      r.step(
        bearsSource,
        (ms: ThreatMarker[]) => (phase === 'go' ? ms.find((m) => m.label.startsWith('go now')) : phase === 'wait' ? (ms.find((m) => m.label.startsWith('out of reach')) ?? ms.find((m) => m.label.startsWith(COOL_LABEL))) : undefined),
        (m) => {
          if (phase === 'wait') {
            // "too warm to wait here: drop back to cool water (marked)": swim to it, then hold there.
            const cool = hotWaitView(w)?.cool;
            if (m?.label.startsWith(COOL_LABEL) && cool && Math.hypot(cool.at.x - b.pos.x, cool.at.z - b.pos.z) > 1.2) return (m.dy ?? 0) < -0.6 ? ['dive'] : [];
            if (bearOutOfReach(w)) {
              if (o.facingDown && !held) {
                const dd = wrap(Math.PI - b.yaw);
                if (Math.abs(dd) > 0.3) return [dd > 0 ? 'right' : 'left', 'easeOff'];
                held = true;
              }
              return ['easeOff'];
            }
            if (m?.kind === 'drift') return [];
            if (!m) return ['easeOff'];
            return [];
          }
          if (phase === 'go') {
            if (w.time < goAt + (o.goLost ?? 0)) return ['forward', 'left'];
            const k: Key[] = [];
            if (w.time >= goAt + (o.goLost ?? 0) + r.lag && w.time < goAt + (o.goLost ?? 0) + r.lag + 1) k.push('burst');
            if (!m) return upKeys();
            return k;
          }
          return upKeys();
        },
      );
      for (const e of r.pl.seen.slice(n)) {
        if (e.type === 'warning' && e.key === 'bear') {
          warnings++;
          const bear = w.live('bear').filter((q) => q.state === 'warn').sort((a, c) => Math.abs(a.pos.x - x) - Math.abs(c.pos.x - x))[0];
          if (bear) {
            const t = bears.get(bear.id) ?? { id: bear.id, x: bear.pos.x, lip: isLipBear(bear), warnings: 0, fat: 0, passed: false, fatAt: fatBefore };
            t.warnings++;
            bears.set(bear.id, t);
          }
          if (!lipWarn || x < POOL_START - 1) {
            phase = 'wait';
            held = false;
          }
        }
        if (e.key === 'return.bearGo') {
          phase = 'go';
          goAt = w.time;
          goWindows++;
          const g = bearGoView(w);
          if (g && Math.abs(wrap(Math.atan2(g.at.z - b.pos.z, g.at.x - b.pos.x) - b.yaw)) > Math.PI / 2) goBehind++;
        }
      }
      if (phase === 'go') {
        const g = bearGoView(w);
        if (!g) phase = 'up';
        else if (w.time > goAt + r.lag) {
          const want = Math.atan2(g.at.z - b.pos.z, g.at.x - b.pos.x);
          let dd = want - b.yaw;
          while (dd > Math.PI) dd -= 2 * Math.PI;
          while (dd < -Math.PI) dd += 2 * Math.PI;
          if (Math.abs(dd) > Math.PI / 2) goTurn += 1 / SEC;
        }
      }
      if (phase === 'wait' && !w.live('bear').some((q) => !isLipBear(q) && (q.state === 'warn' || q.state === 'strike')) && !bearGoView(w)) phase = 'up';
    }
    // Past a bear: its tally closes.
    for (const t of bears.values()) {
      if (t.passed) continue;
      t.fat += fatBefore - w.progress.fat;
      if (w.body.pos.x > t.x + 4) t.passed = true;
    }
  }
  const outcome = w.status === 'dead' ? 'dead' : w.body.pos.x > lay.riverEnd + 2 ? 'lake' : 'time';
  return {
    outcome,
    cause: w.deathCause ?? null,
    fat0,
    fatEnd: w.progress.fat,
    warnings,
    bears: [...bears.values()].map(({ fatAt: _f, ...t }) => t),
    seconds: w.time - t0,
    x: w.body.pos.x,
    goTurn,
    goWindows,
    goBehind,
    stressMax,
  };
}

// ---------------------------------------------------------------- the lake's home bear, from the screen

/**
 * The home site's bear in the lake (AI Wild playtest 9, T1542-1550: Tern came along the home water with 8% fat, drifted
 * back as the out-of-reach mark said, the mark changed to "turn right" and the fish swam into the swipe). The fish comes
 * in along the home water from 14 u out with `fat`; on the warning it follows the out-of-reach mark as drawn ("let go"
 * lets go, a swim mark is steered at), holds (S) once out of reach, and on "Go now" follows the go mark. `before`: the
 * out-of-reach spot as the build before drew it, chosen afresh every frame. Counts how often the shown spot jumped
 * (more than 1.5 u) and its words changed between drift and swim within one warning.
 */
export function lakeBearScreen(seed: number, d: Difficulty, before: boolean, fat = 0.08, out = 14, late = 0.8, set: Record<string, number> = {}): { out: 'home' | 'taken' | 'stuck' | 'starved'; jumps: number; flips: number; warnings: number; marks: number; drifts: number } {
  const { w, lay, home, bear } = atLake(seed, d, set);
  w.progress.fat = fat;
  const water = siteWater(home);
  const start = plumeAt(lay, home, Math.max(0, 1 - out / Math.max(1, Math.hypot(water.x - lay.start, water.z))));
  w.body.pos = { x: start.x, y: -1.5, z: start.z };
  w.body.yaw = Math.atan2(water.z - start.z, water.x - start.x);
  const screen = new MarkScreen(false);
  const r = new ScreenReader(w, screen);
  const source: Source = before ? (ww, project, s) => [...threatMarkers(activeThreats(ww), project, ww.body.pos), escapeMark(ww, project, bearEscapeView(ww)), goMark(ww, project, s.goHold.view(ww))].filter((m): m is ThreatMarker => !!m) : bearSource;
  let phase: 'up' | 'wait' | 'go' = 'up';
  let jumps = 0;
  let flips = 0;
  let last: { x: number; z: number; drift: boolean } | null = null;
  let warnings = 0;
  let warnAt = -Infinity;
  let marks = 0;
  let drifts = 0;
  const hold = new EscapeHold();
  for (let i = 0; i < 40 * SEC && w.status === 'playing'; i++) {
    const n = r.pl.seen.length;
    r.step(
      source,
      (ms) => (phase === 'go' ? ms.find((m) => m.label.startsWith('go now')) : phase === 'wait' ? ms.find((m) => m.label.startsWith('out of reach')) : undefined),
      (m) => {
        // The warning is read `late` s after it comes: until then the fish swims on as it was (Tern held W 1.2 s).
        if (phase === 'wait' && w.time >= warnAt + late) {
          if (bearOutOfReach(w)) return ['easeOff'];
          if (m?.kind === 'drift' || !m) return [];
          return [];
        }
        if (phase === 'go' && m) return [];
        const v = lakeHomeView(w);
        const at = v?.pull ?? water;
        const want = Math.atan2(at.z - w.body.pos.z, at.x - w.body.pos.x);
        const dd = Math.atan2(Math.sin(want - w.body.yaw), Math.cos(want - w.body.yaw));
        return Math.abs(dd) > 0.15 ? ['forward', dd > 0 ? 'right' : 'left'] : ['forward'];
      },
    );
    for (const e of r.pl.seen.slice(n)) {
      if (e.type === 'warning' && e.key === 'bear') {
        phase = 'wait';
        last = null;
        warnings++;
        warnAt = w.time;
      }
      if (e.key === 'return.bearGo') phase = 'go';
    }
    if (phase === 'go' && !bearGoView(w)) phase = 'up';
    if (phase === 'wait' && !w.live('bear').some((b) => b.state === 'warn' || b.state === 'strike')) phase = 'up';
    // What the screen shows for the out-of-reach spot this frame.
    const e = before ? bearEscapeView(w) : hold.view(w);
    if (e && phase === 'wait') {
      marks++;
      if (e.drift) drifts++;
      if (last && Math.hypot(e.at.x - last.x, e.at.z - last.z) > 1.5) jumps++;
      if (last && e.drift !== last.drift) flips++;
      last = { x: e.at.x, z: e.at.z, drift: e.drift };
    }
  }
  void bear;
  const status = w.status as string;
  return { out: status === 'stageComplete' ? 'home' : status === 'dead' ? (w.deathCause === 'bear' ? 'taken' : 'starved') : 'stuck', jumps, flips, warnings, marks: marks / SEC, drifts: drifts / SEC };
}
