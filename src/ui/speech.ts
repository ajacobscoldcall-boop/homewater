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
}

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
  private current: { line: Line; u: UtteranceLike; watchdog: unknown } | null = null;
  private held: Line | null = null;
  private gapTimer: unknown = null;
  /** The line waiting out the gap timer. */
  private gapLine: Line | null = null;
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
  caption(id: string, vars: Record<string, string | number>, tier: CaptionTierLike, stillShown?: () => boolean): boolean {
    if (!this.on || this.hooks.recorded(id, vars)) return false;
    const key = lineKey(id, vars);
    if (this.spoken.has(key) && !this.mayRepeat(key, tier)) return false;
    const text = narrationText(id, vars);
    if (!text) return false;
    return this.offer({ key, text, kind: 'caption', warning: tier === 'warning', stillShown });
  }

  /** The player asked for the whole line ("more"): spoken even if heard before, cutting in on any caption speaking. */
  more(id: string, vars: Record<string, string | number>, stillShown?: () => boolean): boolean {
    if (!this.on || this.hooks.recorded(id, vars)) return false;
    const text = narrationText(id, vars);
    if (!text) return false;
    return this.offer({ key: lineKey(id, vars), text, kind: 'caption', warning: true, stillShown });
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
    if (this.held?.kind === 'caption') this.held = null;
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

  private mayRepeat(key: string, tier: CaptionTierLike): boolean {
    const at = this.spoken.get(key);
    const now = this.env?.now?.();
    if (tier === 'science' || at === undefined || now === undefined) return false;
    return now - at >= SPEECH.repeatGapMs;
  }

  /** Stop everything. */
  stop(): void {
    this.held = null;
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
    if (!cur && this.gapTimer === null) {
      this.start(line, remember);
    } else if (line.warning) {
      // A warning (or a screen line, or "more") cuts in; what was held is dropped.
      this.held = null;
      this.cut(true);
      this.start(line, remember);
    } else {
      // Never two at once: wait for the line speaking; only the newest waits.
      this.held = line;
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
    this.current = { line, u, watchdog };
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
    const next = this.held;
    this.held = null;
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
