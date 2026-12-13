/**
 * Keyboard-and-voice playtest fixes (docs/aiplay/fixes-keyboard-voice.md): the Field guide read aloud, spoken
 * directions, screens read in full, lines in order, every bear warning said, and the egg thieves' journal entry.
 */
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import claimsFile from '../../src/data/claims.json';
import journalFile from '../../src/data/journal.json';
import { CaptionQueue, type CaptionItem } from '../../src/app/captionQueue';
import { addedWarningLines, captionTier, LEADS, REDUNDANT } from '../../src/app/captionConfig';
import { DirectionVoice, whereId, whereOnScreen, type DirCue } from '../../src/app/directionVoice';
import { GuideVoice } from '../../src/app/guideVoice';
import { parseSpeechPrefs, Speaker, type SpeakerHooks, type SpeechEnv, type UtteranceLike } from '../../src/ui/speech';
import { SPEECH } from '../../src/ui/speechConfig';
import { guideSteps } from '../../src/ui/tutorial';
import { narrationText, objectiveSaid, spokenWords } from '../../src/ui/text';
import { firstYearPlan, fullPlan } from '../../src/sim/stages/oceanRoute';
import { oceanMapLayout } from '../../src/ui/oceanMap';
import { STAGE_IDS } from '../../src/sim/types';

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;
const CLAIMS = (claimsFile as { captions: Record<string, { tag: string }> }).captions;

/** A fake speechSynthesis: lines end when the test says so. */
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
  const finish = () => queue.shift()?.onend?.();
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
  /** The line speaking ends, and the gap before the next passes. */
  const next = () => {
    finish();
    advance(SPEECH.gapMs);
  };
  return { s, spoken, texts: () => spoken.map((u) => u.text), next, advance };
}

describe('the Field guide read aloud (ranked 1)', () => {
  it('every step can be read: its words with no key names', () => {
    for (const stage of STAGE_IDS)
      for (const role of stage === 'spawn' ? (['female', 'largeMale', 'jack'] as const) : [null])
        for (const step of guideSteps(stage, role)) {
          const said = spokenWords(step.text);
          expect(said, step.text).not.toMatch(/[{}]/);
          expect(said.length).toBeGreaterThan(10);
        }
  });

  it('the steps a warning brings (pocket, sculpin, flood, silt) cut in; the others wait their turn', () => {
    const urgent = guideSteps('egg', null).filter((s) => s.urgent).map((s) => s.covers?.[0]);
    // And the swim up, the call to act once the yolk is spent (keyboard-and-voice playtest 5: read 5 s late, or never).
    expect(urgent).toEqual(['egg.pocket', 'egg.sculpin', 'egg.floodComing', 'egg.siltComing', 'egg.ready']);
    for (const s of guideSteps('egg', null).filter((x) => x.urgent && x.covers?.[0] !== 'egg.ready')) expect(s.when, 'appears with its warning').toBeTruthy();
  });

  it('a covered warning is heard once: through the step that appeared with it, else on its own', () => {
    const v = new GuideVoice({ coveredByStepMs: 4000, coverWaitMs: 400 });
    // The sculpin's warning comes, then its step appears a frame later: the step is read and carries the warning.
    v.covered({ id: 'egg.sculpin', vars: {}, tier: 'warning', at: 1000 }, true);
    expect(v.step('f:egg::4', ['egg.sculpin', 'egg.sculpinNear'], 1016)).toBe(true);
    expect(v.due(2000)).toEqual([]);
    // "It is probing right beside you" 3 s later: the step (read 3 s ago) said it.
    v.covered({ id: 'egg.sculpinNear', vars: {}, tier: 'warning', at: 4000 }, true);
    expect(v.due(5000)).toEqual([]);
    // The lake-days step was read long ago; a merganser's warning it covers is read on its own.
    expect(v.step('f:fry::6', ['fry.day', 'fry.merganser'], 10000)).toBe(true);
    v.covered({ id: 'fry.merganser', vars: {}, tier: 'warning', at: 60000 }, true);
    expect(v.due(60100)).toEqual([]); // waits a moment for a step about to appear
    expect(v.due(60500).map((l) => l.id)).toEqual(['fry.merganser']);
    // A caption only a later step covers is left to that step.
    v.covered({ id: 'fry.winterHint', vars: {}, tier: 'guide', at: 61000 }, false);
    expect(v.due(70000)).toEqual([]);
  });

  it('a step whose warning was just read as a caption is not read again (no double reading)', () => {
    const v = new GuideVoice({ coveredByStepMs: 4000, coverWaitMs: 400 });
    v.voicedCaption('egg.floodComing', 5000);
    expect(v.step('f:egg::5', ['egg.floodComing', 'egg.flood'], 5200)).toBe(false);
    // The same step is read only once.
    expect(v.step('f:egg::5', ['egg.floodComing', 'egg.flood'], 20000)).toBe(false);
    // A sibling's step (another fish) is read again.
    expect(v.step('g:egg::5', ['egg.floodComing', 'egg.flood'], 30000)).toBe(true);
  });

  it('a step waiting to be read is not pushed out by a science line, and a hunter direction waits too', () => {
    const { s, texts, next } = fakeSpeech();
    s.caption('egg.intro.short', {}, 'science');
    s.say('guide.step1', 'Wait for the egg to hatch.', 'guide');
    s.say('dir.threat', 'Sculpin to your left.', 'guide', { rank: 0.5 });
    s.caption('egg.hatch.short', {}, 'science');
    next();
    next();
    next();
    expect(texts()).toEqual([CAPTIONS['egg.intro.short'], 'Sculpin to your left.', 'Wait for the egg to hatch.', CAPTIONS['egg.hatch.short']]);
  });
});

