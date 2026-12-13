/**
 * The sixth Wild playtest from the screen (docs/aiplay/wildgamer6.md; fixes in docs/aiplay/fixes-wild6.md), with the
 * home-river items of the sixth phone playtest (docs/aiplay/phone6.md): the home river below the fork, the falls pool
 * and the fork, where 9 of the playtest's 12 deaths were. Checked with the literal player (tests/unit/player.ts) at a
 * screen-only player's reaction where it fits.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import captionsFile from '../../src/data/captions.json';
import claimsFile from '../../src/data/claims.json';
import { activeThreats, clockFull } from '../../src/render/threats';
import { bearEscapeView, bearGoView, openWay, returnLayout } from '../../src/sim/stages/return';
import { fallsState, FACE, isLipBear, LIP_END, POOL_START, RAPIDS_START } from '../../src/sim/stages/falls';
import { worldClarity } from '../../src/sim/imprint';
import type { World } from '../../src/sim/world';
import { CaptionQueue, type CaptionItem } from '../../src/app/captionQueue';
import { addedWarningLines, captionTier, placeLine, SUPERSEDES } from '../../src/app/captionConfig';
import { atFallsPool, BranchMemory, EscapeHold, GO_LABEL, inRapids, StuckWatch, STUCK_LABELS } from '../../src/ui/wayCues';
import { SceneryProbe } from '../../src/render/sceneryProbe';
import { guideSteps } from '../../src/ui/tutorial';
import { caption } from '../../src/ui/text';
import { breathe, newWorld } from './helpers';
import { Player, type Key } from './player';

const CAPTIONS = captionsFile.captions as Record<string, string>;
const CLAIMS = (claimsFile as unknown as { captions: Record<string, unknown> }).captions;

/** The settings before this round's river rules (the switched-off case). */
const OFF = { 'return.escapePath': 0, 'return.bearReact': 0.9, 'return.bearWarningMax': 2.6, 'return.goMarkClear': 0, 'return.poolRestHold': 0, 'return.siblingSameHome': 0, 'return.forkMisbranchScale': 1, 'return.forkClearReach': 0 };

type Esc = ReturnType<typeof bearEscapeView>;

/** A Wild fish in the home river with one bear left (lures and migrants gone). */
function riverWorld(seed: number, set: Record<string, number> = {}) {
  const { w } = newWorld({ startStage: 4, seed, difficulty: 'wild', set });
  for (const l of w.live('lure')) l.alive = false;
  for (const m of w.live('migrant')) m.alive = false;
  return w;
}

/**
 * Following the out-of-reach mark literally, reading the screen every `poll` s (0: every frame) and `react` s late: a
 * "let go … drift back" mark lets go of every key; any other swims at it (W), diving or rising when it is well below
 * or above. Scenes: swimming up into a warning by each river bear at three lanes, still just below one, just above the
 * falls' lip, and resting in the plunge pool, both under the lip bear.
 */
