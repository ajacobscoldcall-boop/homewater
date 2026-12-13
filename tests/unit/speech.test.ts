import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import { chooseVoice, parseSpeechPrefs, sortVoices, Speaker, type SpeakerHooks, type SpeechEnv, type SpeechPrefs, type UtteranceLike, type VoiceLike } from '../../src/ui/speech';
import { SPEECH } from '../../src/ui/speechConfig';
import { narrationText } from '../../src/ui/text';

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;

const voice = (name: string, lang: string, localService: boolean): VoiceLike => ({ name, lang, voiceURI: `uri:${name}`, localService, default: false });
const VOICES = [voice('Zed Online', 'en-US', false), voice('Hans', 'de-DE', true), voice('Amy', 'en-GB', true), voice('Bob', 'en-US', true)];

/** A fake speechSynthesis with a manual clock: utterances end when the test says so. */
class FakeSynth {
  spoken: UtteranceLike[] = [];
  queue: UtteranceLike[] = [];
  cancels = 0;
  timers: { at: number; cb: () => void; id: number }[] = [];
  now = 0;
  private nextId = 1;
  speak(u: UtteranceLike) {
    this.spoken.push(u);
    this.queue.push(u);
  }
  cancel() {
    this.cancels++;
    const q = this.queue;
    this.queue = [];
    for (const u of q) u.onerror?.({ error: 'interrupted' });
  }
  getVoices() {
    return VOICES;
  }
  /** The utterance speaking now finishes. */
  finish() {
    const u = this.queue.shift();
    u?.onend?.();
  }
  advance(ms: number) {
    const end = this.now + ms;
    for (;;) {
      const due = this.timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      this.now = due.at;
      this.timers = this.timers.filter((t) => t !== due);
      due.cb();
    }
    this.now = end;
  }
  env(): SpeechEnv {
    return {
      synth: this,
      utter: (text) => ({ text, voice: null, rate: 1, volume: 1, lang: '', onend: null, onerror: null }),
      setTimer: (cb, ms) => {
        const id = this.nextId++;
        this.timers.push({ at: this.now + ms, cb, id });
        return id;
      },
      clearTimer: (id) => (this.timers = this.timers.filter((t) => t.id !== id)),
      now: () => this.now,
    };
  }
}

function setup(prefs: Partial<SpeechPrefs> = { on: true }, recorded: string[] = []) {
  const synth = new FakeSynth();
  const ducks: boolean[] = [];
  const saved: SpeechPrefs[] = [];
  let level = 0.9;
  const hooks: SpeakerHooks = {
    level: () => level,
    active: (on) => ducks.push(on),
    recorded: (id) => recorded.includes(id),
    load: () => ({ ...parseSpeechPrefs(null), ...prefs }),
    save: (p) => saved.push(p),
  };
  const s = new Speaker(synth.env(), hooks);
  return { s, synth, ducks, saved, setLevel: (v: number) => (level = v) };
}

const texts = (synth: FakeSynth) => synth.spoken.map((u) => u.text);

