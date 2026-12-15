/**
 * Owner decisions of 13 Dec (docs/owner13.md):
 * 1. The player chooses the sex of the stray that founds a new line after a Wild line dies out (it was drawn at
 *    random). Nothing new is saved: the sex is passed at founding and lives on the fish as ever.
 * 2. The new-lineage setup page remembers the last choices per browser (localStorage `homewater.setup`).
 * 3. The spawning grounds bear warns for about 2 s on Wild (it was 1.6 s), so a burst 1.2 s in still escapes.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadSetup, parseSetup, saveSetup, SETUP_DEFAULTS, SETUP_KEY } from '../../src/app/setupMemory';
import { setupSummary } from '../../src/app/screens/setup';
import { foundFromStray, foundLineage, markExtinct, siblingsFor, startsAsAdult, strayRescue, type Lineage } from '../../src/sim/lineage';
import { Params } from '../../src/sim/params';
import { reddSitesView, spawnState } from '../../src/sim/stages/spawn';
import { distXZ } from '../../src/sim/vec';
import { World } from '../../src/sim/world';
import type { Sex } from '../../src/sim/types';
import paramsFile from '../../src/data/params.json';
import { breathe, FILE, newWorld } from './helpers';
import { Player } from './player';

// ---------------------------------------------------------------- 1. the stray's sex

function extinctLine(difficulty: 'wild' | 'fieldGuide', seed = 7): Lineage {
  const p = new Params(FILE, difficulty);
  const l = foundLineage(p, { preset: 'quick', sex: 'F', name: 'Alder', difficulty, seed, habitat: 'river' });
  markExtinct(l);
  return l;
}

describe('1. the player chooses the stray’s sex', () => {
  it('a chosen sex is the stray’s; everything else about it and its line is as it would have been', () => {
    const p = new Params(FILE, 'wild');
    const dead = extinctLine('wild');
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const drawn = foundFromStray(p, dead, seed, 'Sedge');
      for (const sex of ['F', 'M'] as Sex[]) {
        const chosen = foundFromStray(p, dead, seed, 'Sedge', sex);
        expect(chosen.current.sex).toBe(sex);
        // The same fish but for its sex: traits, expression, id, home; the same year, river and rng state.
        const { sex: _a, ...restChosen } = chosen.current;
        const { sex: _b, ...restDrawn } = drawn.current;
        expect(restChosen).toEqual(restDrawn);
        expect(chosen.conditions).toEqual(drawn.conditions);
        expect(chosen.population).toEqual(drawn.population);
        expect(chosen.rngState).toBe(drawn.rngState);
        expect(chosen.strayAdult).toBe(true);
        expect(startsAsAdult(chosen)).toBe(true);
        // The chosen sex matching the drawn one gives the very same line (bar the clock).
        if (sex === drawn.current.sex) expect({ ...chosen, createdAt: '' }).toEqual({ ...drawn, createdAt: '' });
      }
    }
  });

  it('without a choice the sex is drawn as before (both sexes come up over seeds)', () => {
    const p = new Params(FILE, 'wild');
    const dead = extinctLine('wild');
    const sexes = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => foundFromStray(p, dead, s, 'Sedge').current.sex));
    expect(sexes).toEqual(new Set(['F', 'M']));
  });

  it('the stray’s World and its siblings: the stray adult’s life, of the chosen sex, siblings of the same sex', () => {
    const p = new Params(FILE, 'wild');
    const dead = extinctLine('wild');
    for (const sex of ['F', 'M'] as Sex[]) {
      const l = foundFromStray(p, dead, 11, 'Sedge', sex);
      const w = new World(p, { fish: l.current, conditions: l.conditions, difficulty: 'wild', seed: 99, siblings: siblingsFor(p, l), firstLife: true, strayAdult: startsAsAdult(l) });
      expect(w.fish.sex).toBe(sex);
      expect(w.strayAdult).toBe(true);
      expect(w.stageId).toBe('return');
      expect(w.siblingsLeft).toBe(p.get('lineage.siblings.wild'));
      w.die('exhaustion');
      const sib = w.continueWithSibling('Willow');
      expect(sib.sex).toBe(sex);
      expect(w.strayAdult).toBe(true);
      expect(w.stageId).toBe('return');
    }
  });

  it('a Field guide line is unaffected: its stray rescue draws as ever', () => {
    const p = new Params(FILE, 'fieldGuide');
    const a = extinctLine('fieldGuide', 3);
    const b = extinctLine('fieldGuide', 3);
    strayRescue(p, a, 'Reed');
    strayRescue(p, b, 'Reed');
    expect({ ...a.current }).toEqual({ ...b.current });
    expect(a.strayAdult).toBe(false);
  });
});

// ---------------------------------------------------------------- 2. setup remembers

class MemStore {
  data = new Map<string, string>();
  getItem(k: string): string | null {
    return this.data.has(k) ? this.data.get(k)! : null;
  }
  setItem(k: string, v: string): void {
    this.data.set(k, v);
  }
  removeItem(k: string): void {
    this.data.delete(k);
  }
}

describe('2. the setup page remembers the last choices on this browser', () => {
  const g = globalThis as unknown as { localStorage?: unknown };
  let before: unknown;
  beforeEach(() => {
    before = g.localStorage;
    g.localStorage = new MemStore();
  });
  afterEach(() => {
    g.localStorage = before;
  });

  it('a first visit is Field guide, quick start, female, small creek, healthy river, and a female stray', () => {
    // (And the Custom sliders at average: leftovers after review 18 keep them too.)
    expect(loadSetup()).toEqual({ difficulty: 'fieldGuide', preset: 'quick', sex: 'F', habitat: 'creek', riverMode: 'healthy', straySex: 'F', custom: { size: 0, jack: 0, runTiming: 0, oceanAge: 0, homing: 0, bodyDepth: 0, eggTradeoff: 0 } });
    expect(setupSummary(SETUP_DEFAULTS)).toBe('Field guide · quick start · female · small creek · healthy river');
  });

  it('choices made are what the next visit starts on, the stray’s sex kept beside them', () => {
    saveSetup({ difficulty: 'wild', habitat: 'beach' });
    saveSetup({ straySex: 'M' });
    const kept = loadSetup();
    expect(kept).toEqual({ ...SETUP_DEFAULTS, difficulty: 'wild', habitat: 'beach', straySex: 'M' });
    expect(JSON.parse((g.localStorage as MemStore).getItem(SETUP_KEY)!)).toEqual(kept);
  });

  it('anything damaged or unknown falls back to its default, field by field', () => {
    expect(parseSetup('not json')).toEqual(SETUP_DEFAULTS);
    expect(parseSetup('null')).toEqual(SETUP_DEFAULTS);
    expect(parseSetup(JSON.stringify({ difficulty: 'hard', sex: 'M', habitat: 7, riverMode: 'changing', preset: 'jack' }))).toEqual({ ...SETUP_DEFAULTS, sex: 'M', riverMode: 'changing', preset: 'jack' });
  });

  it('a store that throws keeps nothing and loads the defaults', () => {
    g.localStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(() => saveSetup({ difficulty: 'wild' })).not.toThrow();
    expect(loadSetup()).toEqual(SETUP_DEFAULTS);
    g.localStorage = undefined;
    expect(loadSetup()).toEqual(SETUP_DEFAULTS);
  });
});

// ---------------------------------------------------------------- 3. the Wild grounds bear warns for about 2 s

type S = { bearTimer: number; spawned: boolean; burial: number; dig: number };

function noBears(w: World): void {
  const s = spawnState(w) as unknown as S | null;
  if (s) s.bearTimer = 1e9;
}

function swimTo(P: Player, x: number, z: number, short = 1.6): void {
  P.until((p) => distXZ(p.w.body.pos, { x, y: 0, z }) < short, 30, (p) => {
    noBears(p.w);
    p.toward(x, z);
  });
  P.letGo();
  P.for(1.2, (p) => void noBears(p.w));
}

/** A female played with the keys to the quiet site: dig, wait for a male, cover (as aifixWild7.test.ts). */
function spawnedFemale(seed: number, difficulty: 'fieldGuide' | 'wild', set: Record<string, number> = {}): Player | null {
  const { w } = newWorld({ sex: 'F', seed, habitat: 'creek', difficulty });
  for (const [id, v] of Object.entries(set)) w.p.set(id, v);
  w.debugJumpTo(5);
  const P = new Player(w);
  const at = reddSitesView(w)!.quiet;
  swimTo(P, at.x, at.z);
  if (distXZ(w.body.pos, at) > 1.4) swimTo(P, at.x, at.z, 0.8);
  P.hold('act');
  P.until((p) => spawnState(p.w)!.dig >= 1, 20, (p) => void noBears(p.w));
  P.letGo();
  P.until((p) => spawnState(p.w)!.spawned, 60, (p) => void noBears(p.w));
  if (!spawnState(w)!.spawned) return null;
  P.hold('act');
  P.until((p) => spawnState(p.w)!.burial >= 1, 20, (p) => void noBears(p.w));
  P.letGo();
  return P;
}

