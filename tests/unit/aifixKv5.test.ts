/**
 * Keyboard-and-voice playtest 5 (docs/aiplay/keyboard-voice5.md; fixes in docs/aiplay/fixes-keyboard-voice5.md):
 * the nest's turn cue says when to stop and names a side in every surge, warnings no longer cut each other to
 * fragments, the moment to burst against a hunter is said, guide steps are read in time and not when out of date,
 * marks are said where they are and "(marked)" is not read aloud, and a mark's words agree with its arrow and the chip.
 */
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import claimsFile from '../../src/data/claims.json';
import { DirectionVoice, type DirCue } from '../../src/app/directionVoice';
import { burstMoment, directionCues, SPOKEN_OPENINGS, WAY_ON_LABELS } from '../../src/app/screens/play';
import type { ActiveThreat } from '../../src/render/threats';
import { parseSpeechPrefs, Speaker, type SpeakerHooks, type SpeechEnv, type UtteranceLike } from '../../src/ui/speech';
import { SPEECH } from '../../src/ui/speechConfig';
import { facingSaid, guideSteps } from '../../src/ui/tutorial';
import { narrationText, spokenWords } from '../../src/ui/text';
import { FLOW_FACING, FlowCueWatch, MarkWords, placeOnScreen, type FlowRead } from '../../src/ui/vitals';
import type { ThreatMarker } from '../../src/ui/hudView';
import { RIVER_WAY_LABELS } from '../../src/ui/riverWay';
import type { World } from '../../src/sim/world';

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;
const CLAIMS = (claimsFile as { captions: Record<string, { tag: string }> }).captions;

/** A fake speechSynthesis that logs when each line starts and how it ends. */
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
  /** The line speaking ends now, and the gap before the next passes. */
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

