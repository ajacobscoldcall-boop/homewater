/**
 * Read captions aloud with the browser's own speech (Web Speech API,
 * speechSynthesis) until recorded narration exists. Off by default; the
 * choice, the voice and the speed are kept per browser in localStorage
 * (`homewater.speech`), not in the save. No network code: only the voices
 * the browser offers (some browsers' voices are online services; local
 * voices are picked first where the API says `localService`).
 *
 * Rules (unit tested in tests/unit/speech.test.ts with a fake synth):
 * - It speaks the caption the queue shows (src/app/messages.ts), in the
 *   narration words (key placeholders left out, as the recording script does).
 * - Never two at once. A warning cuts in on anything; another line waits for
 *   the one speaking to finish and plays only if it is still on screen.
 * - A science line already spoken this life is not spoken again, unless the
 *   player asks (the caption's "more"). A warning or a line saying what to do
 *   may be spoken again once `SPEECH.repeatGapMs` has passed (the sim repeats
 *   those when they matter again: a wrong river, a missed leap).
 * - Muting (or narration volume 0) cuts the line speaking.
 * - A recorded line in public/audio/manifest.json always wins: speech stays quiet for it.
 * - Screen lines (stage card place and season, death, end of life) interrupt
 *   and survive the pause that stops caption speech.
 * - Music and ambience duck while it speaks, through the same path as recordings.
 */
import { narrationLevel, setSpeechActive, willNarrate } from './narration';
import { narrationText } from './text';
import { SPEECH } from './speechConfig';

export interface VoiceLike {
  name: string;
  lang: string;
  voiceURI: string;
  localService: boolean;
  default: boolean;
}

export interface UtteranceLike {
  text: string;
  voice: VoiceLike | null;
  rate: number;
  volume: number;
  lang: string;
  onend: ((e?: unknown) => void) | null;
  onerror: ((e?: unknown) => void) | null;
}

export interface SynthLike {
  speak(u: UtteranceLike): void;
  cancel(): void;
  getVoices(): VoiceLike[];
  addEventListener?(type: 'voiceschanged', cb: () => void): void;
}

/** What the speaker needs from the browser; tests pass a fake. */
export interface SpeechEnv {
  synth: SynthLike;
  utter(text: string): UtteranceLike;
  setTimer(cb: () => void, ms: number): unknown;
  clearTimer(id: unknown): void;
  /** A clock in ms, for letting warnings repeat. Without one, every line is spoken once a life. */
  now?(): number;
}

export interface SpeechPrefs {
  /** Read captions aloud (Settings, Audio). */
  on: boolean;
  /** The chosen voice's voiceURI, or null for the automatic choice. */
  voice: string | null;
  /** Speaking speed. */
  rate: number;
}

export type CaptionTierLike = 'warning' | 'guide' | 'science';

interface Line {
  key: string;
  text: string;
  kind: 'caption' | 'screen';
  warning: boolean;
  /** For a caption: is it still the one on screen? A held line that has gone is not spoken. */
  stillShown?: () => boolean;
  /** The caption ID spoken (captions only). */
  id?: string;
  /** 0 warning, 1 a line saying what to do, 2 science: a waiting line gives way only to one of the same rank or higher. */
  rank?: number;
  /** Caption IDs (full; their short lines count too) this line must not cut: it waits for them to end (LEADS). */
  waitFor?: readonly string[];
  /** Cut in now, even on a warning just begun (a lead-in, a cut that has waited its moment, a hunter's "Burst now!"). */
  force?: boolean;
  /** When it began to wait (env clock, ms): a line kept waiting long goes ahead of spoken directions (SPEECH.starveMs). */
  since?: number;
}

