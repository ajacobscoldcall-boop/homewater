/**
 * Polish after the ninth AI playtests (docs/aiplay/fixes-polish9.md; docs/aiplay/firsttimer9.md items 5-8 and bugs,
 * docs/aiplay/wildgamer9.md item 9 and death 1): lines that contradict, the egg, the lake, the smolt run and the
 * spawning grounds. Each block measures the fault the way the playtest met it, before and after where it is a number.
 * HW_PRINT=1 prints the numbers the write-up quotes.
 */
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import claimsFile from '../../src/data/claims.json';
import { CaptionQueue } from '../../src/app/captionQueue';
import { captionTier, lakeWaitLine } from '../../src/app/captionConfig';
import { LENS } from '../../src/render/cameraConfig';
import { createSculpin } from '../../src/render/sculpin';
import { forgetMergPass, fryBirdRead, FRY_ESCAPE, MERG_PASS, MERG_PASS_LABEL, mergPass, actionFor } from '../../src/render/threats';
import { charNear } from '../../src/render/youGlow';
import { YOU_GLOW } from '../../src/render/youGlowConfig';
import { alevinView } from '../../src/sim/stages/egg';
import { fryView } from '../../src/sim/stages/fry';
import { lakeState, lakeView } from '../../src/sim/stages/returnLake';
import { smoltView } from '../../src/sim/stages/smolt';
import { spawnState } from '../../src/sim/stages/spawn';
import { NO_INTENT } from '../../src/sim/types';
import { eggWayChipId } from '../../src/ui/eggWay';
import { EGG_WAY } from '../../src/ui/hudConfig';
import { lakeFatChip } from '../../src/ui/lakeFat';
import { fryCoolMark, passBearChip } from '../../src/ui/riverWay';
import { deathBody, DEATH_TITLES } from '../../src/ui/text';
import { ChipHold } from '../../src/ui/vitals';
import { breathe, intent, newWorld, params } from './helpers';
import { Player } from './player';
import { Guard } from './spawnGuard';

const CAPTIONS = captionsFile.captions as Record<string, string>;
const CLAIMS = (claimsFile as unknown as { captions: Record<string, unknown> }).captions;
const PRINT = !!process.env.HW_PRINT;
const SEC = 60;

// ---------------------------------------------------------------- 1. the egg's pocket: caption and chip agree

describe('1. the pocket: "The water here has stopped" never beside "in moving water"', () => {
  /** Frames of a first life's pocket in which the alevin lies inside the pocket and the chip (old or new rule) says moving water, or no chip at all while the caption is up. */
  function pocketFrames(seed: number) {
    const { w } = newWorld({ seed, firstLife: true });
    let oldWrong = 0;
    let newWrong = 0;
    let oldNone = 0;
    let newNone = 0;
    let frames = 0;
    for (let i = 0; i < 200 * SEC && w.status === 'playing' && w.stageId === 'egg'; i++) {
      w.step(NO_INTENT);
      const a = alevinView(w);
      if (!a || a.threat !== 'pocket' || (a.pocket.phase !== 'forming' && a.pocket.phase !== 'still')) continue;
      const inside = Math.hypot(w.body.pos.x - a.pocket.x, w.body.pos.z - a.pocket.z) < a.pocket.radius * EGG_WAY.pocketEdge;
      if (!inside) continue;
      frames++;
      // Before (round 4's rule): from 0.3 of the way still, by how still the water at the alevin already was.
      const old = a.pocket.level >= 0.3 ? (a.flowHere >= EGG_WAY.stillBelow ? 'egg.cue.stream' : 'egg.cue.pocketOut') : '';
      if (old === 'egg.cue.stream') oldWrong++;
      if (old === '') oldNone++;
      const now = eggWayChipId(w);
      if (now === 'egg.cue.stream') newWrong++;
      if (now === '') newNone++;
      if (a.pocket.phase === 'still' && i % 2) break;
    }
    return { oldWrong, newWrong, oldNone, newNone, frames };
  }

  it('lying still in the pocket as it forms, the chip says still water from the caption on, never "in moving water"', async () => {
    let oldWrong = 0;
    let newWrong = 0;
    let oldNone = 0;
    let newNone = 0;
    let frames = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const r = pocketFrames(seed);
      oldWrong += r.oldWrong;
      newWrong += r.newWrong;
      oldNone += r.oldNone;
      newNone += r.newNone;
      frames += r.frames;
      await breathe();
    }
    if (PRINT) console.log(`pocket, 12 first-life nests, ${frames} frames inside: "in moving water" ${oldWrong} -> ${newWrong}; no chip beside the caption ${oldNone} -> ${newNone}`);
    expect(frames).toBeGreaterThan(0);
    expect(oldWrong).toBeGreaterThan(0);
    expect(newWrong).toBe(0);
    expect(newNone).toBeLessThan(oldNone / 20);
  }, 120_000);
});

