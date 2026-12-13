/**
 * The AI Wild playtest, round seven (docs/aiplay/wildgamer7.md; fixes in docs/aiplay/fixes-wild7.md): the spawning
 * grounds.
 * 1. A fish taken by a bear after it had spawned (her eggs laid, his fertilized) ends its life as a spawned life: the
 *    result, the post-spawn sequence naming the bear, the life record and the play log; before spawning, or with the
 *    switch off, it dies as ever.
 * 2. "Let the season pass" is not offered while a bear stalks her (or a fish within its reach of her).
 * 3. The grounds bear's warning has the clock the river bears have, a warning-tier line that cuts in over the rival
 *    and char lines, and a mark that says what escapes it: a burst, any way, within about 0.8 s.
 */
import { describe, expect, it } from 'vitest';
import { addedWarningLines, captionTier, SUPERSEDES } from '../../src/app/captionConfig';
import { CaptionQueue } from '../../src/app/captionQueue';
import { lifeRecord } from '../../src/app/saving';
import { endCards } from '../../src/render/goreConfig';
import { activeThreats } from '../../src/render/threats';
import { reddSitesView, seasonPassReady, spawnState } from '../../src/sim/stages/spawn';
import { bearStalkingHer, bearSwipeAtHer } from '../../src/sim/stages/spawn/seasonPass';
import { distXZ } from '../../src/sim/vec';
import type { World } from '../../src/sim/world';
import { PlayLogRecorder } from '../../src/telemetry/recorder';
import type { LifeLog, PlayLogSettings } from '../../src/telemetry/types';
import captionsFile from '../../src/data/captions.json';
import claimsFile from '../../src/data/claims.json';
import { breathe, newWorld } from './helpers';
import { Player } from './player';

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;
const CLAIMS = (claimsFile as unknown as { captions: Record<string, unknown> }).captions;

type S = { bearTimer: number; bearSide: number; spawned: boolean; burial: number; buriedAt?: number; dig: number; role: string; firstShare: number; near: number };

function noBears(w: World): void {
  const s = spawnState(w) as unknown as S | null;
  if (s) s.bearTimer = 1e9;
}

function grounds(seed: number, difficulty: 'fieldGuide' | 'wild' = 'wild', sex: 'F' | 'M' = 'F', set: Record<string, number> = {}): World {
  const { w } = newWorld({ sex, seed, habitat: 'creek', difficulty });
  for (const [id, v] of Object.entries(set)) w.p.set(id, v);
  w.debugJumpTo(5);
  return w;
}

function swimTo(P: Player, x: number, z: number, short = 1.6): void {
  P.until((p) => distXZ(p.w.body.pos, { x, y: 0, z }) < short, 30, (p) => {
    noBears(p.w);
    p.toward(x, z);
  });
  P.letGo();
  P.for(1.2, (p) => void noBears(p.w));
}

/** A Wild female played with the keys to the quiet site: dig, wait for a male, cover. Null if no male came. */
function spawnedFemale(seed: number, difficulty: 'fieldGuide' | 'wild' = 'wild', set: Record<string, number> = {}, cover = true): Player | null {
  const w = grounds(seed, difficulty, 'F', set);
  const P = new Player(w);
  const at = reddSitesView(w)!.quiet;
  swimTo(P, at.x, at.z);
  if (distXZ(w.body.pos, at) > 1.4) swimTo(P, at.x, at.z, 0.8);
  P.hold('act');
  P.until((p) => spawnState(p.w)!.dig >= 1, 20, (p) => void noBears(p.w));
  P.letGo();
  P.until((p) => spawnState(p.w)!.spawned, 60, (p) => void noBears(p.w));
  if (!spawnState(w)!.spawned) return null;
  if (cover) {
    P.hold('act');
    P.until((p) => spawnState(p.w)!.burial >= 1, 20, (p) => void noBears(p.w));
    P.letGo();
  }
  return P;
}

