/**
 * The home river after the AI playtests of round eight (docs/aiplay/wildgamer8.md, docs/aiplay/firsttimer8.md; fixes
 * in docs/aiplay/fixes-river8.md): each line done literally (tests/unit/player.ts) at a screen-only player's reaction,
 * over seeds, on both difficulties, against the same lines and rules before this round.
 *
 * `HW_PRINT=1 npx vitest run tests/unit/aifixRiver8.test.ts` prints the numbers in the write-up.
 */
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import claimsFile from '../../src/data/claims.json';
import { bearEscapeView, bearGoView, bearOutOfReach, hookView, returnLayout, riverWaitView } from '../../src/sim/stages/return';
import { FACE, fallsState, fallsView, isLipBear, POOL_START, PRACTICE_X0, RAPIDS_START } from '../../src/sim/stages/falls';
import type { Difficulty } from '../../src/sim/params';
import type { Entity } from '../../src/sim/types';
import type { World } from '../../src/sim/world';
import { CaptionQueue, type CaptionItem } from '../../src/app/captionQueue';
import { bearWay, bearWayLine, captionTier, fatAwareLine, LOW_FAT_LURE, lureLine, SUPERSEDES } from '../../src/app/captionConfig';
import { EscapeHold, holdChipId, rapidsProgress } from '../../src/ui/wayCues';
import { fallsWayPoint, FALLS_LABELS } from '../../src/ui/fallsWay';
import { breathe, fallsPilot, newWorld } from './helpers';
import { wrapAngle } from '../../src/sim/vec';
import { Player, SEC, type Key } from './player';
import { playRiver, riverMouthWorld } from './river8Play';

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;
const CLAIMS = (claimsFile as unknown as { captions: Record<string, unknown> }).captions;

/** A screen-only player sees a line or a mark and acts on it this long after (s), as in the earlier rounds. */
const SCREEN = 0.8;

/** This round's rules switched off: the river as it was before. */
const OFF = { 'return.bearLateReach': 0, 'return.practiceHints': 1, 'return.lureEachSay': 0 };

/** A fish in the home river with only `keep` bears (lures and migrants gone unless asked). */
function riverWorld(seed: number, difficulty: Difficulty, set: Record<string, number> = {}, opts: { lures?: boolean } = {}) {
  const { w } = newWorld({ startStage: 4, seed, difficulty, set });
  if (!opts.lures) for (const l of w.live('lure')) l.alive = false;
  for (const m of w.live('migrant')) m.alive = false;
  return w;
}

function riverBears(w: World): Entity[] {
  const lay = returnLayout(w)!;
  return w.live('bear').filter((b) => b.pos.x > lay.coast && b.pos.x < lay.riverEnd && !isLipBear(b)).sort((a, b) => a.pos.x - b.pos.x);
}

/**
 * How the player reads a river bear's warning.
 * - 'line': the line before this round: every bear line said "let go of every key and drift back", so it lets go of
 *   every key until the bear has swiped, whatever the mark showed.
 * - 'mark': the line now (captionConfig.ts bearWayLine): it says what the mark shows. Drift: let go; swim: swim at the
 *   out-of-reach mark; out of reach (the chip "out of its reach here: hold your place"): hold with ease off (S).
 */
type Reading = 'line' | 'mark';

/** Keys for a bear's warning as `reading` says, read now. */
function bearKeys(w: World, p: Player, reading: Reading, hold: EscapeHold): void {
  if (reading === 'line') return void p.letGo();
  if (bearOutOfReach(w)) return void p.hold('easeOff');
  const e = hold.view(w);
  if (!e || e.drift) return void p.letGo();
  const keys: Key[] = ['forward'];
  if (e.at.y < w.body.pos.y - 1) keys.push('dive');
  else if (e.at.y > w.body.pos.y + 1) keys.push('rise');
  p.toward(e.at.x, e.at.z, keys);
}

interface Episode {
  taken: boolean;
  passed: boolean;
  /** How far the fish was carried back below where it was when the bear warned (u). */
  lost: number;
  fat: number;
  seconds: number;
}

/**
 * One river bear (the others gone) and a fish swimming up the middle (or a lane) from 14 u below it: at its warning the
 * fish does what `reading` says, a screen reader's reaction late; on "It has swiped. Go now" a short burst at the go
 * mark, then on up, until 2 u past the bear's warning reach. Fat and ground lost from the warning on.
 */