describe('read captions aloud: what is said', () => {
  it('speaks the narration words: key placeholders are left out, values filled in', () => {
    const withKey = Object.keys(CAPTIONS).find((id) => /\{(key|hold):\w+\}/.test(CAPTIONS[id] ?? '')) as string;
    expect(withKey).toBeTruthy();
    const said = narrationText(withKey) as string;
    expect(said).not.toMatch(/\{|\}/);
    expect(narrationText('help.mouseLock')).toBe('The mouse now steers: move it to turn, and to tilt up or down. To get the pointer back, pause.');
    // Every caption's spoken words are free of placeholders once values are given.
    for (const id of Object.keys(CAPTIONS)) {
      const vars = Object.fromEntries([...(CAPTIONS[id] ?? '').matchAll(/\{(\w+)\}/g)].map((m) => [m[1], 2]));
      expect(narrationText(id, vars), id).not.toMatch(/[{}]/);
    }
  });

  it('uses the same rule as the recording script', () => {
    const script = readFileSync('scripts/recording-script.mjs', 'utf8');
    expect(script).toContain(String.raw`raw.replace(/\s*\{(key|hold):\w+\}/g, '')`);
  });

  it('speaks the caption shown, at the narration level, speed and chosen voice', () => {
    const { s, synth, ducks } = setup({ on: true, rate: 1.2, voice: 'uri:Bob' });
    expect(s.caption('egg.intro.short', {}, 'science')).toBe(true);
    expect(texts(synth)).toEqual([CAPTIONS['egg.intro.short']]);
    const u = synth.spoken[0] as UtteranceLike;
    expect(u.volume).toBeCloseTo(0.9);
    expect(u.rate).toBe(1.2);
    expect(u.voice?.name).toBe('Bob');
    expect(ducks).toEqual([true]);
    synth.finish();
    expect(ducks).toEqual([true, false]);
  });

  it('is silent when off, when muted, and when a recording exists for the line', () => {
    const off = setup({ on: false });
    expect(off.s.caption('egg.intro.short', {}, 'science')).toBe(false);
    const muted = setup();
    muted.setLevel(0);
    expect(muted.s.caption('egg.intro.short', {}, 'science')).toBe(false);
    const rec = setup({ on: true }, ['egg.intro.short']);
    expect(rec.s.caption('egg.intro.short', {}, 'science')).toBe(false);
    expect(rec.s.caption('egg.hatch.short', {}, 'science')).toBe(true);
    expect([off, muted].every((x) => x.synth.spoken.length === 0)).toBe(true);
  });

  it('never repeats a line this life unless the player asks for it ("more"); a new life starts afresh', () => {
    const { s, synth } = setup();
    s.caption('egg.intro.short', {}, 'science');
    synth.finish();
    synth.advance(1000);
    expect(s.caption('egg.intro.short', {}, 'science')).toBe(false);
    expect(s.more('egg.intro', {})).toBe(true);
    synth.finish();
    expect(s.more('egg.intro', {})).toBe(true); // asked again, said again
    synth.finish();
    s.newLife();
    expect(s.caption('egg.intro.short', {}, 'science')).toBe(true);
    expect(texts(synth)).toEqual([CAPTIONS['egg.intro.short'], CAPTIONS['egg.intro'], CAPTIONS['egg.intro'], CAPTIONS['egg.intro.short']]);
  });

  it('the same line with other values is a different line', () => {
    const { s, synth } = setup();
    const id = Object.keys(CAPTIONS).find((k) => /\{\w+\}/.test((CAPTIONS[k] ?? '').replace(/\{(key|hold):\w+\}/g, ''))) as string;
    const v = [...(CAPTIONS[id] ?? '').matchAll(/\{(\w+)\}/g)].map((m) => m[1]).find((x) => !/:/.test(x as string)) as string;
    s.caption(id, { [v]: 2 }, 'science');
    synth.finish();
    synth.advance(1000);
    expect(s.caption(id, { [v]: 3 }, 'science')).toBe(true);
  });
});

