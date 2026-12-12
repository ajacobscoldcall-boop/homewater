/**
 * Instruction tests, egg stage (docs/instructions.md): each test does what a
 * caption or Field guide step says, literally, with the keys it names, after a
 * person's reaction time, and checks the promised result.
 *
 * The player can't read the sim's angles: it sees the flecks drift with the
 * water, so it knows the flow's direction as it was a moment ago (`seenFlow`,
 * REACTION seconds late), and it steers with the keys until it looks right
 * (within about 0.25 rad, a careful keyboard player).
 */
import { describe, expect, it } from 'vitest';
import { alevinView } from '../../../src/sim/stages/egg';
import type { Stone } from '../../../src/sim/stages/eggThreats';
import { wrapAngle } from '../../../src/sim/vec';
import { World } from '../../../src/sim/world';
import type { Difficulty } from '../../../src/sim/params';
import { newWorld } from '../helpers';
import { advanceGuide, countGuideEvents, freshGuideState, guideKey, guidePrompt, guideSnapshot } from '../../../src/ui/tutorial';
import { Player, REACTION, SEC, type Key } from '../player';

function eggWorld(seed: number, firstLife: boolean, difficulty: Difficulty = 'fieldGuide'): World {
  const { w: w0, p } = newWorld({ seed, difficulty });
  return new World(p, { fish: w0.fish, conditions: w0.conditions, difficulty, siblings: 0, seed: seed * 31 + 7, firstLife });
}

/** The alevin player: remembers the flow it has seen, so it reacts REACTION seconds late. */
class Alevin extends Player {
  private flows: number[] = [];
  /** Keys held besides the steer keys (dive, forward...). */
  extra: Key[] = [];

  /** Upstream as the flecks showed it REACTION seconds ago. */
  seenUpstream(): number {
    const lag = Math.round(REACTION * SEC);
    const a = this.flows.length > lag ? this.flows[this.flows.length - 1 - lag]! : (alevinView(this.w)?.currentAngle ?? 0);
    return wrapAngle(a + Math.PI);
  }

  override step(): void {
    const v = alevinView(this.w);
    if (v) this.flows.push(v.currentAngle);
    super.step();
  }

  /** Keep facing upstream with the steer keys, holding the extra keys. */
  faceUpstream(): void {
    this.hold(...this.extra);
    this.faceKeys(this.seenUpstream(), 0.25);
  }
}

const view = (w: World) => alevinView(w)!;
const nearestStone = (w: World): Stone => [...view(w).stones].sort((a, b) => Math.hypot(a.x - w.body.pos.x, a.z - w.body.pos.z) - a.r - (Math.hypot(b.x - w.body.pos.x, b.z - w.body.pos.z) - b.r))[0]!;
const toStone = (w: World, s: Stone) => Math.hypot(s.x - w.body.pos.x, s.z - w.body.pos.z) - s.r;

/**
 * What a player does through the whole egg stage when following every line: face the current, and when an event's
 * line appears, do what it says. Each `on` handler takes over while its event lasts.
 */
type Mode = 'face' | 'pocket' | 'sculpin' | 'flood' | 'silt' | 'rise';

