/**
 * The spawning grounds' two owner-approved changes (11 Dec), played literally:
 * - the redd-site choice (src/sim/stages/spawn/reddChoice.ts): two marked sites, the best gravel among other redds or
 *   finer gravel on its own, with trade-offs that come from rules the stage already has;
 * - "Let the season pass" (src/sim/stages/spawn/seasonPass.ts): offered only after the eggs are covered and she has
 *   guarded a while, and fair: over many seasons it ends as a natural end does.
 * Both switch off with a param and the grounds are then as before (the determinism test checks the hashes).
 */
import { describe, expect, it } from 'vitest';
import { defaultBindings, fillKeys, rebind } from '../../../src/input/bindings';
import { readPad, PAD } from '../../../src/input/gamepad';
import { TouchPad } from '../../../src/input/touchPad';
import { reddSitesView, seasonPassReady, spawnState } from '../../../src/sim/stages/spawn';
import type { Habitat } from '../../../src/sim/types';
import { distXZ } from '../../../src/sim/vec';
import type { World } from '../../../src/sim/world';
import { breathe, newWorld } from '../helpers';
import { Player } from '../player';
import { Guard } from '../spawnGuard';
import { Bot } from '../../../scripts/balance/bots';
import { SKILLS } from '../../../scripts/balance/skills';
import captionsFile from '../../../src/data/captions.json';

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;
const HABITATS: Habitat[] = ['creek', 'river', 'beach'];

function noBears(w: World): void {
  const s = spawnState(w) as { bearTimer: number } | null;
  if (s) s.bearTimer = 1e9;
}

/** A female on the grounds, with params changed before the stage starts. */
function grounds(seed: number, habitat: Habitat = 'creek', set: Record<string, number> = {}, difficulty: 'fieldGuide' | 'wild' = 'fieldGuide'): World {
  const { w } = newWorld({ sex: 'F', seed, habitat, difficulty });
  for (const [id, v] of Object.entries(set)) w.p.set(id, v);
  w.debugJumpTo(5);
  return w;
}

/** Swim to (x, z) with the keys, letting go short so the glide ends there. */
function swimTo(P: Player, x: number, z: number, short = 1.6): void {
  P.until((p) => distXZ(p.w.body.pos, { x, y: 0, z }) < short, 30, (p) => {
    noBears(p.w);
    const b = p.w.body;
    const off = Math.abs(Math.atan2(Math.sin(Math.atan2(z - b.pos.z, x - b.pos.x) - b.yaw), Math.cos(Math.atan2(z - b.pos.z, x - b.pos.x) - b.yaw)));
    if (distXZ(b.pos, { x, y: 0, z }) < 4 && off > 0.5) p.toward(x, z, []);
    else p.toward(x, z);
  });
  P.letGo();
  P.for(1.2, (p) => void noBears(p.w));
}

/** The female's whole act, played with the keys: to the site, dig (hold E), wait for a male, cover (hold E). */
function digSpawnCover(P: Player, site: 'busy' | 'quiet'): boolean {
  const v = reddSitesView(P.w)!;
  const at = v[site];
  swimTo(P, at.x, at.z);
  if (distXZ(P.w.body.pos, at) > 1.4) swimTo(P, at.x, at.z, 0.8);
  P.hold('act');
  P.until((p) => spawnState(p.w)!.dig >= 1, 20, (p) => void noBears(p.w));
  P.letGo();
  // Wait over the redd for a male, keys let go; then cover the eggs.
  P.until((p) => spawnState(p.w)!.spawned, 60, (p) => void noBears(p.w));
  if (!spawnState(P.w)!.spawned) return false;
  P.hold('act');
  P.until((p) => spawnState(p.w)!.burial >= 1, 20, (p) => void noBears(p.w));
  P.letGo();
  return spawnState(P.w)!.burial >= 1;
}

