/**
 * Review 15 (docs/review15.md): the keyboard-and-voice and first-timer/Wild fix rounds of 13 Dec, where they meet.
 */
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import { directionCues, SPOKEN_MARKS, WAY_ON_LABELS } from '../../src/app/screens/play';
import { fallsView } from '../../src/sim/stages/falls';
import { returnLayout } from '../../src/sim/stages/return';
import { v3 } from '../../src/sim/vec';
import { FALLS_LABELS, FallsWay } from '../../src/ui/fallsWay';
import { guideSnapshot, guideSteps } from '../../src/ui/tutorial';
import { spokenWords } from '../../src/ui/text';
import { StuckWatch } from '../../src/ui/wayCues';
import { COAST_LABELS } from '../../src/ui/coastWay';
import { newWorld } from './helpers';
import { parseSpeechPrefs, Speaker, type SpeakerHooks, type SpeechEnv, type UtteranceLike } from '../../src/ui/speech';
import { SPEECH } from '../../src/ui/speechConfig';
import { narrationText } from '../../src/ui/text';

function fakeSpeech() {
  const log: { text: string; at: number; end?: 'end' | 'cut'; endAt?: number }[] = [];
  const queue: { u: UtteranceLike; entry: (typeof log)[number] }[] = [];
  let now = 0;
  let timers: { at: number; cb: () => void; id: number }[] = [];
  let nextId = 1;
  const env: SpeechEnv = {
    synth: {
      speak: (u) => {
        const entry = { text: u.text, at: now };
        log.push(entry);
        queue.push({ u, entry });
      },
      cancel: () => {
        for (const q of queue.splice(0)) {
          q.entry.end = 'cut';
          q.entry.endAt = now;
          q.u.onerror?.({ error: 'interrupted' });
        }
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
  const finish = () => {
    const q = queue.shift();
    if (q) {
      q.entry.end = 'end';
      q.entry.endAt = now;
      q.u.onend?.();
    }
    advance(SPEECH.gapMs);
  };
  return { s, log, texts: () => log.map((l) => l.text), advance, finish };
}


const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;

describe('1. read aloud: a warning waiting its turn is not pushed out by a line re-read after a lead-in', () => {
  it('"working you loose" waiting out protectMs is still heard when "turn left" leads in over "the flow is shifting"', () => {
    const { s, texts, advance, finish } = fakeSpeech();
    s.caption('egg.flow', {}, 'warning');
    advance(200);
    // A second warning within protectMs: it waits its turn.
    s.caption('egg.loosening', {}, 'warning');
    advance(100);
    // The turn cue leads in (the first warning is barely begun) and the first warning will be re-read from its start.
    s.say('dir.flow', 'turn left', 'guide', { rank: 1.2, leadInMs: SPEECH.direction.leadInMs });
    for (let i = 0; i < 4; i++) {
      advance(2000);
      finish();
    }
    // Before the fix the re-read took the waiting warning's place, and "working you loose" was never said.
    expect(texts()).toEqual([narrationText('egg.flow'), 'turn left', narrationText('egg.loosening'), narrationText('egg.flow')]);
  });
});

describe('2. the falls: "leap here" shows at once once the fish has set off from "run from here"', () => {
  it('the held "run from here" ring does not stay behind a fish that has set off up the pool', () => {
    const { w } = newWorld({ startStage: 4, seed: 7 });
    const f = fallsView(w)!;
    const lay = returnLayout(w)!;
    for (const b of w.live('bear')) b.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    const project = (x: number, y: number, z: number) => ({ x: 0.5 + (z - lay.homeMouth) * 0.01, y: 0.5 - y * 0.01, behind: x < w.body.pos.x - 1 });
    const way = new FallsWay();
    // Below the foot, at rest: "run from here".
    w.body.pos = { x: f.poolStart - 1.5, y: w.arena.surfaceY - 1, z: lay.homeMouth };
    w.body.vel = { x: 0, y: 0, z: 0 };
    w.body.yaw = 0;
    expect(way.mark(w, project)?.label).toBe(FALLS_LABELS.run);
    // A moment later (well inside the hold) it has reached the foot and set off upstream at a run, past it.
    w.time += 0.3;
    w.body.pos = { x: f.poolStart + 4, y: w.arena.surfaceY - 1, z: lay.homeMouth };
    w.body.vel = { x: 6, y: 0, z: 0 };
    expect(way.mark(w, project)?.label).toBe(FALLS_LABELS.leap);
    // The other way (leap back to run) still holds: drifting back below the foot at once keeps "leap here" a moment.
    w.time += 0.3;
    w.body.pos = { x: f.poolStart - 3, y: w.arena.surfaceY - 1, z: lay.homeMouth };
    w.body.vel = { x: 0, y: 0, z: 0 };
    expect(way.mark(w, project)?.label).toBe(FALLS_LABELS.leap);
    // Read aloud, the shown mark is said by name.
    expect(way.shown()?.label).toBe(FALLS_LABELS.leap);
    expect(SPOKEN_MARKS.falls[FALLS_LABELS.leap]).toBeTruthy();
  });

  it('the plunge pool\'s marks name the turn the stuck chip takes (WAY_ON_LABELS)', () => {
    for (const l of Object.values(FALLS_LABELS)) expect(WAY_ON_LABELS).toContain(l);
  });
});

describe('3. the stuck chip keeps its side while its mark sits nearly straight behind', () => {
  it('a heading wobbling about straight away from the upstream mark does not swap the chip\'s turn', () => {
    const { w } = newWorld({ startStage: 4, seed: 4 });
    const lay = returnLayout(w)!;
    for (const b of w.live('bear')) b.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    w.body.pos = { x: lay.coast + 25, y: -1, z: lay.homeMouth };
    const watch = new StuckWatch();
    const sides = new Set<number>();
    for (let i = 0; i < 600; i++) {
      // Pushing and getting nowhere (held, as against a snag), facing down the river: the upstream mark is behind.
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.thrust = 1;
      w.body.yaw = Math.PI + 0.12 * Math.sin(i / 7);
      watch.step(w, 1 / 60, true);
      if (watch.stuck && watch.point(w)) sides.add(watch.side);
    }
    expect(watch.stuck).toBe(true);
    expect(sides.size).toBe(1);
  });
});

describe('4. read aloud: the bear\'s and the falls\' marks are said, and steps don\'t name rings nobody hears', () => {
  it('an out-of-reach way goes ahead of other directions, by its own words', () => {
    const w = { body: { pos: { x: 0, y: 0, z: 0 } }, stageId: 'return', live: () => [] } as never;
    const project = () => ({ x: 0.1, y: 0.5, behind: false });
    const cues = directionCues(w, [], [], null, '', project, null, null, [{ key: 'escape:drift', what: SPOKEN_MARKS.drift, at: { x: 1, y: 0, z: 0 }, escape: true }]);
    expect(cues[0]).toMatchObject({ key: 'way:escape:drift', what: SPOKEN_MARKS.drift, rank: 0.6, where: 'left' });
    expect(narrationText('hud.cue.threat', { what: SPOKEN_MARKS.drift, where: narrationText('hud.cue.where.behind') ?? '' })).toBe('Let go of every key and drift back, out of reach behind you.');
  });

  it('the falls and lake steps, read aloud, name no ring or mark', () => {
    const steps = guideSteps('return', null);
    const falls = steps.find((s) => s.text.startsWith('Over the falls'))!;
    const home = steps.find((s) => s.text.startsWith('Ready: go home'))!;
    expect(spokenWords(falls.text)).not.toMatch(/run from here|leap here/);
    expect(spokenWords(home.text)).not.toMatch(/mark|light at the edge/);
  });
});

describe('5. spawning: the readout and the rim line say what is there', () => {
  it('"a male is beside the redd" only when the sim counts him as her mate', () => {
    const { w } = newWorld({ startStage: 5, seed: 16, sex: 'F' });
    const redd = w.spawn('redd', v3(20, -2.2, 0), { radius: 1.2, value: 0, state: 'dug' });
    const step = guideSteps('spawn', 'female').find((s) => s.text.startsWith('Wait over the finished redd'))!;
    const say = () => step.progress!(guideSnapshot(w), {});
    expect(say()).toMatch(/no male yet/);
    const m = w.spawn('guardMale', v3(redd.pos.x + 15, -1.6, redd.pos.z), { radius: 0.8, state: 'court', value: 1 });
    expect(guideSnapshot(w).spawn?.male).toBe('coming');
    expect(say()).not.toMatch(/beside/);
    m.pos = v3(redd.pos.x + 1, -1.6, redd.pos.z);
    expect(guideSnapshot(w).spawn?.male).toBe(true);
    expect(say()).toMatch(/male is beside/);
    w.spawn('guardMale', v3(redd.pos.x - 1, -1.6, redd.pos.z), { radius: 0.8, state: 'challenge', value: 1 });
    expect(say()).toMatch(/fight/);
  });

  it('the rim line names no ring (only the two marked sites have one, and none with the choice off)', () => {
    expect(CAPTIONS['spawn.needGravel.rim']).not.toMatch(/ring/);
  });
});

describe('6. where the nets-and-coast round meets the voice round', () => {
  it('the coast\'s marks name the turn the stuck chip takes', () => {
    expect(WAY_ON_LABELS).toContain(COAST_LABELS.home);
    expect(WAY_ON_LABELS).toContain(COAST_LABELS.back);
  });

  it('read aloud, the coast\'s "home river" mark is said as the home river, not the smell of home', () => {
    const w = { body: { pos: { x: 0, y: 0, z: 0 } }, stageId: 'return', live: () => [] } as never;
    const project = () => ({ x: 0.5, y: 0.5, behind: false });
    const cues = directionCues(w, [], [], null, '', project, { showPull: true, pull: { x: 5, y: 0, z: 0 }, what: SPOKEN_MARKS.homeRiver });
    expect(cues[0]).toMatchObject({ key: 'home', id: 'hud.cue.threat', what: 'The home river' });
    // The lake's or the fork's home pull is still the smell.
    expect(directionCues(w, [], [], null, '', project, { showPull: true, pull: { x: 5, y: 0, z: 0 } })[0]).toMatchObject({ id: 'return.cue.home' });
  });

  it('"Lost at the coast" read aloud does not say the way is marked', () => {
    expect(spokenWords(CAPTIONS['return.mouthsLost']!)).not.toMatch(/marked/);
  });
});
