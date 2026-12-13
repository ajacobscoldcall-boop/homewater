/**
 * The third Wild playtest from the screen (docs/aiplay/wildgamer3.md; fixes in docs/aiplay/fixes-wild3.md): each
 * problem the AI player met, and what a person reading the screen can now do, checked with the literal player
 * (tests/unit/player.ts) at a screen-only player's reaction time where it fits.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import claimsFile from '../../src/data/claims.json';
import { activeThreats, MATE_LABELS } from '../../src/render/threats';
import { maleMateView, spawnState } from '../../src/sim/stages/spawn';
import { bearEscapeView, returnLayout } from '../../src/sim/stages/return';
import { lakeHomeView, lakeState, nearestOnPlume } from '../../src/sim/stages/returnLake';
import { alevinView } from '../../src/sim/stages/egg';
import { MarkWords } from '../../src/ui/vitals';
import type { ThreatMarker } from '../../src/ui/hudView';
import { StuckWatch, STUCK, STUCK_LABELS } from '../../src/ui/wayCues';
import { homeMouthPoint } from '../../src/ui/coastWay';
import { layoutOffTouch, markerRects } from '../../src/ui/markerLayout';
import { strayLine, STRAY_LINES } from '../../src/app/captionConfig';
import { caption } from '../../src/ui/text';
import { VITALS } from '../../src/ui/hudConfig';
import { breathe, intent, newWorld } from './helpers';
import { Player } from './player';

const CAPTIONS = captionsFile.captions as Record<string, string>;
const CLAIMS = (claimsFile as unknown as { captions: Record<string, unknown> }).captions;

/** A screen-only player sees a warning and acts on it this long after (s), as in aifixWild2.test.ts. */
const SCREEN = 0.8;

/** A large male on the spawning grounds (Wild). */
function maleOnGrounds(seed: number, set: Record<string, number> = {}) {
  const { w } = newWorld({ seed, sex: 'M', difficulty: 'wild', startStage: 5, set });
  noBears(w);
  return w;
}

/** No bear on the grounds (so the female's story plays out). */
function noBears(w: { live: (k: 'bear') => { alive: boolean }[] }) {
  for (const b of w.live('bear')) b.alive = false;
}

// ---------------------------------------------------------------- 1. spawning as a male