describe('spoken directions (ranked 2)', () => {
  it('says the side the marker is on, from the projection the markers use', () => {
    expect(whereOnScreen({ x: 0.5, y: 0.5, behind: false })).toBe('ahead');
    expect(whereOnScreen({ x: 0.1, y: 0.5, behind: false })).toBe('left');
    expect(whereOnScreen({ x: 1.4, y: 0.2, behind: false })).toBe('right');
    expect(whereOnScreen({ x: 0.5, y: 0.1, behind: false })).toBe('above');
    expect(whereOnScreen({ x: 0.5, y: 0.9, behind: false })).toBe('below');
    expect(whereOnScreen({ x: 0.5, y: 0.5, behind: true })).toBe('behind');
    for (const w of ['ahead', 'left', 'right', 'behind', 'above', 'below'] as const) expect(CAPTIONS[whereId(w)], w).toBeTruthy();
    expect(narrationText('hud.cue.threat', { what: 'Bear', where: narrationText(whereId('right')) ?? '' })).toBe('Bear to your right.');
    expect(narrationText('return.cue.track', { where: narrationText(whereId('left')) ?? '' })).toBe('The track is to your left.');
    expect(narrationText('fry.cue.weeds', { where: narrationText(whereId('behind')) ?? '' })).toBe('Weeds behind you.');
    expect(narrationText('egg.cue.left')).toBe('turn left');
  });

  it('a cue is said when it starts, when its side changes (not every frame), and again while it holds', () => {
    const v = new DirectionVoice({ changeGapMs: 4000, repeatMs: 12000, foodChangeGapMs: 9000, foodRepeatMs: 20000, holdMs: 3000 });
    const cue = (where: DirCue['where'], slow = false): DirCue[] => [{ key: 'threat:bear:3', id: 'hud.cue.threat', what: 'Bear', where, rank: 0.5, slow }];
    expect(v.update(cue('right'), 0).map((d) => d.where)).toEqual(['right']);
    let said = 0;
    for (let t = 16; t < 3000; t += 16) said += v.update(cue('right'), t).length;
    expect(said).toBe(0);
    // It moves to the left: said again, but not before the change gap.
    expect(v.update(cue('left'), 3016)).toEqual([]);
    expect(v.update(cue('left'), 4016).map((d) => d.where)).toEqual(['left']);
    expect(v.holds('threat:bear:3', 'left', 4016)).toBe(true);
    expect(v.holds('threat:bear:3', 'right', 4016)).toBe(false);
    // Held: said again after the repeat time.
    expect(v.update(cue('left'), 15000)).toEqual([]);
    expect(v.update(cue('left'), 16100).length).toBe(1);
    // Gone and back: said at once.
    v.update([], 17000);
    v.update([], 21000);
    expect(v.update(cue('left'), 21100).length).toBe(1);
  });

  it("the egg's turn cue cuts in once the flow's warning has been heard a moment, not after it ends", () => {
    const { s, texts, advance } = fakeSpeech();
    s.caption('egg.flow', {}, 'warning');
    let holds = true;
    s.say('dir.flow', 'turn left', 'guide', { rank: 1.2, cutAfterMs: 1500, stillShown: () => holds });
    expect(texts()).toEqual([narrationText('egg.flow')]);
    advance(1500);
    expect(texts()).toEqual([narrationText('egg.flow'), 'turn left']);
    // Already turned by then: nothing is cut.
    const b = fakeSpeech();
    b.s.caption('egg.flow', {}, 'warning');
    b.s.say('dir.flow', 'turn right', 'guide', { rank: 1.2, cutAfterMs: 1500, stillShown: () => holds });
    holds = false;
    b.advance(1500);
    expect(b.texts()).toEqual([narrationText('egg.flow')]);
  });

  it('every spoken direction caption is tagged as a game aid and kept out of the recordings (HUD words)', () => {
    for (const id of ['hud.cue.threat', 'hud.cue.food', 'return.cue.track', 'fry.cue.weeds', 'hud.cue.where.left']) {
      expect(CLAIMS[id]?.tag, id).toBe('device');
      expect(id.split('.')[1], 'recording-script.mjs leaves `<group>.cue.*` out').toBe('cue');
    }
  });
});

