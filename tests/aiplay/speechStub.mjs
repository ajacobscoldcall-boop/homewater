// A stand-in for the browser's speech (Web Speech API) for the AI play harness, so a playtester can "hear" what
// Read captions aloud says. Headless Chromium has no voices; this fake has three English voices and one French one
// (so the game's voice picker has something to sort), speaks nothing, and logs every line instead.
//
// How it works:
// - `installSpeechStub` runs in the page before the game loads (server.mjs passes it to addInitScript when started
//   with `--speech`). It replaces `window.speechSynthesis` and `window.SpeechSynthesisUtterance`.
// - `speak(u)` queues the utterance as a real browser does; the head of the queue "plays" for an estimated time
//   (SPEECH_MS_PER_CHAR per character divided by the utterance's rate, plus a short floor) on the page's own timers.
//   The harness runs Playwright's fake clock, so a line takes that long in game-clock time and turns that pass less
//   time leave it still speaking, as a listener would find. Then `onend` fires and the next queued line starts.
// - `cancel()` stops the line speaking (logged as cut, with how much of it had been heard) and drops the queue, firing
//   `onerror` with `interrupted`, as Chromium does.
// - Every event goes to `window.__speechLog` as { t, ev, text, rate, voice, heard }, where t is the page clock in ms
//   (Date.now under the fake clock) and ev is `speak` (queued), `start`, `end` or `cut`.
// - `drainSpeech` (passed to page.evaluate) returns the entries logged since the last call; server.mjs prints them
//   in each turn's report as HEARD lines and appends them to <out>/speech.log.

/** Runs in the page (addInitScript). The argument is the speaking speed model in ms per character at rate 1. */
export function installSpeechStub(msPerChar = 62) {
  const log = [];
  window.__speechLog = log;
  window.__speechRead = 0;
  const voices = [
    { name: 'Stub Daniel', lang: 'en-GB', voiceURI: 'stub-daniel', localService: true, default: true },
    { name: 'Stub Samantha', lang: 'en-US', voiceURI: 'stub-samantha', localService: true, default: false },
    { name: 'Stub Online English', lang: 'en-AU', voiceURI: 'stub-online', localService: false, default: false },
    { name: 'Stub Thomas', lang: 'fr-FR', voiceURI: 'stub-thomas', localService: true, default: false },
  ];
  class Utterance {
    constructor(text) {
      this.text = String(text ?? '');
      this.voice = null;
      this.rate = 1;
      this.volume = 1;
      this.pitch = 1;
      this.lang = '';
      this.onstart = null;
      this.onend = null;
      this.onerror = null;
    }
  }
  const listeners = [];
  let cur = null; // { u, timer, began, ms }
  const queue = [];
  const entry = (ev, u, extra = {}) =>
    log.push({ t: Date.now(), ev, text: u.text, rate: Math.round(u.rate * 100) / 100, voice: u.voice?.name ?? null, vol: Math.round(u.volume * 100) / 100, ...extra });
  const next = () => {
    if (cur || !queue.length) return;
    const u = queue.shift();
    const ms = Math.max(600, (u.text.length * msPerChar) / Math.max(0.1, u.rate || 1) + 250);
    cur = { u, began: Date.now(), ms, timer: 0 };
    entry('start', u, { ms: Math.round(ms) });
    try {
      u.onstart?.({});
    } catch {
      // the page's handler threw; a real browser carries on
    }
    cur.timer = setTimeout(() => {
      const done = cur;
      cur = null;
      entry('end', done.u);
      try {
        done.u.onend?.({});
      } catch {
        // as above
      }
      next();
    }, ms);
  };
  const synth = {
    get speaking() {
      return !!cur;
    },
    get pending() {
      return queue.length > 0;
    },
    paused: false,
    speak(u) {
      entry('speak', u);
      queue.push(u);
      next();
    },
    cancel() {
      const dropped = queue.splice(0);
      if (cur) {
        const c = cur;
        cur = null;
        clearTimeout(c.timer);
        entry('cut', c.u, { heard: Math.min(1, Math.round(((Date.now() - c.began) / c.ms) * 100) / 100) });
        try {
          c.u.onerror?.({ error: 'interrupted' });
        } catch {
          // as above
        }
      }
      for (const u of dropped) {
        entry('cut', u, { heard: 0 });
        try {
          u.onerror?.({ error: 'canceled' });
        } catch {
          // as above
        }
      }
    },
    pause() {},
    resume() {},
    getVoices() {
      return voices.slice();
    },
    addEventListener(type, cb) {
      if (type === 'voiceschanged') listeners.push(cb);
    },
    removeEventListener() {},
    onvoiceschanged: null,
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = Utterance;
}

/** Runs in the page (page.evaluate): the log entries since the last call. */
export function drainSpeech() {
  const log = window.__speechLog ?? [];
  const from = window.__speechRead ?? 0;
  window.__speechRead = log.length;
  return log.slice(from);
}

/** One log entry as a line of text; `t0` is the page clock at the harness's start, so times read as game seconds. */
export function formatSpeech(e, t0 = 0) {
  const t = ((e.t - t0) / 1000).toFixed(1);
  const extra = e.ev === 'cut' ? ` (cut, ${Math.round((e.heard ?? 0) * 100)}% heard)` : e.ev === 'start' ? ` (~${(e.ms / 1000).toFixed(1)} s)` : '';
  return `${t}s ${e.ev.toUpperCase()}${extra}: "${e.text}"${e.ev === 'speak' && e.rate !== 1 ? ` rate ${e.rate}` : ''}`;
}