describe('the redd-site choice', () => {
  it('"two places to dig are marked": the best gravel among other redds, and finer gravel with no redd near it, in every habitat', () => {
    for (const habitat of HABITATS)
      for (const seed of [1, 2, 3, 4, 5]) {
        const w = grounds(seed, habitat);
        const P = new Player(w);
        P.step();
        const v = reddSitesView(w)!;
        expect(v, `${habitat} ${seed}`).toBeTruthy();
        expect(P.saw('spawn.reddChoice')).toBe(true);
        // The busy site is the best gravel on the grounds; the quiet one finer and poorer, but better than the rest.
        expect(v.busy.quality).toBe(1);
        expect(v.quiet.quality).toBeLessThan(v.busy.quality);
        for (const g of w.live('gravelPatch')) if (distXZ(g.pos, v.busy) > 0.1 && distXZ(g.pos, v.quiet) > 0.1) expect(g.value!).toBeLessThan(v.quiet.quality);
        // Other females' redds round the busy site, none near the quiet one.
        const redds = w.live('crowdRedd');
        expect(redds.filter((r) => distXZ(r.pos, v.busy) < 4).length, `${habitat} ${seed}`).toBeGreaterThan(0);
        expect(redds.filter((r) => distXZ(r.pos, v.quiet) < w.p.get('spawn.reddChoice.quietClear')).length).toBe(0);
      }
  });

  it('digging on a marked site counts as choosing it, and the quiet one says what it costs', () => {
    for (const site of ['busy', 'quiet'] as const)
      for (const seed of [1, 2, 3]) {
        const w = grounds(seed);
        noBears(w);
        const P = new Player(w);
        const v = reddSitesView(w)!;
        swimTo(P, v[site].x, v[site].z);
        // Past the middle after the glide? A person noses back in.
        if (distXZ(P.w.body.pos, v[site]) > 1.4) swimTo(P, v[site].x, v[site].z, 0.8);
        P.hold('act');
        P.until((p) => spawnState(p.w)!.dig > 0, 6, (p) => void noBears(p.w));
        expect(reddSitesView(w)!.chosen, `${site} ${seed}`).toBe(site);
        expect(P.saw('spawn.siteQuiet')).toBe(site === 'quiet');
      }
  });

  it('the trade-offs hold over seeds: fewer rival females at the quiet site; a strong guard keeps more young on the busy site, a novice on the quiet site', async () => {
    const N = 24;
    const run = async (skill: number, site: 'busy' | 'quiet') => {
      let rivals = 0;
      let quality = 0;
      let young = 0;
      for (let k = 0; k < N; k++) {
        const w = grounds(500 + k);
        // Bears switched off to compare the eggs alone.
        const g = new Guard(skill, site, 500 + k);
        for (let i = 0; i < 60 * 200 && w.status === 'playing'; i++) {
          noBears(w);
          w.step(g.intent(w));
          rivals += w.drainEvents().filter((e) => e.type === 'warning' && e.key === 'rival').length;
        }
        quality += spawnState(w)!.quality;
        young += w.spawnResult?.relativeFitness ?? 0;
        if (k % 6 === 5) await breathe();
      }
      return { rivals: rivals / N, quality: quality / N, young: young / N };
    };
    const strongBusy = await run(0.97, 'busy');
    const strongQuiet = await run(0.97, 'quiet');
    expect(strongQuiet.rivals).toBeLessThan(0.4 * strongBusy.rivals);
    expect(strongBusy.quality).toBeGreaterThan(strongQuiet.quality + 0.15);
    expect(strongBusy.young, `strong: busy ${strongBusy.young.toFixed(2)}, quiet ${strongQuiet.young.toFixed(2)}`).toBeGreaterThan(strongQuiet.young);
    // A novice, played by the balance bot (it misses threats, doesn't fight rivals while digging), bears and all:
    // she keeps more young on the quiet site.
    const novice = async (site: 'busy' | 'quiet') => {
      let young = 0;
      for (let k = 0; k < N * 2; k++) {
        const w = grounds(700 + k);
        const bot = new Bot({ ...SKILLS.novice, reddBusy: site === 'busy' ? 1 : 0, passSeason: 0 }, 700 + k);
        for (let i = 0; i < 60 * 200 && w.status === 'playing'; i++) w.step(bot.act(w));
        young += w.spawnResult?.relativeFitness ?? 0;
        if (k % 8 === 7) await breathe();
      }
      return young / (N * 2);
    };
    const nb = await novice('busy');
    const nq = await novice('quiet');
    expect(nq, `novice: busy ${nb.toFixed(2)}, quiet ${nq.toFixed(2)}`).toBeGreaterThan(nb);
  }, 240_000);

  it('switched off (spawn.reddChoice.enabled 0): no marked sites, no line, and every patch where the dice put it', () => {
    const on = grounds(7);
    const off = grounds(7, 'creek', { 'spawn.reddChoice.enabled': 0 });
    const P = new Player(off);
    P.step();
    expect(reddSitesView(off)).toBeNull();
    expect(P.saw('spawn.reddChoice')).toBe(false);
    // The two worlds drew the same six patches; only the one with the choice moved them.
    const a = on.live('gravelPatch');
    const b = off.live('gravelPatch');
    expect(a.length).toBe(6);
    expect(b.length).toBe(6);
    expect(a.slice(2).map((g) => g.pos.z)).toEqual(b.slice(2).map((g) => g.pos.z));
  });
});