// ---------------------------------------------------------------- 2. the lake's wait: the chip says which half of "deep and still" is missing

describe('2. the lake wait: a chip confirms the rest, and the low-fat line is the lake\'s own', () => {
  type Rs = { falls: { passed: boolean } };
  function inLake(fat: number, d: 'wild' | 'fieldGuide' = 'fieldGuide') {
    const { w } = newWorld({ startStage: 4, seed: 7, difficulty: d });
    for (const b of w.live('bear')) b.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    for (const m of w.live('migrant')) m.alive = false;
    (w.stage as unknown as Rs).falls.passed = true;
    const L = lakeView(w)!.layout;
    w.body.pos = { x: L.start + 3, y: -2, z: (L.inletZ0 + L.inletZ1) / 2 };
    w.body.vel = { x: 0, y: 0, z: 0 };
    w.body.yaw = 0;
    w.progress.fat = fat;
    const p = new Player(w);
    p.until(() => !!lakeState(w)?.entered, 10, () => p.hold('forward'));
    // Out into the open lake past the trough, as the playtester waited.
    w.body.pos = { x: L.start + 40, y: w.arena.surfaceY - 3.5, z: 0 };
    w.body.vel = { x: 0, y: 0, z: 0 };
    return { w, p };
  }

  it('waiting 3.5 u down (the warm top layer), the chip says too shallow; deep and moving, keep still; then resting', () => {
    const { w, p } = inLake(0.25);
    p.letGo();
    p.for(0.5);
    expect(lakeFatChip(w)?.id).toBe('return.cue.lakeRest');
    expect(CAPTIONS['return.cue.lakeRest']).toMatch(/too shallow to rest/);
    // With plenty of fat it shows too (the guide says rest deep and still to every fish).
    w.progress.fat = 0.8;
    expect(lakeFatChip(w)?.id).toBe('return.cue.lakeDeeper');
    w.body.pos.y = w.arena.surfaceY - w.p.get('return.lake.restDepth') - 0.5;
    w.body.vel = { x: 1.5, y: 0, z: 0 };
    expect(lakeFatChip(w)?.id).toBe('return.cue.lakeStill');
    for (const id of ['return.cue.lakeDeeper', 'return.cue.lakeStill', 'return.cue.lakeOut', 'spawn.cue.passBear']) expect(CLAIMS[id], id).toBeTruthy();
  });

  it('following the chip from 3.5 u down, the colours come on far sooner and for less fat than holding still there as the playtester did', () => {
    const run = (follow: boolean) => {
      const { w, p } = inLake(0.25);
      const t0 = w.stageTime;
      const fat0 = w.progress.fat;
      p.until(() => (lakeView(w)?.ripe ?? 0) >= 1 || w.status !== 'playing', 120, () => {
        const id = lakeFatChip(w)?.id;
        if (!follow) p.letGo();
        else if (id === 'return.cue.lakeRest' || id === 'return.cue.lakeDeeper') p.hold('dive');
        else if (id === 'return.cue.lakeOut') p.hold('forward');
        else p.letGo();
      });
      return { secs: w.stageTime - t0, fat: fat0 - w.progress.fat };
    };
    const stayed = run(false);
    const followed = run(true);
    if (PRINT) console.log(`lake wait, Field guide, from 25% fat 3.5 u down: holding still there ${stayed.secs.toFixed(1)} s, ${(stayed.fat * 100).toFixed(1)}% fat; following the chip ${followed.secs.toFixed(1)} s, ${(followed.fat * 100).toFixed(1)}% fat`);
    expect(followed.secs).toBeLessThan(stayed.secs * 0.6);
    expect(followed.fat).toBeLessThan(stayed.fat);
  }, 60_000);

  it('the river\'s "swim on steadily" low-fat line becomes the lake\'s rest line while the colours come on', () => {
    const { w } = inLake(0.2);
    expect(lakeWaitLine('return.lowFat', w)).toBe('return.lake.restLowFat');
    expect(lakeWaitLine('return.bear', w)).toBe('return.bear');
    const { w: river } = newWorld({ startStage: 4, seed: 7 });
    expect(lakeWaitLine('return.lowFat', river)).toBe('return.lowFat');
  });
});

