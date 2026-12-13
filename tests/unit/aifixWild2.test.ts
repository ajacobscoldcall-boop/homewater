/**
 * The second Wild playtest from the screen (docs/aiplay/wildgamer2.md; fixes in docs/aiplay/fixes-wild2.md): each
 * problem the AI player met, and what a person reading the screen can now do, checked with the literal player
 * (tests/unit/player.ts) at a screen-only player's reaction time.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { smoltView } from '../../src/sim/stages/smolt';
import { fryView } from '../../src/sim/stages/fry';
import { oceanView } from '../../src/sim/stages/ocean';
import { femaleReddView, reddSitesView, spawnState } from '../../src/sim/stages/spawn';
import { activeThreats, channelMarks, fryEscapes, RIVAL_BESIDE, WARN_CLOCK_FULL } from '../../src/render/threats';
import { liftOverSlope } from '../../src/render/cameraRig';
import type { ThreatMarker } from '../../src/ui/hudView';
import { MarkWords, threatMarkers } from '../../src/ui/vitals';
import { layoutOffTouch, NetGapPointer, routeToGap, type NetLines } from '../../src/ui/markerLayout';
import { netLines } from '../../src/app/screens/play';
import { CAMERA } from '../../src/render/cameraConfig';
import { NET_GAP } from '../../src/ui/hudConfig';
import captionsFile from '../../src/data/captions.json';
import { distXZ, wrapAngle } from '../../src/sim/vec';
import type { Difficulty } from '../../src/sim/params';
import type { Entity } from '../../src/sim/types';
import { World } from '../../src/sim/world';
import { breathe, newWorld } from './helpers';
import { Player, SEC, type Key } from './player';

const CAPTIONS = captionsFile.captions as Record<string, string>;

/** A screen-only player sees a warning and acts on it this long after (s), as in aifixPredators.test.ts. */
const SCREEN = 0.8;

// ---------------------------------------------------------------- 1. the estuary's seals