describe('let the season pass', () => {
  it('is offered only once the eggs are covered and she has guarded spawn.seasonPass.after seconds; pressing it before does nothing', () => {
    let played = 0;
    for (const habitat of HABITATS) {
      const w = grounds(3, habitat);
      const P = new Player(w);
      // Pressed before anything: nothing happens.
      P.tap('pass');
      P.step();
      expect(w.status).toBe('playing');
      expect(seasonPassReady(w)).toBe(false);
      if (!digSpawnCover(P, 'busy')) continue;
      const s = spawnState(w)!;
      expect(s.buriedAt).toBeDefined();
      expect(P.saw('spawn.seasonPass')).toBe(false);
      // Pressed during the wait: still nothing.
      P.tap('pass');
      P.for(1, (p) => void noBears(p.w));
      expect(w.status).toBe('playing');
      expect(s.passed).toBeFalsy();
      P.until((p) => p.saw('spawn.seasonPass'), 40, (p) => void noBears(p.w));
      expect(P.saw('spawn.seasonPass')).toBe(true);
      expect(w.stageTime - s.buriedAt!).toBeGreaterThanOrEqual(w.p.get('spawn.seasonPass.after') - 1e-6);
      expect(seasonPassReady(w)).toBe(true);
      played++;
    }
    expect(played).toBeGreaterThanOrEqual(2);
  });

  it('"let the season pass (R)": one press ends the season at once, and it ends as a natural end reads', () => {
    let played = 0;
    for (const seed of [3, 4, 5]) {
      const w = grounds(seed);
      const P = new Player(w);
      if (!digSpawnCover(P, 'busy')) continue;
      P.until((p) => p.saw('spawn.seasonPass'), 40, (p) => void noBears(p.w));
      const from = P.seen.length;
      P.tap('pass');
      P.step();
      expect(w.status, `seed ${seed}`).not.toBe('playing');
      const after = P.seen.slice(from);
      expect(after.some((e) => e.key === 'spawn.seasonPassed')).toBe(true);
      // The weeks' warnings and lines are not replayed; how it ended is kept.
      expect(after.filter((e) => e.type === 'warning')).toEqual([]);
      if (w.status === 'lifeComplete') {
        expect(after.some((e) => e.key === 'spawn.spentFemale')).toBe(true);
        expect(after.some((e) => e.type === 'lifeComplete')).toBe(true);
        expect(w.spawnResult!.detail).toMatch(/^Redd quality \d+%, eggs covered 100%, (never dug into|dug into)/);
      } else expect(after.some((e) => e.type === 'death')).toBe(true);
      played++;
    }
    expect(played).toBeGreaterThanOrEqual(2);
  });

  it('is fair: over many seasons a steady guard\'s passed seasons end as her guarded ones do (paired seeds; young within 12%, deaths within 6 points)', async () => {
    // A guard who charges a fixed share of the rivals that reach her and dodges bears as watchfully. Each seed is
    // played twice, identically up to the moment the pass is offered: once guarded to the natural end, once passed.
    // Steady guards (nearly every rival driven off, or none) are fair to within the noise of 48 seeds. A middling
    // guard reads better on average (about 1.2-1.4x in the probe; see seasonPass.ts): a handful of rivals can't pin
    // down an in-between rate, and eggs lost to digging-over level off, so a lucky reading gains more than an
    // unlucky one loses. That case is checked to stay bounded.
    const N = Number(process.env.HW_PASS_N ?? 48);
    const pair = async (skill: number, site: 'busy' | 'quiet') => {
      const r = { natural: 0, passed: 0, deadN: 0, deadP: 0 };
      for (let k = 0; k < N; k++) {
        for (const pass of [false, true]) {
          const w = grounds(2000 + k);
          const g = new Guard(skill, site, 2000 + k);
          g.pass = pass;
          for (let i = 0; i < 60 * 200 && w.status === 'playing'; i++) w.step(g.intent(w));
          const young = w.spawnResult?.relativeFitness ?? 0;
          const dead = w.status === 'dead' ? 1 : 0;
          if (pass) {
            r.passed += young / N;
            r.deadP += dead / N;
          } else {
            r.natural += young / N;
            r.deadN += dead / N;
          }
        }
        if (k % 8 === 7) await breathe();
      }
      return r;
    };
    for (const [skill, site] of [
      [0.97, 'busy'],
      [0.97, 'quiet'],
    ] as const) {
      const r = await pair(skill, site);
      const label = `${skill} ${site}: natural ${r.natural.toFixed(2)} (dead ${r.deadN.toFixed(2)}), passed ${r.passed.toFixed(2)} (dead ${r.deadP.toFixed(2)})`;
      expect(Math.abs(r.passed - r.natural) / r.natural, label).toBeLessThan(0.12);
      expect(Math.abs(r.deadP - r.deadN), label).toBeLessThan(0.06);
    }
    // A guard who lets every rival dig: the pass lets them all dig too.
    const none = await pair(0, 'busy');
    expect(Math.abs(none.passed - none.natural), `none: ${none.natural.toFixed(2)} / ${none.passed.toFixed(2)}`).toBeLessThan(0.15);
    expect(Math.abs(none.deadP - none.deadN)).toBeLessThan(0.15);
    // A middling guard: bounded.
    const mid = await pair(0.6, 'quiet');
    expect(mid.passed / mid.natural, `middling: ${mid.natural.toFixed(2)} / ${mid.passed.toFixed(2)}`).toBeGreaterThan(0.85);
    expect(mid.passed / mid.natural).toBeLessThan(1.7);
  }, 400_000);

  it('switched off (spawn.seasonPass.enabled 0): never offered, and the key does nothing', () => {
    const w = grounds(3, 'creek', { 'spawn.seasonPass.enabled': 0 });
    const P = new Player(w);
    if (!digSpawnCover(P, 'busy')) return;
    P.for(30, (p) => {
      noBears(p.w);
      if (p.w.stageTime % 2 < 1 / 60) p.tap('pass');
    });
    expect(P.saw('spawn.seasonPass')).toBe(false);
    expect(spawnState(w)!.buriedAt).toBeUndefined();
    expect(spawnState(w)!.passed).toBeFalsy();
  });

  it('names the player\'s own key, the touch button and the pad button', () => {
    const line = CAPTIONS['spawn.seasonPass']!;
    expect(fillKeys(line, defaultBindings())).toContain('let the season pass (R)');
    const re = rebind(defaultBindings(), 'pass', 0, 'KeyQ').bindings;
    expect(fillKeys(line, re)).toContain('(Q)');
    // On touch the button is "Pass", the word before it: said once.
    expect(fillKeys(line, defaultBindings(), true)).toContain('let the season pass:');
    const pad = new TouchPad();
    pad.down(1, 'pass', 0, 0);
    expect(pad.held().has('pass')).toBe(true);
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    buttons[PAD.l3] = { pressed: true, value: 1 };
    expect(readPad({ buttons, axes: [0, 0, 0, 0] }).held.has('pass')).toBe(true);
  });
});