// ---------------------------------------------------------------- 3. the grounds' lines

describe('3. the grounds: thieves\' lines go when the eggs are covered, "Driven off." at once, the pass held by a bear says so', () => {
  it('a steady coverer always meets the char as the last of the gravel goes on; the queue drops its line when covered', async () => {
    let close = 0;
    let n = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const { w } = newWorld({ startStage: 5, seed });
      const g = new Guard(0.9, 'busy', seed);
      let charAt = -1;
      let coveredAt = -1;
      for (let i = 0; i < 120 * SEC && w.status === 'playing' && w.stageId === 'spawn' && coveredAt < 0; i++) {
        w.step(g.intent(w));
        for (const e of w.drainEvents()) if (e.key === 'spawn.charEggs') charAt = w.stageTime;
        if ((spawnState(w)?.burial ?? 0) >= 1) coveredAt = w.stageTime;
      }
      if (charAt >= 0 && coveredAt >= 0) {
        n++;
        if (coveredAt - charAt < 2) close++;
      }
      await breathe();
    }
    if (PRINT) console.log(`grounds: the char's line came within 2 s of the eggs being covered in ${close} of ${n} covered redds`);
    expect(close).toBeGreaterThan(0);
    // The screen takes it off the moment the eggs are covered (play.ts withdraws it with no least time).
    const q = new CaptionQueue();
    q.push({ vars: {}, id: 'spawn.charEggs', tier: captionTier('spawn.charEggs'), text: 'x', at: 0 }, 0);
    q.tick(0);
    expect(q.current?.id).toBe('spawn.charEggs');
    expect(q.withdraw('spawn.charEggs', 100, 0)).toBe(true);
    expect(q.current).toBeNull();
  }, 120_000);

  it('a charge that worked is said at once, not after the science line on screen', () => {
    expect(captionTier('spawn.chargeWorked')).toBe('warning');
    expect(captionTier('spawn.charDriven')).toBe('warning');
    const q = new CaptionQueue();
    q.push({ vars: {}, id: 'spawn.bigRun', tier: 'science', text: 'A big run…', at: 0 }, 0);
    q.tick(0);
    q.push({ vars: {}, id: 'spawn.chargeWorked', tier: captionTier('spawn.chargeWorked'), text: 'Driven off.', at: 500 }, 500);
    q.tick(500);
    expect(q.current?.id).toBe('spawn.chargeWorked');
  });

  it('the season pass held by a hunting bear is said by the rings', () => {
    const { w } = newWorld({ startStage: 5, seed: 3 });
    const g = new Guard(0.9, 'busy', 3);
    for (let i = 0; i < 120 * SEC && w.status === 'playing' && !((spawnState(w)?.burial ?? 0) >= 1); i++) w.step(g.intent(w));
    expect(spawnState(w)!.burial).toBeGreaterThanOrEqual(1);
    for (const b of w.live('bear')) b.alive = false;
    for (let i = 0; i < (w.p.get('spawn.seasonPass.after') + 1) * SEC && w.status === 'playing'; i++) w.step(g.intent(w));
    expect(passBearChip(w)).toBeNull();
    w.spawn('bear', { x: 20, y: 0, z: 8 }, { radius: 1, state: 'stalk', timer: 5 });
    expect(passBearChip(w)?.id).toBe('spawn.cue.passBear');
    expect(CAPTIONS['spawn.cue.passBear']).toMatch(/season pass waits/);
  }, 60_000);
});