/** How a line is offered, besides its words (keyboard-and-voice playtest). */
export interface SayOptions {
  /** Is it still current? A line that waited and has gone is not spoken. */
  stillShown?: () => boolean;
  /** Caption IDs it must not cut short (captionConfig.ts LEADS). */
  waitFor?: readonly string[];
  /** Its rank among lines waiting (default by tier: 0 warning, 1 guide, 2 science); spoken directions sit between. */
  rank?: number;
  /**
   * Cut in on a caption once it has been heard this long (ms), rather than wait for its end: "turn left" while the
   * flow's warning is still being read (keyboard-and-voice playtest: said after it, the surge had already come).
   */
  cutAfterMs?: number;
  /**
   * If the caption speaking began less than this long ago (ms), this line goes first and the caption is read again
   * from its start after it: "Bear to your right. A bear at the bank…" (a hunter's direction came after its long
   * warning, when the bear had already struck).
   */
  leadInMs?: number;
  /** Cut in at once, whatever is speaking (keyboard-and-voice playtest 5: "Burst now!" as a seal lunges). */
  now?: boolean;
  /** Not offered while the line speaking already says this (a Field guide step ending "…turn right."). */
  skipIfSaying?: string;
}

const RANKS: Record<CaptionTierLike, number> = { warning: 0, guide: 1, science: 2 };

export const DEFAULT_SPEECH: SpeechPrefs = { on: false, voice: null, rate: SPEECH.rate.default };

export function parseSpeechPrefs(raw: string | null): SpeechPrefs {
  try {
    const s = JSON.parse(raw ?? '{}') as Partial<SpeechPrefs>;
    const rate = typeof s.rate === 'number' && s.rate >= SPEECH.rate.min && s.rate <= SPEECH.rate.max ? s.rate : SPEECH.rate.default;
    return { on: s.on === true, voice: typeof s.voice === 'string' && s.voice ? s.voice : null, rate };
  } catch {
    return { ...DEFAULT_SPEECH };
  }
}

/** Voices in the order the picker lists them: the preferred language first, local before online, then by name. */
export function sortVoices(voices: readonly VoiceLike[], lang: string = SPEECH.lang): VoiceLike[] {
  const rank = (v: VoiceLike) => (v.lang.toLowerCase().startsWith(lang) ? 0 : 2) + (v.localService ? 0 : 1);
  return [...voices].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

/** The voice to use: the chosen one if the browser still has it, else the first in the picker's order. */
export function chooseVoice(voices: readonly VoiceLike[], chosen: string | null, lang: string = SPEECH.lang): VoiceLike | null {
  if (chosen) {
    const v = voices.find((x) => x.voiceURI === chosen);
    if (v) return v;
  }
  return sortVoices(voices, lang)[0] ?? null;
}

const lineKey = (id: string, vars: Record<string, string | number>) => `${id}|${JSON.stringify(vars)}`;

function browserEnv(): SpeechEnv | null {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance !== 'function') return null;
    const synth = window.speechSynthesis as unknown as SynthLike;
    return {
      synth,
      utter: (text) => new SpeechSynthesisUtterance(text) as unknown as UtteranceLike,
      setTimer: (cb, ms) => window.setTimeout(cb, ms),
      clearTimer: (id) => window.clearTimeout(id as number),
      now: () => performance.now(),
    };
  } catch {
    return null;
  }
}

export interface SpeakerHooks {
  /** Narration level 0..1 (0 when muted). */
  level(): number;
  /** True while speaking (ducks music and ambience). */
  active(on: boolean): void;
  /** True if a recording will play for this caption (then speech stays quiet). */
  recorded(id: string, vars: Record<string, string | number>): boolean;
  /** Load and keep the player's choice. */
  load(): SpeechPrefs;
  save(p: SpeechPrefs): void;
}

const storageHooks: SpeakerHooks = {
  level: narrationLevel,
  active: setSpeechActive,
  recorded: willNarrate,
  load: () => {
    try {
      return parseSpeechPrefs(localStorage.getItem(SPEECH.storageKey));
    } catch {
      return { ...DEFAULT_SPEECH };
    }
  },
  save: (p) => {
    try {
      localStorage.setItem(SPEECH.storageKey, JSON.stringify(p));
    } catch {
      // Storage is optional; the choice holds for this visit.
    }
  },
};