function bearEpisode(seed: number, difficulty: Difficulty, bi: number, lane: number, reading: Reading, set: Record<string, number>, start: 'swim' | 'deep' = 'swim'): Episode | null {
  const w = riverWorld(seed, difficulty, set);
  const lay = returnLayout(w)!;
  const bear = riverBears(w)[bi];
  if (!bear) return null;
  for (const b of w.live('bear')) if (b !== bear) b.alive = false;
  const f = fallsState(w);
  if (f && bear.pos.x > FACE) f.passed = true;
  const zc = bear.pos.x > lay.fork ? lay.homeMouth + lay.homeSide * lay.riverHalf * 0.5 : lay.homeMouth;
  const z = zc + lane * (bear.pos.x > lay.fork ? 2 : 4.5);
  const x0 = bear.pos.x - (start === 'deep' ? 16 : 14);
  w.body.pos = { x: x0, y: start === 'deep' ? w.arena.floor(x0, z) + 0.6 : -1.2, z };
  w.body.vel = { x: 0, y: 0, z: 0 };
  w.body.yaw = 0;
  const p = new Player(w);
  const up = () => p.toward(bear.pos.x + 10, zc, ['forward']);
  if (!p.until(() => bear.state === 'warn', 12, up)) return null;
  const fat0 = w.progress.fat;
  const x1 = w.body.pos.x;
  let minX = x1;
  const hold = new EscapeHold();
  let lag = SCREEN;
  let goLag = -1;
  let goT = 0;
  let t = 0;
  const past = bear.pos.x + 6;
  p.until(() => w.body.pos.x > past, 25, () => {
    t += 1 / SEC;
    minX = Math.min(minX, w.body.pos.x);
    if (lag > 0) return void (lag -= 1 / SEC);
    if (bear.state === 'warn' || bear.state === 'strike') return bearKeys(w, p, reading, hold);
    const go = bearGoView(w);
    if (go) {
      if (goLag === -1) goLag = SCREEN;
      if (goLag > 0) return void (goLag -= 1 / SEC);
      // Turned toward it first, then a short burst (as a person does: a burst while still turning goes the wrong way).
      const off = Math.abs(wrapAngle(Math.atan2(go.at.z - w.body.pos.z, go.at.x - w.body.pos.x) - w.body.yaw));
      if (off < 0.5) goT += 1 / SEC;
      return p.toward(go.at.x, go.at.z, off < 0.5 && goT < 1.1 ? ['forward', 'burst'] : ['forward']);
    }
    up();
  });
  return { taken: w.status === 'dead' && w.deathCause === 'bear', passed: w.body.pos.x > past, lost: x1 - minX, fat: fat0 - w.progress.fat, seconds: t };
}

async function bearTally(difficulty: Difficulty, reading: Reading, set: Record<string, number>, start: 'swim' | 'deep' = 'swim', seeds = 10) {
  const out = { n: 0, taken: 0, passed: 0, lost: 0, fat: 0, seconds: 0 };
  for (let seed = 1; seed <= seeds; seed++) {
    for (let bi = 0; bi < 3; bi++) {
      for (const lane of [-0.6, 0, 0.6]) {
        const e = bearEpisode(seed, difficulty, bi, lane, reading, set, start);
        if (!e) continue;
        out.n++;
        if (e.taken) out.taken++;
        if (e.passed) out.passed++;
        out.lost += e.lost;
        out.fat += e.fat;
        out.seconds += e.seconds;
      }
    }
    await breathe();
  }
  return { ...out, lost: out.lost / out.n, fat: out.fat / Math.max(1, out.passed), seconds: out.seconds / out.n };
}

const fmt = (o: Record<string, number>) => Object.entries(o).map(([k, v]) => `${k} ${Number.isInteger(v) ? v : v.toFixed(k === 'fat' ? 3 : 1)}`).join(', ');

// ---------------------------------------------------------------- 1. a bear's line says what its mark shows