function follow(a: Alevin, opts: { until?: (a: Alevin) => boolean; max?: number } = {}): void {
  const w = a.w;
  let mode: Mode = 'face';
  let pending: Mode | null = null;
  let wait = 0;
  let target: Stone | null = null;
  let siltTried: Stone[] = [];
  let siltSeek: 'go' | 'down' | 'up' | 'stay' = 'go';
  const seenBefore = new Set<string>();
  const fresh = (key: string) => {
    if (seenBefore.has(key) || !a.saw(key)) return false;
    seenBefore.add(key);
    return true;
  };
  a.for(opts.max ?? 300, () => {
    if (opts.until?.(a)) return true;
    const v = view(w);
    if (process.env.EGG_DBG && Math.round(w.stageTime * SEC) % 30 === 0)
      console.log(w.stageTime.toFixed(1), mode, v.threat, v.flood, 'mis', Math.abs(wrapAngle(w.body.yaw - v.currentAngle - Math.PI)).toFixed(2), 'drift', v.drift.toFixed(2), 'h', v.height.toFixed(2), 'o2', v.o2.toFixed(2), 'E', w.body.energy.toFixed(2), 'flow', v.flowHere.toFixed(2), 'yolk', w.progress.yolk.toFixed(2), 'ntc', v.sculpinNotice.toFixed(2), [...a.seen.slice(-2).map((e) => e.key)].join(','));
    // New lines: switch to what they say, after a reaction time (until then, carry on as before).
    const next = (m: Mode) => ((pending = m), (wait = REACTION));
    if (fresh('egg.pocket')) next('pocket');
    if (fresh('egg.sculpin')) next('sculpin');
    if (fresh('egg.floodComing')) next('flood');
    if (fresh('egg.silt')) next('silt');
    if (fresh('egg.ready')) next('rise');
    if (mode === 'pocket' && v.threat !== 'pocket') mode = 'face';
    if (mode === 'sculpin' && fresh('egg.sculpinGone')) mode = 'face';
    if (mode === 'flood' && fresh('egg.floodOver')) mode = 'face';
    if (mode === 'silt' && fresh('egg.siltOver')) mode = 'face';
    if (pending) {
      wait -= 1 / SEC;
      if (wait <= 0) {
        mode = pending;
        pending = null;
        target = null;
        siltTried = [];
        siltSeek = 'go';
      }
    }
    switch (mode) {
      case 'face':
        a.extra = v.height > 0.02 ? ['dive'] : [];
        a.faceUpstream();
        break;
      case 'pocket':
        // "Crawl forward to where the flecks are moving": straight ahead until the water moves freely here, then
        // carry on facing the current there.
        if (v.flowHere < 0.9) a.hold('forward');
        else {
          a.extra = [];
          a.faceUpstream();
        }
        break;
      case 'sculpin': {
        // "Get right down, close against a big stone, and keep still until it has gone."
        target ??= nearestStone(w);
        const dive: Key[] = v.height > 0.01 ? ['dive'] : [];
        if (toStone(w, target) > 0.1) a.toward(target.x, target.z, ['forward', ...dive], 0.3);
        else a.hold(...dive);
        break;
      }
      case 'flood':
        // "Get right down in the gravel and keep turning upstream until it passes."
        a.extra = ['dive'];
        a.faceUpstream();
        break;
      case 'silt': {
        // "Head for a big stone with drifting specks beside it. Some of those gaps are low, some higher."
        target ??= nearestStone(w);
        if (siltSeek === 'go') {
          if (toStone(w, target) > 0.1) a.toward(target.x, target.z, ['forward'], 0.3);
          else siltSeek = 'down';
        } else if (siltSeek === 'down') {
          // Try low first: down to the bottom, and see whether the specks move here.
          if (v.height > 0.02) a.hold('dive');
          else siltSeek = v.flowHere >= 0.6 ? 'stay' : 'up';
        } else if (siltSeek === 'up') {
          if (v.flowHere >= 0.6) siltSeek = 'stay';
          else if (v.height < 0.98) a.hold('rise');
          else {
            // Not at this stone: try the next nearest one.
            siltTried.push(target);
            const left = view(w).stones.filter((s) => !siltTried.includes(s)).sort((p, q) => toStone(w, p) - toStone(w, q));
            target = left[0] ?? nearestStone(w);
            siltSeek = 'go';
          }
        }
        if (siltSeek === 'stay') a.letGo();
        break;
      }
      case 'rise':
        // "Swim up toward the light."
        a.hold('rise');
        break;
    }
  });
}

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