describe('1. a large male: her mark, and a true end when she spawns with another male', () => {
  it('his female is marked from the start, says "get beside her", and while she waits for him her ring empties', () => {
    const w = maleOnGrounds(3);
    expect(spawnState(w)!.role).toBe('largeMale');
    const v = maleMateView(w)!;
    expect(v).not.toBeNull();
    const mark = activeThreats(w).find((t) => t.kind === 'mate')!;
    expect(mark.label).toBe(MATE_LABELS.away);
    expect(mark.opening).toBe(true);
    // Beside her the mark only names her.
    w.body.pos = { x: v.pos.x - 1.5, y: v.pos.y, z: v.pos.z };
    expect(activeThreats(w).find((t) => t.kind === 'mate')!.label).toBe(MATE_LABELS.beside);
    // Beside her for most of her dig (she counts on him), then away just as she is ready: "ready", with a clock.
    const p = new Player(w);
    const left: number[] = [];
    const her = w.live('female').find((f) => f.id === spawnState(w)!.mateId)!;
    p.until(() => w.status !== 'playing' || her.timer >= w.p.get('spawn.aiDigTime') - 1, 60, () => {
      noBears(w);
      const m = maleMateView(w)!;
      w.body.pos = { x: m.pos.x - 1.5, y: m.pos.y, z: m.pos.z };
      w.body.vel = { x: 0, y: 0, z: 0 };
    });
    p.until(() => w.status !== 'playing' || !maleMateView(w), 10, () => {
      noBears(w);
      w.body.pos = { x: 4, y: -1.5, z: -3 };
      w.body.vel = { x: 0, y: 0, z: 0 };
      const m = activeThreats(w).find((t) => t.kind === 'mate');
      if (m?.left !== undefined) {
        expect(m.label).toBe(MATE_LABELS.ready);
        left.push(m.left);
      }
    });
    expect(left.length).toBeGreaterThan(30);
    expect(left[left.length - 1]!).toBeLessThan(left[0]!);
    // Her wait ran out: told so, and given another female.
    expect(p.saw('spawn.mateTaken')).toBe(true);
    expect(maleMateView(w)?.retry).toBe(true);
  });

  it('when she spawns with another male he is told so and given another female; staying beside her, he spawns', async () => {
    let spawned = 0;
    let n = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const w = maleOnGrounds(seed);
      const p = new Player(w);
      // Away from her the whole of her dig and wait.
      const first = spawnState(w)!.mateId;
      p.until(() => w.status !== 'playing' || spawnState(w)!.mateId !== first, 60, () => {
        noBears(w);
        w.body.pos = { x: 4, y: -1.5, z: -3 };
        w.body.vel = { x: 0, y: 0, z: 0 };
      });
      expect(w.status, `seed ${seed}`).toBe('playing');
      expect(p.saw('spawn.mateTaken')).toBe(true);
      expect(w.live('female').find((f) => f.id === first)!.state).toBe('guard');
      const mate = maleMateView(w)!;
      expect(mate.retry).toBe(true);
      expect(activeThreats(w).some((t) => t.kind === 'mate')).toBe(true);
      // Now beside her (as the mark says) until she spawns.
      n++;
      p.until(() => w.status !== 'playing', 90, () => {
        noBears(w);
        const m = maleMateView(w);
        if (m) {
          w.body.pos = { x: m.pos.x - 1.5, y: m.pos.y, z: m.pos.z };
          w.body.vel = { x: 0, y: 0, z: 0 };
        }
      });
      if (spawnState(w)!.firstShare > 0) spawned++;
      await breathe();
    }
    expect(spawned).toBe(n);
  });

  it('when no other female is left to court, the death line says she spawned with another male, not that the season ended', () => {
    const w = maleOnGrounds(2, { 'spawn.mateRetry.count': 0 });
    const p = new Player(w);
    p.until(() => w.status !== 'playing', 80, () => {
      noBears(w);
      w.body.pos = { x: 4, y: -1.5, z: -3 };
      w.body.vel = { x: 0, y: 0, z: 0 };
    });
    expect(w.status).toBe('dead');
    expect(w.deathCause).toBe('noSpawn');
    expect(w.deathLine).toBe('death.noSpawn.mateLost');
    expect(caption(w.deathLine!)).toMatch(/spawned with another male/);
    expect(caption(w.deathLine!)).not.toMatch(/season ended/);
    // A sibling (or another stage) starts with no such line.
    w.startStage(5, 0);
    expect(w.deathLine).toBeNull();
  });
});

// ---------------------------------------------------------------- 2. home-river bears

/** A fish by the bank below a river bear, facing upstream and still; returns the world and the bear. */
function byBank(seed: number, set: Record<string, number> = {}) {
  const { w } = newWorld({ startStage: 4, seed, difficulty: 'wild', set });
  for (const l of w.live('lure')) l.alive = false;
  for (const m of w.live('migrant')) m.alive = false;
  const lay = returnLayout(w)!;
  const bear = w.live('bear').filter((b) => b.pos.x < 130).sort((a, b) => a.pos.x - b.pos.x)[0];
  if (!bear) return null;
  const side = Math.sign(bear.pos.z - lay.homeMouth) || 1;
  w.body.pos = { x: bear.pos.x - 3, y: -0.9, z: lay.homeMouth + side * 5.2 };
  w.body.vel = { x: 0, y: 0, z: 0 };
  w.body.yaw = 0;
  return { w, bear };
}

