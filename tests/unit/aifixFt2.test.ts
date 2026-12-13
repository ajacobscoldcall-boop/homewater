/**
 * AI first-timer round 2 (docs/aiplay/fixes-firsttimer2.md): finding home at the fork and across the lake, the hook's
 * line and count, the out-of-reach mark for a river bear, the rapids camera, the silt's open gap in the egg, lines at
 * the wrong time, and the naming screen. Lines are followed as written by the literal player (player.ts) where a
 * promise is made.
 */
import { describe, expect, it } from 'vitest';
import { breathe, intent, newWorld } from './helpers';
import { Player } from './player';
import { worldClarity } from '../../src/sim/imprint';
import { bearEscape, forkHome, hookView } from '../../src/sim/stages/return';
import { lakeHomeView, lakeState, nearestOnPlume } from '../../src/sim/stages/returnLake';
import { alevinView } from '../../src/sim/stages/egg';
import { siltChipId, siltGap, WAY_CUES } from '../../src/ui/wayCues';
import { CaptionQueue } from '../../src/app/captionQueue';
import { LEADS, QUIET_AFTER, SUPERSEDES, captionTier } from '../../src/app/captionConfig';
import { advanceGuide, freshGuideState, guideKey, guidePrompt, guideSteps, type GuideSnapshot } from '../../src/ui/tutorial';
import { CameraRig, type CameraProbe, type FishPose } from '../../src/render/cameraRig';
import captionsFile from '../../src/data/captions.json';
import { nameSuggester } from '../../src/app/screens/naming';
import type { World } from '../../src/sim/world';

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;

type ReturnScratch = { homeMouth: number; homeSide: 1 | -1; falls: { passed: boolean } };
const rs = (w: World) => w.stage as unknown as ReturnScratch;

/** A return world with the fish in the lake, the colours on, at (u along the lake, z). */
function inLake(seed: number, u: number, z: number, imprint = 0.6, set: Record<string, number> = {}) {
  const { w } = newWorld({ startStage: 4, seed, set });
  for (const b of w.live('bear')) b.alive = false;
  for (const l of w.live('lure')) l.alive = false;
  rs(w).falls.passed = true;
  w.progress.imprint = imprint;
  // A clear or an unclear home scent comes from the imprint and the inherited homing trait together.
  w.fish.z.homing = imprint >= 0.6 ? 1.5 : -1.5;
  const L = lakeState(w)!;
  L.entered = true;
  L.ripe = 1;
  w.body.pos = { x: L.layout.start + u, y: -4, z };
  return { w, L };
}