export class Speaker {
  prefs: SpeechPrefs;
  /** Lines spoken this life (by caption ID and values, or screen key), with when (env clock, ms). */
  readonly spoken = new Map<string, number>();
  private current: { line: Line; u: UtteranceLike; watchdog: unknown; at: number } | null = null;
  /** A line waiting to cut in once the one speaking has been heard a moment (SayOptions.cutAfterMs). */
  private cutTimer: unknown = null;
  /**
   * Lines waiting for the one speaking: at most one of each rank (a newer line of the same rank takes its place),
   * most important first, at most `SPEECH.heldMax` (keyboard-and-voice playtest: a Field guide step and a hunter's
   * direction both wait; a science line does not push either out).
   */
  private held: Line[] = [];
  private gapTimer: unknown = null;
  /** The line waiting out the gap timer. */
  private gapLine: Line | null = null;
  /** Screen lines waiting to follow the one speaking (screenAfter), in order. */
  private followers: Line[] = [];
  /** Keys of screen lines spoken (a subset of `spoken`), forgotten for a sibling (newFish). */
  private screenKeys = new Set<string>();
  /** Keys of lines read to their end this life (not cut off), so a stage card need not read one again (bug hunt 6). */
  private finished = new Set<string>();
  private voiceListeners = new Set<() => void>();
  private listening = false;
  private isActive = false;

  constructor(
    private readonly env: SpeechEnv | null = browserEnv(),
    private readonly hooks: SpeakerHooks = storageHooks,
  ) {
    this.prefs = hooks.load();
  }

  /** False when the browser has no speech synthesis (the setting then says so). */
  get available(): boolean {
    return !!this.env;
  }

  get on(): boolean {
    return this.prefs.on && !!this.env;
  }

  /** True while a line is being spoken (or a held one is about to follow). */
  get speaking(): boolean {
    return !!this.current || this.gapTimer !== null;
  }

  /** The browser's voices in the picker's order (may be empty until the browser has loaded them). */
  voices(): VoiceLike[] {
    if (!this.env) return [];
    try {
      return sortVoices(this.env.synth.getVoices());
    } catch {
      return [];
    }
  }

  /** The voice that will be used. */
  voice(): VoiceLike | null {
    return chooseVoice(this.voices(), this.prefs.voice);
  }

  /** Called when the browser's voice list changes (Chrome loads it after the page). Returns an unsubscribe. */
  onVoices(cb: () => void): () => void {
    this.voiceListeners.add(cb);
    if (this.env && !this.listening) {
      this.listening = true;
      try {
        this.env.synth.addEventListener?.('voiceschanged', () => {
          for (const l of this.voiceListeners) l();
        });
      } catch {
        // No event: the list is read again whenever the setting is drawn.
      }
    }
    return () => this.voiceListeners.delete(cb);
  }

  setPrefs(p: Partial<SpeechPrefs>): void {
    this.prefs = { ...this.prefs, ...p };
    this.hooks.save(this.prefs);
    if (!this.prefs.on) this.stop();
  }

  /**
   * The caption queue showed a line: `id` is the caption on screen (its short
   * version if it has one). Returns true if it will be spoken (now or after
   * the line speaking ends).
   */
  caption(id: string, vars: Record<string, string | number>, tier: CaptionTierLike, stillShown?: () => boolean, opts: SayOptions = {}): boolean {
    if (!this.on || this.hooks.recorded(id, vars)) return false;
    const key = lineKey(id, vars);
    if (this.spoken.has(key) && !this.mayRepeat(key, tier, id)) return false;
    const text = narrationText(id, vars);
    if (!text) return false;
    return this.offer({ key, text, kind: 'caption', warning: tier === 'warning', stillShown: stillShown ?? opts.stillShown, id, rank: RANKS[tier], waitFor: opts.waitFor });
  }

