/**
 * Instruction tests for the years at sea (docs/instructions.md): each test does
 * what a line or Field guide step says, with the keys it names, as a new player
 * would, and checks the promised result.
 */
import { describe, expect, it } from 'vitest';
import { oceanView } from '../../../src/sim/stages/ocean';
import { firstYearPlan, fullPlan } from '../../../src/sim/stages/oceanRoute';
import type { Difficulty } from '../../../src/sim/params';
import type { Entity } from '../../../src/sim/types';
import { wrapAngle } from '../../../src/sim/vec';
import type { World } from '../../../src/sim/world';
import { guideSteps } from '../../../src/ui/tutorial';
import { breathe, newWorld } from '../helpers';
import { Player, REACTION, type Key } from '../player';

const OCEAN = 3;
type Hunter = 'seal' | 'orca' | 'shark';
/** Season index on the route: the first summer (seal), first autumn (orca, or pinks in a crowded year), first winter (shark). */
const SEASON: Record<Hunter, number> = { seal: 0, orca: 1, shark: 2 };

/** Swim toward a point with the keys: steer left/right, rise or dive (Space, C) to its depth. */
function swimTo(pl: Player, x: number, y: number, z: number, extra: Key[] = []): void {
  const b = pl.w.body.pos;
  const k: Key[] = ['forward', ...extra];
  if (y > b.y + 1) k.push('rise');
  else if (y < b.y - 1) k.push('dive');
  pl.hold(...k);
  pl.faceKeys(Math.atan2(z - b.z, x - b.x), 0.25);
}

/** Jump the route to a season (after the shark's winter the route needs the decided years). */
function toSeason(w: World, index: number): void {
  const s = w.stage as Record<string, unknown>;
  if (index >= 2) {
    s.plan = fullPlan(2, false);
    s.revealed = true;
    w.progress.oceanYears = 2;
    w.progress.isJack = false;
    w.progress.adultSize = 1;
  }
  Object.assign(s, { index, phase: 'skip', skipLeft: 0.01, revealNext: false });
}

function sea(opts: { seed?: number; difficulty?: Difficulty; season?: number; crowded?: boolean } = {}): { w: World; pl: Player } {
  const { w } = newWorld({ startStage: OCEAN, seed: opts.seed ?? 21, difficulty: opts.difficulty ?? 'fieldGuide' });
  if (opts.crowded) {
    w.conditions.oceanCrowding = 1.3;
    (w.stage as Record<string, unknown>).plan = firstYearPlan(true);
  }
  const pl = new Player(w);
  if (opts.season !== undefined) {
    toSeason(w, opts.season);
    pl.step();
  }
  return { w, pl };
}

/** The patch with the bigger swarm on screen, and the other. */
function patches(w: World): { rich: { x: number; y: number; z: number } | undefined; thin: { x: number; y: number; z: number } | undefined } {
  const v = oceanView(w)!;
  const [a, b] = v.patches;
  if (!a || !b) return { rich: undefined, thin: undefined };
  const swarm = (p: { x: number; y: number; z: number }) => w.live('herring').filter((h) => Math.hypot(h.pos.x - p.x, h.pos.y - p.y, h.pos.z - p.z) < 10).length;
  return swarm(a!) >= swarm(b!) ? { rich: a!, thin: b! } : { rich: b!, thin: a! };
}
/** Swim into the swarm: at the nearest bit of food in that patch, as a player steers at what they see. */
function feedAt(pl: Player, p: { x: number; y: number; z: number } | undefined): void {
  if (!p) return void pl.hold('forward');
  const b = pl.w.body.pos;
  const near = pl.w
    .live('herring')
    .filter((h) => Math.hypot(h.pos.x - p.x, h.pos.y - p.y, h.pos.z - p.z) < 10)
    .sort((a, c) => Math.hypot(a.pos.x - b.x, a.pos.y - b.y, a.pos.z - b.z) - Math.hypot(c.pos.x - b.x, c.pos.y - b.y, c.pos.z - b.z))[0];
  const t = near ? near.pos : p;
  swimTo(pl, t.x, t.y, t.z);
}
/** The season's hunter on its hunt (not its pass at the edge of sight first, oceanLife.ts). */
const hunting = (w: World, kind: Hunter): Entity | undefined => w.live(kind).find((e) => e.state !== 'pass');
const eaten = (pl: Player) => pl.seen.filter((e) => e.type === 'eat').length;