describe('finding home across the lake', () => {
  // (Since the fifth AI first-timer round the mark shows at once, return.lake.pullAlways; this is the delay it switches off.)
  it('is not shown before the colours are on, and shows the plume once lost a while, later for an unclear scent', () => {
    const shownAfter = (imprint: number) => {
      const { w, L } = inLake(3, 60, 0, imprint, { 'return.lake.pullAlways': 0 });
      // Off the plume: the side shore away from home.
      const home = L.layout.sites[L.layout.home]!;
      w.body.pos.z = -Math.sign(home.z || 1) * (L.layout.half - 6);
      L.ripe = 0.5;
      w.step(intent({ hold: true }));
      expect(lakeHomeView(w)!.showPull).toBe(false);
      L.ripe = 1;
      L.lost = 0;
      let t = 0;
      while (!lakeHomeView(w)!.showPull && t < 60) {
        w.body.vel = { x: 0, y: 0, z: 0 };
        w.step(intent({ hold: true }));
        t += 1 / 60;
      }
      return t;
    };
    const w0pull = () => newWorld().p.get('return.lake.pullAfter');
    const clear = shownAfter(1);
    const unclear = shownAfter(0);
    expect(clear).toBeLessThan(w0pull() + 0.5);
    expect(unclear).toBeGreaterThan(clear);
    expect(unclear).toBeLessThan(30);
  });

  it('following the home mark finds specks near the fish, at its depth, that lead toward home', async () => {
    for (const seed of [3, 11, 29]) {
      const { w, L } = inLake(seed, 40, 0);
      const home = L.layout.sites[L.layout.home]!;
      w.body.pos.z = -Math.sign(home.z || 1) * (L.layout.half - 6);
      L.lost = 99;
      const p = new Player(w);
      // Swim slowly toward the mark until the fish is back in the home water.
      const back = p.until(() => L.lost === 0, 40, (pl) => {
        const v = lakeHomeView(w)!;
        pl.toward(v.pull.x, v.pull.z, ['forward', 'easeOff']);
      });
      expect(back, `seed ${seed}`).toBe(true);
      p.hold('easeOff');
      p.for(4);
      const f = w.body.pos;
      const specks = w.live('scent').filter((e) => e.state === 'lake');
      expect(specks.length, `seed ${seed}`).toBeGreaterThan(3);
      // Around the fish's own depth, and many within a few lengths (before: none nearer than about 15 u on a fish at
      // the plume's edge, and anywhere from the bed to the surface).
      expect(specks.filter((e) => Math.abs(e.pos.y - f.y) < 2.5).length / specks.length, `seed ${seed}`).toBeGreaterThan(0.85);
      expect(specks.filter((e) => Math.hypot(e.pos.x - f.x, e.pos.z - f.z) < 16).length / specks.length, `seed ${seed}`).toBeGreaterThan(0.35);
      // Ahead along the plume, toward home.
      const t0 = nearestOnPlume(L.layout, home, f.x, f.z).t;
      const ahead = specks.filter((e) => nearestOnPlume(L.layout, home, e.pos.x, e.pos.z).t > t0 - 0.02);
      expect(ahead.length / specks.length).toBeGreaterThan(0.7);
      await breathe();
    }
  });
});

describe('the fork above the falls', () => {
  const atFork = (imprint: number, seed = 5) => {
    const { w } = newWorld({ startStage: 4, seed });
    for (const b of w.live('bear')) b.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    rs(w).falls.passed = true;
    w.progress.imprint = imprint;
    w.fish.z.homing = imprint >= 0.6 ? 1.5 : -1.5;
    w.body.pos = { x: 166, y: -1.6, z: rs(w).homeMouth };
    const p = new Player(w);
    p.hold('forward');
    p.for(1.5);
    return { w, p };
  };
  it('names the home branch for a clear scent, and marks it; an unclear scent only says how to choose', () => {
    for (const seed of [5, 6, 7, 8]) {
      const { w, p } = atFork(1, seed);
      expect(worldClarity(w)).toBeGreaterThanOrEqual(w.p.get('imprint.confusedBelow'));
      expect(p.saw(rs(w).homeSide > 0 ? 'return.forkRight' : 'return.forkLeft')).toBe(true);
      const at = forkHome(w)!;
      expect(Math.sign(at.z - rs(w).homeMouth)).toBe(rs(w).homeSide);
    }
    const { w, p } = atFork(0);
    expect(worldClarity(w)).toBeLessThan(w.p.get('imprint.confusedBelow'));
    expect(p.saw('return.forkFaint')).toBe(true);
    expect(forkHome(w)).toBeNull();
  });
  it('"right-hand" is the side steering right turns toward, facing upstream', () => {
    // Facing upstream (+x), steering right raises the yaw: toward +z.
    const { w } = newWorld({ startStage: 4, seed: 9 });
    w.body.yaw = 0;
    const p = new Player(w);
    p.hold('right');
    p.for(0.3);
    expect(Math.sin(w.body.yaw)).toBeGreaterThan(0);
  });
});