  /**
   * Words that are not a caption on screen but say what the player sees (keyboard-and-voice playtest): a Field
   * guide step as it appears (`key` names the step; `text` its words, keys left out), or a HUD word with a
   * direction ("Bear to your right"). The caller decides how often (DirectionVoice, GuideVoice); spoken like a
   * caption of `tier`, so it stops with caption speech on pause.
   */
  say(key: string, text: string, tier: CaptionTierLike, opts: SayOptions = {}): boolean {
    if (!this.on || !text) return false;
    const line: Line = { key: `say|${key}`, text, kind: 'caption', warning: tier === 'warning', stillShown: opts.stillShown, rank: opts.rank ?? RANKS[tier], waitFor: opts.waitFor };
    const cur = this.current;
    if (opts.skipIfSaying && cur?.line.text.includes(opts.skipIfSaying)) return false;
    if (opts.now) return this.offer({ ...line, warning: true, force: true });
    if (opts.leadInMs !== undefined && cur && cur.line.kind === 'caption' && this.env && (this.env.now?.() ?? 0) - cur.at < opts.leadInMs) {
      const again = cur.line;
      this.offer({ ...line, warning: true, force: true });
      // The caption it cut, barely begun, follows it from its start: in its own place among the lines waiting
      // (keyboard-and-voice playtest 5: put first, a re-read science line kept "Now swim straight up" waiting 5 s).
      // Beside, not in place of, a line of its rank already waiting (review 15: a warning waiting out `protectMs` behind
      // the one cut here was dropped from the queue by its re-read, and never heard).
      this.hold({ ...again, since: this.env.now?.() ?? 0 }, true);
      return true;
    }
    if (opts.cutAfterMs !== undefined && cur && cur.line.kind === 'caption' && this.env) {
      const heardFor = (this.env.now?.() ?? 0) - cur.at;
      if (heardFor >= opts.cutAfterMs) return this.offer({ ...line, warning: true, force: true });
      // Wait the rest of the moment, then cut in if the same line is still speaking and this one still holds.
      const ok = this.offer(line);
      if (this.cutTimer !== null) this.env.clearTimer(this.cutTimer);
      this.cutTimer = this.env.setTimer(() => {
        this.cutTimer = null;
        if (this.current !== cur || !this.held.includes(line) || (line.stillShown && !line.stillShown())) return;
        this.held = this.held.filter((l) => l !== line);
        this.offer({ ...line, warning: true, force: true });
      }, opts.cutAfterMs - heardFor);
      return ok;
    }
    return this.offer(line);
  }

  /**
   * Put a line among those waiting: one of each rank (the newest), most important first, at most `heldMax`. `beside`:
   * a line of the same rank already waiting stays, ahead of this one (a line re-read from its start after a lead-in cut
   * it must not push out a newer warning waiting its turn).
   */
  private hold(line: Line, beside = false): void {
    const rank = line.rank ?? 1;
    this.held = [...this.held.filter((l) => (l.rank ?? 1) !== rank || (beside && l.key !== line.key)), line].sort((a, b) => (a.rank ?? 1) - (b.rank ?? 1)).slice(0, SPEECH.heldMax);
  }

  /** The waiting line to speak next: by rank, but one kept waiting past `starveMs` goes ahead of spoken directions. */
  private nextHeld(): Line | undefined {
    const now = this.env?.now?.() ?? 0;
    const eff = (l: Line) => {
      const r = l.rank ?? 1;
      return l.since !== undefined && now - l.since >= SPEECH.starveMs ? Math.min(r, SPEECH.starveRank) : r;
    };
    let best = -1;
    this.held.forEach((l, i) => {
      if (best < 0 || eff(l) < eff(this.held[best]!)) best = i;
    });
    if (best < 0) return undefined;
    const [l] = this.held.splice(best, 1);
    return l;
  }

  /** True while the line speaking is this caption (by ID, short lines counting for their full line) or this `say` key. */
  speakingNow(idOrKey: string): boolean {
    const l = this.current?.line;
    if (!l) return false;
    return l.key === `say|${idOrKey}` || l.id === idOrKey || l.id === `${idOrKey}.short`;
  }

  /** The player asked for the whole line ("more"): spoken even if heard before, cutting in on any caption speaking. */
  more(id: string, vars: Record<string, string | number>, stillShown?: () => boolean): boolean {
    if (!this.on || this.hooks.recorded(id, vars)) return false;
    const text = narrationText(id, vars);
    if (!text) return false;
    return this.offer({ key: lineKey(id, vars), text, kind: 'caption', warning: true, force: true, stillShown });
  }

  /** A line written on a screen (a caption ID, or plain text under its own key): interrupts and is spoken once a life. */
  screen(key: string, text: string | null, vars: Record<string, string | number> = {}): boolean {
    if (!this.on || this.hooks.recorded(key, vars)) return false;
    const words = text ?? narrationText(key, vars);
    const k = lineKey(key, vars);
    if (!words || this.spoken.has(k)) return false;
    const ok = this.offer({ key: k, text: words, kind: 'screen', warning: true });
    if (ok) this.screenKeys.add(k);
    return ok;
  }

