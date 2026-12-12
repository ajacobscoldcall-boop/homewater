/**
 * The new moments' sounds (12 Dec): when each cue fires (src/audio/moments.ts), once per appearance and within its
 * rate limits, and that the triggers read the real sim through its views (the split's side channel, the nets).
 */
import { describe, expect, it } from 'vitest';
import { AUDIO, type AmbienceProfile, type Cue } from '../../src/audio/config';
import { ambienceFor, cueForEvent } from '../../src/audio/mood';
import { AppearWatch, ClockTicks, CueGate, cueForCaption, cueForMark, GapWatch, markKeys, SwingWatch } from '../../src/audio/moments';
import { emptyScene, readScene } from '../../src/audio/scene';
import { WARN_CLOCK_FULL } from '../../src/render/threats';
import { smoltView } from '../../src/sim/stages/smolt';
import { alevinView } from '../../src/sim/stages/egg';
import captionsFile from '../../src/data/captions.json';
import { intent, newWorld } from './helpers';
import { Player } from './player';

const DT = 1 / 60;

describe('captions and warnings that bring a cue', () => {
  it('maps each new moment caption to its own cue, and nothing else', () => {
    const want: Record<string, Cue> = {
      'smolt.split': 'splitAhead',
      'smolt.mainChannel': 'channelMain',
      'smolt.sideChannel': 'channelSide',
      'return.netsAhead': 'netsAhead',
      'return.netGlance': 'netBrush',
      'spawn.seasonPass': 'passOffer',
      'spawn.seasonPassed': 'passTaken',
    };
    const captions = (captionsFile as { captions: Record<string, string> }).captions;
    for (const [key, cue] of Object.entries(want)) {
      // The caption is real (a renamed id would leave its cue silent).
      expect(captions[key], key).toBeTruthy();
      expect(cueForCaption(key)).toBe(cue);
      expect(cueForEvent({ type: 'caption', key })).toBe(cue);
    }
    // Every other caption stays silent, as before.
    for (const key of Object.keys(captions)) if (!(key in want)) expect(cueForCaption(key), key).toBeNull();
    // Each moment has its own figure.
    expect(new Set(Object.values(want)).size).toBe(Object.keys(want).length);
  });

  it("the Field guide's free touch of the mesh (the sim's `net` warning) is a tangle and release, not the stranger's sting", () => {
    expect(cueForEvent({ type: 'warning', key: 'net' })).toBe('netFree');
  });

  it('the cue gate lets a cue through once per its least gap', () => {
    const gate = new CueGate();
    const gap = AUDIO.moments.minGap.splitAhead as number;
    expect(gate.allow('splitAhead', 10)).toBe(true);
    expect(gate.allow('splitAhead', 10 + gap * 0.5)).toBe(false);
    // Another cue is not held up.
    expect(gate.allow('channelSide', 10.1)).toBe(true);
    expect(gate.allow('splitAhead', 10 + gap + 0.01)).toBe(true);
    // Cues with no gap of their own always pass (the warnings).
    expect(gate.allow('warnSeal', 1)).toBe(true);
    expect(gate.allow('warnSeal', 1)).toBe(true);
  });
});