describe('hooked', () => {
  /** A fish put on a lure's swing until it is hooked. */
  const hooked = (seed: number) => {
    const { w } = newWorld({ startStage: 4, seed });
    for (const b of w.live('bear')) b.alive = false;
    const lure = w.live('lure')[0]!;
    for (const l of w.live('lure')) if (l !== lure) l.alive = false;
    const p = new Player(w);
    p.until(() => lure.state === 'hooked', 30, () => {
      w.body.pos = { ...lure.pos };
      w.body.vel = { x: 0, y: 0, z: 0 };
    });
    return { w, p, lure };
  };
  it('every hook says what to do and how many pulls, and bursting that many times tears free', async () => {
    for (const seed of [1, 2, 3]) {
      const { w, p, lure } = hooked(seed);
      expect(lure.state).toBe('hooked');
      const line = p.seen.filter((e) => e.key === 'return.hooked');
      expect(line.length).toBe(1);
      const pulls = Number(line[0]!.vars?.pulls);
      expect(pulls).toBe(Math.ceil(w.p.get('return.hookPulls') - 1e-9));
      expect(hookView(w)).toMatchObject({ pulls: 0, need: pulls });
      // As the line says: burst again and again (a press each, at a reading pace after the line).
      p.for(0.6);
      for (let i = 0; i < pulls && lure.state === 'hooked'; i++) {
        p.tap('burst');
        p.for(0.25);
        p.letGo();
        p.for(0.1);
      }
      expect(lure.state).not.toBe('hooked');
      expect(w.status).toBe('playing');
      expect(p.saw('return.unhooked')).toBe(true);
      expect(hookView(w)).toBeNull();
      // A second hook says it again (the first life's once-a-fish line had gone).
      lure.state = 'swing';
      lure.timer = 0;
      p.letGo();
      p.until(() => lure.state === 'hooked', 30, () => {
        w.body.pos = { ...lure.pos };
      });
      expect(p.count('return.hooked')).toBe(2);
      await breathe();
    }
  });
  it('the line ends "give it a wide berth", and tearing free ends the hooked line', () => {
    expect(SUPERSEDES['return.hooked']).toContain('return.angler');
    expect(SUPERSEDES['return.unhooked']).toContain('return.hooked');
    expect(CAPTIONS['return.hooked']).toMatch(/\{pulls\}/);
    expect(CAPTIONS['return.cue.hook']).toMatch(/\{left\}/);
  });
});

describe('out of a river bear\'s reach', () => {
  it('while a bear warns at a fish in reach, the mark lies out of reach in the river; waiting there is safe', async () => {
    let tried = 0;
    let stayedTaken = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const { w } = newWorld({ startStage: 4, seed });
      for (const l of w.live('lure')) l.alive = false;
      for (const m of w.live('migrant')) m.alive = false;
      const bear = w.live('bear').filter((b) => b.pos.x < 130).sort((a, b) => a.pos.x - b.pos.x)[0];
      if (!bear) continue;
      const hm = rs(w).homeMouth;
      w.body.pos = { x: bear.pos.x - 3, y: -0.9, z: hm + Math.sign(bear.pos.z - hm) * 3.5 };
      const p = new Player(w);
      if (!p.until(() => bear.state === 'warn', 5, () => (w.body.vel = { x: 0, y: 0, z: 0 }))) continue;
      const mark = bearEscape(w);
      if (!mark) continue;
      tried++;
      // In the water, in the home river, never on the bank.
      expect(w.arena.surfaceY - w.arena.floor(mark.x, mark.z)).toBeGreaterThanOrEqual(w.p.get('return.escapeWater'));
      expect(Math.abs(mark.z - hm)).toBeLessThan(7);
      // Going there (put there, as a reached mark) and waiting until the swipe: safe.
      w.body.pos = { ...mark };
      w.body.vel = { x: 0, y: 0, z: 0 };
      p.hold('easeOff');
      p.until(() => bear.state === 'rest' || w.status !== 'playing', 10, () => {
        w.body.pos.x = mark.x;
        w.body.pos.z = mark.z;
      });
      if (w.status !== 'playing') stayedTaken++;
      expect(bearEscape(w)).toBeNull();
      await breathe();
    }
    expect(tried).toBeGreaterThan(8);
    expect(stayedTaken).toBe(0);
  });
  it('the bear lines say to get out of its reach (marked: a green opening), and how: let go and drift back (AI first-timer 7)', () => {
    expect(CAPTIONS['return.bearAgain']).toMatch(/out of its reach \(marked\)/);
    expect(CAPTIONS['return.bearAgain']).toMatch(/let go of every key/i);
    expect(CAPTIONS['return.bearAgain']).not.toMatch(/deeper water/);
  });
});