async function followEscape(set: Record<string, number>, view: (w: World) => Esc, react: number, seeds = 12, poll = 0.4) {
  let n = 0;
  let taken = 0;
  let jumps = 0;
  let acrossFalls = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    for (const lane of [-0.6, 0, 0.6]) {
      for (const start of ['swim', 'still', 'lip', 'pool'] as const) {
        for (let bi = 0; bi < (start === 'lip' || start === 'pool' ? 1 : 3); bi++) {
          const w = riverWorld(seed, set);
          const lay = returnLayout(w)!;
          const lipScene = start === 'lip' || start === 'pool';
          const bears = w.live('bear').filter((b) => b.pos.x > lay.coast && b.pos.x < lay.riverEnd && (lipScene ? isLipBear(b) : !isLipBear(b))).sort((a, b) => a.pos.x - b.pos.x);
          const bear = bears[bi];
          if (!bear) continue;
          for (const b of w.live('bear')) if (b !== bear) b.alive = false;
          const zc = bear.pos.x > lay.fork ? lay.homeMouth + lay.homeSide * lay.riverHalf * 0.5 : lay.homeMouth;
          const z = zc + lane * (bear.pos.x > lay.fork ? 2 : 5);
          const x0 = start === 'lip' ? LIP_END + 0.4 + (lane + 0.6) * 1.5 : start === 'pool' ? POOL_START + 2 + (lane + 0.6) * 3 : bear.pos.x - (start === 'swim' ? 14 : 3);
          if (!lipScene && x0 > FACE - 2 && x0 < LIP_END + 1) continue;
          const f = fallsState(w);
          if (f && x0 > LIP_END) f.passed = true;
          w.body.pos = { x: x0, y: start === 'pool' ? -2.5 : -1, z };
          w.body.vel = { x: 0, y: 0, z: 0 };
          w.body.yaw = 0;
          const p = new Player(w);
          if (start === 'swim') p.hold('forward');
          if (start === 'pool') p.hold('easeOff');
          if (!p.until(() => bear.state === 'warn', 10, () => void (start !== 'swim' && (w.body.vel = { x: 0, y: 0, z: 0 })))) continue;
          n++;
          p.for(react);
          let held: Esc = null;
          let last: Esc = null;
          let t = 0;
          p.until(() => bear.state !== 'warn' && bear.state !== 'strike', 6, () => {
            if (t <= 0) {
              held = view(w);
              t = poll;
              if (held && last && Math.hypot(held.at.x - last.at.x, held.at.z - last.at.z) > 2.5) jumps++;
              if (held) {
                if (Math.min(held.at.x, w.body.pos.x) < LIP_END && Math.max(held.at.x, w.body.pos.x) > FACE - 0.5) acrossFalls++;
                last = held;
              }
            }
            t -= 1 / 60;
            if (!held || held.drift) return void p.letGo();
            const keys: Key[] = ['forward'];
            if (held.at.y < w.body.pos.y - 1) keys.push('dive');
            else if (held.at.y > w.body.pos.y + 1) keys.push('rise');
            p.toward(held.at.x, held.at.z, keys);
          });
          if (w.status === 'dead' && w.deathCause === 'bear') taken++;
        }
      }
    }
    await breathe();
  }
  return { n, taken, jumps, acrossFalls };
}

describe('1. river bears: an out-of-reach mark that stays put and that is safe to follow', () => {
  it('following the marks literally on Wild: taken far less, the mark never jumps, never across the falls', async () => {
    const hold = new EscapeHold();
    const after = await followEscape({}, (w) => hold.view(w), 0.8);
    await breathe();
    const before = await followEscape(OFF, bearEscapeView, 0.8);
    await breathe();
    if (process.env.HW_PRINT) console.log(`out of reach, 0.8 s reader: before ${JSON.stringify(before)}, after ${JSON.stringify(after)}`);
    expect(after.n).toBeGreaterThan(100);
    expect(before.taken).toBeGreaterThan(after.taken * 3);
    expect(after.taken / after.n).toBeLessThan(0.03);
    expect(after.jumps).toBe(0);
    expect(after.acrossFalls).toBe(0);
    expect(before.acrossFalls).toBeGreaterThan(0);
  });

  it('a slower reader (1.4 s) gets the time the line asks for, with the longer warning', async () => {
    const hold = new EscapeHold();
    const after = await followEscape({}, (w) => hold.view(w), 1.4, 8);
    await breathe();
    const before = await followEscape({ 'return.bearReact': 0.9, 'return.bearWarningMax': 2.6 }, (w) => hold.view(w), 1.4, 8);
    await breathe();
    if (process.env.HW_PRINT) console.log(`out of reach, 1.4 s reader: warning as before ${JSON.stringify(before)}, longer ${JSON.stringify(after)}`);
    expect(after.taken).toBeLessThan(before.taken);
    expect(after.taken / after.n).toBeLessThan(0.08);
  });

  it('just above the lip, the way out is never "drift back" over the rock step', () => {
    let seen = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const w = riverWorld(seed);
      const bear = w.live('bear').find(isLipBear);
      if (!bear) continue;
      fallsState(w)!.passed = true;
      w.body.pos = { x: LIP_END + 0.5, y: -0.6, z: returnLayout(w)!.homeMouth };
      w.body.yaw = 0;
      const p = new Player(w);
      if (!p.until(() => bear.state === 'warn', 8, () => void (w.body.vel = { x: 0, y: 0, z: 0 }))) continue;
      const e = bearEscapeView(w);
      if (!e) continue;
      seen++;
      expect(e.at.x).toBeGreaterThan(LIP_END);
      expect(openWay(w, w.body.pos, e.at.x, e.at.z)).toBe(true);
    }
    expect(seen).toBeGreaterThan(5);
  });

  it('the bear clock starts full on its first frame, whatever the warning\'s length', () => {
    const w = riverWorld(3);
    const lay = returnLayout(w)!;
    const bear = w.live('bear').filter((b) => b.pos.x > lay.coast && !isLipBear(b)).sort((a, b) => a.pos.x - b.pos.x)[0]!;
    w.body.pos = { x: bear.pos.x - 3, y: -1, z: lay.homeMouth };
    const p = new Player(w);
    p.until(() => bear.state === 'warn', 8, () => void (w.body.vel = { x: 0, y: 0, z: 0 }));
    const first = activeThreats(w).find((t) => t.kind === 'bear')!;
    expect(first.left).toBeCloseTo(1, 2);
    p.for(0.5);
    const later = activeThreats(w).find((t) => t.kind === 'bear')!;
    expect(later.left!).toBeLessThan(0.9);
    expect(clockFull(w, bear)).toBeGreaterThan(bear.timer);
  });
});