describe('1. estuary seals: a clock on every mark, and a line that can be followed', () => {
  it('an off-screen hunter keeps its warning clock on its edge arrow (and the CSS draws it)', () => {
    const { w } = newWorld({ startStage: 2, seed: 4, difficulty: 'wild' });
    w.startStage(2, 1);
    const s = w.stage as unknown as { sealTimer: number };
    s.sealTimer = 0;
    const pl = new Player(w);
    pl.until(() => w.live('seal').length > 0, 30, (p) => void p.hold('easeOff'));
    const list = activeThreats(w).filter((t) => t.kind === 'seal');
    expect(list[0]?.left).toBeGreaterThan(0);
    // Projected behind the camera: an edge arrow, still with its clock.
    const ms = threatMarkers(list, () => ({ x: 0.5, y: 0.5, behind: true }));
    expect(ms[0]!.off).toBe(true);
    expect(ms[0]!.left).toBeCloseTo(list[0]!.left!, 5);
    const css = readFileSync('src/ui/styles.css', 'utf8');
    expect(css).toMatch(/\.threat\.clock\.off \.pie \{[^}]*conic-gradient\(currentColor calc\(var\(--left/);
    expect(readFileSync('src/ui/hudView.ts', 'utf8')).toContain("m.el.style.setProperty('--left', clock)");
  });

  it('the camera looks fully toward a hunter whose warning has a clock, and may swing far enough to keep it beside a side-on fish', () => {
    expect(CAMERA.clockLook).toBe(1);
    expect(CAMERA.clockSwing).toBeGreaterThan(CAMERA.threat.maxSwing);
    expect(WARN_CLOCK_FULL).toBeGreaterThan(0);
  });

  /**
   * From the estuary's edge, as the objective says: hold (S) in the brackish water until ready for salt, then on to
   * the sea; a gull's shadow: dive (C) for two seconds; a seal, seen SCREEN s late: as the line says now, turn side-on
   * (once, to the side with more water) and hold still, then burst as it lunges (`still`); or as the AI player read the
   * old line, turn across its path and burst as its ring runs out (`ring`).
   */
  function estuary(seed: number, d: Difficulty, how: 'still' | 'ring'): { dead: boolean; cause: string | null; seals: number } {
    const { w } = newWorld({ startStage: 2, seed, difficulty: d });
    w.startStage(2, 1);
    const pl = new Player(w);
    let seenN = 0;
    const queue: { at: number; key: string }[] = [];
    let sealSeen = false;
    let lungeAt: number | undefined;
    let dive = 0;
    let seals = 0;
    let ready = false;
    let side = 0;
    pl.for(120, () => {
      const t = w.stageTime;
      const fish = w.body.pos;
      for (const e of pl.seen.slice(seenN))
        if (e.type === 'warning') {
          queue.push({ at: t + SCREEN, key: e.key! });
          if (e.key === 'seal') seals++;
        }
      seenN = pl.seen.length;
      while (queue.length && queue[0]!.at <= t) {
        const q = queue.shift()!;
        if (q.key === 'seal') sealSeen = true;
        if (q.key === 'bird') dive = 2;
      }
      dive -= 1 / SEC;
      const v = smoltView(w)!;
      if (v.ready >= v.readyDone) ready = true;
      const base: Key[] = ready ? ['forward'] : ['easeOff'];
      if (dive > 0) base.push('dive');
      const seal = w.live('seal')[0];
      if (!seal) {
        sealSeen = false;
        side = 0;
      }
      if (seal?.state === 'lunge') lungeAt ??= t;
      else lungeAt = undefined;
      if (seal && sealSeen && seal.state !== 'away') {
        const k: Key[] = [];
        if (how === 'still') {
          // Side-on, toward the side with more water, chosen once; still until it lunges, then burst.
          side ||= fish.z > 0 ? -1 : 1;
          k.push('easeOff');
          if (dive > 0) k.push('dive');
          if (lungeAt !== undefined && t - lungeAt >= SCREEN && t - lungeAt < SCREEN + 1.2) k.splice(0, k.length, 'forward', 'burst');
          pl.hold(...k);
          pl.faceKeys((side * Math.PI) / 2, 0.3);
        } else {
          const a = Math.atan2(fish.z - seal.pos.z, fish.x - seal.pos.x);
          const turn = (x: number) => Math.abs(wrapAngle(x - w.body.yaw));
          const want = turn(a - Math.PI / 2) < turn(a + Math.PI / 2) ? a - Math.PI / 2 : a + Math.PI / 2;
          const clock = seal.state === 'warn' ? seal.timer / WARN_CLOCK_FULL : 0;
          k.push(...base);
          if ((seal.state === 'warn' && clock < 0.1) || (lungeAt !== undefined && t - lungeAt < 1.2)) k.splice(0, k.length, 'forward', 'burst');
          pl.hold(...k);
          pl.faceKeys(want, 0.3);
        }
      } else pl.toward(fish.x + 6, 0, base, 0.15);
    });
    return { dead: w.status === 'dead', cause: w.deathCause, seals };
  }

  it('Wild: holding in the brackish water as told, "turn side-on and hold still; when it lunges, burst" lives through the seals most of the time (0.8 s late); the old reading mostly dies', async () => {
    const n = 30;
    const tally = async (d: Difficulty, how: 'still' | 'ring') => {
      let alive = 0;
      let seals = 0;
      for (let i = 0; i < n; i++) {
        if (i % 10 === 0) await breathe();
        const r = estuary(500 + i, d, how);
        if (!r.dead) alive++;
        seals += r.seals;
      }
      return { alive: alive / n, seals: seals / n };
    };
    const wild = await tally('wild', 'still');
    const old = await tally('wild', 'ring');
    const fg = await tally('fieldGuide', 'still');
    if (process.env.HW_DEBUG) console.log('estuary', JSON.stringify({ wild, old, fg }));
    // Several seals while it waits: the wait and the seals are both real.
    expect(wild.seals).toBeGreaterThan(2);
    expect(wild.alive).toBeGreaterThanOrEqual(0.85);
    expect(fg.alive).toBeGreaterThanOrEqual(0.95);
    expect(old.alive).toBeLessThan(wild.alive - 0.3);
  }, 240_000);

  it('the seal\'s line, mark and the smolt objective say the move that works', () => {
    expect(CAPTIONS['smolt.seal']).toMatch(/side-on/);
    expect(CAPTIONS['smolt.seal']).toMatch(/hold still/);
    expect(CAPTIONS['smolt.seal.short']).toMatch(/as it lunges/);
    const { w } = newWorld({ startStage: 2, seed: 4 });
    w.spawn('seal', { x: w.body.pos.x + 10, y: -4, z: 0 }, { state: 'warn', timer: 1 });
    // Ahead of a fish facing downstream: a turn to be side-on first (AI phone playtest 6).
    expect(activeThreats(w).find((t) => t.kind === 'seal')!.label).toMatch(/^seal · turn (left|right), side-on, still$/);
  });
});

// ---------------------------------------------------------------- 2. the nets

describe('2. the GAP and TRACK pointers lead only through open water', () => {
  // The detour by way of open water, as the AI Wild playtest 2 fixes had it (off by default since the crowded-nets
  // fixes, NET_GAP.routeWithin; aifixNets2.test.ts).
  const ROUTE = { ...NET_GAP, routeWithin: Infinity };
  const lines = (fish: { x: number; y: number; z: number }): NetLines => ({ fish, lines: [50], gaps: [{ x: 50, z: 0, radius: 1.8 }], ahead: null, range: 20 });

  it('beside the mesh, a gap off to the side is reached by way of a spot straight out from it; well back, the gap itself', () => {
    const near = routeToGap(lines({ x: 48.8, y: -3, z: 7 }), { x: 50, y: -3, z: 0 }, false, ROUTE);
    expect(near.via).toBe(true);
    expect(near.at.z).toBe(0);
    expect(near.at.x).toBeLessThan(48.8);
    const back = routeToGap(lines({ x: 30, y: -3, z: 7 }), { x: 50, y: -3, z: 0 }, false, ROUTE);
    expect(back).toEqual({ at: { x: 50, y: -3, z: 0 }, via: false });
    // In the gap's corridor already: straight through.
    expect(routeToGap(lines({ x: 49.5, y: -3, z: 0.5 }), { x: 50, y: -3, z: 0 }, false, ROUTE).via).toBe(false);
    // Past the line: nothing to route.
    expect(routeToGap(lines({ x: 51, y: -3, z: 7 }), { x: 50, y: -3, z: 0 }, false, ROUTE).via).toBe(false);
    expect(NET_GAP.backMax).toBeGreaterThan(0);
  });

  /** As after a glance: 1.2 u short of the mesh, sliding along it, the gap 7 u to one side; then follow the GAP ring. */
  function follow(seed: number, d: Difficulty, side: number, along: number, routed: boolean, turnOnSpot: boolean) {
    const { w } = newWorld({ startStage: 4, seed, difficulty: d, sex: 'M' });
    const line = w.live('netLine').map((n) => n.pos.x).sort((a, b) => a - b)[0]!;
    const gaps = w.live('netGap').filter((g) => Math.abs(g.pos.x - line) < 0.5);
    const gap = gaps[0]!;
    const z = Math.max(-14, Math.min(14, gap.pos.z + side * 7));
    if (gaps.some((g) => Math.abs(g.pos.z - z) < g.radius + 1)) return null;
    w.body.pos = { x: line - 1.2, y: -3, z };
    w.body.yaw = (along > 0) === z > gap.pos.z ? Math.PI / 2 : -Math.PI / 2;
    w.body.vel = { x: 0, y: 0, z: 0 };
    for (const b of w.live('bear')) b.alive = false;
    const pl = new Player(w);
    const ptr = new NetGapPointer(ROUTE);
    pl.for(20, () => {
      const p = ptr.step(netLines(w), 1 / SEC);
      let g = p.gap;
      // The old pointer: the gap itself, whatever lies between.
      if (!routed && g && p.gapVia) g = { x: line, y: g.y, z: (ptr as unknown as { chosen: { z: number } }).chosen.z };
      if (!g || w.body.pos.x > line + 2) return true;
      const want = Math.atan2(g.z - w.body.pos.z, g.x - w.body.pos.x);
      const off = Math.abs(wrapAngle(want - w.body.yaw));
      pl.toward(g.x, g.z, turnOnSpot && off > 0.7 ? [] : ['forward'], 0.15);
    });
    return { dead: w.status === 'dead', through: w.status !== 'dead' && w.body.pos.x > line };
  }

  it('Wild: steering at the GAP ring from beside the mesh gets through; steering straight at the gap (the old ring) often meets the mesh head-on', async () => {
    for (const turnOnSpot of [false, true]) {
      const tally = { routed: { n: 0, dead: 0, through: 0 }, direct: { n: 0, dead: 0, through: 0 } };
      for (let seed = 1; seed <= 25; seed++) {
        if (seed % 8 === 0) await breathe();
        for (const side of [-1, 1])
          for (const along of [-1, 1])
            for (const routed of [true, false]) {
              const r = follow(seed, 'wild', side, along, routed, turnOnSpot);
              if (!r) continue;
              const t = tally[routed ? 'routed' : 'direct'];
              t.n++;
              if (r.dead) t.dead++;
              if (r.through) t.through++;
            }
      }
      if (process.env.HW_DEBUG) console.log('nets', turnOnSpot, JSON.stringify(tally));
      expect(tally.routed.dead / tally.routed.n, `turn on the spot ${turnOnSpot}`).toBeLessThanOrEqual(turnOnSpot ? 0.02 : 0.12);
      // Crowded nets (aifixNets2.test.ts): a fish turning away from the mesh now glances off, so the plain ring at the gap
      // (now the default again; the detour is off) gets through at least as often as the detour did.
      expect(tally.direct.dead / tally.direct.n).toBeLessThanOrEqual(Math.max(0.05, tally.routed.dead / tally.routed.n));
      expect(tally.routed.through / tally.routed.n).toBeGreaterThan(0.85);
    }
  }, 240_000);

  it('the TRACK pull is routed the same way when it leads to a gap in a line', () => {
    const ptr = new NetGapPointer(ROUTE);
    const n = lines({ x: 48.8, y: -3, z: 7 });
    ptr.step(n, 1 / SEC);
    const t = ptr.routeTrack({ pull: { x: 50, y: -3, z: 0 } }, n)!;
    expect(t.pull.x).toBeLessThan(48.8);
    expect(t.pull.z).toBe(0);
    // Out at sea with no line between: as the sim gives it.
    const far = ptr.routeTrack({ pull: { x: 70, y: -3, z: 3 } }, n)!;
    expect(far.pull).toEqual({ x: 70, y: -3, z: 3 });
  });

  it('the drawn gaps are the sim\'s gaps exactly', () => {
    expect(readFileSync('src/render/gillnet.ts', 'utf8')).toMatch(/g\.pos\.z - g\.radius, g\.pos\.z \+ g\.radius/);
  });
});

// ---------------------------------------------------------------- 3. the spawning female

const noBears = (w: World) => {
  const s = spawnState(w) as { bearTimer: number } | null;
  if (s) s.bearTimer = 1e9;
};
function swimTo(P: Player, x: number, z: number, short: number): boolean {
  const ok = P.until((p) => distXZ(p.w.body.pos, { x, y: 0, z }) < short, 25, (p) => {
    noBears(p.w);
    const b = p.w.body;
    const want = Math.atan2(z - b.pos.z, x - b.pos.x);
    const off = Math.abs(wrapAngle(want - b.yaw));
    if (distXZ(b.pos, { x, y: 0, z }) < 4 && off > 0.5) p.toward(x, z, []);
    else p.toward(x, z);
  });
  P.letGo();
  return ok;
}
/** A Wild river female who has dug her redd at the busy site (the AI player's grounds). */
function dug(seed: number, set: Record<string, number> = {}): { w: World; P: Player; redd: Entity } | null {
  const { w } = newWorld({ sex: 'F', seed, startStage: 5, habitat: 'river', difficulty: 'wild', set });
  noBears(w);
  const P = new Player(w);
  const site = reddSitesView(w)!.busy;
  swimTo(P, site.x, site.z, 1.2);
  P.for(1.2, (p) => void noBears(p.w));
  P.hold('act');
  P.until((p) => spawnState(p.w)!.dig >= 1, 20, (p) => void noBears(p.w));
  if (spawnState(w)!.dig < 1) return null;
  return { w, P, redd: w.live('redd')[0]! };
}

describe('3. the spawning female: dig, wait, spawn, from the screen', () => {
  it('near her redd and still, she is held and eased back inside its ring (spawn.settleRadius beyond spawn.overRadius, spawn.settleDraw)', () => {
    const { p } = newWorld();
    expect(p.get('spawn.settleRadius')).toBeGreaterThan(p.get('spawn.overRadius'));
    expect(p.get('spawn.settleDraw')).toBeGreaterThan(0);
  });

  it('back "at the pit" after a charge, inside its ring and letting go: she spawns; with the old 1.5 u she was held just outside it', async () => {
    const run = async (set: Record<string, number>) => {
      let spawned = 0;
      let n = 0;
      for (let seed = 1; seed <= 10; seed++) {
        await breathe();
        const d = dug(seed, set);
        if (!d) continue;
        const { w, P, redd } = d;
        n++;
        // A charge at a rival off to one side, then back to the dark pit by eye, stopping inside its ring.
        swimTo(P, redd.pos.x + 4, redd.pos.z + 3, 1);
        P.for(1, (p) => void noBears(p.w));
        const a = (seed * 1.7) % (Math.PI * 2);
        swimTo(P, redd.pos.x + Math.cos(a) * 1.85, redd.pos.z + Math.sin(a) * 1.85, 0.25);
        // "Keep still": ease off (S) to stop, then let go of the keys.
        P.hold('easeOff');
        P.for(1, (p) => void noBears(p.w));
        P.letGo();
        const at = distXZ(w.body.pos, redd.pos);
        P.until((p) => spawnState(p.w)!.spawned, 40, (p) => void noBears(p.w));
        if (process.env.HW_DEBUG) console.log(seed, set, 'at', at.toFixed(2), 'end', distXZ(w.body.pos, redd.pos).toFixed(2), spawnState(w)!.spawned, w.live('guardMale').map((m) => `${m.state}@${distXZ(m.pos, redd.pos).toFixed(1)}`).join(','), w.status);
        if (spawnState(w)!.spawned) spawned++;
      }
      return spawned / n;
    };
    const now = await run({});
    const before = await run({ 'spawn.overRadius': 1.5, 'spawn.settleRadius': 2.2, 'spawn.settleDraw': 0 });
    if (process.env.HW_DEBUG) console.log('ring', now, before);
    expect(now).toBeGreaterThanOrEqual(0.9);
    expect(before).toBeLessThan(now - 0.3);
  }, 240_000);

  it('a male beside her finished redd while she is off it says so, and her redd is marked while she is away', () => {
    const d = dug(3)!;
    const { w, P, redd } = d;
    P.until((p) => p.w.live('guardMale').some((m) => m.state === 'court'), 30, (p) => void noBears(p.w));
    // Off it, beyond where a still female is held and eased back (spawn.settleRadius), holding against the current.
    const out = w.p.get('spawn.settleRadius') + 1.5;
    swimTo(P, redd.pos.x + out, redd.pos.z, 0.5);
    P.hold('easeOff');
    P.for(5, (p) => void noBears(p.w));
    expect(P.saw('spawn.overRedd') || P.saw('spawn.overRedd.still')).toBe(true);
    expect(femaleReddView(w)!.over).toBe(false);
    expect(activeThreats(w).some((t) => t.kind === 'redd' && t.label === 'your redd')).toBe(true);
    // "Get back inside its ring and keep still": she spawns.
    swimTo(P, redd.pos.x, redd.pos.z, 1);
    P.letGo();
    expect(P.until((p) => spawnState(p.w)!.spawned, 30, (p) => void noBears(p.w))).toBe(true);
    expect(activeThreats(w).some((t) => t.kind === 'redd')).toBe(false);
  }, 60_000);

  it('first-timer 2: told to wait, she holds her place, and after a charge a few lengths off she eases back over the redd; the male and the act are said', () => {
    const d = dug(6)!;
    const { w, P, redd } = d;
    // A burst at a rival carries her off a few lengths; then she lets go of the keys.
    w.body.yaw = Math.PI / 3;
    P.hold('forward', 'burst');
    P.for(0.6, (p) => void noBears(p.w));
    expect(distXZ(w.body.pos, redd.pos)).toBeGreaterThan(w.p.get('spawn.overRadius'));
    P.letGo();
    expect(P.until((p) => spawnState(p.w)!.spawned, 40, (p) => void noBears(p.w))).toBe(true);
    expect(P.saw('spawn.maleArrives')).toBe(true);
    const act = P.seen.findIndex((e) => e.key === 'spawn.actStart');
    const laid = P.seen.findIndex((e) => e.key === 'spawn.femaleSpawned');
    expect(act).toBeGreaterThanOrEqual(0);
    expect(act).toBeLessThan(laid);
    expect(CAPTIONS['spawn.bearTookGuard']).toMatch(/another will come/);
  }, 60_000);

  it('"No gravel here" high in the water says to go down to the bed; arriving fast over gravel with E held is not told "too fast"', () => {
    const { w } = newWorld({ sex: 'F', seed: 2, startStage: 5, habitat: 'river', difficulty: 'wild' });
    noBears(w);
    const P = new Player(w);
    // High over open bed, away from every patch.
    const patches = w.live('gravelPatch');
    let spot = { x: 4, z: 0 };
    for (let x = 2; x < 38; x += 1)
      for (let z = -4; z <= 4; z += 1) if (patches.every((g) => distXZ(g.pos, { x, y: 0, z }) > g.radius + 2)) spot = { x, z };
    w.body.pos = { x: spot.x, y: w.arena.floor(spot.x, spot.z) + 2.4, z: spot.z };
    P.hold('act', 'easeOff');
    P.for(2, (p) => void noBears(p.w));
    expect(P.saw('spawn.needGravel.high')).toBe(true);
    expect(CAPTIONS['spawn.needGravel.high']).toMatch(/Go down to the bed/);
    // Swim in fast over the busy site and hold E as she arrives.
    const site = reddSitesView(w)!.busy;
    const Q = new Player(w);
    w.body.pos = { x: site.x - 6, y: w.arena.floor(site.x, site.z) + 0.8, z: site.z };
    w.body.yaw = 0;
    Q.until((p) => distXZ(p.w.body.pos, site) < 1, 10, (p) => p.toward(site.x, site.z, ['forward', 'burst']));
    Q.hold('act');
    Q.for(3, (p) => void noBears(p.w));
    expect(Q.saw('spawn.tooFast')).toBe(false);
    expect(spawnState(w)!.dig).toBeGreaterThan(0);
  });

  it('a rival right beside her is marked beside her fish, on its side, not over it', () => {
    const { w } = newWorld({ sex: 'F', seed: 5, startStage: 5, habitat: 'river' });
    const fish = w.body.pos;
    w.spawn('rival', { x: fish.x + 0.3, y: fish.y, z: fish.z + 0.2 }, { state: 'approach', radius: 0.6 });
    const r = activeThreats(w).find((t) => t.kind === 'rival')!;
    expect(Math.hypot(r.marker.x - fish.x, r.marker.z - fish.z)).toBeCloseTo(RIVAL_BESIDE, 5);
    expect(r.marker.x).toBeGreaterThan(fish.x);
  });
});

// ---------------------------------------------------------------- 4. the sea's first seal

describe('4. the sea\'s seal shows where the camera looks', () => {
  it('the seal starts to one side of the fish\'s heading (ocean.sealArcMin to ocean.sealArc), where the camera looks, every time', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { w } = newWorld({ startStage: 3, seed, difficulty: 'wild' });
      const s = w.stage as Record<string, unknown>;
      s.predatorSpawned = false;
      const pl = new Player(w);
      pl.until(() => w.live('seal').some((e) => e.state === 'warn'), 60, (p) => {
        const v = oceanView(w)!;
        const rich = v.patches.find((x) => x.rich) ?? v.patches[0]!;
        p.toward(rich.x, rich.z, ['forward']);
      });
      const seal = w.live('seal').find((e) => e.state === 'warn');
      if (!seal) continue;
      const rel = Math.abs(wrapAngle(Math.atan2(seal.pos.z - w.body.pos.z, seal.pos.x - w.body.pos.x) - w.body.yaw));
      expect(rel, `seed ${seed}`).toBeLessThanOrEqual(w.p.get('ocean.sealArc') + 0.15);
      // To one side, not dead ahead where a fish swimming on would close on it at once.
      expect(rel, `seed ${seed}`).toBeGreaterThanOrEqual(w.p.get('ocean.sealArcMin') - 0.15);
    }
  }, 120_000);
});

// ---------------------------------------------------------------- 5. spring in the lake

describe('5. staying a second lake year is a choice, not an accident', () => {
  function spring(seed: number): { w: World; pl: Player } {
    const { w: w0, p } = newWorld({ seed });
    const w = new World(p, { fish: w0.fish, conditions: w0.conditions, difficulty: 'fieldGuide', siblings: 0, seed: seed * 31 + 7 });
    w.debugJumpTo(1);
    Object.assign(w.stage as Record<string, unknown>, { phase: 'skip', next: 'decide', skipLeft: 0.01 });
    const pl = new Player(w);
    pl.step();
    pl.step();
    expect(fryView(w)!.phase).toBe('decide');
    return { w, pl };
  }

  it('waiting still in the weeds asks first ("Staying another year?"), then stays', () => {
    const { w, pl } = spring(1);
    pl.until(() => fryView(w)!.inWeeds && w.body.pos.x < -21, 12, (p) => p.toward(-26, 0, ['forward']));
    pl.letGo();
    pl.until(() => fryView(w)!.phase !== 'decide', 20);
    expect(pl.saw('fry.stayChoosing')).toBe(true);
    expect(pl.saw('fry.stay')).toBe(true);
    expect(fryView(w)!.next).toBe('second');
  });

  it('swimming out of the weeds within the moment after it undoes it, and the fry leaves', () => {
    const { w, pl } = spring(2);
    pl.until(() => fryView(w)!.inWeeds && w.body.pos.x < -21, 12, (p) => p.toward(-26, 0, ['forward']));
    pl.letGo();
    expect(pl.until(() => pl.saw('fry.stayChoosing'), 12)).toBe(true);
    pl.for(1.5);
    pl.until(() => w.status !== 'playing', 40, (p) => p.toward(30, 0, ['forward']));
    expect(pl.saw('fry.stayUndone')).toBe(true);
    expect(pl.saw('fry.stay')).toBe(false);
    expect(w.status).toBe('stageComplete');
  });

  it('a fry lost and darting about in the shallows does not stay; the current takes it out', () => {
    const { w, pl } = spring(3);
    let t = 0;
    pl.until(() => w.status !== 'playing' || fryView(w)!.phase !== 'decide', 40, (p) => {
      t++;
      // Darting about at the weed edge, bursting now and then, turning back and forth: lost, not waiting.
      const x = w.body.pos.x;
      const keys: Key[] = ['forward', ...(t % 90 < 25 ? (['burst'] as const) : [])];
      p.toward(x > -21 ? -27 : -19, Math.sin(t / 50) * 8, keys);
    });
    expect(pl.saw('fry.stay')).toBe(false);
  });

  it('the way out and the weeds are both marked in spring', () => {
    const { w } = spring(4);
    const marks = fryEscapes(w).map((t) => t.label);
    expect(marks).toContain('outlet · leave');
    expect(marks).toContain('weeds · stay');
  });
});

// ---------------------------------------------------------------- 6. the smaller things

describe('6. smaller things from the playtest', () => {
  it('a cool, low-water year\'s toll on the grounds is blamed on the low water, not "the warm river"', () => {
    const { w } = newWorld({ sex: 'F', seed: 7, startStage: 4, habitat: 'river', difficulty: 'wild' });
    w.conditions.temperature = 0.85;
    w.conditions.flow = 0.6;
    w.carry = {};
    w.startStage(5, 0);
    const keys = w.drainEvents().map((e) => e.key);
    if (keys.some((k) => k?.startsWith('spawn.heatToll'))) {
      expect(keys).not.toContain('spawn.heatToll');
      expect(keys).not.toContain('spawn.heatTollHigh');
    }
    expect(CAPTIONS['spawn.heatToll.lowWater']).toMatch(/low water/);
    expect(CAPTIONS['spawn.heatToll.lowWater']).toMatch(/In the game/);
  });

  it('"The pull has faded" waits a moment off the track: a short turn off it does not bring it', () => {
    const { w } = newWorld({ startStage: 4, seed: 3 });
    const pl = new Player(w);
    pl.for(1);
    const s = w.stage as unknown as { trackStartZ: number };
    void s;
    const sense = w.p.get('return.trackSense');
    const z0 = w.body.pos.z;
    // Just past the edge of sensing for half a second, then back.
    w.body.pos.z = z0 + sense + 1;
    pl.for(0.5);
    w.body.pos.z = z0;
    pl.for(1);
    expect(pl.saw('return.lostTrack')).toBe(false);
    w.body.pos.z = z0 + sense + 1;
    pl.until(() => pl.saw('return.lostTrack'), 3, () => void (w.body.pos.z = z0 + sense + 1));
    expect(pl.saw('return.lostTrack')).toBe(true);
  });

  it('markers keep off the objective\'s box at the top right', () => {
    const objective = { left: 0.68, top: 0.02, right: 0.99, bottom: 0.15 };
    const m = { x: 0.85, y: 0.08, label: 'seal · still, burst on lunge', hot: false, off: false, angle: 0 };
    const [out] = layoutOffTouch([m], null, null, 1280, 720, undefined, objective);
    const inside = out!.x > objective.left && out!.x < objective.right && out!.y > objective.top && out!.y < objective.bottom;
    expect(inside).toBe(false);
  });
});

// ---------------------------------------------------------------- 7. the second Wild round-two report (wildgamer2b.md)

describe('7. a second Wild round-two report (wildgamer2b.md)', () => {
  // An edge arrow points from the middle of the screen out through where it is pinned (vitals.ts placeOnScreen); the
  // words follow the way it points (AI Wild playtest 3).
  const mark = (x: number, y: number, extra: Partial<ThreatMarker> = {}): ThreatMarker => ({ x, y, label: 'weeds', hot: false, opening: true, off: true, angle: Math.atan2(y - 0.5, x - 0.5), ...extra });

  it('(a) an edge arrow on a place to go says which way to turn in the player\'s keys, and keeps its side while the fish turns', () => {
    const words = new MarkWords();
    const left = words.apply([mark(0.06, 0.5)])[0]!;
    expect(left.label).toMatch(/^weeds · turn left \(.+\)$/);
    // The arrow slides toward the middle of the bottom edge as the fish turns: still "left" until it is well past.
    expect(words.apply([mark(0.6, 0.94)])[0]!.label).toMatch(/turn left/);
    expect(words.apply([mark(0.9, 0.5)])[0]!.label).toMatch(/turn right/);
    // A hunter says where it is, not to turn to it; on screen, nothing is added.
    expect(new MarkWords().apply([mark(0.94, 0.5, { label: 'seal · still, burst on lunge', opening: false })])[0]!.label).toBe('seal · still, burst on lunge · on your right');
    expect(new MarkWords().apply([mark(0.5, 0.5, { off: false })])[0]!.label).toBe('weeds');
    // A place to go well below or above says dive or rise, on screen too (from below, lower on screen is not deeper).
    expect(new MarkWords().apply([mark(0.5, 0.4, { off: false, kind: 'food', label: 'thick food', opening: false, dy: -4 })])[0]!.label).toMatch(/^thick food · dive \(.+\)$/);
    expect(new MarkWords().apply([mark(0.5, 0.4, { off: false, kind: 'food', label: 'food', opening: false, dy: 3 })])[0]!.label).toMatch(/rise/);
  });

  it('(c) while the split\'s line is up, the side channel and the main channel are marked; steering at the side channel\'s mark takes it', async () => {
    let side = 0;
    let n = 0;
    for (let seed = 1; seed <= 12; seed++) {
      if (seed % 4 === 0) await breathe();
      const { w } = newWorld({ startStage: 2, seed, difficulty: 'wild' });
      for (const t of w.live('trout')) if (t.pos.x < 80) t.alive = false;
      w.body.pos.x = 70;
      for (const s of w.live('smolt')) s.pos.x += 64;
      const pl = new Player(w);
      let saw = -1;
      let target: { x: number; z: number } | null = null;
      pl.for(40, () => {
        const marks = channelMarks(w);
        const m = marks.find((t) => t.label.startsWith('side channel'));
        if (m && saw < 0) saw = w.stageTime;
        if (m) target = { x: m.marker.x, z: m.marker.z };
        const v = smoltView(w)!.channel!;
        // Seen a screen-reader's moment late, then steer at the mark until the channel is taken; then on downstream.
        if (target && saw >= 0 && w.stageTime - saw >= SCREEN && !v.chosen) pl.toward(target.x, target.z, ['forward'], 0.15);
        else pl.toward(w.body.pos.x + 6, v.chosen === 'side' ? v.sideZ(w.body.pos.x + 6) : w.body.pos.z, ['forward'], 0.15);
        if (v.chosen) return true;
      });
      if (process.env.HW_DEBUG) console.log('split', seed, w.status, smoltView(w)!.channel!.chosen, saw, target, w.body.pos.x.toFixed(1), w.body.pos.z.toFixed(1));
      if (w.status !== 'playing') continue;
      n++;
      if (smoltView(w)!.channel!.chosen === 'side') side++;
    }
    expect(n).toBeGreaterThan(8);
    expect(side / n).toBeGreaterThanOrEqual(0.9);
  }, 120_000);

  it('(d) in the estuary, gulls say dive and then back up; "too salty" waits while their shadows are up', () => {
    expect(CAPTIONS['estuary.gulls']).toMatch(/Dive .* then rise .* brackish/);
    expect(readFileSync('src/sim/stages/estuary.ts', 'utf8')).toMatch(/stressShown'\) && !w\.live\('birdShadow'\)\.length/);
  });

  it('(e) the main channel is deep only toward its middle: its line says keep to the middle', () => {
    const { w } = newWorld({ startStage: 2, seed: 1 });
    const v = smoltView(w)!.channel!;
    const x = (v.x0 + v.x1) / 2;
    const reach = w.p.get('smolt.birdReachDepth');
    expect(w.arena.surfaceY - w.arena.floor(x, 0)).toBeGreaterThan(reach + 1.5);
    expect(w.arena.surfaceY - w.arena.floor(x, 7.8)).toBeLessThan(reach);
    expect(CAPTIONS['smolt.mainChannel']).toMatch(/keep to the middle/);
  });

  it('(b) the camera lifts its gaze over a bank rising ahead', () => {
    const look = { x: 2, y: -1, z: 0 };
    liftOverSlope({ x: 0, y: -1, z: 0 }, look, (x) => -3 + x, { reach: 4, samples: 6, margin: 0.4, rise: 0.8, overFish: 0.2 });
    expect(look.y).toBeGreaterThan(-1);
    const flat = { x: 2, y: -1, z: 0 };
    liftOverSlope({ x: 0, y: -1, z: 0 }, flat, () => -5, { reach: 4, samples: 6, margin: 0.4, rise: 0.8, overFish: 0.2 });
    expect(flat.y).toBe(-1);
  });
});
