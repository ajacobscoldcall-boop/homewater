import { afterEach, describe, expect, it, vi } from 'vitest';
import { foundLineage } from '../../src/sim/lineage';
import { readSave, saveProblem, SCHEMA_VERSION, writeSave, type SaveFile } from '../../src/save/save';
import { parseSpeechPrefs, Speaker, type SpeechEnv, type UtteranceLike } from '../../src/ui/speech';
import { params } from './helpers';

// Review 5 (docs/review5.md): an independent read of bug hunt 6 and the performance pass. Each test fails on the
// code before the fix.

const save = (at: string, name = 'Alder'): SaveFile => ({
  schemaVersion: SCHEMA_VERSION,
  savedAt: at,
  game: 'homewater',
  lineage: foundLineage(params(), { preset: 'quick', sex: 'F', name, difficulty: 'fieldGuide', seed: 4 }),
  life: null,
  pendingOffspring: null,
  archive: [],
});

function fakeLocalStorage(failFor: (k: string) => boolean = () => false): Map<string, string> {
  const m = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (failFor(k)) throw new DOMException('full', 'QuotaExceededError');
      m.set(k, v);
    },
    removeItem: (k: string) => void m.delete(k),
  });
  return m;
}

/** IndexedDB whose database opens and whose transactions all succeed, or all abort silently. */
function fakeIndexedDB(abort: () => boolean): Map<string, unknown> {
  const data = new Map<string, unknown>();
  const later = (f: () => void) => setTimeout(f, 0);
  const db = {
    close() {},
    transaction() {
      const tx: Record<string, unknown> = {};
      const run = (req: { onsuccess?: () => void }, apply: () => void) =>
        later(() => {
          if (abort()) return (tx.onabort as () => void)?.();
          apply();
          req.onsuccess?.();
          (tx.oncomplete as () => void)?.();
        });
      tx.objectStore = () => ({
        put(v: unknown, k: string) {
          const req = { result: k } as { result: unknown; onsuccess?: () => void };
          run(req, () => data.set(k, structuredClone(v)));
          return req;
        },
        get(k: string) {
          const req = { result: undefined } as { result: unknown; onsuccess?: () => void };
          run(req, () => (req.result = data.get(k)));
          return req;
        },
      });
      return tx;
    },
  };
  vi.stubGlobal('indexedDB', {
    open() {
      const req: Record<string, unknown> = { result: db };
      later(() => (req.onsuccess as () => void)?.());
      return req;
    },
  });
  return data;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete (globalThis as { indexedDB?: unknown }).indexedDB;
});

describe('review 5: saves', () => {
  it('IndexedDB that never answers holds the load up once, not twice (finding 1)', async () => {
    vi.useFakeTimers();
    fakeLocalStorage();
    vi.stubGlobal('indexedDB', { open: () => ({}) }); // no event ever fires
    let done = false;
    void readSave().then(() => (done = true));
    await vi.advanceTimersByTimeAsync(4100);
    expect(done).toBe(true);
    expect(saveProblem()).toBe('none');
  });

  it('reading the indexedDB global itself can throw: the load still finishes (finding 2)', async () => {
    fakeLocalStorage();
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      get() {
        throw new DOMException('The operation is insecure.', 'SecurityError');
      },
    });
    await expect(readSave()).resolves.toBeNull();
    expect(saveProblem()).toBe('none');
  });

  it('a damaged localStorage copy beside a failed IndexedDB read says "reload", not "a newer version" (finding 4)', async () => {
    const ls = fakeLocalStorage();
    let abort = false;
    fakeIndexedDB(() => abort);
    await writeSave(save('2026-11-28T00:00:00.000Z', 'Kept'));
    ls.set('homewater.save', '{"schemaVersion": 8, "lineage": ');
    abort = true;
    expect(await readSave()).toBeNull();
    expect(saveProblem()).toBe('unreadable');
  });

  it('a save kept only in IndexedDB is not offered up for replacement when IndexedDB later will not open (finding 5)', async () => {
    // The localStorage copy did not fit (the play log can fill it); the small flag did.
    fakeLocalStorage((k) => k === 'homewater.save');
    fakeIndexedDB(() => false);
    await writeSave(save('2026-11-28T00:00:00.000Z', 'OnlyInDb'));
    expect((await readSave())?.lineage.current.name).toBe('OnlyInDb');
    vi.stubGlobal('indexedDB', { open() { throw new DOMException('blocked', 'SecurityError'); } });
    expect(await readSave()).toBeNull();
    expect(saveProblem()).toBe('unreadable');
  });
});

describe('review 5: speech', () => {
  function speaker() {
    let speaking: UtteranceLike[] = [];
    const timers: (() => void)[] = [];
    const env: SpeechEnv = {
      synth: {
        speak: (u: UtteranceLike) => void speaking.push(u),
        cancel: () => {
          const q = speaking;
          speaking = [];
          for (const u of q) u.onerror?.({ error: 'interrupted' });
        },
        getVoices: () => [],
      } as unknown as SpeechEnv['synth'],
      utter: (text) => ({ text, voice: null, rate: 1, volume: 1, lang: '', onend: null, onerror: null }),
      setTimer: (f) => timers.push(f),
      clearTimer: () => undefined,
      now: () => 0,
    };
    const s = new Speaker(env, { level: () => 1, active: () => undefined, recorded: () => false, load: () => ({ ...parseSpeechPrefs(null), on: true }), save: () => undefined });
    return { s, next: () => speaking.shift(), timers };
  }

  it('the whole line read through "more" counts as hearing its short line (finding 6)', () => {
    const { s, next } = speaker();
    s.more('ocean.seal', {});
    next()?.onend?.();
    expect(s.heard('ocean.seal.short')).toBe(true);
  });

  it('a line that failed, or that the watchdog gave up on, was not heard (finding 6)', () => {
    const { s, next, timers } = speaker();
    s.caption('ocean.homePull', {}, 'science');
    next()?.onerror?.({ error: 'synthesis-failed' });
    expect(s.heard('ocean.homePull')).toBe(false);
    s.caption('fry.leave', {}, 'science');
    timers.at(-1)?.(); // the watchdog: no end event ever came
    expect(s.heard('fry.leave')).toBe(false);
  });
});