describe('egg: the instructions work when followed literally', () => {
  it('egg.flow: turning to face the current before it surges keeps the alevin in the gravel (both difficulties)', () => {
    for (const difficulty of ['fieldGuide', 'wild'] as const)
      for (const seed of SEEDS) {
        // A later life (flood and one other) so the surges come often.
        const w = eggWorld(seed, false, difficulty);
        const a = new Alevin(w);
        let surges = 0;
        let worst = 0;
        // Stop before the flood: this is about the ordinary surges.
        follow(a, { until: (p) => p.saw('egg.floodComing') || view(w).ready, max: 120 });
        surges = a.seen.filter((e) => e.type === 'warning' && e.key === 'flow').length;
        worst = Math.max(worst, view(w).drift);
        expect(w.status, `${difficulty} seed ${seed}`).toBe('playing');
        expect(worst).toBeLessThan(0.5);
        expect(surges).toBeGreaterThan(0);
      }
  });

  it('egg.flow: a player who does nothing is the one who gets loosened (the instruction matters)', () => {
    let loosened = 0;
    for (const seed of SEEDS) {
      const w = eggWorld(seed, false, 'wild');
      const a = new Alevin(w);
      a.for(90, (p) => p.saw('egg.floodComing') || undefined);
      if (w.status !== 'playing' || a.saw('egg.loosening')) loosened++;
    }
    expect(loosened).toBeGreaterThan(0);
  });

  it('egg.loosening: a player who missed the flow warning and then does what this line says (face upstream, sink deeper) stays in', () => {
    let warned = 0;
    const lost: string[] = [];
    for (const difficulty of ['fieldGuide', 'wild'] as const)
      for (const seed of [...SEEDS, 9, 10, 11, 12]) {
        const w = eggWorld(seed, false, difficulty);
        const a = new Alevin(w);
        // Sits where it hatched, a little up in the gravel, ignoring the flow, until the line comes.
        const came = a.until((p) => p.saw('egg.loosening') || p.saw('egg.floodComing'), 120, (p) => p.hold(...(view(w).height < 0.4 ? (['rise'] as Key[]) : [])));
        if (!came || !a.saw('egg.loosening')) continue;
        warned++;
        a.for(REACTION);
        a.extra = ['dive'];
        a.for(8, () => a.faceUpstream());
        if (w.status !== 'playing') lost.push(`${difficulty} ${seed}`);
      }
    if (process.env.EGG_DBG) console.log('LOOSE', warned, lost);
    expect(warned).toBeGreaterThan(3);
    // Field guide: always in time. Wild punishes a missed flow warning harder; the line still saves most.
    expect(lost.filter((l) => l.startsWith('fieldGuide'))).toEqual([]);
    expect(lost.length).toBeLessThanOrEqual(6);
  });

  it('egg.pocket: crawling forward out to where the flecks move restores the oxygen; staying put does not', () => {
    for (const difficulty of ['fieldGuide', 'wild'] as const)
      for (const seed of SEEDS) {
        const w = eggWorld(seed, true, difficulty);
        const a = new Alevin(w);
        follow(a, { until: (p) => p.saw('egg.sculpin'), max: 120 });
        expect(w.status, `${difficulty} seed ${seed}`).toBe('playing');
        expect(a.saw('egg.pocket')).toBe(true);
        expect(view(w).o2).toBeGreaterThan(0.8);
      }
    // Staying put in the pocket weakens the alevin.
    const w = eggWorld(1, true, 'fieldGuide');
    const a = new Alevin(w);
    a.until((p) => p.saw('egg.pocket'), 60, () => a.faceUpstream());
    a.letGo().for(14);
    expect(w.body.energy).toBeLessThan(0.9);
  });

  it('egg.sculpin: right down, against the nearest big stone, keeping still, it goes by (both difficulties)', () => {
    let caught = 0;
    let runs = 0;
    for (const difficulty of ['fieldGuide', 'wild'] as const)
      for (const seed of [...SEEDS, 9, 10, 11, 12]) {
        const w = eggWorld(seed, true, difficulty);
        const a = new Alevin(w);
        follow(a, { until: (p) => p.saw('egg.sculpinGone') || p.saw('egg.floodComing'), max: 200 });
        runs++;
        if (w.status !== 'playing') caught++;
      }
    expect(caught).toBe(0);
    expect(runs).toBe(24);
  });

  it('egg.floodComing / egg.flood: right down and turning upstream rides the flood out (Field guide always, Wild nearly always)', () => {
    for (const difficulty of ['fieldGuide', 'wild'] as const) {
      let lost = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const w = eggWorld(seed, false, difficulty);
        const a = new Alevin(w);
        follow(a, { until: (p) => p.saw('egg.floodOver'), max: 200 });
        if (w.status !== 'playing') lost++;
        else expect(a.saw('egg.floodOver')).toBe(true);
      }
      // Wild's flood swings faster than a person can always follow (0.5 s to react): a few are torn out anyway.
      expect(lost, difficulty).toBeLessThanOrEqual(difficulty === 'wild' ? 3 : 0);
    }
  });

  it('egg.silt: at a big stone, down and then up until the specks move here, the alevin keeps breathing', () => {
    for (const difficulty of ['fieldGuide', 'wild'] as const)
      for (const seed of SEEDS) {
        const w = eggWorld(seed, true, difficulty);
        const a = new Alevin(w);
        follow(a, { until: (p) => p.saw('egg.siltOver'), max: 300 });
        expect(w.status, `${difficulty} seed ${seed}`).toBe('playing');
        expect(a.saw('egg.siltOver')).toBe(true);
      }
  });

  it('egg.silt: going up to a high gap, as the line says, does not bring the "Not yet" warning', () => {
    for (const seed of SEEDS) {
      const w = eggWorld(seed, true, 'fieldGuide');
      const a = new Alevin(w);
      follow(a, { until: (p) => p.saw('egg.siltOver'), max: 300 });
      const silt = a.seen.findIndex((e) => e.key === 'egg.siltComing');
      const over = a.seen.findIndex((e) => e.key === 'egg.siltOver');
      expect(a.seen.slice(silt, over).some((e) => e.key === 'egg.tooEarly'), `seed ${seed}`).toBe(false);
    }
  });

  it('egg.ready: holding rise, it swims up out of the gravel within a few seconds', () => {
    for (const first of [true, false])
      for (const seed of SEEDS) {
        const w = eggWorld(seed, first, 'fieldGuide');
        const a = new Alevin(w);
        follow(a, { until: (p) => p.saw('egg.ready'), max: 300 });
        expect(a.saw('egg.ready'), `seed ${seed}`).toBe(true);
        a.for(REACTION);
        const t = w.stageTime;
        a.hold('rise').for(5);
        expect(w.status).toBe('stageComplete');
        expect(w.stageTime - t).toBeLessThan(3);
      }
  });

  it('a whole first life\'s egg stage, every line followed, ends with the alevin out of the gravel', () => {
    for (const difficulty of ['fieldGuide', 'wild'] as const)
      for (const seed of SEEDS) {
        const w = eggWorld(seed, true, difficulty);
        const a = new Alevin(w);
        follow(a, { max: 400 });
        expect(w.status, `${difficulty} seed ${seed}: ${w.deathCause ?? ''}`).toBe('stageComplete');
      }
  });

  it('egg.tooEarly: rising early says "Not yet"; holding rise at the top before ready says it again, not too often', () => {
    const w = eggWorld(3, false, 'fieldGuide');
    const a = new Alevin(w);
    a.until((p) => view(p.w).phase === 'alevin', 10);
    a.hold('rise').for(20, () => {
      a.faceKeys(view(w).currentAngle + Math.PI, 0.3);
      a.hold('rise', ...(a.holding('left') ? (['left'] as Key[]) : a.holding('right') ? (['right'] as Key[]) : []));
    });
    const n = a.count('egg.tooEarly');
    expect(n).toBeGreaterThanOrEqual(2);
    expect(n).toBeLessThanOrEqual(5);
  });
});

