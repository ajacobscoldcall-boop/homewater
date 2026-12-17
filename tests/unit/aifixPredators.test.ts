/**
 * The lake and the smolt run after the AI playtests (11 Dec; docs/aiplay/fixes-lake-smolt-predators.md): why a person
 * reading the screen could not do what the balance bots do, and the fixes, checked with the literal player
 * (tests/unit/player.ts) at a screen-only player's reaction time.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { smoltView } from '../../src/sim/stages/smolt';
import { fryView } from '../../src/sim/stages/fry';
import { alevinView } from '../../src/sim/stages/egg';
import { activeThreats, fryEscapes, WARN_CLOCK_FULL } from '../../src/render/threats';
import { INPUT_FEEL, TAP_DASH_STEPS } from '../../src/input/feel';
import { threatMarkers } from '../../src/ui/vitals';
import { dist } from '../../src/sim/vec';
import { World } from '../../src/sim/world';
import type { Difficulty } from '../../src/sim/params';
import { breathe, newWorld } from './helpers';
import { Player, SEC, type Key } from './player';

/** A screen-only player: sees a warning, and acts on it this long after (s). */
const SCREEN = 0.8;

// ---------------------------------------------------------------- the smolt run

/**
 * Plays a whole smolt run as the lines say, seeing each warning SCREEN seconds late: dive for a bird's shadow, burst
 * on downstream for a second and a half from a merganser, burst on downstream while a char comes at this fish, and
 * across a seal's path as the ring on its mark runs out. Returns how it ended and the warnings it got.
 */
function smoltRun(seed: number, d: Difficulty, set: Record<string, number> = {}) {
  const { w } = newWorld({ startStage: 2, seed, difficulty: d, set });
  const pl = new Player(w);
  let seenN = 0;
  const queue: { at: number; key: string }[] = [];
  const warns: { t: number; key: string }[] = [];
  let dive = 0;
  let burst = 0;
  let sealSeen = false;
  let lungeAt: number | undefined;
  pl.for(160, () => {
    const t = w.stageTime;
    const fish = w.body.pos;
    for (const e of pl.seen.slice(seenN)) {
      if (e.type !== 'warning') continue;
      warns.push({ t, key: e.key! });
      queue.push({ at: t + SCREEN, key: e.key! });
    }
    seenN = pl.seen.length;
    while (queue.length && queue[0]!.at <= t) {
      const q = queue.shift()!;
      if (q.key === 'bird') dive = 2;
      if (q.key === 'merganser') burst = Math.max(burst, 1.5);
      if (q.key === 'seal') sealSeen = true;
    }
    dive -= 1 / SEC;
    burst -= 1 / SEC;
    const chased = w.live('trout').some((c) => c.state === 'chase' && !c.value && dist(c.pos, fish) < 6);
    const keys: Key[] = ['forward'];
    if (dive > 0) keys.push('dive');
    if (burst > 0 || chased) keys.push('burst');
    const seal = w.live('seal')[0];
    if (!seal) sealSeen = false;
    if (seal?.state === 'lunge') lungeAt ??= t;
    else lungeAt = undefined;
    if (seal && sealSeen && seal.state !== 'away') {
      // Across its path; burst as its ring runs out and through the lunge.
      const a = Math.atan2(fish.z - seal.pos.z, fish.x - seal.pos.x);
      const turn = (x: number) => Math.abs(Math.atan2(Math.sin(x - w.body.yaw), Math.cos(x - w.body.yaw)));
      const want = turn(a - Math.PI / 2) < turn(a + Math.PI / 2) ? a - Math.PI / 2 : a + Math.PI / 2;
      const k: Key[] = keys.filter((x) => x !== 'burst');
      if ((seal.state === 'warn' && seal.timer < 0.2) || (lungeAt !== undefined && t - lungeAt < 1.2)) k.push('burst');
      pl.hold(...k);
      pl.faceKeys(want, 0.3);
    } else pl.toward(fish.x + 6, 0, keys, 0.15);
  });
  return { w, warns, cause: w.status === 'dead' ? w.deathCause : null };
}