describe('2. a river bear by the bank: time to get out of reach, and a mark that can be reached', () => {
  it('the bear\'s mark has a clock, and its warning lasts a reaction plus the quickest way out', async () => {
    let tried = 0;
    for (let seed = 1; seed <= 16; seed++) {
      const at = byBank(seed);
      if (!at) continue;
      const { w, bear } = at;
      const p = new Player(w);
      if (!p.until(() => bear.state === 'warn', 5, () => (w.body.vel = { x: 0, y: 0, z: 0 }))) continue;
      const out = bearEscapeView(w);
      if (!out) continue;
      tried++;
      // At least the plain warning, at most return.bearWarningMax (a slow reader by the bank gets the longest).
      expect(bear.timer + 1 / 60 + 1e-6).toBeGreaterThanOrEqual(w.p.get('return.bearWarning') - 0.05);
      expect(bear.timer).toBeLessThanOrEqual(w.p.get('return.bearWarningMax') * 1.5);
      const mark = activeThreats(w).find((t) => t.kind === 'bear')!;
      expect(mark.left).toBeDefined();
      await breathe();
    }
    expect(tried).toBeGreaterThan(5);
  });

  it('swimming up along the bank into a warning, a slow screen reader who then follows the mark gets away', async () => {
    // As the playtest: up the river by the bank, the bear's mark comes, the player keeps swimming for a slow
    // screen-only reaction (the AI's 1.4-1.8 s from mark to swipe), then does what the out-of-reach mark says.
    const SLOW = 1.6;
    const run = (set: Record<string, number>) => {
      let tried = 0;
      let taken = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const { w } = newWorld({ startStage: 4, seed, difficulty: 'wild', set });
        for (const l of w.live('lure')) l.alive = false;
        for (const m of w.live('migrant')) m.alive = false;
        const lay = returnLayout(w)!;
        const bear = w.live('bear').filter((b) => b.pos.x < 130).sort((a, b) => a.pos.x - b.pos.x)[0];
        if (!bear) continue;
        const side = Math.sign(bear.pos.z - lay.homeMouth) || 1;
        w.body.pos = { x: bear.pos.x - 14, y: -0.9, z: lay.homeMouth + side * 5.2 };
        w.body.yaw = 0;
        const p = new Player(w).hold('forward');
        if (!p.until(() => bear.state === 'warn', 8, () => {
          w.body.pos.z = lay.homeMouth + side * 5.2;
          w.body.pos.y = -0.9;
        })) continue;
        tried++;
        p.for(SLOW);
        p.until(() => bear.state !== 'warn' && bear.state !== 'strike', 6, () => {
          const e = bearEscapeView(w);
          if (!e || e.drift) return void p.letGo();
          p.toward(e.at.x, e.at.z, ['forward', 'burst']);
        });
        if (w.status === 'dead' && w.deathCause === 'bear') taken++;
      }
      return { tried, taken };
    };
    const before = run({ 'return.bearWarningMax': 0 });
    await breathe();
    const after = run({});
    if (process.env.HW_PRINT) console.log(`by the bank, a ${SLOW} s reader following the mark: taken ${before.taken}/${before.tried} before, ${after.taken}/${after.tried} after`);
    expect(after.tried).toBeGreaterThan(10);
    expect(before.taken / before.tried).toBeGreaterThan(0.4);
    expect(after.taken / after.tried).toBeLessThan(0.1);
  });

  it('the out-of-reach mark shows as soon as the fish is heading into the swipe, not only once it is in reach', () => {
    let shown = 0;
    let n = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const { w } = newWorld({ startStage: 4, seed, difficulty: 'wild' });
      for (const l of w.live('lure')) l.alive = false;
      for (const m of w.live('migrant')) m.alive = false;
      const lay = returnLayout(w)!;
      const bear = w.live('bear').filter((b) => b.pos.x < 130).sort((a, b) => a.pos.x - b.pos.x)[0];
      if (!bear) continue;
      w.body.pos = { x: bear.pos.x - 14, y: -0.9, z: lay.homeMouth + 4 };
      w.body.yaw = 0;
      const p = new Player(w).hold('forward');
      if (!p.until(() => bear.state === 'warn', 8)) continue;
      n++;
      if (bearEscapeView(w)) shown++;
    }
    expect(n).toBeGreaterThan(5);
    expect(shown).toBe(n);
  });

  it('a spot behind the fish downstream is reached by letting go, and its mark says so instead of "turn"', () => {
    const words = new MarkWords();
    const m: ThreatMarker = { x: 0.5, y: 0.96, label: 'out of reach · let go, drift back', hot: false, opening: true, off: true, angle: Math.PI / 2, kind: 'drift' };
    expect(words.apply([m])[0]!.label).toBe('out of reach · let go, drift back');
  });
});

// ---------------------------------------------------------------- 3. stuck against a bank

describe('3. swimming on the spot against a bank says so, and points upstream', () => {
  it('pushing into the bank for a couple of seconds shows the stuck chip and an upstream mark up the river', () => {
    const { w } = newWorld({ startStage: 4, seed: 7, difficulty: 'wild' });
    for (const b of w.live('bear')) b.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    const lay = returnLayout(w)!;
    // In the home river, nose into its bank.
    w.body.pos = { x: 110, y: -1, z: lay.homeMouth + lay.riverHalf - 0.8 };
    w.body.yaw = Math.PI / 2;
    const watch = new StuckWatch();
    const p = new Player(w).hold('forward');
    let at = -1;
    p.for(5, () => {
      watch.step(w, 1 / 60, true);
      if (watch.stuck && at < 0) at = w.stageTime;
    });
    expect(at).toBeGreaterThan(0);
    expect(at).toBeLessThan(STUCK.after + 1.5);
    expect(caption('return.cue.stuck')).toMatch(/stuck/);
    const up = watch.point(w)!;
    expect(up.label).toBe(STUCK_LABELS.upstream);
    expect(up.at.x).toBeGreaterThan(w.body.pos.x + 4);
    // Turned away and swimming on, it goes.
    p.hold('forward', 'left');
    p.for(2, () => watch.step(w, 1 / 60, true));
    p.hold('forward');
    p.for(2, () => watch.step(w, 1 / 60, true));
    expect(watch.stuck).toBe(false);
  });
});