/** The egg stage's planned events still to come (eggThreats.ts). */
const queue = (w: World): string[] => [...((w.stage as unknown as { threats: { queue: string[] } }).threats.queue)];
/** A first life with siblings to carry on, on the given difficulty (params overridden where given). */
function broodWorld(seed: number, difficulty: Difficulty, set: Record<string, number> = {}): World {
  const { w: w0, p } = newWorld({ seed, difficulty, set });
  return new World(p, { fish: w0.fish, conditions: w0.conditions, difficulty, siblings: 2, seed: seed * 31 + 7, firstLife: true });
}
/** Follow the lines until the first event's warning, then the fish is lost there; its sibling carries on in the nest. */
function loseFirstFish(w: World): void {
  const a = new Alevin(w);
  follow(a, { until: (p) => p.seen.some((e) => e.type === 'warning' && e.key !== 'flow'), max: 200 });
  expect(w.status).toBe('playing');
  w.die('sculpin');
  w.continueWithSibling('Sib');
}

describe('egg: a Wild sibling restarting the nest gets the shorter nest (owner decision 11 Dec)', () => {
  it('the first fish of a Wild first life plans all four events; its sibling after a death in the nest plans the flood and one other', () => {
    for (const seed of SEEDS) {
      const w = broodWorld(seed, 'wild');
      expect(queue(w), `seed ${seed}`).toEqual(['pocket', 'sculpin', 'flood', 'silt']);
      loseFirstFish(w);
      expect(w.nestRetry).toBe(true);
      const q = queue(w);
      expect(q, `seed ${seed}`).toHaveLength(2);
      expect(q).toContain('flood');
    }
  });

  it('on Field guide (alevin.siblingShortNest.fieldGuide 0) and with the Wild switch off, the sibling replays the whole nest', () => {
    for (const [d, set] of [['fieldGuide', {}], ['wild', { 'alevin.siblingShortNest.wild': 0 }]] as const) {
      const w = broodWorld(3, d, set);
      loseFirstFish(w);
      expect(queue(w), d).toEqual(['pocket', 'sculpin', 'flood', 'silt']);
    }
  });

  it('after a reload the sibling keeps its shorter nest (App sets World.nestRetry from the life\'s saved deaths before restore)', () => {
    const w = broodWorld(5, 'wild');
    loseFirstFish(w);
    const cp = w.checkpoint;
    // A fresh world, as App builds on Continue: without the flag the nest is a first life's whole nest again.
    const again = broodWorld(5, 'wild');
    again.restore(cp);
    expect(queue(again)).toHaveLength(4);
    const kept = broodWorld(5, 'wild');
    kept.nestRetry = [{ stage: 'egg' }].some((d) => d.stage === 'egg');
    kept.restore(cp);
    expect(queue(kept)).toHaveLength(2);
  });

  it('the sibling, every line followed, is out of the gravel in about a minute; the first fish takes about two', () => {
    const first: number[] = [];
    const sib: number[] = [];
    let left = 0;
    let total = 0;
    for (const seed of SEEDS) {
      const w0 = broodWorld(seed, 'wild');
      follow(new Alevin(w0), { max: 400 });
      if (w0.status === 'stageComplete') first.push(w0.stageTime);
      const w = broodWorld(seed, 'wild');
      loseFirstFish(w);
      const a = new Alevin(w);
      let counted = false;
      follow(a, {
        max: 400,
        until: () => {
          if (!counted && view(w).ready) {
            counted = true;
            left += w.live('brood').filter((b) => b.state === 'hidden').length;
            total += view(w).broodTotal;
          }
          return false;
        },
      });
      expect(w.status, `seed ${seed}: ${w.deathCause ?? ''}`).toBe('stageComplete');
      sib.push(w.stageTime);
    }
    const mean = (v: number[]) => v.reduce((x, y) => x + y, 0) / v.length;
    if (process.env.EGG_RATE) console.log('NEST first', mean(first).toFixed(0), 's; sibling', mean(sib).toFixed(0), 's; brood left', ((100 * left) / total).toFixed(0), '%');
    expect(mean(first)).toBeGreaterThan(100);
    expect(mean(sib)).toBeLessThan(75);
    expect(mean(sib)).toBeGreaterThan(40);
    // The advisor's 10-20% of eggs to emergence, seen in the brood-mates left when the sibling is ready.
    expect(left / total).toBeGreaterThanOrEqual(0.08);
    expect(left / total).toBeLessThanOrEqual(0.22);
  });

  it('the Field guide steps still read right for the shorter nest: no step names a pocket or a sculpin that has not come', () => {
    for (const seed of SEEDS) {
      // A guided first life with the shorter nest switched on for Field guide too (the owner's call).
      const w = broodWorld(seed, 'fieldGuide', { 'alevin.siblingShortNest.fieldGuide': 1 });
      loseFirstFish(w);
      const a = new Alevin(w);
      let st = freshGuideState(guideKey(guideSnapshot(w)));
      let seen = 0;
      const shown = new Set<string>();
      follow(a, {
        max: 400,
        until: (p) => {
          st = countGuideEvents(st, p.seen.slice(seen));
          seen = p.seen.length;
          st = advanceGuide(st, guideSnapshot(w), 1 / SEC);
          const text = guidePrompt(st, guideSnapshot(w))?.text ?? '';
          if (/flecks have stopped/.test(text)) expect(p.saw('egg.pocket'), `seed ${seed}`).toBe(true);
          if (/nosing through the gravel/.test(text)) expect(p.saw('egg.sculpin'), `seed ${seed}`).toBe(true);
          if (/silt clouds/.test(text)) expect(p.seen.some((e) => e.type === 'warning' && e.key === 'silt'), `seed ${seed}`).toBe(true);
          if (text) shown.add(text);
          return false;
        },
      });
      expect(w.status).toBe('stageComplete');
      expect([...shown].some((t) => /flood/.test(t))).toBe(true);
      expect([...shown].some((t) => /swim straight up/.test(t)), [...shown].join(' / ')).toBe(true);
    }
  });
});

describe.skipIf(!process.env.EGG_RATE)('rates', () => {
  it('flood deaths', () => {
    for (const difficulty of ['fieldGuide', 'wild'] as const) {
      let dead = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const w = eggWorld(seed, false, difficulty);
        const a = new Alevin(w);
        follow(a, { until: (p) => p.saw('egg.floodOver'), max: 200 });
        if (w.status !== 'playing') dead++;
      }
      console.log('RATE', difficulty, dead, '/ 40');
    }
  });
});