  /**
   * A further line of the same screen (keyboard-and-voice playtest: a death screen read its death line but not "the
   * last of the brood"): read after the screen's lines before it, not cutting them. Spoken once a life like `screen`.
   */
  screenAfter(key: string, text: string | null, vars: Record<string, string | number> = {}): boolean {
    if (!this.on || this.hooks.recorded(key, vars)) return false;
    const words = text ?? narrationText(key, vars);
    const k = lineKey(key, vars);
    if (!words || this.spoken.has(k) || this.hooks.level() <= 0) return false;
    const line: Line = { key: k, text: words, kind: 'screen', warning: true };
    this.screenKeys.add(k);
    if (this.current?.line.kind === 'screen' || this.followers.length) this.followers.push(line);
    else this.offer(line);
    return true;
  }

  /** Try the voice (Settings, Audio): speaks even while the setting is off, interrupting anything. */
  preview(text: string): boolean {
    if (!this.env) return false;
    return this.offer({ key: `preview|${text}`, text, kind: 'screen', warning: true }, false);
  }

  /** True when this caption (by the ID spoken and its values) was read aloud to its end this life. */
  heard(id: string, vars: Record<string, string | number> = {}): boolean {
    // Review 5: "more" reads the full line under its own ID; that counts as hearing its short line too.
    const full = id.endsWith('.short') ? id.slice(0, -'.short'.length) : null;
    return this.finished.has(lineKey(id, vars)) || (full !== null && this.finished.has(lineKey(full, vars)));
  }

  /** Stop caption speech (pause, a menu, a stage card): screen lines carry on. Nothing replays on resume. */
  stopCaptions(): void {
    this.held = this.held.filter((l) => l.kind !== 'caption');
    // A caption waiting out the short gap after the last line is dropped too (it would play over the menu).
    if (this.gapLine?.kind === 'caption') {
      this.clearGap();
      if (!this.current) this.setActive(false);
    }
    if (this.current?.line.kind === 'caption') this.cut();
  }

  /** Call every frame: muting, or narration volume at 0, cuts the line speaking. */
  frame(): void {
    if ((this.current || this.gapTimer !== null) && this.hooks.level() <= 0) this.stop();
  }

  private mayRepeat(key: string, tier: CaptionTierLike, id?: string): boolean {
    const at = this.spoken.get(key);
    const now = this.env?.now?.();
    if (tier === 'science' || at === undefined || now === undefined) return false;
    // A short line takes its full line's gap ("smolt.seal.short" is "smolt.seal").
    const full = id?.endsWith('.short') ? id.slice(0, -'.short'.length) : id;
    const gap = (id ? (SPEECH.repeatGapFor[id] ?? (full ? SPEECH.repeatGapFor[full] : undefined)) : undefined) ?? SPEECH.repeatGapMs;
    return now - at >= gap;
  }

  /** Stop everything. */
  stop(): void {
    this.held = [];
    this.followers = [];
    this.cut();
  }

  /** A new life: every line may be spoken once again. */
  newLife(): void {
    this.spoken.clear();
    this.screenKeys.clear();
    this.finished.clear();
  }

  /**
   * A sibling carries on (review 4): its own screens (stage card, death) are read again, even when they say
   * what the fish before it heard; caption lines keep the life's once-only rule.
   */
  newFish(): void {
    for (const k of this.screenKeys) this.spoken.delete(k);
    this.screenKeys.clear();
  }