describe('1. the nest: warnings are not cut to fragments, and the turn cue says when to stop', () => {
  it('a warning does not cut another warning heard for less than protectMs; it cuts in after that', () => {
    const { s, log, advance } = fakeSpeech();
    s.caption('egg.flow', {}, 'warning');
    advance(200);
    s.caption('egg.loosening', {}, 'warning');
    // Still the first line.
    expect(log.map((l) => l.text)).toEqual([narrationText('egg.flow')]);
    advance(SPEECH.protectMs);
    expect(log.map((l) => l.text)).toEqual([narrationText('egg.flow'), narrationText('egg.loosening')]);
    // The first was heard at least protectMs before it was cut (before this fix: 200 ms, a fragment).
    expect(log[0]!.end).toBe('cut');
    expect(log[0]!.endAt! - log[0]!.at).toBeGreaterThanOrEqual(SPEECH.protectMs);
  });

  it('a warning that arrives while a short warning finishes is read right after it, not lost', () => {
    const { s, texts, advance, finish } = fakeSpeech();
    s.caption('egg.flow', {}, 'warning');
    advance(300);
    s.caption('egg.loosening', {}, 'warning');
    advance(300);
    finish();
    expect(texts()).toEqual([narrationText('egg.flow'), narrationText('egg.loosening')]);
  });

  it('screen lines, "more" and a lead-in still cut at once', () => {
    const a = fakeSpeech();
    a.s.caption('egg.flow', {}, 'warning');
    a.advance(100);
    a.s.screen('death.washout', 'Washed out.');
    expect(a.texts()).toEqual([narrationText('egg.flow'), 'Washed out.']);
    const b = fakeSpeech();
    b.s.caption('egg.flow', {}, 'warning');
    b.advance(100);
    b.s.say('dir.flow', 'turn left', 'guide', { rank: 1.2, leadInMs: SPEECH.direction.leadInMs });
    expect(b.texts()).toEqual([narrationText('egg.flow'), 'turn left']);
  });

  it('a line cut barely begun by a lead-in waits in its own rank: a Field guide step goes before a re-read science line', () => {
    const { s, texts, advance, finish } = fakeSpeech();
    s.caption('egg.siltOver', { left: 3, total: 12 }, 'science');
    // The step appears and waits behind it.
    s.say('guide.step8', 'Now swim straight up: up and away, toward the surface.', 'guide', { rank: SPEECH.guide.stepRank });
    advance(100);
    // "turn left" leads in, cutting the science line barely begun.
    s.say('dir.flow', 'turn left', 'guide', { rank: 1.2, leadInMs: SPEECH.direction.leadInMs });
    finish();
    finish();
    // Then the science line again, from its start.
    expect(texts()).toEqual([narrationText('egg.siltOver', { left: 3, total: 12 }), 'turn left', 'Now swim straight up: up and away, toward the surface.', narrationText('egg.siltOver', { left: 3, total: 12 })]);
  });

  it('the turn cue is said again every few seconds while the alevin still faces away; "Facing upstream" once', () => {
    const v = new DirectionVoice();
    const turn: DirCue = { key: 'flow', id: 'egg.cue.right', where: null, rank: 1.2, repeatMs: SPEECH.direction.turnRepeatMs };
    expect(v.update([turn], 0).length).toBe(1);
    expect(v.update([turn], SPEECH.direction.turnRepeatMs - 100)).toEqual([]);
    expect(v.update([turn], SPEECH.direction.turnRepeatMs).length).toBe(1);
    const facing: DirCue = { key: 'flow', id: FLOW_FACING, where: null, rank: 1.2, once: true };
    expect(v.update([facing], 5000).map((d) => d.id)).toEqual([FLOW_FACING]);
    for (let t = 5100; t < 40000; t += 500) expect(v.update([facing], t)).toEqual([]);
    expect(narrationText(FLOW_FACING)).toMatch(/^Facing upstream/);
  });

  it('"turn right" and "Facing upstream" do not chatter: a change of group waits minGapMs; left to right is at once', () => {
    const v = new DirectionVoice();
    const turn = (id: string): DirCue => ({ key: 'flow', id, where: null, rank: 1.2, group: 'turn', minGapMs: 1500, repeatMs: 4000 });
    const facing: DirCue = { key: 'flow', id: FLOW_FACING, where: null, rank: 1.2, group: 'facing', minGapMs: 1500, once: true };
    expect(v.update([turn('egg.cue.right')], 0).length).toBe(1);
    // Facing a moment later: waits until 1.5 s after "turn right" was said.
    expect(v.update([facing], 600)).toEqual([]);
    expect(v.update([facing], 1500).map((d) => d.id)).toEqual([FLOW_FACING]);
    // Back to turning right within the gap: waits; a flip left to right does not.
    expect(v.update([turn('egg.cue.right')], 2000)).toEqual([]);
    expect(v.update([turn('egg.cue.right')], 3000).map((d) => d.id)).toEqual(['egg.cue.right']);
    expect(v.update([turn('egg.cue.left')], 3100).map((d) => d.id)).toEqual(['egg.cue.left']);
  });

  it('a turn cue is not said over a guide step already saying it', () => {
    const { s, texts } = fakeSpeech();
    s.say('guide.flood', 'Rising, cloudy water means a flood. Not facing upstream yet: turn right.', 'warning', { rank: 0 });
    expect(s.say('dir.flow', 'turn right', 'guide', { rank: 1.2, leadInMs: 700, skipIfSaying: 'turn right' })).toBe(false);
    expect(texts().length).toBe(1);
  });

  it('directionCues makes the facing cue once and the turn cue repeat', () => {
    const w = { body: { pos: { x: 0, y: 0, z: 0 } }, stageId: 'egg', live: () => [] } as unknown as World;
    const project = () => ({ x: 0.5, y: 0.5, behind: false });
    expect(directionCues(w, [], [], null, 'egg.cue.left', project)[0]).toMatchObject({ key: 'flow', repeatMs: SPEECH.direction.turnRepeatMs });
    expect(directionCues(w, [], [], null, FLOW_FACING, project)[0]).toMatchObject({ key: 'flow', once: true });
  });

  it('once the yolk is ready the cue gives way to "swim straight up", surge or not (AI first-timer 7: rising alone gets every alevin out; aifixFt7.test.ts)', () => {
    const cue = new FlowCueWatch();
    const read = (o: Partial<FlowRead>): FlowRead => ({ hatched: true, shifting: false, busy: false, ready: true, misalign: 2, tol: 0.5, err: 2, ...o });
    expect(cue.step(read({}), 1 / 60)).toBe('');
    expect(cue.step(read({ surge: true, shifting: true }), 1 / 60)).toBe('');
    // Before the yolk is ready a surge still names the side to turn.
    expect(cue.step(read({ ready: false, surge: true, shifting: true }), 1 / 60)).toBe('turn');
    expect(cue.id).toBe('egg.cue.right');
  });

  it('the flood step and the first flow step say the side when read aloud', () => {
    const snap = (aligned: boolean, side: -1 | 0 | 1) => ({ alevin: { hatched: true, aligned, turning: true, ready: false, side } }) as never;
    expect(facingSaid(snap(false, 1))).toBe(`Not facing upstream yet: ${narrationText('egg.cue.right')}.`);
    expect(facingSaid(snap(false, -1))).toMatch(/turn left\.$/);
    expect(facingSaid(snap(true, 0))).toMatch(/face upstream/);
    const steps = guideSteps('egg', null);
    const flood = steps.find((s) => s.text.startsWith('Rising, cloudy water'));
    const flow = steps.find((s) => s.text.startsWith('When the flow swings round'));
    expect(flood?.sayNow).toBe(facingSaid);
    expect(flow?.sayNow).toBe(facingSaid);
  });
});