describe("a hunter's warning clock", () => {
  /** Count a warning down from `from` seconds to the strike, one frame at a time; the frames' ticks by time left. */
  function countDown(clock: ClockTicks, from: number, others: { id: number; left?: number }[] = []): { tick: number; remaining: number }[] {
    const out: { tick: number; remaining: number }[] = [];
    for (let r = from; r > 0; r -= DT) {
      const tick = clock.step([{ id: 1, left: Math.min(1, r / WARN_CLOCK_FULL) }, ...others]);
      if (tick >= 0) out.push({ tick, remaining: r });
    }
    clock.step([]);
    return out;
  }

  it('ticks three times in the last second, rising, once each', () => {
    const got = countDown(new ClockTicks(), 4);
    expect(got.map((t) => t.tick)).toEqual([0, 1, 2]);
    const at = AUDIO.cue.clockTick.at;
    got.forEach((t, i) => expect(t.remaining).toBeCloseTo(at[i] as number, 1));
    // Nothing before the last second: no constant noise through a long warning.
    expect(got[0]!.remaining).toBeLessThanOrEqual(1);
  });

  it('ticks only for the hunter whose strike comes soonest', () => {
    const clock = new ClockTicks();
    // A second hunter with a full clock all the while, and a threat with no clock (a bear, a lure).
    const got = countDown(clock, 3, [{ id: 2, left: 1 }, { id: 3 }]);
    expect(got.map((t) => t.tick)).toEqual([0, 1, 2]);
    // A threat with no clock never ticks.
    expect(new ClockTicks().step([{ id: 9 }])).toBe(-1);
  });

  it('a new warning from the same animal ticks again; a frame that skips two marks ticks once', () => {
    const clock = new ClockTicks();
    expect(countDown(clock, 2).length).toBe(3);
    // The same id warns again (its clock wound back up).
    expect(countDown(clock, 2).length).toBe(3);
    const fresh = new ClockTicks();
    expect(fresh.step([{ id: 4, left: 1 }])).toBe(-1);
    // From 1 s left straight to 0.25 s: one tick, the last.
    expect(fresh.step([{ id: 4, left: 1 / WARN_CLOCK_FULL }])).toBe(-1);
    expect(fresh.step([{ id: 4, left: 0.25 / WARN_CLOCK_FULL }])).toBe(2);
    expect(fresh.step([{ id: 4, left: 0.1 / WARN_CLOCK_FULL }])).toBe(-1);
  });
});

describe('marks appearing', () => {
  const deep = { kind: 'deep', label: 'deep water' };
  const weeds = { kind: 'weeds', label: 'weeds' };
  const sites = [
    { kind: 'site', label: 'best gravel · busy' },
    { kind: 'site', label: 'fine gravel · quiet' },
  ];
  const seaFood = [
    { kind: 'food', label: 'thick food' },
    { kind: 'food', label: 'thin food' },
  ];

  it('names the ways out, the sea food (one for the pair) and the redd sites (one for the pair)', () => {
    expect(markKeys([deep, weeds, ...sites, { kind: 'seal', label: 'seal' }], seaFood)).toEqual(['deep', 'weeds', 'sites', 'seaFood']);
    // The fry's guide pointer ("food") and a hunter passing are not new appearances to sound.
    expect(markKeys([], [{ kind: 'food', label: 'food' }, { kind: 'sighting', label: 'seal passing' }])).toEqual([]);
    expect(cueForMark('deep')).toBe('wayOut');
    expect(cueForMark('weeds')).toBe('wayOut');
    expect(cueForMark('seaFood')).toBe('foodMark');
    expect(cueForMark('sites')).toBe('sitesMark');
  });

  it('sounds once per appearance, not while it stays, and not for a blink shorter than the re-arm', () => {
    const watch = new AppearWatch();
    const fired: string[] = [];
    let t = 0;
    const run = (seconds: number, keys: string[]) => {
      for (let i = 0; i < seconds / DT; i++, t += DT) fired.push(...watch.step(t, keys));
    };
    run(3, ['deep']);
    expect(fired).toEqual(['deep']);
    run(AUDIO.moments.rearm * 0.5, []); // the mark blinks off for a moment
    run(2, ['deep']);
    expect(fired).toEqual(['deep']);
    run(AUDIO.moments.rearm + 0.5, []); // gone, then a new merganser's way out
    run(1, ['deep', 'sites']);
    expect(fired).toEqual(['deep', 'deep', 'sites']);
    // A new fish's clock starts again from an earlier time: a fresh start.
    expect(watch.step(0.5, ['sites'])).toEqual(['sites']);
  });
});