describe('read captions aloud: when', () => {
  it('never two at once: a line waits for the one speaking, and only the newest waits', () => {
    const { s, synth } = setup();
    s.caption('egg.intro.short', {}, 'science');
    s.caption('egg.hatch.short', {}, 'science');
    s.caption('egg.ready', {}, 'guide');
    expect(synth.spoken.length).toBe(1);
    expect(synth.cancels).toBe(0);
    synth.finish();
    expect(synth.spoken.length).toBe(1); // a short gap first
    synth.advance(SPEECH.gapMs);
    expect(texts(synth)).toEqual([CAPTIONS['egg.intro.short'], narrationText('egg.ready')]);
  });

  it('a held line is dropped if it left the screen before its turn', () => {
    const { s, synth, ducks } = setup();
    s.caption('egg.intro.short', {}, 'science');
    let onScreen = true;
    s.caption('egg.hatch.short', {}, 'science', () => onScreen);
    onScreen = false;
    synth.finish();
    synth.advance(1000);
    expect(synth.spoken.length).toBe(1);
    expect(ducks.at(-1)).toBe(false);
  });

  it('a warning cuts in on a science line at once', () => {
    const { s, synth, ducks } = setup();
    s.caption('egg.intro.short', {}, 'science');
    // Gone from the screen (and past its grace) by the time the warning ends: not read (keyboard-and-voice playtest 5:
    // a line still current follows the warning instead of being dropped by it).
    s.caption('egg.hatch.short', {}, 'science', () => false);
    s.caption('fry.trout', {}, 'warning');
    expect(synth.cancels).toBe(1);
    expect(texts(synth)).toEqual([CAPTIONS['egg.intro.short'], narrationText('fry.trout')]);
    // The cancelled line's late "interrupted" end doesn't lift the duck, and the held science line is gone.
    expect(ducks).toEqual([true]);
    synth.finish();
    synth.advance(1000);
    expect(synth.spoken.length).toBe(2);
    expect(ducks).toEqual([true, false]);
  });

  it('a line after a warning waits for the warning to finish', () => {
    const { s, synth } = setup();
    s.caption('fry.trout', {}, 'warning');
    s.caption('fry.lesson.short', {}, 'guide');
    expect(synth.spoken.length).toBe(1);
    synth.finish();
    synth.advance(SPEECH.gapMs);
    expect(synth.spoken.length).toBe(2);
  });

  it('pausing stops caption speech and resuming does not replay it; screen lines carry on', () => {
    const { s, synth, ducks } = setup();
    s.caption('egg.intro.short', {}, 'science');
    s.stopCaptions();
    expect(synth.cancels).toBe(1);
    expect(ducks).toEqual([true, false]);
    expect(s.caption('egg.intro.short', {}, 'science')).toBe(false); // already spoken
    s.screen('card.place.fry', 'Spring. Out of the gravel and into the lake.');
    s.stopCaptions();
    expect(synth.cancels).toBe(1);
    expect(texts(synth).at(-1)).toBe('Spring. Out of the gravel and into the lake.');
  });

  it('a screen line (stage card, death) interrupts and is said once a life', () => {
    const { s, synth } = setup();
    s.caption('egg.intro.short', {}, 'science');
    expect(s.screen('death.bear', null)).toBe(true);
    expect(texts(synth)).toEqual([CAPTIONS['egg.intro.short'], CAPTIONS['death.bear']]);
    synth.finish();
    expect(s.screen('death.bear', null)).toBe(false);
  });

  it('a line whose end never comes is let go after the watchdog', () => {
    const { s, synth, ducks } = setup();
    s.caption('egg.intro.short', {}, 'science');
    s.caption('egg.hatch.short', {}, 'science');
    synth.queue = []; // the browser lost it
    synth.advance(SPEECH.watchdog.floorMs + CAPTIONS['egg.intro.short']!.length * SPEECH.watchdog.perCharMs + SPEECH.gapMs);
    expect(synth.spoken.length).toBe(2);
    synth.queue = [];
    synth.advance(60_000);
    expect(ducks.at(-1)).toBe(false);
    expect(s.speaking).toBe(false);
  });

  it('turning it off stops speech and saves the choice', () => {
    const { s, synth, saved } = setup();
    s.caption('egg.intro.short', {}, 'science');
    s.setPrefs({ on: false });
    expect(synth.cancels).toBe(1);
    expect(saved.at(-1)?.on).toBe(false);
  });

  it('try the voice plays even while off, and does not count as spoken', () => {
    const { s, synth } = setup({ on: false });
    expect(s.preview(CAPTIONS['egg.intro.short'] as string)).toBe(true);
    synth.finish();
    s.setPrefs({ on: true });
    expect(s.caption('egg.intro.short', {}, 'science')).toBe(true);
  });

  it('without browser speech nothing happens', () => {
    const s = new Speaker(null);
    expect(s.available).toBe(false);
    expect(s.caption('egg.intro.short', {}, 'warning')).toBe(false);
    expect(s.voices()).toEqual([]);
  });
});