describe('2. the moment to act against a hunter is said', () => {
  const w = (stageId: string) => ({ body: { pos: { x: 0, y: 0, z: 0 } }, stageId, live: () => [] }) as unknown as World;
  const seal = (o: Partial<ActiveThreat>): ActiveThreat => ({ id: 7, kind: 'seal', marker: { x: 5, y: 0, z: 0 }, at: { x: 5, y: 0, z: 0 }, label: 'seal · still, burst on lunge', hot: false, left: 1, ...o });

  it('a seal on the smolt run: "burst now" when its ring is nearly out or it lunges, and not before', () => {
    expect(burstMoment(w('smolt'), seal({ left: 0.8 }))).toBe(false);
    expect(burstMoment(w('smolt'), seal({ left: SPEECH.direction.nowShare }))).toBe(true);
    expect(burstMoment(w('smolt'), seal({ hot: true, left: undefined, label: 'seal · lunging: burst' }))).toBe(true);
    // A bird's dive is not a burst moment; nor is a fry's merganser.
    expect(burstMoment(w('smolt'), seal({ kind: 'birdShadow', hot: true }))).toBe(false);
    expect(burstMoment(w('fry'), seal({ kind: 'merganser', hot: true }))).toBe(false);
  });

  it('directionCues: the hunter\'s side first, then "Seal: burst now!" cutting in at once, said once', () => {
    const project = () => ({ x: 0.8, y: 0.5, behind: false });
    const cues = directionCues(w('smolt'), [seal({ hot: true, label: 'seal · lunging: burst' })], [], null, '', project);
    const now = cues.find((c) => c.id === 'hud.cue.burstNow');
    expect(now).toMatchObject({ what: 'Seal', once: true, now: true, rank: 0 });
    expect(narrationText('hud.cue.burstNow', { what: 'Seal' })).toBe('Seal: burst now!');
    const v = new DirectionVoice();
    expect(v.update(cues, 0).some((d) => d.id === 'hud.cue.burstNow' && d.now)).toBe(true);
    expect(v.update(cues, 1500).some((d) => d.id === 'hud.cue.burstNow')).toBe(false);
  });

  it('"burst now" cuts in on any line speaking, even a warning just begun', () => {
    const { s, texts, advance } = fakeSpeech();
    s.caption('smolt.seal.short', {}, 'warning');
    advance(100);
    s.say('dir.now', 'Seal: burst now!', 'guide', { rank: 0, now: true });
    expect(texts().at(-1)).toBe('Seal: burst now!');
  });

  it('a hunter the sim warns of again is said again after 8 s, not 20 (the second estuary seal)', () => {
    const { s, texts, advance, finish } = fakeSpeech();
    s.caption('smolt.seal.short', {}, 'warning');
    finish();
    advance(12000);
    s.caption('smolt.seal.short', {}, 'warning');
    expect(texts().filter((t) => t === narrationText('smolt.seal.short')).length).toBe(2);
    expect(SPEECH.repeatGapFor['smolt.seal']).toBeLessThanOrEqual(12000);
  });
});