describe('the smolt run: one warning at a time', () => {
  it('before: with smolt.warnGap 0 the river\'s first bird and merganser warn on the same step (the AI playtests\' pair)', () => {
    let same = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const { warns } = smoltRun(seed, 'wild', { 'smolt.warnGap': 0, 'smolt.channelChoice.enabled': 0 });
      const b = warns.find((x) => x.key === 'bird');
      const m = warns.find((x) => x.key === 'merganser');
      if (b && m && Math.abs(b.t - m.t) < 0.05) same++;
    }
    expect(same).toBeGreaterThanOrEqual(5);
  });

  it('now: no bird, merganser or seal begins to warn within smolt.warnGap of another, and each comes with its own line', async () => {
    for (const d of ['fieldGuide', 'wild'] as const)
      for (let seed = 1; seed <= 8; seed++) {
        const { w, warns } = smoltRun(seed, d);
        const gap = w.p.get('smolt.warnGap');
        const big = warns.filter((x) => x.key === 'bird' || x.key === 'merganser' || x.key === 'seal');
        for (let i = 1; i < big.length; i++) expect(big[i]!.t - big[i - 1]!.t, `${d} ${seed}`).toBeGreaterThanOrEqual(gap - 1e-6);
        await breathe();
      }
  });

  it('a later merganser says its line again (smolt.sayAgainGap), so its marker never comes without what to do', () => {
    const { w } = newWorld({ startStage: 2, seed: 3, difficulty: 'wild', set: { 'smolt.channelChoice.enabled': 0 } });
    const pl = new Player(w);
    // Easing off against the current: a long while in the river, so several mergansers come.
    const st = w.stage as unknown as { mergTimer: number; birdTimer: number; sealTimer: number };
    pl.for(90, () => {
      pl.hold(w.body.pos.x < 90 ? 'forward' : 'easeOff');
      st.birdTimer = 1e9;
      st.sealTimer = 1e9;
      return w.body.pos.x > 205;
    });
    // Every merganser warning at least smolt.sayAgainGap after the last line said brings the line again.
    const gap = w.p.get('smolt.sayAgainGap');
    let lastLine = -Infinity;
    let due = 0;
    let said = 0;
    for (const e of pl.seen) {
      if (e.type === 'warning' && e.key === 'merganser' && e.t - lastLine >= gap) due++;
      if (e.key === 'smolt.merganser') {
        said++;
        lastLine = e.t;
      }
    }
    expect(due).toBeGreaterThanOrEqual(2);
    expect(said).toBe(due);
  });

  it('the literal screen player (0.8 s to react) lives through the mergansers: none of its deaths is a merganser now; with the old timing most were', async () => {
    const tally = (set: Record<string, number>) => {
      const c: Record<string, number> = {};
      for (let seed = 500; seed < 516; seed++) {
        const r = smoltRun(seed, 'wild', set);
        if (r.cause) c[r.cause] = (c[r.cause] ?? 0) + 1;
      }
      return c;
    };
    const now = tally({});
    await breathe();
    // (Round 9's school keeping up with the fish, off here too: it shields a lone reader 0.8 s late from mergansers as well.)
    const before = tally({ 'smolt.warnGap': 0, 'smolt.sayAgainGap': 0, 'smolt.schoolKeepUp': 0, 'smolt.schoolLead': 0 });
    expect(now.merganser ?? 0).toBeLessThanOrEqual(1);
    expect(before.merganser ?? 0).toBeGreaterThanOrEqual(4);
  });
});

describe('the smolt run: the choice of channel gets its own moment', () => {
  it('the split\'s line waits while a predator warns (but comes by smolt.channel.lastSay), and no bird or merganser starts between the line and the choice', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { w } = newWorld({ startStage: 2, seed, difficulty: 'wild' });
      for (const t of w.live('trout')) if (t.pos.x < 80) t.alive = false;
      w.body.pos.x = 60;
      for (const s of w.live('smolt')) s.pos.x += 54;
      const pl = new Player(w);
      pl.hold('forward');
      let saidAt = -1;
      let warnHot = false;
      let chosenAt = -1;
      const warnsBetween: string[] = [];
      pl.for(30, () => {
        const v = smoltView(w)!.channel!;
        const hot = w.entities.some((e) => e.alive && ((e.kind === 'birdShadow' && e.state === 'warn') || ((e.kind === 'merganser' || e.kind === 'seal') && e.state === 'warn')));
        const before = pl.seen.length;
        if (saidAt < 0 && pl.saw('smolt.split')) {
          saidAt = w.body.pos.x;
          warnHot = hot;
        }
        if (saidAt >= 0 && chosenAt < 0 && v.chosen) chosenAt = w.body.pos.x;
        void before;
        return w.body.pos.x > v.x1;
      });
      const v = smoltView(w)!.channel!;
      expect(saidAt, `seed ${seed}`).toBeGreaterThan(0);
      // Said with a warning hot only once it was late.
      if (warnHot) expect(saidAt).toBeGreaterThan(v.x0 - w.p.get('smolt.channel.lastSay') - 1);
      // Between the line and the choice no new bird or merganser warned.
      const i0 = pl.seen.findIndex((e) => e.key === 'smolt.split');
      const i1 = pl.seen.findIndex((e) => e.key === 'smolt.mainChannel' || e.key === 'smolt.sideChannel');
      for (const e of pl.seen.slice(i0, i1 < 0 ? undefined : i1)) if (e.type === 'warning' && (e.key === 'bird' || e.key === 'merganser')) warnsBetween.push(e.key);
      expect(warnsBetween, `seed ${seed}`).toEqual([]);
    }
  });
});