// ---------------------------------------------------------------- 4. which way is upstream

describe('4. upstream, the mouth and the lake\'s home mark', () => {
  it('swimming down the home river for a few seconds shows "upstream"; facing upstream again takes it away', () => {
    const { w } = newWorld({ startStage: 4, seed: 5, difficulty: 'wild' });
    for (const b of w.live('bear')) b.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    const lay = returnLayout(w)!;
    w.body.pos = { x: 125, y: -1.5, z: lay.homeMouth };
    w.body.yaw = Math.PI;
    const watch = new StuckWatch();
    const p = new Player(w).hold('forward');
    p.for(STUCK.downAfter + 0.5, () => watch.step(w, 1 / 60, true));
    const up = watch.point(w)!;
    expect(up.label).toBe(STUCK_LABELS.upstream);
    expect(up.at.x).toBeGreaterThan(w.body.pos.x);
    w.body.yaw = 0;
    p.for(STUCK.upAfter + 0.3, () => watch.step(w, 1 / 60, true));
    expect(watch.point(w)).toBeNull();
  });

  it('back out at the coast after having been up the home river, its mouth is marked "home river"', () => {
    const { w } = newWorld({ startStage: 4, seed: 9, difficulty: 'wild' });
    for (const b of w.live('bear')) b.alive = false;
    const lay = returnLayout(w)!;
    const p = new Player(w);
    w.body.pos = { x: lay.coast + 6, y: -1.5, z: lay.homeMouth };
    p.for(0.2);
    w.body.pos = { x: lay.coast - 8, y: -1.5, z: lay.homeMouth + 3 };
    // One mark there, coastWay.ts's (review 12: this watch drew a second "home river" ring beside it).
    const watch = new StuckWatch();
    watch.step(w, 1 / 60, true);
    expect(watch.point(w)).toBeNull();
    const m = homeMouthPoint(w)!;
    expect(m.x).toBeGreaterThan(lay.coast);
    expect(m.z).toBe(lay.homeMouth);
  });

  it('the lake\'s HOME mark lies ahead along the plume toward home, never right beside a fish near it', () => {
    for (const seed of [3, 11, 29]) {
      const { w } = newWorld({ startStage: 4, seed });
      w.startStage(4, 3);
      const L = lakeState(w)!;
      L.entered = true;
      L.ripe = 1;
      L.lost = 99;
      const home = L.layout.sites[L.layout.home]!;
      // Two units off the plume's middle.
      const mid = nearestOnPlume(L.layout, home, L.layout.start + 40, 0);
      w.body.pos = { x: L.layout.start + 40, y: -4, z: 2 };
      w.step(intent({ hold: true }));
      const v = lakeHomeView(w)!;
      const t = nearestOnPlume(L.layout, home, v.pull.x, v.pull.z).t;
      expect(t, `seed ${seed}`).toBeGreaterThan(mid.t);
      expect(Math.hypot(v.pull.x - w.body.pos.x, v.pull.z - w.body.pos.z), `seed ${seed}`).toBeGreaterThan(5);
    }
  });
});

// ---------------------------------------------------------------- 5. the flood's swing and contradictory cues