describe('3. guide steps read in time, and not when out of date', () => {
  it('a step kept waiting past starveMs goes ahead of spoken directions (warnings still first)', () => {
    const { s, texts, advance, finish } = fakeSpeech();
    s.caption('estuary.gulls.short', {}, 'warning');
    s.say('guide.estuary', 'The estuary. Ease off in the brackish water.', 'guide', { rank: SPEECH.guide.stepRank });
    advance(SPEECH.starveMs + 100);
    // A hunter's side comes just before the line speaking ends.
    s.say('dir.bird', 'Bird to your left.', 'guide', { rank: 0.5 });
    finish();
    expect(texts()[1]).toBe('The estuary. Ease off in the brackish water.');
  });

  it('the estuary step is not read once the salt ring has filled', () => {
    const step = guideSteps('smolt', null).find((s) => s.text.startsWith('The estuary.'));
    expect(step?.sayWhile?.({ salt: { ready: 0.5, done: 1, over: 0 } } as never)).toBe(true);
    expect(step?.sayWhile?.({ salt: { ready: 1, done: 1, over: 0 } } as never)).toBe(false);
  });

  it('a caption waiting behind a step is not dropped when a warning cuts in: it follows, if still current', () => {
    const { s, texts, finish } = fakeSpeech();
    s.say('guide.silt', 'As silt clouds the water, head for the aqua stream.', 'warning', { rank: 0 });
    s.caption('egg.floodOver', { lost: 10, total: 12 }, 'science', () => true);
    s.caption('egg.silt', {}, 'warning', undefined, {});
    // (protected: the step was only just begun) the warning comes after protectMs; then the science line.
    finish();
    finish();
    expect(texts()).toContain(narrationText('egg.floodOver', { lost: 10, total: 12 }));
  });

  it('a guide or science line kept waiting is still read for a while after it left the screen', () => {
    expect(SPEECH.heldGraceMs).toBeGreaterThanOrEqual(10000);
  });
});

describe('4. lines read aloud never point at an unseen mark; the marks are said where they are', () => {
  it('no caption read aloud says "(marked)", "the way marked" or "the deep water mark"', () => {
    for (const id of Object.keys(CAPTIONS)) {
      const said = narrationText(id) ?? '';
      expect(said, id).not.toMatch(/\(marked\)|the way marked|deep water mark|HOME mark/);
    }
    for (const stage of ['egg', 'fry', 'smolt', 'ocean', 'return', 'spawn'] as const)
      for (const role of stage === 'spawn' ? (['female', 'largeMale', 'jack'] as const) : [null])
        for (const step of guideSteps(stage, role)) expect(spokenWords(step.text), step.text).not.toMatch(/\(marked\)|the way marked|deep water mark/);
    expect(narrationText('fry.merganser')).toMatch(/over the weeds, swim out to deep water first/);
  });

  it('the lake\'s deep water, outlet and weeds-to-stay marks get spoken directions; deep water before other directions', () => {
    const w = { body: { pos: { x: 0, y: 0, z: 0 } }, stageId: 'fry', live: () => [] } as unknown as World;
    const project = (x: number) => ({ x: x < 0 ? 0.1 : 0.9, y: 0.5, behind: false });
    const mk = (kind: string, x: number): ActiveThreat => ({ id: -4, kind, marker: { x, y: 0, z: 0 }, at: { x, y: 0, z: 0 }, label: kind, hot: false, opening: true });
    const cues = directionCues(w, [mk('deep', -5), mk('outlet', 5)], [], null, '', project);
    expect(cues.find((c) => c.what === 'Deep water')).toMatchObject({ where: 'left', rank: 0.6 });
    expect(cues.find((c) => c.what === 'The outlet')).toMatchObject({ where: 'right', rank: 1.5 });
    expect(Object.keys(SPOKEN_OPENINGS)).toEqual(expect.arrayContaining(['deep', 'outlet', 'stay']));
  });

  it('marks given by the HUD (moving water, the stone) are said where they are', () => {
    const w = { body: { pos: { x: 0, y: 0, z: 0 } }, stageId: 'egg', live: () => [] } as unknown as World;
    const project = () => ({ x: 0.1, y: 0.5, behind: false });
    const cues = directionCues(w, [], [], null, '', project, null, null, [{ key: 'silt', what: 'Moving water', at: { x: 1, y: 0, z: 0 }, escape: true }]);
    expect(cues).toContainEqual(expect.objectContaining({ key: 'way:silt', what: 'Moving water', where: 'left', rank: 0.6 }));
  });

  it('the estuary\'s way on is said as the open sea', () => {
    const w = { body: { pos: { x: 0, y: 0, z: 0 } }, stageId: 'smolt', live: () => [] } as unknown as World;
    const project = () => ({ x: 0.5, y: 0.5, behind: true });
    const cues = directionCues(w, [], [], null, '', project, null, { x: 3, y: 0, z: 0, what: 'The open sea' });
    expect(narrationText('hud.cue.threat', { what: cues[0]!.what!, where: narrationText('hud.cue.where.behind')! })).toBe('The open sea behind you.');
  });

  it('new spoken words are tagged as game aids and not recorded', () => {
    for (const id of [FLOW_FACING, 'hud.cue.burstNow']) {
      expect(CLAIMS[id]?.tag, id).toBe('device');
      expect(id.split('.')[1], id).toBe('cue');
    }
  });
});