/** Send the grounds bear at the player now: it walks for `walk` s, then warns. */
function bearAtHer(w: World, walk = 0.3): void {
  const s = spawnState(w) as unknown as S;
  const bear = w.live('bear')[0]!;
  bear.state = 'stalk';
  bear.value = 0;
  bear.timer = walk;
  s.bearTimer = 1e9;
}

/** Keep still until the bear has struck. */
function waitOutBear(P: Player): void {
  const s = spawnState(P.w) as unknown as S;
  P.until((p) => p.w.status !== 'playing' || p.w.live('bear')[0]!.state === 'warn', 10, () => void (s.bearTimer = 1e9));
  P.until((p) => p.w.status !== 'playing' || p.w.live('bear')[0]!.state !== 'warn', 6, () => void (s.bearTimer = 1e9));
}

describe('1. taken by a bear after spawning: a spawned life', () => {
  it('a female who laid and covered her eggs and is then taken ends her life as spawned, the bear named', async () => {
    let n = 0;
    for (const seed of [1, 2, 3, 4]) {
      const P = spawnedFemale(seed);
      if (!P) continue;
      n++;
      const w = P.w;
      const left = w.siblingsLeft;
      bearAtHer(w);
      waitOutBear(P);
      expect(w.status, `seed ${seed}`).toBe('lifeComplete');
      expect(w.afterSpawnDeath).toBe('bear');
      expect(w.deathCause).toBeNull();
      // No sibling is spent on her.
      expect(w.siblingsLeft).toBe(left);
      const r = w.spawnResult!;
      expect(r.eggs).toBeGreaterThan(0);
      expect(r.young).toBeGreaterThan(0);
      expect(r.detail).toContain('taken by a bear after spawning');
      // The life record says she spawned, with the result.
      const rec = lifeRecord(w, [], true);
      expect(rec.spawned).toBe(true);
      expect(rec.result?.detail).toContain('taken by a bear');
      await breathe();
    }
    expect(n).toBeGreaterThanOrEqual(3);
  });

  it('her eggs count as the rules give them at that moment: uncovered eggs survive less than covered ones', async () => {
    const covered = spawnedFemale(2)!;
    bearAtHer(covered.w);
    waitOutBear(covered);
    await breathe();
    const bare = spawnedFemale(2, 'wild', {}, false)!;
    expect(spawnState(bare.w)!.burial).toBeLessThan(1);
    bearAtHer(bare.w);
    waitOutBear(bare);
    expect(bare.w.status).toBe('lifeComplete');
    expect(bare.w.spawnResult!.young).toBeLessThan(covered.w.spawnResult!.young);
  });

  it('a large male who has spawned is taken: a spawned life too; a female taken before spawning still dies', () => {
    const m = grounds(3, 'wild', 'M');
    const s = spawnState(m) as unknown as S;
    if (s.role === 'largeMale') {
      s.spawned = true;
      s.firstShare = 0.6;
      s.near = m.stageTime;
      const P = new Player(m);
      bearAtHer(m);
      waitOutBear(P);
      expect(m.status).toBe('lifeComplete');
      expect(m.afterSpawnDeath).toBe('bear');
      expect(m.spawnResult!.eggs).toBeGreaterThan(0);
    }
    const f = grounds(4);
    const P = new Player(f);
    bearAtHer(f);
    waitOutBear(P);
    expect(f.status).toBe('dead');
    expect(f.deathCause).toBe('bear');
  });

  it('with spawn.afterSpawnDeath.enabled at 0 the bear kills her as before', () => {
    const P = spawnedFemale(1, 'wild', { 'spawn.afterSpawnDeath.enabled': 0 })!;
    bearAtHer(P.w);
    waitOutBear(P);
    expect(P.w.status).toBe('dead');
    expect(P.w.deathCause).toBe('bear');
  });

  it('the post-spawn sequence opens on the bear, over her eggs, and skips the spent fish and its carcass', () => {
    const f = endCards('F', 'unflinching', false, 'bear');
    expect(f[0]).toEqual({ id: 'end.bearFemale', scene: 'eggs' });
    expect(f.map((c) => c.id)).not.toContain('end.spentFemale');
    expect(f.map((c) => c.id)).not.toContain('end.carcass');
    expect(f.at(-1)!.id).toBe('end.hatch');
    expect(endCards('M', 'documentary', false, 'bear')[0]!.id).toBe('end.bearMale');
    // In a passed season the pass's card still comes first.
    expect(endCards('F', 'documentary', true, 'bear').map((c) => c.id).slice(0, 2)).toEqual(['spawn.seasonPassed', 'end.bearFemale']);
    // Without a bear, as before.
    expect(endCards('F', 'documentary')[0]!.id).toBe('end.spentFemale');
    for (const id of ['end.bearFemale', 'end.bearMale', 'spawn.bearAtYou']) {
      expect(CAPTIONS[id], id).toBeTruthy();
      expect(CLAIMS[id], id).toBeTruthy();
    }
  });

  it('the play log says spawned, and keeps how she died on the attempt', () => {
    const SETTINGS: PlayLogSettings = { graphics: 'Low', gameSpeed: 1, guidance: false, gore: 'documentary', cinematics: true, reducedMotion: false };
    const P = spawnedFemale(1)!;
    const w = P.w;
    const rec = new PlayLogRecorder({ now: () => 1_800_000_000_000, settings: () => SETTINGS, onChange: () => {} });
    rec.observe(w, w.drainEvents(), 0);
    bearAtHer(w);
    waitOutBear(P);
    rec.observe(w, w.drainEvents(), 0);
    const life = rec.current as LifeLog;
    expect(life.outcome).toBe('spawned');
    const a = life.attempts.at(-1)!;
    expect(a.outcome).toBe('spawned');
    expect(a.deathCause).toBe('bear');
  });
});