describe('read captions aloud: voices and settings', () => {
  it('lists English voices on this device first, then online English, then the rest', () => {
    expect(sortVoices(VOICES).map((v) => v.name)).toEqual(['Amy', 'Bob', 'Zed Online', 'Hans']);
    expect(chooseVoice(VOICES, null)?.name).toBe('Amy');
    expect(chooseVoice(VOICES, 'uri:Hans')?.name).toBe('Hans');
    expect(chooseVoice(VOICES, 'uri:gone')?.name).toBe('Amy');
    expect(chooseVoice([], null)).toBeNull();
  });

  it('parses the stored choice, off by default', () => {
    expect(parseSpeechPrefs(null)).toEqual({ on: false, voice: null, rate: SPEECH.rate.default });
    expect(parseSpeechPrefs('not json').on).toBe(false);
    expect(parseSpeechPrefs(JSON.stringify({ on: true, voice: 'uri:Amy', rate: 1.3 }))).toEqual({ on: true, voice: 'uri:Amy', rate: 1.3 });
    expect(parseSpeechPrefs(JSON.stringify({ on: 'yes', rate: 9 }))).toEqual({ on: false, voice: null, rate: SPEECH.rate.default });
  });

  it('has no network code', () => {
    for (const f of ['src/ui/speech.ts', 'src/ui/speechConfig.ts', 'src/app/screens/speechControls.ts']) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon/);
    }
  });

  it('review fixes: a pause drops a line waiting out the gap; mute cuts the line; warnings and do-lines repeat after a while', () => {
    const { s, synth, setLevel } = setup();
    // A held line moves to the gap timer when the first ends; a pause then drops it.
    s.caption('egg.intro.short', {}, 'science');
    s.caption('smolt.intro.short', {}, 'science');
    synth.finish();
    s.stopCaptions();
    synth.advance(1000);
    expect(texts(synth)).toEqual([CAPTIONS['egg.intro.short']]);
    expect(s.speaking).toBe(false);
    // Mute cuts the line speaking.
    const w = Object.keys(CAPTIONS).find((k) => k.startsWith('return.leapMiss.')) as string;
    s.caption(w, {}, 'warning');
    expect(s.speaking).toBe(true);
    setLevel(0);
    s.frame();
    expect(s.speaking).toBe(false);
    setLevel(0.9);
    // Too soon: not again. After the repeat gap: again. A science line: never again this life.
    synth.advance(1000);
    expect(s.caption(w, {}, 'warning')).toBe(false);
    synth.advance(SPEECH.repeatGapMs);
    expect(s.caption(w, {}, 'warning')).toBe(true);
    synth.finish();
    synth.advance(SPEECH.repeatGapMs);
    expect(s.caption('egg.intro.short', {}, 'science')).toBe(false);
  });
});

describe('read captions aloud: a sibling (review 4)', () => {
  it("a sibling's death screen and stage card are read even when the fish before it heard the same line", () => {
    const { s, synth } = setup();
    expect(s.screen('death.bear', null)).toBe(true);
    synth.finish();
    expect(s.screen('death.bear', null)).toBe(false); // the same screen redrawn: once
    s.newFish();
    expect(s.screen('death.bear', null)).toBe(true);
    expect(texts(synth).filter((t) => t === narrationText('death.bear'))).toHaveLength(2);
  });

  it('caption lines keep the once-a-life rule for a sibling', () => {
    const { s, synth } = setup();
    const id = Object.keys(CAPTIONS).find((k) => k.startsWith('fact.')) ?? 'egg.hatch';
    expect(s.caption(id, {}, 'science')).toBe(true);
    synth.finish();
    s.newFish();
    expect(s.caption(id, {}, 'science')).toBe(false);
  });
});