// ---------------------------------------------------------------- 4. the smolt run's merganser: the way past stays put

describe('4. the merganser\'s "past it" mark stays where it was first shown', () => {
  function run(seed: number, hold: boolean) {
    MERG_PASS.hold = hold;
    const { w } = newWorld({ startStage: 2, seed, difficulty: 'wild' });
    forgetMergPass(w);
    let moves = 0;
    let shows = 0;
    let last: { x: number; z: number } | null = null;
    let burstFrom = -1;
    for (let i = 0; i < 160 * SEC && w.status === 'playing' && w.stageId === 'smolt'; i++) {
      for (const e of w.entities) if (e.alive && (e.kind === 'trout' || e.kind === 'birdShadow' || e.kind === 'seal' || e.kind === 'gull' || e.kind === 'smolt')) e.alive = false;
      const pass = mergPass(w);
      if (pass && pass.label === MERG_PASS_LABEL) {
        if (!last) shows++;
        else if (Math.hypot(pass.at.x - last.x, pass.at.z - last.z) > 1) moves++;
        last = { x: pass.at.x, z: pass.at.z };
        if (burstFrom < 0) burstFrom = w.time + 0.8;
      } else {
        last = null;
      }
      const b = w.body;
      // A screen reader 0.8 s late: steer for the mark (as last seen), burst for 1.5 s from then.
      const aim = last ?? { x: b.pos.x + 10, z: -b.pos.z * 0.5 };
      const dd = Math.atan2(aim.z - b.pos.z, aim.x - b.pos.x) - b.yaw;
      const turn = Math.max(-1, Math.min(1, Math.atan2(Math.sin(dd), Math.cos(dd)) * 3));
      const bursting = burstFrom >= 0 && w.time >= burstFrom && w.time < burstFrom + 1.5;
      if (!pass && burstFrom >= 0 && w.time > burstFrom + 3) burstFrom = -1;
      w.step(intent({ forward: 1, turn, burst: bursting }));
    }
    MERG_PASS.hold = true;
    return { moves, shows, taken: w.status === 'dead' && w.deathCause === 'merganser' };
  }

  it('a lone smolt on Wild bursting at it: the mark no longer jumps about, and it is taken no more often', async () => {
    let before = { moves: 0, shows: 0, taken: 0 };
    let after = { moves: 0, shows: 0, taken: 0 };
    for (let seed = 1; seed <= 16; seed++) {
      const b = run(seed, false);
      before = { moves: before.moves + b.moves, shows: before.shows + b.shows, taken: before.taken + +b.taken };
      await breathe();
      const a = run(seed, true);
      after = { moves: after.moves + a.moves, shows: after.shows + a.shows, taken: after.taken + +a.taken };
      await breathe();
    }
    if (PRINT) console.log(`merganser way-past mark, Wild, 16 lone smolts: jumps over 1 u ${before.moves} (in ${before.shows} showings) -> ${after.moves} (${after.shows}); taken ${before.taken} -> ${after.taken}`);
    expect(before.moves).toBeGreaterThan(0);
    expect(after.moves).toBe(0);
    expect(after.taken).toBeLessThanOrEqual(before.taken);
  }, 600_000);
});

// ---------------------------------------------------------------- 5. the smolt run: the school keeps up with a fish that swims on