describe('1. a river bear: the line says what the out-of-reach mark shows, and ends in holding the place', () => {
  it('the line is chosen by the way out: drift, swim, or already out of reach (no "(marked)" with nothing marked)', () => {
    expect(bearWayLine('return.bear', 'drift', 120)).toBe('return.bear');
    expect(bearWayLine('return.bear', 'swim', 120)).toBe('return.bear.swim');
    expect(bearWayLine('return.bearAgain', 'clear', 120)).toBe('return.bearAgain.clear');
    expect(bearWayLine(fatAwareLine('return.bearAgain', 'return', 0.3), 'swim', 120)).toBe('return.bearLowFat.swim');
    expect(bearWayLine('return.lipBear', 'swim', POOL_START + 2)).toBe('return.lipBear.swim');
    // Below the pool (the top of the rapids, where the lip bear also warns): not "drop deep into the pool".
    expect(bearWayLine('return.lipBear', 'drift', POOL_START - 3)).toBe('return.bearAgain');
    expect(bearWayLine('return.lake.bear', 'clear', 300)).toBe('return.lake.bear.clear');
    for (const id of ['return.bear.clear', 'return.bearAgain.clear', 'return.bearLowFat.clear', 'return.lake.bear.clear']) {
      expect(CAPTIONS[id], id).not.toMatch(/marked/);
      expect(CAPTIONS[id], id).toMatch(/hold your place|keep where you are/);
    }
    for (const id of ['return.bear', 'return.bearAgain', 'return.bearLowFat', 'return.bear.swim', 'return.bearAgain.swim', 'return.bearLowFat.swim']) expect(CAPTIONS[id], id).toMatch(/\(marked\).*hold/);
    // Every new line is tagged, and a line naming a mark has Documentary words.
    for (const id of Object.keys(CAPTIONS).filter((k) => /^return\.(bear|bearAgain|bearLowFat|lipBear|lipBearSwiped|lake\.bear|angler)\.(swim|clear|drift|run|lowFat)/.test(k))) {
      expect(CLAIMS[id], id).toBeTruthy();
      if (/\(marked\)/.test(CAPTIONS[id]!) && !id.endsWith('.short')) expect(CAPTIONS[`${id}.doc`], `${id}.doc`).toBeTruthy();
      if (!id.endsWith('.doc')) expect(captionTier(id.replace(/\.short$/, '')), id).toBe('warning');
    }
  });

  it('at each warning the way the line names is the way the mark shows, and "(marked)" only with a mark up', async () => {
    let n = 0;
    let marked = 0;
    let clear = 0;
    for (const d of ['fieldGuide', 'wild'] as Difficulty[]) {
      for (let seed = 1; seed <= 8; seed++) {
        for (let bi = 0; bi < 3; bi++) {
          for (const lane of [-0.6, 0, 0.6]) {
            const w = riverWorld(seed, d);
            const lay = returnLayout(w)!;
            const bear = riverBears(w)[bi];
            if (!bear) continue;
            for (const b of w.live('bear')) if (b !== bear) b.alive = false;
            const zc = bear.pos.x > lay.fork ? lay.homeMouth + lay.homeSide * lay.riverHalf * 0.5 : lay.homeMouth;
            w.body.pos = { x: bear.pos.x - 14, y: -1.2, z: zc + lane * 3 };
            w.body.yaw = 0;
            const p = new Player(w);
            if (!p.until(() => bear.state === 'warn', 12, () => p.toward(bear.pos.x + 10, zc, ['forward']))) continue;
            n++;
            const line = CAPTIONS[bearWayLine('return.bearAgain', bearWay(w), w.body.pos.x)]!;
            const mark = bearEscapeView(w);
            if (/\(marked\)/.test(line)) {
              marked++;
              expect(mark).not.toBeNull();
              expect(/drift/.test(line)).toBe(!!mark!.drift);
            } else {
              clear++;
              expect(mark).toBeNull();
              expect(holdChipId(w)).toBe('return.cue.hold');
            }
          }
        }
        await breathe();
      }
    }
    if (process.env.HW_PRINT) console.log(`bear warnings ${n}: a way out marked ${marked}, out of reach already ${clear}`);
    expect(marked).toBeGreaterThan(20);
    expect(clear).toBeGreaterThan(5);
  });

  for (const d of ['fieldGuide', 'wild'] as Difficulty[]) {
    it(`${d}: met mid-river, following the line now is no less safe and costs about the same`, async () => {
      const before = await bearTally(d, 'line', OFF);
      await breathe();
      const after = await bearTally(d, 'mark', {});
      if (process.env.HW_PRINT) console.log(`${d} river bears, swimming up into a warning: before ${fmt(before)}; after ${fmt(after)}`);
      expect(after.n).toBeGreaterThan(60);
      // Met mid-river while swimming up, letting go was already safe: the line now costs about as much, a little more
      // where its mark is a few strokes aside (printed in the write-up).
      expect(after.taken).toBeLessThanOrEqual(before.taken);
      expect(after.lost).toBeLessThanOrEqual(before.lost + 0.5);
      expect(after.fat).toBeLessThanOrEqual(before.fat * 1.3);
      expect(after.passed).toBeGreaterThanOrEqual(before.passed);
    });
  }
});

// ---------------------------------------------------------------- 2. the field guide case: against the bank