describe('silt in the egg', () => {
  it('in still water the chip says which way the nearest open gap is; going there is moving water', async () => {
    for (const seed of [2, 4, 6, 8]) {
      const { w } = newWorld({ seed });
      const p = new Player(w);
      p.until(() => alevinView(w)!.phase === 'alevin', 60);
      const s = w.stage as unknown as { threats: { queue: string[]; active: string | null; silt: { phase: string; left: number; level: number } } };
      s.threats.queue = ['silt'];
      s.threats.active = 'silt';
      s.threats.silt = { phase: 'settled', left: 1e4, level: 1 };
      p.for(0.2);
      const g = siltGap(w)!;
      expect(g).not.toBeNull();
      const id = siltChipId(w);
      if (alevinView(w)!.flowHere < WAY_CUES.stillBelow) expect(id).toMatch(/^egg\.cue\.still/);
      // Do as it says: crawl to the marked gap, rising or diving as the chip says.
      const ok = p.until(() => alevinView(w)!.flowHere >= WAY_CUES.stillBelow, 25, (pl) => {
        const chip = siltChipId(w);
        const v = alevinView(w)!;
        const keys: ('forward' | 'rise' | 'dive')[] = Math.hypot(g.x - w.body.pos.x, g.z - w.body.pos.z) > 0.05 ? ['forward'] : [];
        if (chip === 'egg.cue.stillHigher' || g.h - v.height > 0.05) keys.push('rise');
        if (chip === 'egg.cue.stillLower' || g.h - v.height < -0.05) keys.push('dive');
        pl.toward(g.x, g.z, keys, 0.3);
        w.body.energy = 1;
      });
      expect(ok, `seed ${seed}`).toBe(true);
      expect(siltChipId(w)).toBe('egg.cue.stream');
      await breathe();
    }
  });
  it('the gap streams are a colour of their own, not the falling specks\' white', async () => {
    const { REDD_FX } = await import('../../src/render/reddThreatsConfig');
    expect(REDD_FX.silt.gap.colour).not.toBe(0xf2fbff);
    expect(REDD_FX.silt.gap.perStone[0]).toBeGreaterThanOrEqual(30);
  });
});

describe('lines at the right time', () => {
  it('"You\'ve left the school" stays off screen just after a hunter\'s line said to burst', () => {
    expect(QUIET_AFTER['smolt.alone']!.after).toContain('smolt.char');
    expect(captionTier('smolt.alone')).toBe('warning');
  });
  it('a smolt that bursts past a char for a second, then eases off, has the school round it again', async () => {
    for (const seed of [1, 2, 3]) {
      const { w } = newWorld({ startStage: 2, seed });
      const p = new Player(w);
      p.hold('forward');
      p.for(3);
      p.hold('forward', 'burst');
      p.for(1);
      p.hold('forward');
      const near = () => w.live('smolt').filter((s) => Math.hypot(s.pos.x - w.body.pos.x, s.pos.y - w.body.pos.y, s.pos.z - w.body.pos.z) < 6).length;
      expect(p.until(() => near() >= 3, 6), `seed ${seed}`).toBe(true);
      await breathe();
    }
  });
  it('a sibling starting at the estuary hears no lake-leaving line and gets no bird step', () => {
    const { w } = newWorld({ startStage: 2, seed: 4 });
    w.startStage(2, 1);
    const p = new Player(w);
    p.hold('forward');
    p.for(6);
    expect(p.saw('imprint.smolt')).toBe(false);
    const steps = guideSteps('smolt', null);
    const bird = steps.findIndex((s) => /Birds next/.test(s.text));
    expect(steps[bird]!.skipIf!({ smoltSection: 'estuary' } as GuideSnapshot, {})).toBe(true);
  });
  it('a line cut by a warning comes back once, not again and again', () => {
    const q = new CaptionQueue();
    q.push({ id: 'return.migrants', vars: {}, tier: 'science', text: 'Others', at: 0 }, 0);
    q.tick(0);
    let shows = 0;
    for (let t = 0, k = 0; k < 4; k++) {
      t += 500;
      q.push({ id: 'return.bear', vars: {}, tier: 'warning', text: 'Bear', at: t }, t);
      for (const ev of q.tick(t)) if (ev.type === 'show' && ev.item.id === 'return.migrants') shows++;
      t += 3000;
      for (const ev of q.tick(t)) if (ev.type === 'show' && ev.item.id === 'return.migrants') shows++;
    }
    expect(shows).toBeLessThanOrEqual(1);
  });
  it('covering the eggs ends the egg thieves\' lines; the male\'s arrival goes before the bear taking him', () => {
    expect(SUPERSEDES['spawn.buried']).toEqual(expect.arrayContaining(['spawn.charEggs', 'spawn.gullEggs']));
    expect(LEADS['spawn.bearTookGuard']).toContain('spawn.maleArrives');
  });
});