describe('5. the school keeps up with a smolt holding W', () => {
  function school(seed: number, on: boolean, d: 'fieldGuide' | 'wild') {
    const { w } = newWorld({ startStage: 2, seed, difficulty: d, set: on ? {} : { 'smolt.schoolKeepUp': 0, 'smolt.schoolLead': 0 } });
    let near = 0;
    let front = 0;
    let n = 0;
    for (let i = 0; i < 40 * SEC && w.status === 'playing' && w.stageId === 'smolt'; i++) {
      for (const e of w.entities) if (e.alive && ['trout', 'birdShadow', 'seal', 'gull', 'merganser'].includes(e.kind)) e.alive = false;
      const b = w.body;
      const dd = Math.atan2(-b.pos.z * 0.15, 1) - b.yaw;
      w.step(intent({ forward: 1, turn: Math.max(-1, Math.min(1, dd * 3)) }));
      if (i % 30 === 0 && i > 5 * SEC) {
        // Within 6 u (the shield's count), and within 8 u and no more than 2 u behind the fish (in front of the chase
        // camera, which sits behind it: in the picture).
        const hx = Math.cos(b.yaw);
        const hz = Math.sin(b.yaw);
        for (const f of w.live('smolt')) {
          const dx = f.pos.x - b.pos.x;
          const dz = f.pos.z - b.pos.z;
          if (Math.hypot(dx, dz) < 6) near++;
          if (dx * hx + dz * hz > -2 && Math.hypot(dx, dz) < 8) front++;
        }
        n++;
      }
    }
    return { near: near / n, front: front / n };
  }

  it('holding W the whole run, more of the school stays within 6 u; riding the current is unchanged', async () => {
    for (const d of ['fieldGuide', 'wild'] as const) {
      const b = { near: 0, front: 0 };
      const a = { near: 0, front: 0 };
      for (let seed = 1; seed <= 6; seed++) {
        const x = school(seed, false, d);
        const y = school(seed, true, d);
        b.near += x.near / 6;
        b.front += x.front / 6;
        a.near += y.near / 6;
        a.front += y.front / 6;
        await breathe();
      }
      if (PRINT) console.log(`school, ${d}, holding W, 6 runs, of 40: within 6 u ${b.near.toFixed(1)} -> ${a.near.toFixed(1)}; in front of the camera within 8 u ${b.front.toFixed(1)} -> ${a.front.toFixed(1)}`);
      expect(a.near).toBeGreaterThan(b.near * 1.4);
      expect(a.front).toBeGreaterThan(b.front * 3);
    }
  }, 300_000);
});

// ---------------------------------------------------------------- 6. the estuary once ready

describe('6. the estuary: once ready for salt, fewer gulls and seals on the way out', () => {
  /**
   * The first-timer's way through (T226-294): into the estuary, ease off in the brackish water until the salt ring is
   * full, then swim on out to the sea; for a seal, hold still until it lunges, then burst ahead; for gulls, dive until
   * they strike, then back up. A screen reader, 0.8 s late.
   */
  function estuary(seed: number, calm: number) {
    const { w } = newWorld({ startStage: 2, seed, difficulty: 'fieldGuide', set: { 'estuary.readyCalm': calm } });
    const p = new Player(w);
    let readyAt = -1;
    let hunters = 0;
    let gullUntil = -1;
    let seen = 0;
    const late = 0.8;
    let sealFrom = -1;
    let gullFrom = -1;
    for (let i = 0; i < 300 * SEC && w.status === 'playing' && w.stageId === 'smolt'; i++) {
      const v = smoltView(w)!;
      for (const e of p.seen.slice(seen)) {
        if (e.type !== 'warning') continue;
        if (readyAt >= 0 && (e.key === 'seal' || e.key === 'bird')) hunters++;
        if (e.key === 'seal') sealFrom = w.time + late;
        if (e.key === 'bird') gullFrom = w.time + late;
      }
      seen = p.seen.length;
      if (readyAt < 0 && v.section === 'estuary' && v.ready >= v.readyDone) readyAt = w.stageTime;
      const b = w.body;
      const seal = w.live('seal')[0];
      const keys: Parameters<Player['hold']> = [];
      const steer = Math.atan2(-b.pos.z * 0.2, 1) - b.yaw;
      const turn = Math.atan2(Math.sin(steer), Math.cos(steer));
      if (Math.abs(turn) > 0.15) keys.push(turn > 0 ? 'right' : 'left');
      if (gullFrom >= 0 && w.time >= gullFrom) {
        gullUntil = w.time + 1.5;
        gullFrom = -1;
      }
      if (seal && sealFrom >= 0 && w.time >= sealFrom) {
        if (seal.state === 'lunge' || seal.state === 'strike') keys.push('forward', 'burst');
        else keys.push('easeOff');
      } else if (w.time < gullUntil) keys.push('forward', 'dive');
      else if (v.section === 'estuary' && v.ready < v.readyDone) {
        // Ease off in the brackish band: just above the halocline.
        const want = -(v.halocline - 0.5);
        keys.push('easeOff', ...(b.pos.y > want + 0.4 ? (['dive'] as const) : b.pos.y < want - 0.4 ? (['rise'] as const) : []));
      } else {
        keys.push('forward');
        const want = v.section === 'estuary' ? -(v.halocline - 0.5) : -2;
        if (b.pos.y > want + 0.5) keys.push('dive');
        else if (b.pos.y < want - 0.5) keys.push('rise');
      }
      if (!seal) sealFrom = -1;
      p.hold(...keys);
      p.step();
    }
    return { after: readyAt >= 0 && w.status !== 'dead' ? w.stageTime - readyAt : null, hunters: readyAt >= 0 ? hunters : null, dead: w.status === 'dead' };
  }

  it('waiting for the salt ring and then swimming out: fewer seal and gull warnings on the way, and no slower', async () => {
    let bs = 0;
    let as = 0;
    let bh = 0;
    let ah = 0;
    let bd = 0;
    let ad = 0;
    let n = 0;
    for (let seed = 1; seed <= 16; seed++) {
      const b = estuary(seed, 1);
      const a = estuary(seed, params().get('estuary.readyCalm'));
      bd += +b.dead;
      ad += +a.dead;
      await breathe();
      if (b.after === null || a.after === null) continue;
      n++;
      bs += b.after;
      as += a.after;
      bh += b.hunters!;
      ah += a.hunters!;
    }
    if (PRINT) console.log(`estuary, Field guide, literal player, ${n} runs, from ready to the sea: ${(bs / n).toFixed(1)} s, ${(bh / n).toFixed(2)} warnings -> ${(as / n).toFixed(1)} s, ${(ah / n).toFixed(2)} warnings; dead in 16 ${bd} -> ${ad}`);
    expect(n).toBeGreaterThan(6);
    expect(ah).toBeLessThan(bh * 0.75);
    expect(as).toBeLessThanOrEqual(bs * 1.05);
  }, 600_000);
});