describe('5. inside a reaction time, and cues that disagree', () => {
  it('after a flood swing the alevin is worked loose only gradually, so a reaction-time turn costs less of its hold', () => {
    // Deep in the gravel and facing upstream, it reacts to each of the flood's swings a screen reaction late.
    const lost = (grace: number) => {
      let total = 0;
      let floods = 0;
      for (const seed of [2, 4, 6, 8, 10]) {
        const { w } = newWorld({ seed, difficulty: 'wild', set: { 'alevin.floodSwingGrace': grace } });
        const s = w.stage as unknown as { flood: string; currentAngle: number; sinceSwing?: number };
        let upstream = 0;
        let swungAt = -1;
        let before = 0;
        for (let i = 0; i < 60 * 150 && w.status === 'playing' && s.flood !== 'over'; i++) {
          const now = s.currentAngle + Math.PI;
          if (s.flood !== 'flood') upstream = now;
          else {
            if (before === 0) before = alevinView(w)!.drift;
            if (s.sinceSwing !== undefined && s.sinceSwing < 1 / 60 + 1e-9) swungAt = w.stageTime;
            // Turned to the new upstream a screen reaction after each swing.
            if (swungAt < 0 || w.stageTime - swungAt >= SCREEN) upstream = now;
          }
          w.body.yaw = upstream;
          w.step(intent({ dive: true }));
        }
        if (s.flood === 'over' || w.status !== 'playing') {
          floods++;
          total += w.status === 'playing' ? alevinView(w)!.drift - before : 1;
        }
      }
      return total / Math.max(1, floods);
    };
    const off = lost(0);
    const on = lost(0.6);
    if (process.env.HW_PRINT) console.log(`hold lost in the flood, reacting ${SCREEN} s late: grace off ${off.toFixed(3)}, on ${on.toFixed(3)}`);
    expect(on).toBeLessThan(off);
  });

  it('the hold ring is shown from well before the alevin is washed out', () => {
    expect(VITALS.hold.showAbove).toBeLessThan(0.25);
    expect(VITALS.hold.critical).toBeLessThan(0.8);
  });

  it('an edge arrow\'s words follow the way it points, not where the layout pinned it', () => {
    const words = new MarkWords();
    // Pinned right of centre at the top, pointing left (stepped along the edge to keep its label clear).
    const m: ThreatMarker = { x: 0.7, y: 0.06, label: 'bear', hot: false, off: true, angle: Math.atan2(-0.44, -0.4) };
    expect(words.apply([m])[0]!.label).toMatch(/on your left/);
  });

  it('the bear on the lip says when it has swiped: the moment to leap', () => {
    expect(CAPTIONS['return.lipBearSwiped']).toMatch(/Leap now/);
    expect(CLAIMS['return.lipBearSwiped']).toBeDefined();
  });
});

// ---------------------------------------------------------------- smaller things

describe('smaller things', () => {
  it('a stray adult is not told this is the lake where it grew up, or that it smells of home', () => {
    for (const [id, stray] of Object.entries(STRAY_LINES)) {
      expect(strayLine(id, true)).toBe(stray);
      expect(strayLine(id, false)).toBe(id);
      expect(CAPTIONS[stray]).toBeDefined();
      expect(CAPTIONS[stray]).not.toMatch(/grew up|where it hatched|smell of home/);
    }
  });

  it('a resumed return\'s card says where its fat came from', () => {
    expect(caption('card.resumeFat', { fat: 60 })).toMatch(/60% fat/);
  });

  it('two arrows on a full top edge (between the guide and the objective) keep their labels apart', () => {
    // As the smoke test's sea shot: "thick food" and "seal passing" behind, both pinned to the top edge.
    const guide = { left: 0.0125, top: 0.089, right: 0.309, bottom: 0.29 };
    const objective = { left: 0.69, top: 0.02, right: 0.99, bottom: 0.125 };
    const ms: ThreatMarker[] = [
      { x: 0.453, y: 0.107, label: 'thick food · behind · turn left (A) · rise (Space)', hot: false, off: true, angle: -Math.PI / 2 - 0.2, kind: 'food' },
      { x: 0.551, y: 0.107, label: 'seal passing · behind · on your right', hot: false, off: true, angle: -Math.PI / 2 + 0.2, kind: 'sighting' },
    ];
    const out = layoutOffTouch(ms, guide, null, 1280, 720, undefined, objective);
    const [a, b] = out.map((m) => markerRects(m, 1280, 720));
    const hit = a!.some((r) => b!.some((q) => r.l < q.r && q.l < r.r && r.t < q.b && q.t < r.b));
    expect(hit).toBe(false);
  });

  it('an edge label at the right edge wraps at its own width, not at the few pixels left of the window', () => {
    // An absolutely placed marker near the right edge shrank to the space to its right: "DOLLY VARDEN · ON YOUR RIGHT"
    // and "TRACK · BEHIND · TURN RIGHT" wrapped a word a line and ran into the arrow below (AI Wild playtest 3).
    const css = readFileSync('src/ui/styles.css', 'utf8');
    // Every label now sets its own width (AI phone playtest 6), edge labels included.
    expect(css).toMatch(/\.threat > span \{[^}]*width: max-content;[^}]*max-width: 24ch/);
  });
});