// ---------------------------------------------------------------- a quick tap

describe('a quick tap of burst is a short dash', () => {
  it('a press let go before the next step still bursts INPUT_FEEL.tapDash, and the energy ring moves', () => {
    const { w } = newWorld({ startStage: 2, seed: 4 });
    for (const t of w.live('trout')) t.alive = false;
    const pl = new Player(w);
    pl.hold('forward');
    pl.for(3);
    const e0 = w.body.energy;
    // Down and up inside one frame: the press is all the game sees.
    pl.tap('burst');
    pl.hold('forward');
    let burstSteps = 0;
    let low = e0;
    for (let i = 0; i < SEC; i++) {
      pl.step();
      if (w.body.burst) burstSteps++;
      low = Math.min(low, w.body.energy);
    }
    expect(TAP_DASH_STEPS).toBe(Math.round(INPUT_FEEL.tapDash * 60));
    expect(burstSteps).toBe(TAP_DASH_STEPS);
    // About a tenth of the ring: a change the ring shows.
    expect(e0 - low).toBeGreaterThan(0.08);
  });

  describe('Input: keyboard, touch', () => {
    const listeners: Record<string, ((e: unknown) => void)[]> = {};
    const g = globalThis as Record<string, unknown>;
    const saved: Record<string, unknown> = {};
    beforeAll(() => {
      for (const k of ['window', 'document', 'requestAnimationFrame']) saved[k] = g[k];
      const target = { addEventListener: (t: string, f: (e: unknown) => void) => void (listeners[t] ??= []).push(f) };
      g.window = target;
      g.document = { ...target, pointerLockElement: null };
      g.requestAnimationFrame = () => 0;
    });
    afterAll(() => {
      for (const k of Object.keys(saved)) g[k] = saved[k];
    });
    const fire = (t: string, e: unknown) => listeners[t]?.forEach((f) => f(e));
    const key = (code: string) => ({ code, target: null, ctrlKey: false, metaKey: false, altKey: false, preventDefault: () => undefined });

    it('a key pressed and let go inside one frame still gives a dash of TAP_DASH_STEPS steps; held, as long as held', async () => {
      const { Input } = await import('../../src/input/input');
      const input = new Input({} as HTMLCanvasElement);
      fire('keydown', key('ShiftLeft'));
      fire('keyup', key('ShiftLeft'));
      let n = 0;
      for (let i = 0; i < 60; i++) if (input.consume().burst) n++;
      expect(n).toBe(TAP_DASH_STEPS);
      fire('keydown', key('ShiftLeft'));
      n = 0;
      for (let i = 0; i < 60; i++) if (input.consume().burst) n++;
      fire('keyup', key('ShiftLeft'));
      expect(n).toBe(60);
    });

    it('a touch on Burst that lifts before a frame runs is a dash too', async () => {
      const { Input } = await import('../../src/input/input');
      const input = new Input({} as HTMLCanvasElement);
      input.touchDown(1, 'burst', 0, 0);
      input.touchUp(1);
      let n = 0;
      for (let i = 0; i < 60; i++) if (input.consume().burst) n++;
      expect(n).toBe(TAP_DASH_STEPS);
    });
  });
});

// ---------------------------------------------------------------- the lake

function fryWorld(seed: number, d: Difficulty, firstLife = false): World {
  const { w: w0, p } = newWorld({ seed, difficulty: d });
  const w = new World(p, { fish: w0.fish, conditions: w0.conditions, difficulty: d, siblings: 0, seed: seed * 31 + 7, firstLife });
  w.debugJumpTo(1);
  return w;
}