// ---------------------------------------------------------------- 7. the lake's merganser: chip and mark change words together

describe('7. the lake\'s merganser: the chip and the bird\'s mark read the same, and hold together', () => {
  it('a fry diving through the bird\'s reach: no frame where the chip says dive and the mark says stay deep', () => {
    const { w } = newWorld({ startStage: 1, seed: 5 });
    // Into a lived summer, hunters cleared.
    for (let i = 0; i < 200 * SEC && fryView(w)?.phase !== 'summer'; i++) {
      for (const e of w.entities) if (e.alive && (e.kind === 'trout' || e.kind === 'merganser')) e.alive = false;
      w.step(NO_INTENT);
    }
    expect(fryView(w)?.phase).toBe('summer');
    for (const e of w.entities) if (e.alive && (e.kind === 'trout' || e.kind === 'merganser')) e.alive = false;
    const reach = w.p.get('fry.mergReach');
    w.body.pos = { x: fryView(w)!.weedEdge + 12, y: w.arena.surfaceY - reach + 0.6, z: 0 };
    const m = w.spawn('merganser', { x: w.body.pos.x, y: 0, z: 2 }, { radius: 0.6, state: 'warn', timer: 99 });
    const oldChip = new ChipHold(0.5);
    let oldDisagree = 0;
    let newDisagree = 0;
    let oldFlips = 0;
    let newFlips = 0;
    let lastOld = '';
    let lastNew = '';
    // Down through the reach and back up and down, rocking across it as a fry does that dives and lets go.
    for (let i = 0; i < 8 * SEC; i++) {
      const t = i / SEC;
      w.body.pos.y = w.arena.surfaceY - reach + 0.6 * Math.cos(t * 2.2) * (1 - t / 10);
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.time += 1 / SEC;
      m.timer = 99;
      // Before: the mark read afresh (raw), the chip held half a second.
      const raw = FRY_ESCAPE.readHold;
      FRY_ESCAPE.readHold = 0;
      const rawRead = fryBirdRead(w);
      FRY_ESCAPE.readHold = raw;
      const oldChipRead = oldChip.step({ id: rawRead, calm: false }, 1 / SEC)!.id;
      if ((oldChipRead === 'deep') !== (rawRead === 'deep')) oldDisagree++;
      if (rawRead !== lastOld) oldFlips++;
      lastOld = rawRead;
      // After: both from the one held reading.
      const held = fryBirdRead(w);
      const words = actionFor(w, m);
      if ((held === 'deep') !== (words === 'stay deep')) newDisagree++;
      if (held !== lastNew) newFlips++;
      lastNew = held;
    }
    if (PRINT) console.log(`lake merganser, a fry rocking across its reach for 8 s: frames chip and mark disagree ${oldDisagree} -> ${newDisagree}; mark word changes ${oldFlips} -> ${newFlips}`);
    expect(oldDisagree).toBeGreaterThan(0);
    expect(newDisagree).toBe(0);
    expect(newFlips).toBeLessThanOrEqual(oldFlips);
  }, 60_000);
});