describe('2. the go mark: just past the bear, reached, and gone when another bear warns', () => {
  /** A fish waits below a bear until its swipe misses; returns the world and bear with the go time open. */
  function goOpen(seed: number, bi: number) {
    const w = riverWorld(seed);
    const lay = returnLayout(w)!;
    const bears = w.live('bear').filter((b) => b.pos.x > lay.coast && b.pos.x < lay.riverEnd && !isLipBear(b)).sort((a, b) => a.pos.x - b.pos.x);
    const bear = bears[bi];
    if (!bear) return null;
    const zc = bear.pos.x > lay.fork ? lay.homeMouth + lay.homeSide * lay.riverHalf * 0.5 : lay.homeMouth;
    const f = fallsState(w);
    if (f && bear.pos.x > LIP_END) f.passed = true;
    w.body.pos = { x: bear.pos.x - 3, y: -1.5, z: zc };
    w.body.yaw = 0;
    const p = new Player(w);
    if (!p.until(() => bear.state === 'warn', 10, () => void (w.body.vel = { x: 0, y: 0, z: 0 }))) return null;
    w.body.pos = { x: bear.pos.x - 11, y: -1.8, z: zc };
    p.hold('easeOff');
    if (!p.until(() => !!bearGoView(w), 6, () => void (w.body.vel = { x: 0, y: 0, z: 0 })) || w.status !== 'playing') return null;
    return { w, bear, p, bears };
  }

  it('the mark lies just past the bear\'s reach, in water deep enough, and a short burst at it gets there', async () => {
    let n = 0;
    let past = 0;
    let fat = 0;
    for (let seed = 1; seed <= 12; seed++) {
      for (let bi = 0; bi < 3; bi++) {
        const g = goOpen(seed, bi);
        if (!g) continue;
        const { w, bear, p } = g;
        n++;
        const v = bearGoView(w)!;
        // Just past its reach; for a bear up a branch and a fish below the fork, first into that branch.
        const lay = returnLayout(w)!;
        const want = bear.pos.x > lay.fork && w.body.pos.x < lay.fork + 1 ? Math.min(bear.pos.x + 5, lay.fork + 4) : bear.pos.x + 5;
        expect(v.at.x).toBeCloseTo(want, 5);
        expect(w.arena.surfaceY - w.arena.floor(v.at.x, v.at.z)).toBeGreaterThanOrEqual(w.p.get('return.escapeWater') - 1e-9);
        p.for(0.8);
        const fat0 = w.progress.fat;
        // As the line says: a short burst, then swim on at the mark.
        let t = 0;
        p.for(12, () => {
          const m = bearGoView(w);
          t += 1 / 60;
          if (m) p.toward(m.at.x, m.at.z, t < 1 ? ['forward', 'burst'] : ['forward']);
          else p.hold('forward');
          if (w.body.pos.x > bear.pos.x + 4) return true;
        });
        if (w.body.pos.x > bear.pos.x + 4 && w.status === 'playing') past++;
        fat += fat0 - w.progress.fat;
      }
      await breathe();
    }
    if (process.env.HW_PRINT) console.log(`go mark: past ${past}/${n}, fat per bear ${((100 * fat) / n).toFixed(1)}%`);
    expect(n).toBeGreaterThan(15);
    expect(past).toBe(n);
    expect(fat / n).toBeLessThan(0.05);
  });

  it('goes as soon as another bear warns', () => {
    let tried = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const g = goOpen(seed, 0);
      if (!g) continue;
      const other = g.bears.find((b) => b !== g.bear);
      if (!other) continue;
      tried++;
      expect(bearGoView(g.w)).not.toBeNull();
      other.state = 'warn';
      other.timer = 1;
      expect(bearGoView(g.w)).toBeNull();
    }
    expect(tried).toBeGreaterThan(3);
  });

  it('its words and the go line say a short burst', () => {
    expect(GO_LABEL).toBe('go now · burst past the bear');
    expect(CAPTIONS['return.bearGo']).toMatch(/short burst \{key:burst\}/);
  });
});