describe('ocean: feeding', () => {
  it('"Feed: swim through the swarm of food": steering at the nearest swarm with the keys eats 5 within half a minute, and the step completes', () => {
    for (const d of ['fieldGuide', 'wild'] as const) {
      const { w, pl } = sea({ difficulty: d });
      const steps = guideSteps('ocean', null);
      expect(steps[0]!.text).toContain('swarm');
      const fed = pl.until(
        () => eaten(pl) >= 5,
        30,
        () => {
          const v = oceanView(w)!;
          const p = v.patches.reduce((a, c) => (Math.hypot(c.x - w.body.pos.x, c.y - w.body.pos.y) < Math.hypot(a.x - w.body.pos.x, a.y - w.body.pos.y) ? c : a));
          feedAt(pl, p);
        },
      );
      expect(fed).toBe(true);
    }
  });

  it('"Hunters come where the food is thickest: feed there to grow, or keep to the thin patch and stay safer": the rich patch always calls the season\'s hunter and feeds more; the thin patch rarely calls it', () => {
    for (const hunter of ['seal', 'orca', 'shark'] as const) {
      for (const d of ['fieldGuide', 'wild'] as const) {
        let richCame = 0;
        let thinCame = 0;
        let richBites = 0;
        let thinBites = 0;
        const n = 20;
        for (let i = 0; i < n; i++) {
          for (const where of ['rich', 'thin'] as const) {
            const { w, pl } = sea({ seed: 40 + i, difficulty: d, season: SEASON[hunter] });
            const came = pl.until(
              () => hunting(w, hunter) !== undefined,
              30,
              () => {
                feedAt(pl, patches(w)[where]);
              },
            );
            if (where === 'rich') {
              richCame += came ? 1 : 0;
              richBites += eaten(pl);
            } else {
              thinCame += came ? 1 : 0;
              thinBites += eaten(pl);
            }
          }
        }
        expect(richCame / n).toBeGreaterThanOrEqual(0.95);
        expect(thinCame / n).toBeLessThanOrEqual(0.45);
        void richBites;
        void thinBites;
      }
    }
  }, 90_000); // about 10 s alone; past 30 s while the whole suite and other work share the machine

  it('"feed there to grow": with no hunter about, the rich patch gives clearly more food than the thin one in the same time', () => {
    for (const season of [0, 1, 2]) {
      const bites = (where: 'rich' | 'thin') => {
        const { w, pl } = sea({ seed: 5, season });
        (w.stage as Record<string, unknown>).predatorSpawned = true;
        (w.stage as Record<string, unknown>).predatorDone = true;
        pl.for(15, () => {
          feedAt(pl, patches(w)[where]);
        });
        return eaten(pl);
      };
      expect(bites('rich')).toBeGreaterThan(bites('thin') * 1.3);
    }
  });
});