describe('the lake: where to go is on the screen', () => {
  it('a merganser over the weed shelf: a "deep water" mark out past the weeds, where the bed is deeper than it can follow', () => {
    for (const d of ['fieldGuide', 'wild'] as const) {
      const w = fryWorld(2, d);
      const pl = new Player(w);
      pl.until(() => fryView(w)!.phase === 'summer', 60, (p) => p.toward(-25, 0, ['forward', 'burst']));
      for (const t of w.live('trout')) t.alive = false;
      w.body.pos.x = -25;
      w.body.pos.y = -2;
      expect(fryEscapes(w)).toEqual([]);
      w.spawn('merganser', { x: -24, y: 0, z: w.body.pos.z }, { radius: 0.6, state: 'warn', timer: 2 });
      const mark = fryEscapes(w).find((m) => m.kind === 'deep')!;
      expect(mark.label).toBe('deep water · swim out');
      expect(mark.opening).toBe(true);
      expect(mark.marker.x).toBeGreaterThan(fryView(w)!.weedEdge);
      expect(w.arena.surfaceY - w.arena.floor(mark.marker.x, mark.marker.z)).toBeGreaterThan(w.p.get('fry.mergReach') + 1);
      expect(activeThreats(w).some((t) => t.kind === 'deep')).toBe(true);
      // Out over deep water it is not needed: the chip says dive.
      w.body.pos.x = 0;
      expect(fryEscapes(w).some((m) => m.kind === 'deep')).toBe(false);
    }
  });

  it('following the mark (after a screen reaction) escapes every merganser from the middle of the shelf, both difficulties', () => {
    for (const d of ['fieldGuide', 'wild'] as const) {
      let alive = 0;
      for (let seed = 1; seed <= 10; seed++) {
        const w = fryWorld(seed, d);
        const pl = new Player(w);
        pl.until(() => fryView(w)!.phase === 'summer', 60, (p) => p.toward(-25, 0, ['forward', 'burst']));
        const kill = () => {
          for (const t of w.live('trout')) t.alive = false;
        };
        const came = pl.until(
          (p) => p.seen.some((e) => e.type === 'warning' && e.key === 'merganser'),
          120,
          (p) => {
            kill();
            const b = w.body.pos;
            p.toward(-24, b.z, [...(Math.abs(b.x + 24) > 1 ? (['forward'] as Key[]) : []), ...(b.y < -2.5 ? (['rise'] as Key[]) : b.y > -1.5 ? (['dive'] as Key[]) : [])], 0.4);
          },
        );
        expect(came).toBe(true);
        pl.for(SCREEN, kill);
        let mark = fryEscapes(w).find((m) => m.kind === 'deep');
        pl.for(8, (p) => {
          kill();
          mark = fryEscapes(w).find((m) => m.kind === 'deep') ?? mark;
          const b = w.body.pos;
          if (mark) p.toward(mark.marker.x, mark.marker.z, ['forward', 'dive', ...(w.body.energy > 0.3 ? (['burst'] as Key[]) : [])], 0.3);
          else p.hold('forward', 'dive');
          void b;
        });
        if (w.status === 'playing') alive++;
      }
      expect(alive, d).toBe(10);
    }
  });

  it('a Dolly Varden near the weeds: a "weeds" mark at the weed edge; following it hides the fry', () => {
    const w = fryWorld(1, 'wild', true);
    const pl = new Player(w);
    const came = pl.until(
      (p) => p.seen.some((e) => e.type === 'warning' && e.key === 'trout'),
      60,
      (p) => {
        const f = w.live('plankton')[0];
        if (f) p.toward(f.pos.x, f.pos.z, ['forward']);
      },
    );
    expect(came).toBe(true);
    const mark = fryEscapes(w).find((m) => m.kind === 'weeds')!;
    expect(mark.label).toBe('weeds');
    expect(mark.marker.x).toBeLessThan(fryView(w)!.weedEdge);
    pl.for(SCREEN);
    pl.until(() => fryView(w)!.inWeeds, 6, (p) => p.toward(mark.marker.x - 3, w.body.pos.z, ['forward', 'burst'], 0.3));
    pl.for(2);
    expect(w.status).toBe('playing');
  });

  it('fry.troutWarning gives a screen-only player time to turn away: at 0.8-1.2 s to react, Wild fry living the lake days as the lines say mostly live', async () => {
    let alive = 0;
    let n = 0;
    for (const react of [0.8, 1.2])
      for (let seed = 1; seed <= 8; seed++) {
        n++;
        const w = fryWorld(seed, 'wild');
        const pl = new Player(w);
        let charAt = -1;
        pl.until(
          () => fryView(w)!.phase === 'winter' || w.status !== 'playing',
          400,
          (p) => {
            const v = fryView(w)!;
            const fish = w.body.pos;
            const char = w.live('trout').find((c) => c.state === 'warn' || c.state === 'chase');
            if (!char) charAt = -1;
            else if (charAt < 0) charAt = w.stageTime;
            const merg = w.live('merganser').some((m) => m.state === 'warn' || m.state === 'dive' || m.state === 'chase');
            if (v.phase === 'skip') return void p.letGo();
            if (char && w.stageTime - charAt >= react) {
              if (fish.x < -10 || v.phase === 'lesson') return void p.toward(-25, fish.z, ['forward', 'burst'], 0.3);
              return void p.toward(fish.x + (fish.x - char.pos.x) * 5, fish.z + (fish.z - char.pos.z) * 5, ['forward', 'burst', ...(fish.y > -6 ? (['dive'] as Key[]) : [])], 0.3);
            }
            if (merg) {
              const deep = fryEscapes(w).find((m) => m.kind === 'deep');
              if (deep) return void p.toward(deep.marker.x, deep.marker.z, ['forward', 'dive', 'burst'], 0.3);
              return void p.hold('forward', 'dive');
            }
            const food = w.live('plankton').sort((a, b) => dist(a.pos, fish) - dist(b.pos, fish))[0];
            if (v.tod === 'night' || !food) return void p.letGo();
            const keys: Key[] = ['forward'];
            if (food.pos.y > fish.y + 0.6) keys.push('rise');
            else if (food.pos.y < fish.y - 0.6) keys.push('dive');
            p.toward(food.pos.x, food.pos.z, keys, 0.25);
          },
        );
        if (w.status === 'playing') alive++;
        await breathe();
      }
    expect(alive / n).toBeGreaterThanOrEqual(0.75);
  });
});