describe('3. the rapids: no headway is said, and how to get through', () => {
  it('pushing upstream in the rapids and getting nowhere shows "upstream · burst rock to rock" and its chip', () => {
    const w = riverWorld(2);
    const lay = returnLayout(w)!;
    for (const b of w.live('bear')) b.alive = false;
    w.body.pos = { x: RAPIDS_START + 4, y: -1.2, z: lay.homeMouth };
    w.body.yaw = 0;
    w.progress.fat = 0.2;
    const watch = new StuckWatch();
    const p = new Player(w).hold('forward');
    let shown = 0;
    p.for(8, () => {
      // Held in place, as the playtests' fish was against the rapids' current.
      w.body.pos.x = RAPIDS_START + 4;
      watch.step(w, 1 / 60, true);
      if (watch.noHeadway) shown++;
    });
    expect(inRapids(w)).toBe(true);
    expect(watch.noHeadway).toBe(true);
    expect(shown / 60).toBeGreaterThan(4);
    expect(watch.point(w)!.label).toBe(STUCK_LABELS.rapids);
    expect(caption('return.cue.rapids')).toMatch(/short bursts/);
    // Making headway again takes it away.
    p.for(4, () => {
      w.body.pos.x += 0.1;
      watch.step(w, 1 / 60, true);
    });
    expect(watch.noHeadway).toBe(false);
  });

  it('three short bursts get through where steady swimming holds still (what the chip says is true)', () => {
    let steady = 0;
    let bursts = 0;
    for (let seed = 1; seed <= 6; seed++) {
      for (const how of ['steady', 'bursts'] as const) {
        const w = riverWorld(seed);
        for (const b of w.live('bear')) b.alive = false;
        const lay = returnLayout(w)!;
        w.body.pos = { x: RAPIDS_START + 1, y: -1.2, z: lay.homeMouth };
        w.body.yaw = 0;
        w.body.energy = 1;
        const p = new Player(w);
        let t = 0;
        p.for(8, () => {
          t += 1 / 60;
          const k = t % 2.5;
          p.toward(w.body.pos.x + 6, lay.homeMouth, how === 'bursts' && k < 1 ? ['forward', 'burst'] : ['forward']);
        });
        const gained = w.body.pos.x - (RAPIDS_START + 1);
        if (how === 'steady') steady += gained;
        else bursts += gained;
      }
    }
    if (process.env.HW_PRINT) console.log(`rapids, 8 s: steady ${(steady / 6).toFixed(1)} u, bursts ${(bursts / 6).toFixed(1)} u`);
    expect(bursts).toBeGreaterThan(steady * 1.5);
  });

  it('the low-fat line in the rapids says what works there, and newer warnings replace it', () => {
    expect(placeLine('return.lowFat', true)).toBe('return.lowFat.rapids');
    expect(placeLine('return.lowFat', false)).toBe('return.lowFat');
    expect(placeLine('return.bear', false, 'above')).toBe('return.lipBearAbove');
    expect(placeLine('return.bear', false, 'pool')).toBe('return.bear');
    expect(CAPTIONS['return.lowFat.rapids']).toMatch(/short bursts/);
    expect(CLAIMS['return.lowFat.rapids']).toBeDefined();
    expect(captionTier('return.lowFat.rapids')).toBe('warning');
    const item = (id: string, at: number): CaptionItem => ({ id, vars: {}, tier: captionTier(id), text: CAPTIONS[id] ?? id, at });
    const q = new CaptionQueue();
    q.push(item('return.lowFat', 0), 0);
    q.tick(0);
    expect(q.current?.id).toBe('return.lowFat');
    q.push(item('return.bearAgain', 2000), 2000);
    const shown: string[] = [];
    for (let t = 2000; t < 2200; t += 50) for (const ev of q.tick(t)) if (ev.type === 'show') shown.push(ev.item.id);
    expect(shown).toContain('return.bearAgain');
    expect(SUPERSEDES['return.leapMiss.slow']).toContain('return.lowFat');
  });
});