describe('screens read in full (ranked 3)', () => {
  it('a stage card reads its objective with no key names', () => {
    for (const s of STAGE_IDS) {
      expect(objectiveSaid(s), s).not.toMatch(/[{}]/);
      expect(objectiveSaid(s).length).toBeGreaterThan(40);
    }
  });

  it("a screen's further lines follow its first, in order, and a new screen drops them", () => {
    const { s, texts, next } = fakeSpeech();
    s.screen('card.place.egg.0', 'Autumn. An egg in the gravel.');
    s.screenAfter('card.year.egg.0', 'A warm year.');
    s.screenAfter('card.objective.egg.0', objectiveSaid('egg'));
    next();
    next();
    expect(texts()).toEqual(['Autumn. An egg in the gravel.', 'A warm year.', objectiveSaid('egg')]);
    const b = fakeSpeech();
    b.s.screen('death.scour', 'Washed out.');
    b.s.screenAfter('death.sibling.4', 'A sibling carries on.');
    b.s.screen('card.place.egg.0', 'Autumn.');
    b.next();
    expect(b.texts()).toEqual(['Washed out.', 'Autumn.']);
    // Caption speech stopping (Begin, a pause) leaves screen lines alone; stop() ends everything.
    const c = fakeSpeech();
    c.s.screen('death.bear', 'Taken by a bear.');
    c.s.screenAfter('death.broodGone', 'The whole brood is gone.');
    c.s.stopCaptions();
    c.next();
    expect(c.texts()).toEqual(['Taken by a bear.', 'The whole brood is gone.']);
  });
});

