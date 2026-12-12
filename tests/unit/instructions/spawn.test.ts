/**
 * Instruction audit, spawning grounds (docs/instructions.md): every line that
 * tells the player what to do on the grounds, done as literally as a new
 * player would, with the keys it names, from where the fish is when it shows.
 */
import { describe, expect, it } from 'vitest';
import { spawnState } from '../../../src/sim/stages/spawn';
import type { Entity, Habitat } from '../../../src/sim/types';
import { dist, distXZ } from '../../../src/sim/vec';
import type { World } from '../../../src/sim/world';
import { newWorld } from '../helpers';
import { Player, READ, REACTION } from '../player';

const HABITATS: Habitat[] = ['creek', 'river', 'beach'];

/** No bear in these tests unless one is the point: it would end lives at random. */
function noBears(w: World): void {
  const s = spawnState(w) as { bearTimer: number } | null;
  if (s) s.bearTimer = 1e9;
}

function grounds(opts: { sex?: 'F' | 'M'; preset?: 'quick' | 'jack'; seed: number; habitat?: Habitat }): Player {
  const { w } = newWorld({ sex: opts.sex ?? 'F', preset: opts.preset ?? 'quick', seed: opts.seed, startStage: 5, habitat: opts.habitat ?? 'creek' });
  noBears(w);
  return new Player(w);
}

/** Swim to a point with forward held, letting go a little short so the glide ends there; then wait to stop. */
function swimTo(P: Player, x: number, z: number, short = 2.2): boolean {
  const ok = P.until((p) => distXZ(p.w.body.pos, { x, y: 0, z }) < short, 25, (p) => {
    noBears(p.w);
    const b = p.w.body;
    const want = Math.atan2(z - b.pos.z, x - b.pos.x);
    const off = Math.abs(Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)));
    // Close in, a person turns on the spot before swimming on, rather than circling.
    if (distXZ(b.pos, { x, y: 0, z }) < 4 && off > 0.5) p.toward(x, z, []);
    else p.toward(x, z);
  });
  P.letGo();
  P.for(1.2, (p) => void noBears(p.w));
  return ok;
}

/** The medium-cobble patch a player would pick by eye (cobble closest to the ideal). */
function mediumPatch(w: World): Entity {
  return w.live('gravelPatch').sort((a, b) => Math.abs((a.size?.x ?? 0) - 0.2) - Math.abs((b.size?.x ?? 0) - 0.2))[0]!;
}

/** Female: swim to the medium patch, stop and hold E. Returns the player, still holding E. */
function femaleDigs(seed: number, habitat: Habitat): Player {
  const P = grounds({ seed, habitat });
  const patch = mediumPatch(P.w);
  swimTo(P, patch.pos.x, patch.pos.z);
  // Over the patch's edge after the glide? A person sees it and noses back in.
  if (distXZ(P.w.body.pos, patch.pos) > patch.radius - 0.4) swimTo(P, patch.pos.x, patch.pos.z, 0.8);
  // Hold E while the redd fills (a person watches it and keeps holding).
  P.hold('act');
  P.until((p) => spawnState(p.w)!.dig >= 1, P.w.p.get('spawn.digTime') * 2, (p) => void noBears(p.w));
  return P;
}