describe('4. the fork: a brood-mate\'s tried branch is remembered, and a faint scent can be read there', () => {
  it('a sibling carrying on in the return has its brood-mate\'s home, and the tried branch stays tried', () => {
    let tried = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const w = riverWorld(seed);
      const lay = returnLayout(w)!;
      const mem = new BranchMemory();
      // The first fish goes up the wrong branch, then dies.
      w.body.pos = { x: lay.fork + 8, y: -1, z: lay.homeMouth - lay.homeSide * 3 };
      expect(mem.note(w)).toBe(true);
      w.die('bear');
      if (!w.canContinueWithSibling()) continue;
      w.continueWithSibling('Sib');
      tried++;
      const lay2 = returnLayout(w)!;
      expect(lay2.homeMouth).toBe(lay.homeMouth);
      expect(lay2.homeSide).toBe(lay.homeSide);
      w.body.pos = { x: lay.fork - 4, y: -1, z: lay2.homeMouth };
      expect(mem.note(w)).toBe(true);
    }
    expect(tried).toBeGreaterThan(5);
  });

  it('switched off, a sibling\'s home is rolled afresh, and the memory never points the wrong way', () => {
    let differs = 0;
    for (let seed = 1; seed <= 16; seed++) {
      const w = riverWorld(seed, { 'return.siblingSameHome': 0 });
      const lay = returnLayout(w)!;
      const mem = new BranchMemory();
      w.body.pos = { x: lay.fork + 8, y: -1, z: lay.homeMouth - lay.homeSide * 3 };
      mem.note(w);
      w.die('bear');
      if (!w.canContinueWithSibling()) continue;
      w.continueWithSibling('Sib');
      const lay2 = returnLayout(w)!;
      if (lay2.homeMouth !== lay.homeMouth || lay2.homeSide !== lay.homeSide) differs++;
      w.body.pos = { x: lay2.fork - 4, y: -1, z: lay2.homeMouth };
      // Remembered only if the tried side is still the wrong one.
      expect(mem.note(w)).toBe(lay2.homeMouth === lay.homeMouth && lay2.homeSide === lay.homeSide);
    }
    expect(differs).toBeGreaterThan(0);
  });

  it('for the faintest scent, most specks just above the fork are in the home branch', async () => {
    const count = async (set: Record<string, number>) => {
      let home = 0;
      let wrong = 0;
      for (let seed = 1; seed <= 8; seed++) {
        const w = riverWorld(seed, set);
        for (const b of w.live('bear')) b.alive = false;
        w.progress.imprint = 0;
        (w.fish.z as { homing: number }).homing = -3;
        const lay = returnLayout(w)!;
        expect(worldClarity(w)).toBeLessThanOrEqual(w.p.get('imprint.clarityMin') + 1e-9);
        const counted = new Set<number>();
        const p = new Player(w);
        p.for(30, () => {
          w.body.pos = { x: lay.fork - 8, y: -1, z: lay.homeMouth };
          w.body.vel = { x: 0, y: 0, z: 0 };
          w.progress.fat = 1;
          for (const s of w.live('scent')) {
            if (counted.has(s.id) || s.state === 'stray' || s.state.startsWith('lake') || s.pos.x < lay.fork + 1 || s.pos.x > lay.fork + 13) continue;
            counted.add(s.id);
            if (Math.sign(s.pos.z - lay.homeMouth) === lay.homeSide) home++;
            else wrong++;
          }
        });
        await breathe();
      }
      return { home, wrong };
    };
    const after = await count({});
    await breathe();
    const before = await count({ 'return.forkMisbranchScale': 1, 'return.forkClearReach': 0 });
    if (process.env.HW_PRINT) console.log(`fork specks, faintest scent: before ${JSON.stringify(before)}, after ${JSON.stringify(after)}`);
    expect(after.home / (after.home + after.wrong)).toBeGreaterThan(0.72);
    expect(before.home / (before.home + before.wrong)).toBeLessThan(0.66);
    expect(CAPTIONS['return.forkFaint']).toMatch(/more of them come down the home branch/);
  });
});