describe('lines in order and said once (bugs)', () => {
  const item = (id: string, at: number): CaptionItem => ({ id, vars: {}, tier: captionTier(id), text: CAPTIONS[id] ?? id, at });

  it('"The flood passes" comes before the silt warning, waiting or on screen', () => {
    const q = new CaptionQueue();
    q.push(item('egg.loosening', 0), 0);
    q.tick(0);
    q.push(item('egg.floodOver', 100), 100);
    q.push(item('egg.siltComing', 200), 200);
    expect(q.waiting.map((w) => w.id)).toEqual(['egg.floodOver', 'egg.siltComing']);
    // On screen it is not cut by the warning, only shortened, and the warning still shows after it.
    const r = new CaptionQueue();
    r.push(item('egg.floodOver', 0), 0);
    r.tick(0);
    r.push(item('egg.siltComing', 500), 500);
    expect(r.current?.id).toBe('egg.floodOver');
    let shown = '';
    for (let t = 500; t < 8000 && shown !== 'egg.siltComing'; t += 50) for (const ev of r.tick(t)) if (ev.type === 'show') shown = ev.item.id;
    expect(shown).toBe('egg.siltComing');
  });

  it('read aloud, a warning does not cut the line it must follow; it is said after', () => {
    const { s, texts, next } = fakeSpeech();
    s.caption('egg.floodOver.short', { lost: 11, total: 12 }, 'science');
    s.caption('egg.siltComing', {}, 'warning', () => true, { waitFor: LEADS['egg.siltComing'] });
    expect(texts().length).toBe(1);
    next();
    expect(texts()[1]).toBe(narrationText('egg.siltComing'));
  });

  it('"Fresh water ahead" before "This is the river", and the two home-water lines are not both said', () => {
    const q = new CaptionQueue();
    q.push(item('return.migrants', 0), 0);
    q.tick(0);
    q.push(item('return.rightRiver', 10), 10);
    q.push(item('return.scent.fair', 10), 10);
    expect(q.waiting.map((w) => w.id)).toEqual(['return.scent.fair', 'return.rightRiver']);
    expect(REDUNDANT['imprint.fry']).toContain('imprint.fryHint');
    expect(REDUNDANT['imprint.fryHint']).toContain('imprint.fry');
    expect(REDUNDANT['return.scent.strong']).toContain('return.rightRiver');
  });

  it("the estuary's salt line and the guide's step say the same thing: ease off", () => {
    for (const id of ['estuary.saltStress', 'estuary.saltStress.short']) {
      expect(narrationText(id), id).toMatch(/ease off/);
      expect(narrationText(id), id).not.toMatch(/push through/);
    }
    const step = guideSteps('smolt', null).find((x) => x.covers?.includes('estuary.enter'));
    expect(step?.text).toMatch(/Ease off/);
  });

  it('the ocean map names the last spring "turning for home" with no year number', () => {
    const plan = fullPlan(2, true);
    const home = plan.findIndex((p) => p.place === 'homeward');
    expect(home).toBeGreaterThan(0);
    const map = oceanMapLayout(plan, home, 2, 0.8, 'typical', false);
    expect(map.title).not.toMatch(/Year/);
    expect(map.title).toMatch(/turning for home/);
    expect(oceanMapLayout(firstYearPlan(false), 1, null, 0.8, 'typical', false).title).toMatch(/^Year 1 at sea/);
  });

  it('a bear warning on the return with no bear line of its own gets "A bear at the bank again"', () => {
    const warn = { type: 'warning', key: 'bear' };
    expect(addedWarningLines([warn, { type: 'caption', key: 'return.bear' }], 'return')).toEqual([]);
    expect(addedWarningLines([warn, { type: 'caption', key: 'return.lake.bear' }], 'return')).toEqual([]);
    expect(addedWarningLines([warn], 'return')).toEqual(['return.bearAgain']);
    expect(addedWarningLines([warn], 'spawn')).toEqual([]);
    expect(addedWarningLines([{ type: 'warning', key: 'seal' }], 'return')).toEqual([]);
  });

  it("a hunter's side goes before its warning when the warning has only just begun, which is then read whole", () => {
    const { s, texts, next, advance } = fakeSpeech();
    s.caption('return.bear.short', {}, 'warning');
    advance(100);
    s.say('dir.threat:bear:4', 'Bear to your right.', 'guide', { rank: 0.5, leadInMs: 700, stillShown: () => true });
    next();
    expect(texts()).toEqual([narrationText('return.bear.short'), 'Bear to your right.', narrationText('return.bear.short')]);
    // Later in the warning it waits its turn instead.
    const b = fakeSpeech();
    b.s.caption('return.bear.short', {}, 'warning');
    b.advance(2000);
    b.s.say('dir.threat:bear:4', 'Bear to your right.', 'guide', { rank: 0.5, leadInMs: 700, stillShown: () => true });
    expect(b.texts()).toEqual([narrationText('return.bear.short')]);
    b.next();
    expect(b.texts()).toEqual([narrationText('return.bear.short'), 'Bear to your right.']);
  });

  it('every later bear warning on the return has a line, and read aloud it is said each time', () => {
    expect(captionTier('return.bearAgain')).toBe('warning');
    expect(narrationText('return.bearAgain')).toMatch(/bear/i);
    expect(SPEECH.repeatGapFor['return.bearAgain']).toBeLessThan(SPEECH.repeatGapMs);
    const { s, texts, next, advance } = fakeSpeech();
    s.caption('return.bearAgain', {}, 'warning');
    next();
    advance(5000);
    expect(s.caption('return.bearAgain', {}, 'warning')).toBe(true);
    expect(texts().length).toBe(2);
  });

  it('"Egg thieves" unlocks only on the spawning grounds, not from the smolt run\'s char and gull warnings', () => {
    const e = (journalFile as { entries: { id: string; unlock: string[] }[] }).entries.find((x) => x.id === 'spawn.eggThieves');
    expect(e).toBeTruthy();
    expect(e!.unlock).not.toContain('warning.char');
    expect(e!.unlock).not.toContain('warning.gull');
    expect(e!.unlock.every((k) => k.startsWith('spawn.'))).toBe(true);
  });
});