describe('through a gap in a net line', () => {
  it('fires once as the fish crosses a line going upstream, never downstream, on a jump or through the mesh', () => {
    const gaps = new GapWatch();
    const lines = [10, 30];
    let fired = 0;
    for (let x = 5; x < 35; x += 0.05) if (gaps.step('a', x, lines)) fired++;
    expect(fired).toBe(2);
    // Back downstream across both: nothing.
    for (let x = 35; x > 5; x -= 0.05) expect(gaps.step('a', x, lines)).toBe(false);
    // A resume past a line (a sibling at a checkpoint) is not a swim through it.
    expect(gaps.step('a', 40, lines)).toBe(false);
    // A new fish starts afresh.
    expect(gaps.step('b', 9.9, lines)).toBe(false);
    // Squeezed through the mesh (a graze just now): not a gap.
    expect(gaps.step('b', 10.1, lines, true)).toBe(false);
  });

  it('a fish in the real return swimming through a gap is heard; one turned back by the mesh is not', () => {
    for (const seed of [3, 11, 21]) {
      const { w } = newWorld({ startStage: 4, seed });
      const x0 = Math.min(...w.live('netLine').map((n) => n.pos.x));
      const gap = w.live('netGap').find((g) => Math.abs(g.pos.x - x0) < 0.5)!;
      w.body.yaw = 0;
      w.body.pos = { x: x0 - 3, y: -3, z: gap.pos.z };
      w.body.vel = { x: 0, y: 0, z: 0 };
      (w.stage as { prevX: number }).prevX = w.body.pos.x;
      const sc = emptyScene();
      const watch = new GapWatch();
      let heard = 0;
      const player = new Player(w);
      player.for(2.5, (pp) => {
        pp.hold('forward');
        pp.w.body.pos.z = gap.pos.z; // straight down the middle of the gap
        readScene(pp.w, sc);
        if (watch.step(sc.key, sc.fishX, sc.nets)) heard++;
      });
      expect(w.body.pos.x, `seed ${seed}`).toBeGreaterThan(x0);
      expect(heard, `seed ${seed}`).toBe(1);

      // Into the mesh, square on, away from every gap (Field guide: the free touch sets it back on its own side).
      const { w: w2 } = newWorld({ startStage: 4, seed });
      w2.progress.adultSize = 1;
      let z = -36;
      while (w2.live('netGap').some((g) => Math.abs(g.pos.x - x0) < 0.5 && Math.abs(g.pos.z - z) < g.radius + 1)) z += 0.5;
      w2.body.yaw = 0;
      w2.body.pos = { x: x0 - 3, y: -3, z };
      w2.body.vel = { x: 0, y: 0, z: 0 };
      (w2.stage as { prevX: number }).prevX = w2.body.pos.x;
      const sc2 = emptyScene();
      const watch2 = new GapWatch();
      let heard2 = 0;
      const cues: Cue[] = [];
      const p2 = new Player(w2);
      p2.for(2, (pp) => {
        pp.hold('forward');
        readScene(pp.w, sc2);
        if (watch2.step(sc2.key, sc2.fishX, sc2.nets)) heard2++;
      });
      for (const e of p2.seen) {
        const c = cueForEvent(e);
        if (c) cues.push(c);
      }
      expect(heard2, `seed ${seed}`).toBe(0);
      if (p2.saw('return.netGrace')) expect(cues).toContain('netFree');
    }
  });
});