describe('2. the season pass waits while a bear stalks her', () => {
  it('not offered while a bear walks the bank toward her, offered again once it has struck elsewhere', () => {
    const P = spawnedFemale(1)!;
    const w = P.w;
    const s = spawnState(w) as unknown as S;
    s.buriedAt = w.stageTime - 60;
    noBears(w);
    for (const b of w.live('bear')) b.state = 'patrol';
    expect(seasonPassReady(w)).toBe(true);
    // Stalking her.
    bearAtHer(w, 3);
    expect(bearStalkingHer(w)).toBe(true);
    expect(seasonPassReady(w)).toBe(false);
    // Stalking a crowd fish right beside her.
    const bear = w.live('bear')[0]!;
    const crowd = w.entities.find((e) => e.alive && e.kind === 'crowdFemale')!;
    crowd.pos = { ...w.body.pos, x: w.body.pos.x + 1 };
    bear.value = crowd.id;
    expect(seasonPassReady(w)).toBe(false);
    // Stalking a crowd fish far from her: offered.
    crowd.pos = { ...w.body.pos, x: w.body.pos.x + 30 };
    expect(bearStalkingHer(w)).toBe(false);
    expect(seasonPassReady(w)).toBe(true);
    // Warning at her: not offered (review 8's rule kept).
    bear.state = 'warn';
    bear.home = { ...w.body.pos };
    bear.timer = 1;
    expect(seasonPassReady(w)).toBe(false);
    bear.state = 'rest';
    expect(seasonPassReady(w)).toBe(true);
  });

  it('pressing R while the bear stalks her does nothing: the season is not passed and she can still swim clear', () => {
    const P = spawnedFemale(2)!;
    const w = P.w;
    const s = spawnState(w) as unknown as S & { passed?: boolean };
    s.buriedAt = w.stageTime - 60;
    bearAtHer(w, 2);
    P.tap('pass');
    P.step();
    P.letGo();
    expect(s.passed).not.toBe(true);
    expect(w.status).toBe('playing');
  });
});

