/**
 * Review 8: the four features of 11 Dec (a Wild sibling's shorter nest, the smolt run's choice of channel, the redd-site
 * choice and "let the season pass"), read by someone who did not write them. Findings in docs/review8.md.
 */
import { describe, expect, it } from 'vitest';
import { CaptionQueue } from '../../src/app/captionQueue';
import { actionForKey, defaultBindings } from '../../src/input/bindings';
import { smoltView } from '../../src/sim/stages/smolt';
import { mateZ, channelGeometry, islandAt, inSplit, sideCentre } from '../../src/sim/stages/smoltChannels';
import { reddSitesView, seasonPassReady, spawnState } from '../../src/sim/stages/spawn';
import type { Habitat } from '../../src/sim/types';
import { distXZ, v3 } from '../../src/sim/vec';
import type { World } from '../../src/sim/world';
import { guideSteps } from '../../src/ui/tutorial';
import captionsFile from '../../src/data/captions.json';
import { breathe, intent, newWorld, steerTo } from './helpers';
import { Guard } from './spawnGuard';

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;

/** A guarding female on the grounds, played with the test guard (no bears) until the season pass is offered. */
function offered(seed: number, difficulty: 'fieldGuide' | 'wild' = 'wild'): World | null {
  const { w } = newWorld({ sex: 'F', seed, habitat: 'creek', difficulty });
  w.debugJumpTo(5);
  const g = new Guard(1, 'quiet', seed);
  for (let i = 0; i < 60 * 150 && w.status === 'playing' && !seasonPassReady(w); i++) {
    (spawnState(w) as unknown as { bearTimer: number }).bearTimer = 1e9;
    w.step(g.intent(w));
  }
  return seasonPassReady(w) ? w : null;
}

/** A bear's warning with its swipe aimed where she lies. */
function bearAtHer(w: World): void {
  const bear = w.live('bear')[0]!;
  bear.state = 'warn';
  bear.value = 0;
  bear.home = v3(w.body.pos.x, 0, w.body.pos.z);
  bear.timer = w.p.get('spawn.bearWarning');
}

describe('review 8: let the season pass', () => {
  it('is not offered while a bear\'s swipe is coming at her: pressed then, it does nothing, and she fares as if she had not pressed it', async () => {
    let tried = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const w = offered(seed);
      if (!w) continue;
      tried++;
      bearAtHer(w);
      expect(seasonPassReady(w), `seed ${seed}`).toBe(false);
      // Pressed in the warning (before the fix the pass settled this swipe by her record: 40 of 40 got away).
      w.step(intent({ passPressed: true }));
      expect(spawnState(w)!.passed ?? false, `seed ${seed}`).toBe(false);
      for (let k = 0; k < 120 && w.status === 'playing'; k++) w.step(intent());
      // Taken: since AI Wild playtest 7 a female taken after spawning ends her life as a spawned life (aifixWild7.test.ts).
      expect(w.status, `seed ${seed}: a fish that does nothing under a swipe is taken`).toBe('lifeComplete');
      expect(w.afterSpawnDeath, `seed ${seed}`).toBe('bear');
      await breathe();
    }
    expect(tried).toBeGreaterThan(3);
  });

  it('is offered again once the swipe is over', () => {
    const w = offered(2)!;
    expect(w).toBeTruthy();
    bearAtHer(w);
    expect(seasonPassReady(w)).toBe(false);
    const bear = w.live('bear')[0]!;
    bear.state = 'rest';
    bear.home = undefined;
    expect(seasonPassReady(w)).toBe(true);
  });

  it('a browser shortcut on its key (Ctrl+R, Cmd+R, Alt+R) never lets the season pass; R alone does, and Ctrl (a dive key) still steers', () => {
    const b = defaultBindings();
    expect(actionForKey(b, 'KeyR')).toBe('pass');
    expect(actionForKey(b, 'KeyR', { ctrl: true })).toBeNull();
    expect(actionForKey(b, 'KeyR', { meta: true })).toBeNull();
    expect(actionForKey(b, 'KeyR', { alt: true })).toBeNull();
    // Diving with Ctrl held while steering or swimming is play, not a shortcut.
    expect(actionForKey(b, 'KeyD', { ctrl: true })).toBe('steerRight');
    expect(actionForKey(b, 'KeyW', { ctrl: true })).toBe('forward');
  });
});

describe('review 8: the redd-site choice says where the sites are in words that hold in every habitat', () => {
  it('no "mid-stream" or "downstream" (a lake beach has no stream), and the quiet site is nearer where she comes in', () => {
    const step = guideSteps('spawn', 'female')[0]!.text;
    for (const text of [CAPTIONS['spawn.reddChoice']!, CAPTIONS['spawn.reddChoice.short']!, step]) {
      expect(text).not.toMatch(/stream/i);
    }
    expect(CAPTIONS['spawn.reddChoice']).toMatch(/nearer where you came in/i);
    for (const habitat of ['creek', 'river', 'beach'] as Habitat[])
      for (const seed of [1, 2, 3]) {
        const { w } = newWorld({ sex: 'F', seed, habitat });
        w.debugJumpTo(5);
        const v = reddSitesView(w)!;
        const start = w.body.pos;
        expect(distXZ(v3(v.quiet.x, 0, v.quiet.z), start), `${habitat} ${seed}`).toBeLessThan(distXZ(v3(v.busy.x, 0, v.busy.z), start));
      }
  });
});