describe('2. against the bank with the out-of-reach mark mid-river (the first-timer\'s Wren)', () => {
  it('the line says swim to the mark, and swimming to it as told gets clear, where letting go along the bank did not', async () => {
    let n = 0;
    let lineSwim = 0;
    const taken = { letGo: 0, mark: 0 };
    for (const d of ['fieldGuide', 'wild'] as Difficulty[]) {
      for (let seed = 1; seed <= 10; seed++) {
        for (let bi = 0; bi < 3; bi++) {
          for (const reading of ['line', 'mark'] as Reading[]) {
            const w = riverWorld(seed, d);
            const lay = returnLayout(w)!;
            const bear = riverBears(w)[bi];
            if (!bear || bear.pos.x > lay.fork) continue;
            for (const b of w.live('bear')) if (b !== bear) b.alive = false;
            // Swimming up along the bear's own bank, in the shallows (as Wren was, nose by the bank).
            const side = Math.sign(bear.pos.z - lay.homeMouth);
            const z = lay.homeMouth + side * (lay.riverHalf - 1.4);
            w.body.pos = { x: bear.pos.x - 14, y: -1.0, z };
            w.body.yaw = 0;
            const p = new Player(w);
            if (!p.until(() => bear.state === 'warn', 10, () => p.toward(bear.pos.x + 10, z, ['forward']))) continue;
            const e = bearEscapeView(w);
            if (!e || e.drift) continue;
            if (reading === 'mark') {
              n++;
              if (bearWayLine('return.bearAgain', bearWay(w), w.body.pos.x) === 'return.bearAgain.swim') lineSwim++;
            }
            p.for(SCREEN);
            const hold = new EscapeHold();
            p.until(() => bear.state === 'rest', 6, () => bearKeys(w, p, reading, hold));
            if (w.status === 'dead') taken[reading === 'line' ? 'letGo' : 'mark']++;
          }
        }
        await breathe();
      }
    }
    if (process.env.HW_PRINT) console.log(`against the bank, mark out mid-river: ${n} scenes, line says swim ${lineSwim}; taken letting go ${taken.letGo}, following the line now ${taken.mark}`);
    expect(n).toBeGreaterThanOrEqual(8);
    expect(lineSwim).toBe(n);
    expect(taken.mark).toBeLessThanOrEqual(taken.letGo);
  });
});

// ---------------------------------------------------------------- 3. the rapids: the lip bear and holding the place