describe('3. the grounds bear warns with a clock and a line that says what escapes it', () => {
  it('its mark has a clock that starts full and empties, and says "burst now" when the swipe will reach her', () => {
    const P = spawnedFemale(1)!;
    const w = P.w;
    bearAtHer(w);
    P.until((p) => p.w.live('bear')[0]!.state === 'warn', 5);
    const first = activeThreats(w).find((t) => t.kind === 'bear')!;
    expect(first.left).toBeGreaterThan(0.95);
    expect(first.label).toBe('bear · burst now');
    P.for(0.8);
    const later = activeThreats(w).find((t) => t.kind === 'bear')!;
    expect(later.left!).toBeLessThan(first.left!);
    expect(later.left!).toBeGreaterThan(0);
    // A swipe at a crowd fish far from her: a clock, no order to burst.
    const bear = w.live('bear')[0]!;
    bear.home = { x: w.body.pos.x + 20, y: 0, z: w.body.pos.z };
    expect(bearSwipeAtHer(w)).toBe(false);
    expect(activeThreats(w).find((t) => t.kind === 'bear')!.label).toBe('bear');
  });

  it('every warning whose swipe will reach her gets a warning-tier line that cuts in over the rival and char lines', () => {
    expect(captionTier('spawn.bearAtYou')).toBe('warning');
    const ev = [{ type: 'warning', key: 'bear' }];
    expect(addedWarningLines(ev, 'spawn', null, false, null, true)).toEqual(['spawn.bearAtYou']);
    expect(addedWarningLines(ev, 'spawn', null, false, null, false)).toEqual([]);
    expect(addedWarningLines([{ type: 'caption', key: 'spawn.charEggs' }], 'spawn', null, false, null, true)).toEqual([]);
    for (const id of ['spawn.rivalFemale', 'spawn.charEggs', 'spawn.gullEggs', 'spawn.bear']) expect(SUPERSEDES['spawn.bearAtYou']).toContain(id);
    // In the queue: the rival line on screen is cut and the bear line shows at once.
    const q = new CaptionQueue();
    q.push({ id: 'spawn.rivalFemale', vars: {}, tier: 'warning', text: 'rival', at: 0 }, 0);
    q.tick(100);
    expect(q.current?.id).toBe('spawn.rivalFemale');
    q.push({ id: 'spawn.bearAtYou', vars: {}, tier: 'warning', text: 'bear', at: 600 }, 600);
    q.tick(1000);
    expect(q.current?.id).toBe('spawn.bearAtYou');
    // The line says what works and names the key through its placeholder.
    expect(CAPTIONS['spawn.bearAtYou']).toMatch(/Burst \{key:burst\} now/);
  });

  it('what the line says works: a burst any way within 0.8 s gets clear; keeping still never does (literal player, both difficulties)', async () => {
    for (const difficulty of ['wild', 'fieldGuide'] as const) {
      let burst = 0;
      let still = 0;
      let n = 0;
      for (const seed of [1, 2, 3, 4, 5, 6]) {
        for (const how of ['burst', 'still'] as const) {
          const P = spawnedFemale(seed, difficulty);
          if (!P) continue;
          const w = P.w;
          if (how === 'burst') n++;
          bearAtHer(w);
          P.until((p) => p.w.live('bear')[0]!.state === 'warn', 5);
          P.for(0.8);
          if (how === 'burst') P.hold('forward', 'burst');
          waitOutBear(P);
          P.letGo();
          const lived = w.status === 'playing';
          if (how === 'burst' && lived) burst++;
          if (how === 'still' && lived) still++;
          await breathe();
        }
      }
      expect(n, difficulty).toBeGreaterThanOrEqual(4);
      expect(burst, difficulty).toBe(n);
      expect(still, difficulty).toBe(0);
    }
  }, 240_000);
});