describe('review 8: the choice of channel', () => {
  /** One school-mate under the bank cover before the split, a bird striking over it; was it taken? */
  function birdOverCoveredMate(on: boolean, seed: number): boolean {
    const { w } = newWorld({ sex: 'F', seed, set: { 'smolt.channelChoice.enabled': on ? 1 : 0 } });
    w.debugJumpTo(2);
    const s = w.stage as unknown as { birdTimer: number; mergTimer: number; sealTimer: number };
    s.birdTimer = s.mergTimer = s.sealTimer = 1e9;
    for (const t of w.live('trout')) t.alive = false;
    const [mate, ...rest] = w.live('smolt');
    for (const r of rest) r.alive = false;
    const x = 60;
    w.body.pos = v3(x, -3, -5);
    mate!.pos = v3(x, -0.5, 7.2);
    mate!.vel = v3();
    w.spawn('birdShadow', v3(x, 0, 7.2), { radius: w.p.get('smolt.birdStrikeRadius'), state: 'warn', timer: 0.001 });
    w.step(intent());
    return !mate!.alive;
  }

  it('before the split, birds take school-mates under the bank cover as they do with the choice off (only the side channel\'s roots shelter them)', () => {
    let on = 0;
    let off = 0;
    for (let seed = 1; seed <= 10; seed++) {
      if (birdOverCoveredMate(true, seed)) on++;
      if (birdOverCoveredMate(false, seed)) off++;
    }
    expect(off).toBeGreaterThan(5);
    expect(on).toBe(off);
  });

  it('school-mates follow the fish into either channel without jumping across the river (no more than 1 u in a step)', async () => {
    for (const way of ['side', 'main'] as const)
      for (let seed = 1; seed <= 4; seed++) {
        const { w } = newWorld({ sex: 'F', seed, set: { 'smolt.birdInterval': 1e6, 'smolt.mergInterval': 1e6, 'smolt.channel.sideChars': 0 } });
        w.debugJumpTo(2);
        const v = smoltView(w)!.channel!;
        const last = new Map<number, number>();
        let jump = 0;
        for (let i = 0; i < 60 * 120 && w.status === 'playing' && w.body.pos.x < v.x1 + 10; i++) {
          const x = w.body.pos.x;
          const tz = way === 'side' && x > v.x0 - 10 && x < v.x1 ? v.sideZ(x + 4) : 0;
          w.step(steerTo(w, x + 6, tz));
          for (const f of w.live('smolt')) {
            const z = last.get(f.id);
            if (z !== undefined) jump = Math.max(jump, Math.abs(f.pos.z - z));
            last.set(f.id, f.pos.z);
          }
        }
        expect(smoltView(w)?.channel?.chosen, `${way} ${seed}`).toBe(way);
        // Before the fix: 5-6.5 u, through the island or across open water as the fish changed channel water.
        expect(jump, `${way} ${seed}`).toBeLessThan(1);
        await breathe();
      }
  });

  it('mateZ: never across the island; where the waters join, closes in on the player\'s channel a step at a time', () => {
    const { w } = newWorld({ sex: 'F' });
    const g = channelGeometry(w.p)!;
    // Find an x where the island stands.
    let xi = g.x0 + 1;
    while (!islandAt(g, xi)) xi += 0.5;
    const mid = (g.x0 + g.x1) / 2;
    expect(inSplit(g, mid) && islandAt(g, mid)).toBe(true);
    // In the main channel's water by the island: it stays there though the player is in the side channel.
    expect(mateZ(g, mid, 2, 2.1, 'side', 0.3, 0.1)).toBeCloseTo(2.1);
    // In the side channel's water: it stays there though the player is in the main channel.
    const c = sideCentre(g, mid);
    expect(mateZ(g, mid, c, c + 0.05, 'main', 0.3, 0.1)).toBeCloseTo(c + 0.05);
    // Before the nose, where the waters run together: one step closes in by at most maxStep.
    const xj = g.x0 + 0.5;
    expect(islandAt(g, xj)).toBe(false);
    const z = mateZ(g, xj, 0, 0, 'side', 0.3, 0.1);
    expect(z).toBeCloseTo(Math.min(0.1, sideCentre(g, xj) - g.hw + 0.3));
  });
});

describe('review 8: captions the choice makes out of date', () => {
  it('once a channel is taken, "steer into the one you choose" waiting to be shown goes', () => {
    for (const taken of ['smolt.mainChannel', 'smolt.sideChannel']) {
      const q = new CaptionQueue();
      // Something on screen first, so the split's line waits behind it.
      q.push({ id: 'smolt.intro', vars: {}, tier: 'guide', text: 'a', at: 0 }, 0);
      q.tick(0);
      q.push({ id: 'smolt.split', vars: {}, tier: 'guide', text: 'b', at: 1 }, 1);
      q.push({ id: taken, vars: {}, tier: 'guide', text: 'c', at: 2 }, 2);
      const ids = (q as unknown as { waiting: { id: string }[] }).waiting.map((x) => x.id);
      expect(ids, taken).not.toContain('smolt.split');
      expect(ids, taken).toContain(taken);
    }
  });
});