describe('5. a mark\'s words agree with its arrow, hold their side, and the bank chip agrees with the mark', () => {
  it('a thing nearly straight behind keeps its turn words and the arrow is drawn on that side', () => {
    const words = new MarkWords();
    const at = (sx: number): ThreatMarker => ({ ...placeOnScreen({ x: sx, y: 0.5, behind: true }), label: 'food · behind', hot: false, kind: 'food' });
    const first = words.apply([at(0.45)])[0]!;
    const right = /turn right/.test(first.label);
    for (const sx of [0.52, 0.47, 0.56, 0.44, 0.58]) {
      const m = words.apply([at(sx)])[0]!;
      expect(/turn right/.test(m.label), m.label).toBe(right);
      // The arrow points the way the words say.
      expect(Math.cos(m.angle) > 0, `${m.label} at ${m.angle}`).toBe(right);
    }
  });

  it('"behind" holds a moment before it changes', () => {
    const words = new MarkWords();
    const back: ThreatMarker = { ...placeOnScreen({ x: 0.5, y: 0.5, behind: true }), label: 'weeds · behind', hot: false, opening: true };
    words.apply([{ ...back }]);
    const side: ThreatMarker = { ...placeOnScreen({ x: -0.3, y: 0.5, behind: false }), label: 'weeds', hot: false, opening: true };
    // A few frames in front: still read as behind.
    for (let i = 0; i < 5; i++) expect(words.apply([{ ...side }])[0]!.label).toMatch(/behind/);
    let label = '';
    for (let i = 0; i < 40; i++) label = words.apply([{ ...side }])[0]!.label;
    expect(label).not.toMatch(/behind/);
  });

  it('turnFor gives the way-on mark\'s turn for the bank chip to take', () => {
    const words = new MarkWords();
    const sea: ThreatMarker = { ...placeOnScreen({ x: -0.4, y: 0.5, behind: false }), label: RIVER_WAY_LABELS.sea, hot: false, opening: true };
    const m = words.apply([sea])[0]!;
    expect(m.label).toMatch(/turn left/);
    expect(words.turnFor(WAY_ON_LABELS)).toBe(-1);
    words.apply([]);
    expect(words.turnFor(WAY_ON_LABELS)).toBe(null);
  });
});

describe('5b. the lake\'s weeds mark in a chase (AI Wild playtest 5, T209-216)', () => {
  it('a weeds mark behind the fry keeps one side and one arrow while the fry wiggles up to about 35 degrees either way', () => {
    const words = new MarkWords();
    const at = (sx: number): ThreatMarker => ({ ...placeOnScreen({ x: sx, y: 0.6, behind: true }), label: 'weeds · behind', hot: false, opening: true, dy: -1 });
    const sides = [0.5, 0.75, 0.28, 0.8, 0.22, 0.7, 0.3].map((sx) => {
      const m = words.apply([at(sx)])[0]!;
      const right = /turn right/.test(m.label);
      expect(Math.cos(m.angle) > 0, m.label).toBe(right);
      return right;
    });
    expect(new Set(sides).size).toBe(1);
  });

  it('"dive" and "rise" do not come and go as the depth wavers about the threshold', () => {
    const words = new MarkWords();
    const at = (dy: number): ThreatMarker => ({ ...placeOnScreen({ x: 1.4, y: 0.5, behind: false }), label: 'weeds', hot: false, opening: true, dy });
    const said = [-2.1, -1.8, -2.2, -1.5, -1.9].map((dy) => /dive/.test(words.apply([at(dy)])[0]!.label));
    expect(said).toEqual([true, true, true, true, true]);
    expect(/dive/.test(words.apply([at(-0.8)])[0]!.label)).toBe(false);
  });
});