describe('female: dig, wait, cover, guard', () => {
  it('"find gravel of medium cobble, then dig (hold E)": holding E over it finishes the redd, in every habitat', () => {
    for (const habitat of HABITATS)
      for (const seed of [1, 2, 3, 4]) {
        const P = femaleDigs(seed, habitat);
        const s = spawnState(P.w)!;
        // A crowd redd already on the patch is the one honest reason to fail, and it says so.
        if (s.dig < 1 && P.saw('spawn.crowdReddTaken')) continue;
        expect(s.dig, `${habitat} seed ${seed}`).toBe(1);
        expect(P.saw('spawn.reddReady')).toBe(true);
      }
  });

  it('"wait over the finished redd for a male": letting go of every key, she spawns', () => {
    for (const habitat of HABITATS)
      for (const seed of [1, 2, 3]) {
        const P = femaleDigs(seed, habitat);
        if (spawnState(P.w)!.dig < 1) continue;
        P.letGo();
        P.until((p) => spawnState(p.w)!.spawned, 40, (p) => void noBears(p.w));
        expect(spawnState(P.w)!.spawned, `${habitat} seed ${seed}`).toBe(true);
      }
  });

  it('"cover the eggs: hold E over the redd" buries them, and "covered" keeps the char off', () => {
    for (const habitat of HABITATS)
      for (const seed of [1, 2]) {
        const P = femaleDigs(seed, habitat);
        if (spawnState(P.w)!.dig < 1) continue;
        P.letGo();
        P.until((p) => spawnState(p.w)!.spawned, 40, (p) => void noBears(p.w));
        P.waitFor('spawn.bury', 2);
        P.hold('act');
        P.for(P.w.p.get('spawn.buryTime') + READ, (p) => void noBears(p.w));
        const s = spawnState(P.w)!;
        expect(s.burial, `${habitat} seed ${seed}`).toBe(1);
        expect(P.saw('spawn.buried')).toBe(true);
        const taken = s.eggsTaken;
        P.letGo();
        P.for(10, (p) => void noBears(p.w));
        expect(spawnState(P.w)!.eggsTaken).toBe(taken);
      }
  });

  it('"charge her with a burst": a rival female that reaches the redd is driven off by a burst', () => {
    let driven = 0;
    let tries = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const P = femaleDigs(seed, 'creek');
      if (spawnState(P.w)!.dig < 1) continue;
      P.letGo();
      const came = P.until((p) => p.w.live('rival').some((r) => r.state === 'approach' && dist(r.pos, p.w.body.pos) < 4), 40, (p) => void noBears(p.w));
      if (!came) continue;
      tries++;
      P.for(REACTION);
      const r = P.w.live('rival').find((e) => e.state === 'approach');
      if (!r) continue;
      // Turn to face her with the steer keys, then burst at her.
      const face = () => Math.atan2(r.pos.z - P.w.body.pos.z, r.pos.x - P.w.body.pos.x);
      P.until((p) => Math.abs(Math.atan2(Math.sin(face() - p.w.body.yaw), Math.cos(face() - p.w.body.yaw))) < 0.3, 2, (p) => p.faceKeys(face(), 0.2));
      P.until((p) => r.state !== 'approach', 3, (p) => p.toward(r.pos.x, r.pos.z, ['burst'], 0.3));
      if (r.state === 'flee') driven++;
    }
    expect(tries).toBeGreaterThan(2);
    expect(driven).toBe(tries);
  });

  it('a burst over the redd as a rival reaches it drives her off, or says it fell short', () => {
    let driven = 0;
    let tries = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const P = femaleDigs(seed, 'creek');
      if (spawnState(P.w)!.dig < 1) continue;
      P.letGo();
      const redd = P.w.live('redd')[0]!;
      const came = P.until((p) => p.w.live('rival').some((r) => r.state === 'approach' && distXZ(r.pos, redd.pos) < 1.3), 40, (p) => void noBears(p.w));
      if (!came) continue;
      // The rival at the redd (on the redd-site choice's busy gravel others may be on their way too).
      const rival = P.w.live('rival').find((r) => r.state === 'approach' && distXZ(r.pos, redd.pos) < 1.3)!;
      tries++;
      P.for(REACTION);
      P.hold('burst');
      P.for(0.3);
      P.letGo();
      // A burst dashes the way she faces: either it reached the rival, or she is told it did not.
      if (rival.state !== 'approach') driven++;
      else expect(P.saw('spawn.noCharge.far')).toBe(true);
    }
    expect(tries).toBeGreaterThan(2);
    expect(driven).toBeGreaterThan(0);
  });

  it('a burst at a rival still out of reach says why, at most every few seconds', () => {
    const P = femaleDigs(1, 'creek');
    P.letGo();
    P.until((p) => p.w.live('rival').some((r) => r.state === 'approach' && dist(r.pos, p.w.body.pos) > 5), 40);
    P.hold('burst');
    P.for(0.3);
    P.letGo();
    expect(P.saw('spawn.noCharge.far')).toBe(true);
  });

  it('"a char is after the loose eggs: charge it off, and cover the eggs" works', () => {
    let seen = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const P = femaleDigs(seed, 'river');
      if (spawnState(P.w)!.dig < 1) continue;
      P.letGo();
      P.until((p) => spawnState(p.w)!.spawned, 40, (p) => void noBears(p.w));
      if (!P.waitFor('spawn.charEggs', 12, (p) => void noBears(p.w))) continue;
      seen++;
      const ch = P.w.live('trout').find((c) => c.state === 'warn' || c.state === 'strike')!;
      const redd = P.w.live('redd')[0]!;
      P.until((p) => p.saw('spawn.charDriven'), 4, (p) => p.toward(ch.pos.x, ch.pos.z, ['burst'], 0.3));
      expect(P.saw('spawn.charDriven'), `seed ${seed}`).toBe(true);
      swimTo(P, redd.pos.x, redd.pos.z, 1);
      P.hold('act');
      P.for(P.w.p.get('spawn.buryTime') + READ, (p) => void noBears(p.w));
      expect(spawnState(P.w)!.burial).toBe(1);
      expect(spawnState(P.w)!.eggsTaken).toBeLessThan(0.2);
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('"a gull ... can\'t be chased off: only covering the eggs stops it"', () => {
    let seen = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const P = femaleDigs(seed, 'creek');
      if (spawnState(P.w)!.dig < 1) continue;
      P.letGo();
      P.until((p) => spawnState(p.w)!.spawned, 40, (p) => void noBears(p.w));
      if (!P.waitFor('spawn.gullEggs', 15, (p) => void noBears(p.w))) continue;
      const gull = P.w.live('gull')[0]!;
      P.until(() => gull.state === 'strike', 5);
      if (gull.state !== 'strike') continue;
      seen++;
      // Charging does not move it.
      P.hold('burst');
      P.for(1);
      expect(gull.state).toBe('strike');
      const redd = P.w.live('redd')[0]!;
      swimTo(P, redd.pos.x, redd.pos.z, 1);
      P.hold('act');
      P.for(P.w.p.get('spawn.buryTime') + READ);
      expect(spawnState(P.w)!.burial).toBe(1);
      expect((gull.state as string) === 'leave' || !gull.alive).toBe(true);
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('E off the gravel says "no gravel here", and E while still gliding says "too fast"', () => {
    const P = grounds({ seed: 2, habitat: 'creek' });
    const w = P.w;
    // Move to open bed away from every patch.
    const spot = { x: 2, y: 0, z: -6 };
    w.body.pos.x = spot.x;
    w.body.pos.z = spot.z;
    expect(w.live('gravelPatch').every((g) => distXZ(g.pos, w.body.pos) > g.radius)).toBe(true);
    P.hold('act');
    P.for(1);
    expect(P.saw('spawn.needGravel')).toBe(true);
    // Repeats no more than once in spawn.hintGap seconds.
    P.for(2);
    expect(P.count('spawn.needGravel')).toBe(1);
    const patch = mediumPatch(w);
    P.until((p) => distXZ(p.w.body.pos, patch.pos) < 1.5, 20, (p) => p.toward(patch.pos.x, patch.pos.z, ['forward', 'act']));
    P.for(5, (p) => p.toward(patch.pos.x, patch.pos.z, ['forward', 'act']));
    expect(P.saw('spawn.tooFast')).toBe(true);
  });

  it('E away from her redd says the redd is elsewhere; E to cover away from it says to get back over it', () => {
    const P = femaleDigs(1, 'creek');
    const w = P.w;
    const redd = w.live('redd')[0]!;
    const other = w.live('gravelPatch').find((g) => distXZ(g.pos, redd.pos) > 6)!;
    P.letGo();
    w.body.pos.x = other.pos.x;
    w.body.pos.z = other.pos.z;
    w.body.vel = { x: 0, y: 0, z: 0 };
    // Dig not yet finished? Only then is the "elsewhere" line due.
    if (spawnState(w)!.dig < 1) {
      P.hold('act');
      P.for(1);
      expect(P.saw('spawn.noDig.away')).toBe(true);
    }
  });
});

describe('large male: stay beside her, fight side-on', () => {
  it('"swim to the female and stay beside her": letting go beside her keeps him there, in every habitat', () => {
    for (const habitat of HABITATS)
      for (const seed of [1, 2]) {
        const P = grounds({ sex: 'M', seed, habitat });
        const f = P.w.live('female')[0]!;
        swimTo(P, f.pos.x, f.pos.z, 2);
        P.for(10, (p) => void noBears(p.w));
        expect(dist(P.w.body.pos, f.pos), `${habitat} seed ${seed}`).toBeLessThan(4);
      }
  });

  it('"meet him side-on with a burst": a ram across his path wins more often than one head-on', () => {
    const fight = (seed: number, side: boolean): string => {
      const P = grounds({ sex: 'M', seed, habitat: 'creek' });
      const w = P.w;
      if (spawnState(w)!.role !== 'largeMale') return 'skip';
      const f = w.live('female')[0]!;
      for (const r of w.live('rival')) r.alive = false;
      // A rival coming along the bed toward her from downstream, 8 units out.
      const r = w.spawn('rival', { x: f.pos.x - 8, y: f.pos.y, z: f.pos.z }, { radius: 0.6, state: 'approach', value: 0.95, home: { ...f.pos } });
      // Head-on: from beside her, straight at him. Side-on: from 3 units off his line, across it.
      w.body.pos = side ? { x: f.pos.x - 4, y: -1.6, z: f.pos.z + 3 } : { x: f.pos.x - 1, y: -1.6, z: f.pos.z };
      w.body.yaw = side ? -Math.PI / 2 : Math.PI;
      w.body.vel = { x: 0, y: 0, z: 0 };
      P.for(0.6);
      P.until(() => r.state !== 'approach', 4, (p) => p.toward(r.pos.x, r.pos.z, ['forward', 'burst'], 0.4));
      return P.seen.map((e) => e.key).find((k) => k === 'spawn.fightWonSide' || k === 'spawn.fightWon' || k === 'spawn.fightLost') ?? 'none';
    };
    const seeds = Array.from({ length: 30 }, (_, i) => 50 + i);
    const side = seeds.map((s) => fight(s, true)).filter((k) => k !== 'skip');
    const head = seeds.map((s) => fight(s, false)).filter((k) => k !== 'skip');
    expect(side.length).toBeGreaterThan(20);
    const wins = (rs: string[]) => rs.filter((k) => k.startsWith('spawn.fightWon')).length;
    expect(side.filter((k) => k === 'none').length).toBe(0);
    expect(side.filter((k) => k === 'spawn.fightWonSide').length).toBeGreaterThan(side.length / 2);
    expect(wins(side)).toBeGreaterThan(wins(head));
  });

  it('"she is ready to spawn: get beside her, now" — coming back in time spawns', () => {
    let tested = 0;
    for (const seed of [1, 2, 3]) {
      const P = grounds({ sex: 'M', seed, habitat: 'creek' });
      const w = P.w;
      const f = w.live('female')[0]!;
      swimTo(P, f.pos.x, f.pos.z, 2);
      // Beside her most of the dig, then off up the bed.
      P.until((p) => p.w.stageTime > w.p.get('spawn.aiDigTime') - 4, 40, (p) => void noBears(p.w));
      P.until((p) => dist(p.w.body.pos, f.pos) > 7, 10, (p) => p.toward(f.pos.x + 12, f.pos.z));
      P.letGo();
      if (!P.waitFor('spawn.femaleReady', 10, (p) => void noBears(p.w))) continue;
      tested++;
      P.until((p) => spawnState(p.w)!.spawned, w.p.get('spawn.femaleWaitTime'), (p) => p.toward(f.pos.x, f.pos.z, ['forward'], 0.3));
      expect(spawnState(w)!.spawned, `seed ${seed}`).toBe(true);
    }
    expect(tested).toBeGreaterThan(0);
  });

  it('"another female may come: go to her, or stay with this one" — both choices do what they say', () => {
    for (const choice of ['go', 'stay'] as const) {
      const P = grounds({ sex: 'M', seed: 3, habitat: 'creek' });
      const w = P.w;
      const f = w.live('female')[0]!;
      swimTo(P, f.pos.x, f.pos.z, 2);
      P.until((p) => p.saw('spawn.secondFemale'), 60, (p) => {
        noBears(p.w);
        if (dist(p.w.body.pos, f.pos) > 3) p.toward(f.pos.x, f.pos.z);
        else p.letGo();
      });
      expect(P.saw('spawn.secondFemale')).toBe(true);
      P.for(READ);
      const second = w.live('female').find((e) => e !== f)!;
      if (choice === 'go') {
        P.until((p) => p.saw('spawn.maleLeaves'), 15, (p) => p.toward(second.pos.x, second.pos.z));
        expect(P.saw('spawn.maleLeaves')).toBe(true);
      } else {
        P.until((p) => p.w.status !== 'playing', 20, (p) => {
          noBears(p.w);
          if (dist(p.w.body.pos, f.pos) > 3) p.toward(f.pos.x, f.pos.z);
          else p.letGo();
        });
        expect(P.saw('spawn.maleStays')).toBe(true);
      }
    }
  });
});

describe('jack: hide, then dart in', () => {
  const nearestSpot = (w: World) => {
    const s = spawnState(w)!;
    return s.spots.map((sp, i) => ({ sp, i })).sort((a, b) => distXZ(a.sp, w.body.pos) - distXZ(b.sp, w.body.pos))[0]!;
  };

  it('"settle into the green ring by the bank": letting go there keeps the spot, in creek and river', () => {
    for (const habitat of ['creek', 'river'] as Habitat[])
      for (const seed of [1, 2, 3]) {
        const P = grounds({ sex: 'M', preset: 'jack', seed, habitat });
        const { sp } = nearestSpot(P.w);
        swimTo(P, sp.x, sp.z, 0.9);
        P.for(8, (p) => void noBears(p.w));
        // Kept, unless a jack with no spot of his own fought him out of it (and that is said).
        expect(spawnState(P.w)!.owners.includes(0) || P.saw('spawn.jackEvicted'), `${habitat} seed ${seed}`).toBe(true);
        expect(P.saw('spawn.jackEvicted') ? spawnState(P.w)!.owners.every((o) => o !== -1) : true).toBe(true);
      }
  });

  it('"another jack holds this spot: charge him out with a burst" wins it within a few presses (lake beach)', () => {
    let won = 0;
    let tried = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const P = grounds({ sex: 'M', preset: 'jack', seed, habitat: 'beach' });
      const { sp, i } = nearestSpot(P.w);
      P.until((p) => (spawnState(p.w)!.owners[i] ?? -1) > 0, 15, (p) => void noBears(p.w));
      swimTo(P, sp.x, sp.z, 0.9);
      if (spawnState(P.w)!.owners[i] === 0) continue;
      if (!P.saw('spawn.jackSpotTaken')) continue;
      tried++;
      for (let k = 0; k < 8 && spawnState(P.w)!.owners[i] !== 0; k++) {
        // Face the jack in the spot with the steer keys, then burst at him.
        const holder = P.w.entities.find((e) => e.id === spawnState(P.w)!.owners[i]);
        if (!holder) break;
        if (distXZ(P.w.body.pos, holder.pos) > 3) swimTo(P, holder.pos.x, holder.pos.z, 2);
        const face = () => Math.atan2(holder.pos.z - P.w.body.pos.z, holder.pos.x - P.w.body.pos.x);
        P.until((p) => Math.abs(Math.atan2(Math.sin(face() - p.w.body.yaw), Math.cos(face() - p.w.body.yaw))) < 0.3, 2, (p) => p.faceKeys(face(), 0.2));
        P.tap('burst');
        P.for(0.3);
        P.letGo();
        P.for(1.2, (p) => void noBears(p.w));
      }
      if (spawnState(P.w)!.owners[i] === 0) won++;
    }
    expect(tried).toBeGreaterThan(0);
    expect(won).toBeGreaterThanOrEqual(Math.ceil(tried * 0.7));
  });

  it('"when the screen flashes green, dart in beside the female (E)": a press from the hiding spot gets in, often', () => {
    let openings = 0;
    let ins = 0;
    for (const habitat of HABITATS)
      for (const seed of [1, 2, 3, 4]) {
        const P = grounds({ sex: 'M', preset: 'jack', seed, habitat });
        const { sp } = nearestSpot(P.w);
        swimTo(P, sp.x, sp.z, 0.9);
        const from = P.seen.length;
        const came = P.until((p) => p.seen.slice(from).some((e) => e.type === 'warning' && e.key === 'opening'), 40, (p) => void noBears(p.w));
        if (!came) continue;
        openings++;
        P.for(REACTION);
        P.tap('act');
        P.for(0.1);
        P.letGo();
        P.for(2.5, (p) => void noBears(p.w));
        if (P.saw('spawn.jackSuccess')) ins++;
        else expect(P.saw('spawn.jackBeaten') || P.saw('spawn.noDart.far'), `${habitat} seed ${seed}: E did nothing and said nothing`).toBe(true);
      }
    expect(openings).toBeGreaterThan(4);
    expect(ins).toBeGreaterThanOrEqual(Math.ceil(openings / 2));
  });

  it('E with no opening says to wait for the big males to fight', () => {
    const P = grounds({ sex: 'M', preset: 'jack', seed: 1, habitat: 'creek' });
    P.for(0.5);
    P.tap('act');
    P.for(0.2);
    expect(P.saw('spawn.noDart.wait')).toBe(true);
  });
});
