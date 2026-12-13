/**
 * Review 17 (docs/review17.md): the AI Wild playtest 7 fixes (docs/aiplay/fixes-wild7.md), read by someone who did not
 * write them.
 * 1. The grounds bear's line no longer drops the season pass's offer or the redd-site choice for good: both are said
 *    once and stay true once the bear has gone; the warning only cuts in over them.
 * 2. Read aloud, every grounds-bear warning at her is said (it often comes again within 20 s), and its short line puts
 *    "Burst" second, inside Wild's 1.6 s warning.
 * 3. The line leaves the screen once no swipe is coming at her (it had stayed up, saying burst, while the bear ate).
 * 4. A Wild line's last fish taken after spawning ends a spawned life (no sibling, not extinct), and the next
 *    generation's world, a sibling's restart and Running dry carry no `afterSpawnDeath`.
 */
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import claimsFile from '../../src/data/claims.json';
import { captionTier, SHORT_CAPTIONS, SUPERSEDES } from '../../src/app/captionConfig';
import { CaptionQueue } from '../../src/app/captionQueue';
import { lifeRecord } from '../../src/app/saving';
import { challengeSetup } from '../../src/sim/challenges';
import { reddSitesView, spawnState } from '../../src/sim/stages/spawn';
import { bearSwipeAtHer } from '../../src/sim/stages/spawn/seasonPass';
import { World } from '../../src/sim/world';
import { parseSpeechPrefs, Speaker, type SpeakerHooks, type SpeechEnv, type UtteranceLike } from '../../src/ui/speech';
import { SPEECH } from '../../src/ui/speechConfig';
import { narrationText } from '../../src/ui/text';
import { breathe, newWorld } from './helpers';
import { Player } from './player';

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;
const CLAIMS = (claimsFile as unknown as { captions: Record<string, unknown> }).captions;

type S = { bearTimer: number; spawned: boolean; burial: number; buriedAt?: number; dig: number; quality: number };

function fakeSpeech() {
  const spoken: UtteranceLike[] = [];
  const queue: UtteranceLike[] = [];
  let now = 0;
  let timers: { at: number; cb: () => void; id: number }[] = [];
  let nextId = 1;
  const env: SpeechEnv = {
    synth: {
      speak: (u) => {
        spoken.push(u);
        queue.push(u);
      },
      cancel: () => {
        const q = queue.splice(0);
        for (const u of q) u.onerror?.({ error: 'interrupted' });
      },
      getVoices: () => [],
    },
    utter: (text) => ({ text, voice: null, rate: 1, volume: 1, lang: '', onend: null, onerror: null }),
    setTimer: (cb, ms) => {
      const id = nextId++;
      timers.push({ at: now + ms, cb, id });
      return id;
    },
    clearTimer: (id) => (timers = timers.filter((t) => t.id !== id)),
    now: () => now,
  };
  const hooks: SpeakerHooks = { level: () => 1, active: () => {}, recorded: () => false, load: () => ({ ...parseSpeechPrefs(null), on: true }), save: () => {} };
  const s = new Speaker(env, hooks);
  const next = () => queue.shift()?.onend?.();
  const advance = (ms: number) => {
    const end = now + ms;
    for (;;) {
      const due = timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      now = due.at;
      timers = timers.filter((t) => t !== due);
      due.cb();
    }
    now = end;
  };
  return { s, texts: () => spoken.map((u) => u.text), next, advance };
}

/** A Wild female on the grounds, spawned with her eggs covered over a patch, no bear due. */
function spawnedOnGrounds(seed: number): World {
  const { w } = newWorld({ sex: 'F', seed, habitat: 'creek', difficulty: 'wild' });
  w.debugJumpTo(5);
  const s = spawnState(w) as unknown as S;
  const at = reddSitesView(w)?.quiet;
  if (at) {
    w.body.pos.x = at.x;
    w.body.pos.z = at.z;
  }
  s.spawned = true;
  s.dig = 1;
  s.quality = 0.8;
  s.burial = 1;
  s.buriedAt = w.stageTime;
  s.bearTimer = 1e9;
  return w;
}

function bearAtHer(w: World): void {
  const bear = w.live('bear')[0]!;
  bear.state = 'stalk';
  bear.value = 0;
  bear.timer = 0.3;
}

describe('1. the bear line cuts in over the pass offer and the redd-site choice, but does not drop them', () => {
  it('neither line is in the bear line\'s supersede list; the rival, char and gull lines still are', () => {
    const gone = SUPERSEDES['spawn.bearAtYou']!;
    for (const id of ['spawn.seasonPass', 'spawn.reddChoice', 'spawn.reddChoice.short']) expect(gone).not.toContain(id);
    for (const id of ['spawn.rivalFemale', 'spawn.charEggs', 'spawn.gullEggs', 'spawn.bear']) expect(gone).toContain(id);
  });

  it('the offer on screen when the bear comes is cut, and comes back once the bear line has had its time', () => {
    const q = new CaptionQueue();
    q.push({ id: 'spawn.seasonPass', vars: {}, tier: captionTier('spawn.seasonPass'), text: 'pass', at: 0 }, 0);
    q.tick(100);
    expect(q.current?.id).toBe('spawn.seasonPass');
    q.push({ id: 'spawn.bearAtYou', vars: {}, tier: 'warning', text: 'bear', at: 600 }, 600);
    q.tick(700);
    expect(q.current?.id).toBe('spawn.bearAtYou');
    let back = false;
    for (let t = 800; t < 20_000; t += 100) {
      q.tick(t);
      if (q.current?.id === 'spawn.seasonPass') back = true;
    }
    expect(back).toBe(true);
  });
});