describe('3. the top of the rapids, where the bear on the lip warns', () => {
  /**
   * A fish climbing the top of the rapids when the lip bear warns. 'line' does as the line before this round said
   * there ("drop deep into the pool and keep still": dive, no other key) until the bear is idle again; 'mark' as now.
   */
  async function rapidsTally(d: Difficulty, reading: Reading, set: Record<string, number>) {
    const out = { n: 0, taken: 0, lost: 0, rapidsAgain: 0 };
    for (let seed = 1; seed <= 12; seed++) {
      for (const lane of [-0.5, 0, 0.5]) {
        const w = riverWorld(seed, d, set);
        const lay = returnLayout(w)!;
        const lip = w.live('bear').find(isLipBear);
        if (!lip) continue;
        for (const b of w.live('bear')) if (b !== lip) b.alive = false;
        // Field guide's lip bear holds off for the first tries at the falls: count them as made.
        fallsState(w)!.failures = 3;
        fallsState(w)!.leaps = 3;
        w.body.pos = { x: POOL_START - 3.2, y: -1.4, z: lay.homeMouth + lane * 4 };
        w.body.yaw = 0;
        const p = new Player(w);
        if (!p.until(() => lip.state === 'warn', 6, () => p.toward(FACE, lay.homeMouth, ['forward']))) continue;
        out.n++;
        const x1 = w.body.pos.x;
        let minX = x1;
        p.for(SCREEN);
        const hold = new EscapeHold();
        p.until(() => lip.state === 'rest' || w.status !== 'playing', 8, () => {
          minX = Math.min(minX, w.body.pos.x);
          if (reading === 'line') p.hold('dive');
          else bearKeys(w, p, 'mark', hold);
        });
        // The rest: the old line had no end, so still waiting as told; now the hold chip has gone and it swims on.
        p.for(2, () => {
          minX = Math.min(minX, w.body.pos.x);
          if (reading === 'line') p.hold('dive');
        });
        if (w.status === 'dead') out.taken++;
        out.lost += x1 - minX;
        if (minX < RAPIDS_START) out.rapidsAgain++;
      }
      await breathe();
    }
    return { ...out, lost: out.lost / Math.max(1, out.n) };
  }

  it('the line there is the river bear\'s, by its mark, and holding the place keeps the climb (both difficulties)', async () => {
    const all = { before: { n: 0, taken: 0, lost: 0, rapidsAgain: 0 }, after: { n: 0, taken: 0, lost: 0, rapidsAgain: 0 } };
    for (const d of ['fieldGuide', 'wild'] as Difficulty[]) {
      const before = await rapidsTally(d, 'line', OFF);
      const after = await rapidsTally(d, 'mark', {});
      if (process.env.HW_PRINT) console.log(`${d} lip bear at the top of the rapids: before ${fmt(before)}; after ${fmt(after)}`);
      expect(after.n).toBeGreaterThan(10);
      expect(after.lost).toBeLessThan(before.lost);
      expect(after.rapidsAgain).toBeLessThanOrEqual(before.rapidsAgain);
      for (const [k, v] of [['before', before], ['after', after]] as const) {
        all[k].n += v.n;
        all[k].taken += v.taken;
        all[k].rapidsAgain += v.rapidsAgain;
      }
    }
    expect(all.after.taken).toBeLessThan(all.before.taken);
    expect(all.after.rapidsAgain).toBe(0);
    // The line now, read there: not the pool's "drop deep", which could not be done below the pool.
    expect(bearWayLine('return.lipBear', 'drift', POOL_START - 3)).not.toMatch(/lipBear/);
  });

  it('the chip shows how far up the rapids the fish is, rising as it climbs', () => {
    const w = riverWorld(3, 'wild');
    const f = fallsView(w)!;
    const lay = returnLayout(w)!;
    const seen: number[] = [];
    for (let x = f.rapidsStart - 4; x <= f.poolStart + 2; x += 1.3) {
      w.body.pos = { x, y: -1.4, z: lay.homeMouth };
      seen.push(rapidsProgress(w) ?? -1);
    }
    expect(seen[0]).toBe(-1);
    expect(seen.at(-1)).toBe(-1);
    const inside = seen.filter((v) => v >= 0);
    expect(inside.length).toBeGreaterThan(6);
    expect([...inside].sort((a, b) => a - b)).toEqual(inside);
    expect(CAPTIONS['return.cue.rapidsUp']).toContain('{pct}');
  });

  it('bursting up the rapids along the practice ledge\'s bank brings its "Not quite" and a hop that throws the fish back at most once', async () => {
    const lines = { before: 0, after: 0, thrownBefore: 0, thrownAfter: 0 };
    for (const d of ['fieldGuide', 'wild'] as Difficulty[]) {
      for (let seed = 1; seed <= 8; seed++) {
        for (const set of [OFF, {}]) {
          const w = riverWorld(seed, d, set);
          for (const b of w.live('bear')) b.alive = false;
          const v = fallsView(w)!;
          // (Each run counts its lines from here.)
          const zc = (v.practiceZ[0] + v.practiceZ[1]) / 2;
          // Up the bank lane in short bursts, as the rapids' line says, heading a little off upstream now and then.
          w.body.pos = { x: PRACTICE_X0 - 5, y: -1.2, z: zc };
          w.body.yaw = 0.5;
          const p = new Player(w);
          let t = 0;
          // Three times up past the ledge along its bank, as a fish carried back down the rapids climbs them again.
          p.for(15, () => {
            t += 1 / SEC;
            if (t % 5 < 1 / SEC) {
              w.body.pos = { x: PRACTICE_X0 - 5, y: -1.2, z: zc };
              w.body.vel = { x: 0, y: 0, z: 0 };
              w.body.yaw = 0.5;
            }
            const burst = t % 1.4 < 0.5;
            p.toward(PRACTICE_X0 + 2, zc + Math.sin(t * 3) * 1.5, burst ? ['forward', 'burst'] : ['forward']);
          });
          const said = p.seen.filter((e) => e.type === 'caption' && (e.key === 'return.practiceMiss' || e.key?.startsWith('return.noLeap.'))).length;
          // Hops that failed: each threw the fish back down.
          const thrown = fallsView(w)!.practiceTries - (fallsView(w)!.practiced ? 1 : 0);
          if (set === OFF) {
            lines.before += said;
            lines.thrownBefore += thrown;
          } else {
            lines.after += said;
            lines.thrownAfter += thrown;
          }
        }
      }
      await breathe();
    }
    if (process.env.HW_PRINT) console.log(`practice ledge, bursting up its bank three times (32 runs): lines before ${lines.before}, after ${lines.after}; thrown back by a hop before ${lines.thrownBefore}, after ${lines.thrownAfter}`);
    expect(lines.before).toBeGreaterThan(lines.after);
    // At most the first try's "Not quite" a run, and one hop that throws the fish back.
    expect(lines.after).toBeLessThanOrEqual(32);
    expect(lines.thrownAfter).toBeLessThanOrEqual(32);
    expect(lines.thrownAfter).toBeLessThan(lines.thrownBefore);
  });

  it('"run from here" is shown below the pool only where the way to the pool\'s foot is open water', () => {
    let shown = 0;
    let blocked = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const w = riverWorld(seed, 'wild');
      for (const b of w.live('bear')) b.alive = false;
      const v = fallsView(w)!;
      const lay = returnLayout(w)!;
      for (let x = v.poolStart - 3.8; x < v.poolStart; x += 0.6) {
        for (let z = lay.homeMouth - lay.riverHalf + 0.5; z < lay.homeMouth + lay.riverHalf; z += 0.7) {
          w.body.pos = { x, y: -1.2, z };
          const u = fallsWayPoint(w);
          if (u?.label === FALLS_LABELS.run) {
            shown++;
            // The straight way there never crosses shallows or the bank.
            for (let i = 1; i < 5; i++) {
              const px = x + ((u.at.x - x) * i) / 5;
              const pz = z + ((u.at.z - z) * i) / 5;
              expect(w.arena.surfaceY - w.arena.floor(px, pz)).toBeGreaterThan(0.8);
            }
          } else blocked++;
        }
      }
    }
    expect(shown).toBeGreaterThan(20);
    expect(blocked).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------- 5. anglers

describe('5. anglers: every lure says so, diving under it gets past, and the hook\'s line comes first', () => {
  /** Swimming up the middle from below a lure's pool; on its line, a screen read later, dive (C) and keep deep past it. */
  async function lureTally(d: Difficulty, set: Record<string, number>, which: 0 | 1, fat = 0.5, dives = true) {
    const out = { n: 0, told: 0, hooked: 0, fat: 0 };
    for (let seed = 1; seed <= 16; seed++) {
      for (const lane of [-0.4, 0, 0.4]) {
        const w = riverWorld(seed, d, set, { lures: true });
        const lay = returnLayout(w)!;
        for (const b of w.live('bear')) b.alive = false;
        const lures = w.live('lure').sort((a, b) => a.pos.x - b.pos.x);
        const lure = lures[which];
        if (!lure) continue;
        for (const l of lures) if (l !== lure) l.alive = false;
        // The first lure's line has been said already when the second comes (emitOnce).
        if (which === 1) w.emitOnce('caption', 'return.angler');
        w.drainEvents();
        const fs = fallsState(w);
        if (fs && lure.home!.x > FACE) fs.passed = true;
        w.progress.fat = fat;
        // Below the fork the lure's pool lies just over the falls: the fish lands there from its leap.
        const x0 = lure.home!.x > FACE ? fallsView(w)!.lipEnd + 2 : lure.home!.x - 14;
        w.body.pos = { x: x0, y: -1.2, z: lay.homeMouth + lane * 3 };
        w.body.yaw = 0;
        const p = new Player(w);
        out.n++;
        let toldAt = -1;
        let t = 0;
        let hooked = false;
        p.until(() => w.body.pos.x > lure.home!.x + 4 || w.status !== 'playing', 25, () => {
          t += 1 / SEC;
          if (toldAt < 0 && p.seen.some((e) => e.key === 'return.angler' && e.type === 'caption')) toldAt = t;
          if (hookView(w)) {
            hooked = true;
            return void (Math.round(t * SEC) % 18 === 0 ? p.tap('burst') : p.hold('forward'));
          }
          const keys: Key[] = ['forward'];
          if (dives && toldAt >= 0 && t - toldAt > SCREEN && w.body.pos.y > w.arena.floor(w.body.pos.x, w.body.pos.z) + 1) keys.push('dive');
          p.toward(lure.home!.x + 10, lay.homeMouth + lane * 3, keys);
        });
        if (toldAt >= 0) out.told++;
        if (hooked) out.hooked++;
        out.fat += fat - w.progress.fat;
      }
      await breathe();
    }
    return { ...out, fat: out.fat / out.n };
  }

  it('the lure below the fork says its line too, and diving under the lures as told is hooked far less', async () => {
    const sum = (a: { n: number; told: number; hooked: number; fat: number }, b: typeof a) => ({ n: a.n + b.n, told: a.told + b.told, hooked: a.hooked + b.hooked, fat: (a.fat * a.n + b.fat * b.n) / (a.n + b.n) });
    let before = { n: 0, told: 0, hooked: 0, fat: 0 };
    let after = { ...before };
    for (const d of ['fieldGuide', 'wild'] as Difficulty[]) {
      // Before, the line said "Give it a wide berth" (no dive), and only for the first lure.
      const second = { before: await lureTally(d, OFF, 1, 0.5, false), after: await lureTally(d, {}, 1) };
      expect(second.before.told).toBe(0);
      expect(second.after.told).toBe(second.after.n);
      const first = { before: await lureTally(d, OFF, 0, 0.5, false), after: await lureTally(d, {}, 0) };
      if (process.env.HW_PRINT) console.log(`${d} lures: first, before ${fmt(first.before)}; after ${fmt(first.after)}. Below the fork, before ${fmt(second.before)}; after ${fmt(second.after)}`);
      before = sum(before, sum(first.before, second.before));
      after = sum(after, sum(first.after, second.after));
    }
    expect(after.hooked).toBeLessThan(before.hooked);
    expect(after.hooked / after.n).toBeLessThan(0.05);
  }, 120_000);

  it('low on fat the lure\'s line says a hook could cost all that is left', () => {
    expect(lureLine('return.angler', LOW_FAT_LURE - 0.01)).toBe('return.angler.lowFat');
    expect(lureLine('return.angler', LOW_FAT_LURE + 0.01)).toBe('return.angler');
    expect(CAPTIONS['return.angler.lowFat']).toMatch(/fat is low/);
    expect(CAPTIONS['return.angler']).toMatch(/Dive \{key:dive\}/);
  });

  it('a hook\'s line replaces a bear\'s line on screen at once', () => {
    const q = new CaptionQueue();
    const item = (id: string, at: number): CaptionItem => ({ id, vars: {}, tier: captionTier(id), text: CAPTIONS[id]!, at });
    for (const bear of ['return.bear', 'return.bearAgain.swim', 'return.bearLowFat.clear', 'return.lipBear', 'return.bearGo']) {
      q.clear();
      q.push(item(bear, 0), 0);
      q.tick(0);
      expect(q.current?.id).toBe(bear);
      q.push(item('return.hooked', 500), 500);
      q.tick(500);
      expect(q.current?.id, bear).toBe('return.hooked');
      expect(SUPERSEDES['return.hooked']).toContain(bear);
    }
  });
});

// ---------------------------------------------------------------- 6. a bear whose swipe comes to reach the fish late

/** From deep in a pool below a riffle bear: at its warning (out of reach) the fish swims on up; once in reach it does what the mark says. */
async function lateTally(d: Difficulty, set: Record<string, number>, react = SCREEN) {
  const out = { n: 0, taken: 0, timeLeft: 0, drift: 0 };
  for (let seed = 1; seed <= 12; seed++) {
    for (let bi = 0; bi < 3; bi++) {
      for (const lane of [-0.5, 0, 0.5]) {
        const w = riverWorld(seed, d, set);
        const lay = returnLayout(w)!;
        const bear = riverBears(w)[bi];
        if (!bear) continue;
        for (const b of w.live('bear')) if (b !== bear) b.alive = false;
        const f = fallsState(w);
        if (f && bear.pos.x > FACE) f.passed = true;
        const zc = bear.pos.x > lay.fork ? lay.homeMouth + lay.homeSide * lay.riverHalf * 0.5 : lay.homeMouth;
        const z = zc + lane * 3;
        // Swimming up the deep water of the pool below it, close to the bed (as the playtests' fish did).
        const x0 = bear.pos.x - 17;
        w.body.pos = { x: x0, y: w.arena.floor(x0, z) + 0.6, z };
        w.body.yaw = 0;
        const p = new Player(w);
        const upDeep = () => p.toward(bear.pos.x + 10, z, w.body.pos.y > w.arena.floor(w.body.pos.x, w.body.pos.z) + 0.8 ? ['forward', 'dive'] : ['forward']);
        if (!p.until(() => bear.state === 'warn', 8, upDeep)) continue;
        if (bearEscapeView(w)) continue;
        // Out of its reach when it warned: on up anyway, as a player does who has not yet read the line.
        const inReach = p.until(() => !!bearEscapeView(w) || bear.state !== 'warn', 4, upDeep);
        if (!inReach || bear.state !== 'warn') continue;
        out.n++;
        out.timeLeft += bear.timer;
        if (bearEscapeView(w)!.drift) out.drift++;
        p.for(react, () => void upDeep());
        const hold = new EscapeHold();
        p.until(() => bear.state === 'rest' || w.status !== 'playing', 6, () => bearKeys(w, p, 'mark', hold));
        if (w.status === 'dead') out.taken++;
      }
    }
    await breathe();
  }
  return { ...out, timeLeft: out.timeLeft / Math.max(1, out.n) };
}

describe('6. a bear that warned while the fish was out of its reach, and the fish swam on into the swipe', () => {
  for (const d of ['fieldGuide', 'wild'] as Difficulty[]) {
    it(`${d}: the warning is lengthened once, so following the mark from there gets clear`, async () => {
      const before = await lateTally(d, OFF);
      const after = await lateTally(d, {});
      // And a slower reader (1.4 s), as the playtest's 1.2 s turns were.
      const slowBefore = await lateTally(d, OFF, 1.4);
      const slowAfter = await lateTally(d, {}, 1.4);
      if (process.env.HW_PRINT) console.log(`${d} swum into a bear's swipe after its warning: before ${fmt(before)}; after ${fmt(after)}; 1.4 s reader before ${fmt(slowBefore)}; after ${fmt(slowAfter)}`);
      expect(after.n).toBeGreaterThan(8);
      expect(after.timeLeft).toBeGreaterThan(before.timeLeft + 0.4);
      expect(after.taken).toBeLessThanOrEqual(before.taken);
      expect(slowAfter.taken).toBeLessThanOrEqual(slowBefore.taken);
    });
  }

  it('a warning is never lengthened past return.bearWarningMax from its start', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const w = riverWorld(seed, 'wild');
      const lay = returnLayout(w)!;
      const bear = riverBears(w)[0]!;
      for (const b of w.live('bear')) if (b !== bear) b.alive = false;
      const x0 = bear.pos.x - 11.5;
      w.body.pos = { x: x0, y: w.arena.floor(x0, lay.homeMouth) + 0.5, z: lay.homeMouth };
      const p = new Player(w);
      if (!p.until(() => bear.state === 'warn', 6, () => void (w.body.vel = { x: 0, y: 0, z: 0 }))) continue;
      const start = w.stageTime;
      p.until(() => bear.state !== 'warn', 6, () => p.toward(bear.pos.x + 10, lay.homeMouth, ['forward']));
      expect(w.stageTime - start).toBeLessThanOrEqual(w.p.get('return.bearWarningMax') + 0.05);
    }
  });
});

// ---------------------------------------------------------------- 7. the mark for a fish still swimming on upstream

// ---------------------------------------------------------------- 8. the whole home river on fat

describe('8. the home river from the mouth to the lake, on fat', () => {
  it('a literal player at a screen reader\'s reaction: where the fat goes, before and after (printed for the write-up)', async () => {
    const rows: string[] = [];
    let afterLake = 0;
    let beforeLake = 0;
    for (const d of ['fieldGuide', 'wild'] as Difficulty[]) {
      for (const [key, set, reading] of [['before', OFF, 'line'], ['after', {}, 'mark']] as const) {
        const sum = { lake: 0, n: 0, fatEnd: 0, bears: 0, hooks: 0, rapids: 0, falls: 0, river: 0 };
        for (let seed = 1; seed <= 16; seed++) {
          const run = playRiver(riverMouthWorld(seed, d, set), reading);
          sum.n++;
          if (run.outcome === 'lake') {
            sum.lake++;
            sum.fatEnd += run.fatEnd;
          }
          for (const k of ['bears', 'hooks', 'rapids', 'falls', 'river'] as const) sum[k] += run.spent[k];
          if (seed % 4 === 0) await breathe();
        }
        if (key === 'after') afterLake += sum.lake;
        else beforeLake += sum.lake;
        rows.push(`${d} ${key}: to the lake ${sum.lake}/${sum.n}, fat there ${((100 * sum.fatEnd) / Math.max(1, sum.lake)).toFixed(0)}%; spent per fish: bears ${((100 * sum.bears) / sum.n).toFixed(1)}%, hooks ${((100 * sum.hooks) / sum.n).toFixed(1)}%, rapids ${((100 * sum.rapids) / sum.n).toFixed(1)}%, falls ${((100 * sum.falls) / sum.n).toFixed(1)}%, the rest of the river ${((100 * sum.river) / sum.n).toFixed(1)}%`);
      }
    }
    if (process.env.HW_PRINT) console.log(rows.join('\n'));
    expect(afterLake).toBeGreaterThanOrEqual(beforeLake);
  }, 120_000);
});

describe('9. switched off', () => {
  it('with this round\'s rules off nothing new is written to the stage scratch', () => {
    const w = riverWorld(4, 'wild', OFF, { lures: true });
    const p = new Player(w);
    const lay = returnLayout(w)!;
    w.body.pos = { x: lay.coast + 4, y: -1.5, z: lay.homeMouth };
    p.for(30, () => p.toward(w.body.pos.x + 10, lay.homeMouth, ['forward']));
    const s = w.stage as Record<string, unknown>;
    expect(s.bearWarn).toBeUndefined();
    expect(s.luresSaid).toBeUndefined();
  });

  it('riverWaitView and the hold chip are null with no bear warning', () => {
    const w = riverWorld(5, 'fieldGuide');
    for (const b of w.live('bear')) b.alive = false;
    expect(riverWaitView(w)).toBeNull();
    expect(holdChipId(w)).toBeNull();
    expect(Object.keys(OFF).every((k) => w.p.get(k) !== undefined)).toBe(true);
    void RAPIDS_START;
  });
});