describe('the Field guide on the return and the smolt run', () => {
  const base = (over: Partial<GuideSnapshot>): GuideSnapshot => ({
    fishId: 'f', stage: 'return', role: null, alevin: null, yolk: 1, thrust: 0, depth: 1, x: 0, fryGrowth: 0, fryPhase: null,
    smoltSection: null, schoolNear: 0, salt: null, coast: 90, spawn: null, yaw: 0, burst: false, ...over,
  });
  it('the practice ledge\'s step shows only near the ledge, and points at it', () => {
    const steps = guideSteps('return', null);
    const ledge = steps.find((s) => /low ledge/.test(s.text))!;
    expect(ledge.point).toBe('ledge');
    expect(ledge.when!(base({ x: 100, practiceX: [140.6, 141.6] }), {})).toBe(false);
    expect(ledge.when!(base({ x: 130, practiceX: [140.6, 141.6] }), {})).toBe(true);
  });
  it('fork, lake wait and going home are steps of their own, the last saying how to find home again', () => {
    const steps = guideSteps('return', null);
    let st = freshGuideState(guideKey(base({})));
    st = { ...st, index: steps.findIndex((s) => /fork/.test(s.text)) };
    st = advanceGuide(st, base({ x: 200, lake: { entered: true, ready: false } }), 0.1);
    expect(guidePrompt(st, base({ x: 200, lake: { entered: true, ready: false } }))!.text).toMatch(/colours ring/);
    st = advanceGuide(st, base({ x: 260, lake: { entered: true, ready: true } }), 0.1);
    expect(guidePrompt(st, base({ x: 260, lake: { entered: true, ready: true } }))!.text).toMatch(/home mark/);
  });
});

describe('the rapids camera', () => {
  it('pinned by a bank behind and beside the fish, the camera finds the open side instead of sitting against it', () => {
    // A bank (wall) along -z beside the fish and a boulder right behind it: open water toward +z.
    const probe: CameraProbe = {
      surfaceY: 1,
      ground: () => -3,
      walls: [
        { min: { x: -20, y: -10, z: -20 }, max: { x: 20, y: 10, z: -0.6 } },
        { min: { x: -1.6, y: -10, z: -0.6 }, max: { x: -0.7, y: 10, z: 0.5 } },
      ],
    };
    const rig = new CameraRig();
    const f: FishPose = { pos: { x: 0, y: -1, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: -0.3, pitch: 0, scale: 1 };
    let min = Infinity;
    for (let i = 0; i < 180; i++) {
      f.yaw = -0.3 + 0.25 * Math.sin(i / 20);
      rig.update(f, 1 / 30, probe, false);
      if (i > 20) min = Math.min(min, Math.hypot(rig.pos.x - f.pos.x, rig.pos.y - f.pos.y, rig.pos.z - f.pos.z));
    }
    expect(min).toBeGreaterThan(1.0);
  });
});

describe('naming a chosen offspring', () => {
  it('the suggester never offers the kept name as "another name"', () => {
    const next = nameSuggester(7, ['Riffle']);
    for (let i = 0; i < 50; i++) expect(next()).not.toBe('Riffle');
  });
});

describe('captions and tags', () => {
  it('new HUD words and lines exist', () => {
    for (const id of ['return.cue.home', 'return.cue.hook', 'egg.cue.still', 'egg.cue.stillHigher', 'egg.cue.stillLower', 'egg.cue.stream', 'return.forkLeft', 'return.forkRight', 'return.forkFaint']) expect(CAPTIONS[id], id).toBeTruthy();
    expect(captionTier('return.forkLeft')).toBe('guide');
  });
});