describe('the flood swinging', () => {
  /** A flood like the sim's: the flow eases toward a new side every `period` s (time constant 0.25 s). */
  function flood(watch: SwingWatch, seconds: number, period: number, swing: number, yaw: number): { side: number; t: number }[] {
    const out: { side: number; t: number }[] = [];
    let angle = 0;
    let target = 0;
    let side = 1;
    let next = period;
    for (let t = 0; t < seconds; t += DT) {
      if (t >= next) {
        side = -side;
        target = side * swing;
        next += period;
      }
      angle += (target - angle) * Math.min(1, DT / 0.25);
      const upstream = angle + Math.PI;
      const r = watch.step(t, true, angle, Math.atan2(Math.sin(upstream - yaw), Math.cos(upstream - yaw)));
      if (r !== null) out.push({ side: r, t });
    }
    return out;
  }

  it('sounds once per swing, with the side to turn to, and not as the flood begins', () => {
    const got = flood(new SwingWatch(), 10, 2, 0.8, Math.PI + 0.3);
    // Swings at 2, 4, 6, 8 s.
    expect(got.length).toBe(4);
    got.forEach((g, i) => expect(g.t).toBeGreaterThan(2 * (i + 1) - 0.01));
    expect(got.every((g) => g.side === 1 || g.side === -1)).toBe(true);
    // The side follows where upstream now lies against the heading: alternate swings, alternate sides here.
    expect(got.map((g) => g.side)).toEqual([got[0]!.side, -got[0]!.side, got[0]!.side, -got[0]!.side]);
    // Not flooding: nothing.
    const quiet = new SwingWatch();
    for (let t = 0; t < 5; t += DT) expect(quiet.step(t, false, Math.sin(t * 3), 1)).toBeNull();
  });

  it("the real egg stage's flood is heard swing by swing (read through alevinView)", () => {
    let floods = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const { w } = newWorld({ seed });
      const watch = new SwingWatch();
      const sc = emptyScene();
      let fires = 0;
      let seconds = 0;
      for (let i = 0; i < 60 * 200 && w.status === 'playing' && alevinView(w)?.flood !== 'over'; i++) {
        w.step(intent());
        readScene(w, sc);
        if (sc.flow?.flooding) seconds += DT;
        if (watch.step(w.time, !!sc.flow?.flooding, sc.flow?.angle ?? 0, sc.flow?.err ?? 0) !== null) fires++;
      }
      if (alevinView(w)?.flood !== 'over') continue;
      floods++;
      expect(fires, `seed ${seed}`).toBeGreaterThanOrEqual(1);
      // Once per swing at most: never more than one a second (the swings come every 1-3 s).
      expect(fires, `seed ${seed}`).toBeLessThanOrEqual(Math.ceil(seconds));
    }
    expect(floods).toBeGreaterThan(0);
  });

  it('a jump of the flow as the flood starts is not a swing', () => {
    const watch = new SwingWatch();
    expect(watch.step(0, true, 0, 0)).toBeNull();
    // The flood sets its angle in one step at its start (egg.ts): within floodSettle, no cue.
    expect(watch.step(DT, true, 1.5, 0.5)).toBeNull();
  });
});

describe('the smolt run’s side channel', () => {
  it('reads as quieter and closer: the rush drops and drips fall from the roots', () => {
    const { w } = newWorld({ startStage: 2, seed: 5 });
    const ch = smoltView(w)!.channel;
    expect(ch).not.toBeNull();
    const x = (ch!.x0 + ch!.x1) / 2;
    w.body.pos = { x, y: -1, z: ch!.sideZ(x) };
    const sc = readScene(w, emptyScene());
    expect(sc.place.roots).toBe(true);
    w.body.pos = { x, y: -1, z: 0 };
    expect(readScene(w, emptyScene()).place.roots).toBeFalsy();
    const river = ambienceFor({ stage: 'smolt' }, {} as AmbienceProfile);
    const side = ambienceFor({ stage: 'smolt', roots: true }, {} as AmbienceProfile);
    expect(side.washLevel).toBeLessThan(river.washLevel * 0.6);
    expect(side.washCutoff).toBeLessThan(river.washCutoff);
    expect(side.trickleRate).toBeGreaterThan(river.trickleRate);
    expect(side.plopRate).toBeGreaterThan(river.plopRate);
  });
});