/** Send the grounds bear at her, wait for its warning, burst `after` s in (keep still if null); true if she lived. */
function escapes(seed: number, difficulty: 'fieldGuide' | 'wild', after: number | null, set: Record<string, number> = {}): boolean | null {
  const P = spawnedFemale(seed, difficulty, set);
  if (!P) return null;
  const w = P.w;
  const s = spawnState(w) as unknown as S;
  const bear = w.live('bear')[0]!;
  bear.state = 'stalk';
  bear.value = 0;
  bear.timer = 0.3;
  s.bearTimer = 1e9;
  P.until((p) => p.w.live('bear')[0]!.state === 'warn', 5);
  if (after !== null) {
    P.for(after, () => void (s.bearTimer = 1e9));
    P.hold('forward', 'burst');
  }
  P.until((p) => p.w.status !== 'playing' || p.w.live('bear')[0]!.state !== 'warn', 6, () => void (s.bearTimer = 1e9));
  P.for(1, () => void (s.bearTimer = 1e9));
  P.letGo();
  return w.status === 'playing';
}

const SEEDS = [1, 2, 3, 4, 5, 6];

describe('3. the Wild grounds bear warns for about 2 s', () => {
  it('the warning is about 2 s on Wild; Field guide keeps its own', () => {
    const file = paramsFile as unknown as { difficulty: Record<string, Record<string, number>> };
    expect(new Params(FILE, 'wild').get('spawn.bearWarning')).toBeCloseTo(2.0, 2);
    // Field guide's multiplier is untouched (1.6 s × 1.3).
    expect(file.difficulty.fieldGuide!['spawn.bearWarning']).toBe(1.3);
    expect(new Params(FILE, 'fieldGuide').get('spawn.bearWarning')).toBeCloseTo(2.08, 2);
    expect(new Params(FILE, 'fieldGuide').entries.get('spawn.bearWarning')!.placeholder).toBe(true);
  });

  it('a burst 1.2 s into the warning now escapes on Wild (literal player); with the old 1.6 s it often did not', async () => {
    let now = 0;
    let old = 0;
    let n = 0;
    for (const seed of SEEDS) {
      const a = escapes(seed, 'wild', 1.2);
      if (a === null) continue;
      n++;
      if (a) now++;
      if (escapes(seed, 'wild', 1.2, { 'spawn.bearWarning': 1.6 })) old++;
      await breathe();
    }
    expect(n).toBeGreaterThanOrEqual(4);
    expect(now).toBe(n);
    expect(old).toBeLessThan(n);
  }, 240_000);

  it('keeping still is still taken on Wild', async () => {
    let lived = 0;
    let n = 0;
    for (const seed of SEEDS.slice(0, 4)) {
      const r = escapes(seed, 'wild', null);
      if (r === null) continue;
      n++;
      if (r) lived++;
      await breathe();
    }
    expect(n).toBeGreaterThanOrEqual(3);
    expect(lived).toBe(0);
  }, 120_000);
});