// ---------------------------------------------------------------- 8. the lake's warm weeds: which way is out

describe('8. over the warm weed shelf, "out past them and deep" is marked', () => {
  it('a mark past the weed edge, below the warm layer, while the chip says so and no hunter is after the fry', () => {
    const { w } = newWorld({ startStage: 1, seed: 5 });
    for (let i = 0; i < 200 * SEC && !(fryView(w)?.phase === 'summer' && fryView(w)?.tod === 'day'); i++) {
      for (const e of w.entities) if (e.alive && (e.kind === 'trout' || e.kind === 'merganser')) e.alive = false;
      w.step(NO_INTENT);
    }
    for (const e of w.entities) if (e.alive && (e.kind === 'trout' || e.kind === 'merganser')) e.alive = false;
    const v = fryView(w)!;
    w.body.pos = { x: v.weedEdge - 3, y: w.arena.floor(v.weedEdge - 3, 0) + 1, z: 0 };
    const m = fryCoolMark(w, 30)!;
    expect(m).toBeTruthy();
    expect(m.at.x).toBeGreaterThan(v.weedEdge);
    expect(w.arena.surfaceY - m.at.y).toBeGreaterThan(w.p.get('fry.warmDepth'));
    expect(fryCoolMark(w, 1)).toBeNull();
    w.body.pos = { x: v.weedEdge + 6, y: w.arena.surfaceY - 6, z: 0 };
    expect(fryCoolMark(w, 30)).toBeNull();
  }, 60_000);
});

// ---------------------------------------------------------------- 9. bugs: the sculpin at the lens, the ring in a later lake, the death card

describe('9. the sculpin dithers between camera and alevin; the fry\'s ring with a char about; the death card says its cause once', () => {
  it('the sculpin carries the hunters\' lens fade, and the Renderer turns it on', () => {
    expect(LENS.kinds).toContain('sculpin');
    const root = createSculpin().root;
    let has = false;
    root.traverse((o) => {
      const mat = (o as unknown as { material?: { userData: { lensOn?: unknown } } }).material;
      if (mat?.userData.lensOn) has = true;
    });
    expect(has).toBe(true);
  });

  it('in the lake the "this is you" glow is steady while a Dolly Varden is near', () => {
    const { w } = newWorld({ startStage: 1, seed: 5 });
    for (const e of w.live('trout')) e.alive = false;
    expect(charNear(w)).toBe(false);
    const b = w.body.pos;
    w.spawn('trout', { x: b.x + 6, y: b.y, z: b.z }, { radius: 0.5, state: 'patrol' });
    expect(charNear(w)).toBe(true);
    expect(YOU_GLOW.steady.fry).toBeGreaterThan(0.2);
  });

  it('"Taken by an orca" over "Taken by an orca." is said once', () => {
    expect(deathBody(DEATH_TITLES.orca, CAPTIONS['death.orca']!)).toBe('');
    expect(deathBody(DEATH_TITLES.merganser, CAPTIONS['death.merganser']!)).toBe('These diving ducks chase smolts underwater.');
    expect(deathBody('Smothered', 'Fine silt filled the gaps.')).toBe('Fine silt filled the gaps.');
  });
});