describe('2. read aloud and on screen, the bear line is said each time and says burst early', () => {
  it('a second warning a few seconds later is read again', () => {
    expect(SPEECH.repeatGapFor['spawn.bearAtYou']).toBeLessThan(SPEECH.repeatGapMs);
    const { s, texts, next, advance } = fakeSpeech();
    s.caption('spawn.bearAtYou.short', {}, 'warning');
    next();
    advance(8000);
    expect(s.caption('spawn.bearAtYou.short', {}, 'warning')).toBe(true);
    expect(texts().length).toBe(2);
  });

  it('its short line exists, is tagged, and puts "Burst" second', () => {
    expect(SHORT_CAPTIONS['spawn.bearAtYou']).toBe('spawn.bearAtYou.short');
    expect(CAPTIONS['spawn.bearAtYou.short']).toBeTruthy();
    expect(CLAIMS['spawn.bearAtYou.short']).toBeTruthy();
    const said = narrationText('spawn.bearAtYou.short') ?? '';
    const words = said.split(/\s+/);
    expect(words[1]).toBe('Burst');
    expect(said).not.toMatch(/\(|\{/);
  });
});

describe('3. the bear line goes once no swipe is coming at her', () => {
  it('in a played world the swipe stops being at her once she has burst away or it has struck; the queue then drops the line', async () => {
    let checked = 0;
    for (const seed of [1, 2, 3]) {
      const w = spawnedOnGrounds(seed);
      bearAtHer(w);
      const P = new Player(w);
      P.until((p) => p.w.live('bear')[0]!.state === 'warn', 5, (p) => void ((spawnState(p.w) as unknown as S).bearTimer = 1e9));
      if (w.live('bear')[0]!.state !== 'warn' || !bearSwipeAtHer(w)) continue;
      // She bursts away at once, as the line says.
      P.hold('forward');
      P.hold('burst');
      P.until((p) => p.w.status !== 'playing' || !bearSwipeAtHer(p.w), 3, (p) => void ((spawnState(p.w) as unknown as S).bearTimer = 1e9));
      P.letGo();
      expect(w.status, `seed ${seed}`).toBe('playing');
      expect(bearSwipeAtHer(w)).toBe(false);
      checked++;
      await breathe();
    }
    expect(checked).toBeGreaterThanOrEqual(2);
    // What App does with that each frame (screens/play.ts): withdraw the line, after its least time on screen.
    const q = new CaptionQueue();
    q.push({ id: 'spawn.bearAtYou', vars: {}, tier: 'warning', text: 'bear', at: 0 }, 0);
    q.tick(0);
    expect(q.withdraw('spawn.bearAtYou', 1000)).toBe(false);
    expect(q.current?.id).toBe('spawn.bearAtYou');
    expect(q.withdraw('spawn.bearAtYou', 2500)).toBe(true);
  });
});

describe('4. a Wild line\'s last fish taken after spawning, and where afterSpawnDeath must not reach', () => {
  it('the last fish of the brood ends a spawned life: no sibling to send, nothing for an extinction screen', () => {
    const w = spawnedOnGrounds(2);
    w.siblingsLeft = 0;
    bearAtHer(w);
    const P = new Player(w);
    P.until((p) => p.w.status !== 'playing', 10, (p) => void ((spawnState(p.w) as unknown as S).bearTimer = 1e9));
    expect(w.status).toBe('lifeComplete');
    expect(w.afterSpawnDeath).toBe('bear');
    expect(w.canContinueWithSibling()).toBe(false);
    const rec = lifeRecord(w, [], true);
    expect(rec.spawned).toBe(true);
    expect(rec.result!.young).toBeGreaterThan(0);
  });

  it('a new world (the next generation), a restarted stage and Running dry start with none', () => {
    const w = spawnedOnGrounds(3);
    bearAtHer(w);
    const P = new Player(w);
    P.until((p) => p.w.status !== 'playing', 10, (p) => void ((spawnState(p.w) as unknown as S).bearTimer = 1e9));
    expect(w.afterSpawnDeath).toBe('bear');
    // A playtest jump (and every stage start) clears it.
    w.debugJumpTo(5);
    expect(w.afterSpawnDeath).toBeNull();
    const next = newWorld({ sex: 'F', seed: 4, habitat: 'creek', difficulty: 'wild' }).w;
    expect(next.afterSpawnDeath).toBeNull();
    const dry = new World(w.p, challengeSetup('dryRun', 'wild', 7));
    expect(dry.afterSpawnDeath).toBeNull();
  });

  it('a fish taken before spawning still dies, and its sibling (on Wild) starts with no afterSpawnDeath', () => {
    const { w } = newWorld({ sex: 'F', seed: 5, habitat: 'creek', difficulty: 'wild' });
    w.debugJumpTo(5);
    (spawnState(w) as unknown as S).bearTimer = 1e9;
    bearAtHer(w);
    const P = new Player(w);
    P.until((p) => p.w.status !== 'playing', 10, (p) => void ((spawnState(p.w) as unknown as S).bearTimer = 1e9));
    expect(w.status).toBe('dead');
    expect(w.afterSpawnDeath).toBeNull();
    expect(w.canContinueWithSibling()).toBe(true);
    w.continueWithSibling('Sib');
    expect(w.afterSpawnDeath).toBeNull();
  });
});