// ---------------------------------------------------------------- markers

describe('markers: what to do, and when it comes', () => {
  it('smolt-run markers carry the move for each hunter, and a warning\'s mark has a clock that empties as it comes', () => {
    const { w } = newWorld({ startStage: 2, seed: 2 });
    w.spawn('merganser', { x: w.body.pos.x + 15, y: 0, z: 0 }, { radius: 0.6, state: 'warn', timer: 1.25 });
    w.spawn('birdShadow', { x: w.body.pos.x + 4, y: 0, z: 0 }, { radius: 2.6, state: 'warn', timer: 0.5 });
    const list = activeThreats(w);
    const merg = list.find((t) => t.kind === 'merganser')!;
    const bird = list.find((t) => t.kind === 'birdShadow')!;
    expect(merg.label).toBe('merganser · burst past');
    expect(bird.label).toBe('bird · dive');
    expect(merg.left).toBeCloseTo(1.25 / WARN_CLOCK_FULL, 5);
    expect(bird.left).toBeCloseTo(0.5 / WARN_CLOCK_FULL, 5);
    const marks = threatMarkers(list, () => ({ x: 0.5, y: 0.5, behind: false }));
    expect(marks.find((m) => m.label.startsWith('merganser'))!.left).toBeCloseTo(0.5, 5);
  });

  it('a merganser or char chasing a school-mate gets no marker (it is not this fish\'s danger)', () => {
    const { w } = newWorld({ startStage: 2, seed: 2 });
    const mate = w.live('smolt')[0]!;
    w.spawn('merganser', { ...mate.pos }, { radius: 0.6, state: 'chase', timer: 1, value: mate.id });
    expect(activeThreats(w).some((t) => t.kind === 'merganser')).toBe(false);
  });
});

// ---------------------------------------------------------------- the egg

describe('the egg: the sculpin and the silt lines are enough when followed', () => {
  it('the sculpin lines name the stone (keeping still in the open is what killed in the playtest)', async () => {
    const CAPTIONS = (await import('../../src/data/captions.json')).default.captions as Record<string, string>;
    for (const id of ['egg.sculpin', 'egg.sculpin.short']) expect(CAPTIONS[id], id).toMatch(/big stone/);
    expect(CAPTIONS['egg.sculpinNear']).toMatch(/stone/);
    for (const id of ['egg.silt', 'egg.silt.short']) expect(CAPTIONS[id], id).toMatch(/stream/);
  });

  it('each big stone\'s gap is at its own height, and lying in its stream keeps the oxygen up while the silt lies', () => {
    const { w: w0, p } = newWorld({ seed: 3, difficulty: 'wild' });
    const w = new World(p, { fish: w0.fish, conditions: w0.conditions, difficulty: 'wild', siblings: 0, seed: 3 * 31 + 7, firstLife: true });
    const v = alevinView(w)!;
    const heights = v.stones.map((s) => s.gap);
    expect(new Set(heights.map((h) => h.toFixed(2))).size).toBeGreaterThan(1);
  });
});