describe('5. the falls pool: one bear, one line; a ring that counts down; resting deep holds', () => {
  it('a repeated warning from the bear on the lip brings its own line, not "A bear again"', () => {
    const ev = [{ type: 'warning', key: 'bear' }];
    expect(addedWarningLines(ev, 'return', 'pool')).toEqual(['return.lipBear']);
    expect(addedWarningLines(ev, 'return', 'above')).toEqual(['return.lipBearAbove']);
    expect(addedWarningLines(ev, 'return', null)).toEqual(['return.bearAgain']);
    expect(SUPERSEDES['return.lipBear']).toContain('return.bearAgain');
    expect(SUPERSEDES['return.bearAgain']).toContain('return.lipBear');
    expect(CAPTIONS['return.lipBear']).toMatch(/keep still until it has swiped/);
    const w = riverWorld(1);
    w.body.pos = { x: POOL_START + 3, y: -2, z: returnLayout(w)!.homeMouth };
    expect(atFallsPool(w)).toBe('pool');
    w.body.pos = { x: LIP_END + 1, y: -1, z: returnLayout(w)!.homeMouth };
    expect(atFallsPool(w)).toBe('above');
    expect(CAPTIONS['return.lipBearAbove']).toMatch(/Swim on up/);
  });

  it('dropping deep in the pool and keeping still, as the line says, keeps the fish in the pool', async () => {
    const run = (set: Record<string, number>) => {
      let stayed = 0;
      let n = 0;
      for (let seed = 1; seed <= 8; seed++) {
        const w = riverWorld(seed, set);
        const lip = w.live('bear').find(isLipBear);
        for (const b of w.live('bear')) if (b !== lip) b.alive = false;
        if (!lip) continue;
        const lay = returnLayout(w)!;
        // The bear on the lip reaching in (its swipe a while off), as when its line says to drop deep.
        lip.state = 'warn';
        lip.timer = 30;
        lip.home = { x: FACE + 3, y: 0, z: lay.homeMouth };
        w.body.pos = { x: POOL_START + 3, y: -0.8, z: lay.homeMouth };
        w.body.yaw = 0;
        const p = new Player(w).hold('dive');
        p.for(1.2);
        p.letGo();
        p.for(8);
        n++;
        if (w.body.pos.x > POOL_START) stayed++;
      }
      return { n, stayed };
    };
    const after = run({});
    await breathe();
    const before = run({ 'return.poolRestHold': 0 });
    if (process.env.HW_PRINT) console.log(`pool rest: stayed before ${before.stayed}/${before.n}, after ${after.stayed}/${after.n}`);
    expect(after.stayed).toBe(after.n);
    expect(before.stayed).toBeLessThan(before.n);
  });
});

describe('6. small: the view is named, the practice ledge is optional', () => {
  it('each view has its words, with the key', () => {
    for (const v of ['chase', 'high', 'first']) {
      expect(CAPTIONS[`hud.view.${v}`]).toMatch(/\{key:view\}/);
      expect(CLAIMS[`hud.view.${v}`]).toBeDefined();
    }
    expect(CAPTIONS['hud.view.first']).toMatch(/your own fish is not shown/);
  });

  it('the practice ledge\'s step says it is optional and goes by after two tries', () => {
    const step = guideSteps('return', null).find((s) => s.point === 'ledge')!;
    expect(step.text).toMatch(/If you like/);
    expect(step.text).toMatch(/Or swim on/);
    const snap = { coast: 90, x: 140, practiceX: [140.6, 141.6] as [number, number], practiceTries: 2 };
    expect(step.skipIf!(snap as never, {} as never)).toBe(true);
    expect(step.skipIf!({ ...snap, practiceTries: 1 } as never, {} as never)).toBe(false);
  });
});

describe('7. the rapids camera: never at rest inside a boulder\'s drawn reach', () => {
  it('a boom ending inside a keep-out cylinder stops where it enters; one ending outside is free', () => {
    const probe = new SceneryProbe();
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial());
    m.userData.cameraPass = true;
    m.userData.cameraKeepOut = [{ x: 5, z: 0, r: 1 }];
    g.add(m);
    probe.build(g);
    expect(probe.keepOutHit({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, 5)).toBeCloseTo(4, 5);
    expect(probe.keepOutHit({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, 8)).toBe(Infinity);
    expect(probe.keepOutHit({ x: 0, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, 5)).toBe(Infinity);
    expect(probe.rayHit({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, 5)).toBeCloseTo(4, 5);
  });
});