  private offer(line: Line, remember = true): boolean {
    if (this.hooks.level() <= 0) return false; // muted: nothing to hear, and no ducking
    const cur = this.current?.line;
    // A line it must not cut (LEADS: "The flood passes" before the silt's warning) is let finish; this one waits.
    const leadSpeaking = !!cur?.id && !!line.waitFor?.some((x) => cur.id === x || cur.id === `${x}.short`);
    // A caption warning does not cut another warning just begun (keyboard-and-voice playtest 5: "The flow is shifting"
    // cut at 0-3% by the next warning, again and again): it waits until that has been heard `protectMs`, then cuts in.
    const now = this.env?.now?.() ?? 0;
    const heardFor = this.current ? now - this.current.at : Infinity;
    const protect = !!cur && line.warning && !line.force && line.kind === 'caption' && cur.kind === 'caption' && (cur.rank ?? 1) === 0 && heardFor < SPEECH.protectMs && !leadSpeaking;
    if (!cur && this.gapTimer === null) {
      this.start(line, remember);
    } else if (protect && this.env) {
      const speaking = this.current;
      const waiting: Line = { ...line, warning: false, rank: 0, since: now };
      this.hold(waiting);
      this.env.setTimer(() => {
        if (this.current !== speaking || !this.held.includes(waiting) || (waiting.stillShown && !waiting.stillShown())) return;
        this.held = this.held.filter((l) => l !== waiting);
        this.offer({ ...line, force: true }, remember);
      }, SPEECH.protectMs - heardFor);
    } else if (line.warning && !leadSpeaking) {
      // A warning (or a screen line, or "more") cuts in. A screen line drops what was held; behind a caption warning the
      // lines waiting follow it, if still current (keyboard-and-voice playtest: a direction or a Field guide step;
      // playtest 5: a caption too, which may still be read a while after it left the screen, so "The flood passes…"
      // is no longer lost to the silt's warning).
      this.held = line.kind === 'screen' ? [] : this.held;
      if (line.kind === 'screen') this.followers = [];
      this.cut(true);
      this.start(line, remember);
    } else {
      // Never two at once: wait for the line speaking. Of each rank only the newest waits.
      // The line itself waits (a cut timer looks for it among those waiting: SayOptions.cutAfterMs).
      line.since = now;
      this.hold(line);
    }
    return true;
  }

  private start(line: Line, remember = true): void {
    if (!this.env) return;
    this.clearGap();
    if (remember) this.spoken.set(line.key, this.env.now?.() ?? 0);
    const u = this.env.utter(line.text);
    const v = this.voice();
    u.voice = v;
    u.lang = v?.lang ?? 'en-GB';
    u.rate = this.prefs.rate;
    u.volume = Math.max(0, Math.min(1, this.hooks.level()));
    // Only a real end counts as heard: an error or the watchdog moves on without marking it (review 5).
    u.onend = () => this.ended(u, true);
    u.onerror = () => this.ended(u, false);
    const ms = Math.max(SPEECH.watchdog.floorMs, (line.text.length * SPEECH.watchdog.perCharMs) / Math.max(0.1, this.prefs.rate));
    const watchdog = this.env.setTimer(() => this.ended(u, false), ms);
    this.current = { line, u, watchdog, at: this.env.now?.() ?? 0 };
    this.setActive(true);
    try {
      this.env.synth.speak(u);
    } catch {
      this.ended(u, false);
    }
  }

  private ended(u: UtteranceLike, heard: boolean): void {
    const cur = this.current;
    if (!cur || cur.u !== u) return; // a cancelled line's late end
    this.env?.clearTimer(cur.watchdog);
    this.current = null;
    if (heard) this.finished.add(cur.line.key);
    // A screen's further lines come first, then a caption that waited.
    const follow = this.followers.shift();
    let next: Line | undefined = follow;
    while (!next && this.held.length) {
      const h = this.nextHeld() as Line;
      if (!h.stillShown || h.stillShown()) next = h;
    }
    if (next && this.env && (!next.stillShown || next.stillShown())) {
      this.gapLine = next;
      this.gapTimer = this.env.setTimer(() => {
        this.gapTimer = null;
        this.gapLine = null;
        if (!next.stillShown || next.stillShown()) this.start(next);
        else this.setActive(false);
      }, SPEECH.gapMs);
      return;
    }
    this.setActive(false);
  }

  /** Cancel the line speaking. `keepActive` when another starts at once (no duck flicker). */
  private cut(keepActive = false): void {
    this.clearGap();
    const cur = this.current;
    if (!cur) {
      if (!keepActive) this.setActive(false);
      return;
    }
    this.current = null;
    this.env?.clearTimer(cur.watchdog);
    try {
      this.env?.synth.cancel();
    } catch {
      // ignore
    }
    if (!keepActive) this.setActive(false);
  }

  private setActive(on: boolean): void {
    if (on === this.isActive) return;
    this.isActive = on;
    this.hooks.active(on);
  }

  private clearGap(): void {
    if (this.gapTimer === null) return;
    this.env?.clearTimer(this.gapTimer);
    this.gapTimer = null;
    this.gapLine = null;
  }
}

/** The game's one speaker. */
export const speech = new Speaker();