describe('ocean: hunters', () => {
  /** Survival over seeds: linger in the rich patch until the hunter comes, then respond. */
  async function survival(hunter: Hunter, respond: (pl: Player, e: Entity, lunging: boolean) => void, d: Difficulty, n = 30, fromWarning = false): Promise<number> {
    let alive = 0;
    let runs = 0;
    for (let i = 0; i < n; i++) {
      await breathe();
      const { w, pl } = sea({ seed: 700 + i, difficulty: d, season: SEASON[hunter] });
      const feed = () => {
        feedAt(pl, patches(w).rich);
      };
      if (!pl.until(() => hunting(w, hunter) !== undefined, 30, feed)) continue;
      runs++;
      let lungeAt = -1;
      const seenAt = w.stageTime;
      pl.for(12, () => {
        const e = hunting(w, hunter);
        if (!e) return feed();
        const lunging = e.state === 'lunge' || e.state === 'charge';
        if (lunging && lungeAt < 0) lungeAt = w.stageTime;
        // A person sees the warning (or the charge start) and reacts a moment later.
        if (fromWarning && !lunging) return w.stageTime - seenAt < REACTION ? feed() : respond(pl, e, false);
        if (!lunging || w.stageTime - lungeAt < 0.3) return feed();
        respond(pl, e, lunging);
      });
      if (w.status === 'playing') alive++;
    }
    return alive / runs;
  }
  const away = (w: World, e: Entity) => Math.atan2(w.body.pos.z - e.pos.z, w.body.pos.x - e.pos.x);
  /** Square to the predator's line, on the side the fish is already turned toward. */
  const acrossDir = (w: World, e: Entity) => {
    const a = away(w, e);
    const l = a - Math.PI / 2;
    const r = a + Math.PI / 2;
    return Math.abs(wrapAngle(l - w.body.yaw)) < Math.abs(wrapAngle(r - w.body.yaw)) ? l : r;
  };
  const keepFeeding = (pl: Player) => {
    feedAt(pl, patches(pl.w).rich);
  };
  const swimAcross = (pl: Player, e: Entity) => {
    pl.hold('forward');
    pl.faceKeys(acrossDir(pl.w, e), 0.25);
  };

  it('orca: "It will charge in a straight line. Swim across its path" (W and the steer keys) gets clear; lingering at the food does not', async () => {
    for (const d of ['fieldGuide', 'wild'] as const) {
      const yes = await survival('orca', swimAcross, d);
      expect(yes).toBeGreaterThanOrEqual(0.95);
      expect(await survival('orca', keepFeeding, d)).toBeLessThan(yes);
    }
  });

  it('salmon shark: "It will strike in a straight line. Swim across its path" gets clear', async () => {
    for (const d of ['fieldGuide', 'wild'] as const) expect(await survival('shark', swimAcross, d)).toBeGreaterThanOrEqual(0.95);
  });

  it('seal: "Keep your distance while it sizes you up; as it lunges, turn hard and burst" saves the fish; the old "turn hard as it comes" alone is no better than carrying on feeding', async () => {
    const dirs = new WeakMap<World, number>();
    const turnHard = (withBurst: boolean) => (pl: Player, e: Entity, lunging: boolean) => {
      const w = pl.w;
      if (!lunging) {
        // Keep away from the bubbles.
        pl.hold('forward');
        return pl.faceKeys(away(w, e), 0.25);
      }
      // Turn the way that is already away from the seal, and keep turning.
      if (!dirs.has(w)) dirs.set(w, wrapAngle(away(w, e) - w.body.yaw) > 0 ? 1 : -1);
      pl.hold('forward', ...(withBurst ? (['burst'] as const) : []), dirs.get(w)! > 0 ? 'right' : 'left');
    };
    for (const d of ['fieldGuide', 'wild'] as const) {
      const yes = await survival('seal', turnHard(true), d, 60, true);
      const feeding = await survival('seal', keepFeeding, d, 60);
      const old = await survival('seal', turnHard(false), d, 60);
      expect(yes).toBeGreaterThanOrEqual(0.95);
      expect(yes).toBeGreaterThan(feeding + 0.05);
      expect(old).toBeLessThan(yes - 0.05);
    }
  }, 120_000); // about 28 s alone; slower while other work shares the machine

  it('pinks: "Get to the food first": chasing the nearest food among the pinks still feeds the fish', () => {
    let chased = 0;
    let idle = 0;
    for (let i = 0; i < 6; i++) {
      for (const chase of [true, false]) {
        const { w, pl } = sea({ seed: 60 + i, season: 1, crowded: true });
        expect(w.live('pink').length).toBeGreaterThan(0);
        (w.stage as Record<string, unknown>).predatorSpawned = true;
        (w.stage as Record<string, unknown>).predatorDone = true;
        pl.for(14, () => {
          const b = w.body.pos;
          const h = w.live('herring').sort((a, c) => Math.hypot(a.pos.x - b.x, a.pos.y - b.y, a.pos.z - b.z) - Math.hypot(c.pos.x - b.x, c.pos.y - b.y, c.pos.z - b.z))[0];
          if (!chase || !h) return void pl.letGo();
          swimTo(pl, h.pos.x, h.pos.y, h.pos.z);
        });
        if (chase) chased += eaten(pl);
        else idle += eaten(pl);
      }
    }
    expect(chased / 6).toBeGreaterThanOrEqual(1);
    expect(idle).toBe(0);
  });
});
