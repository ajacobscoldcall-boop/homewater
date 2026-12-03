import { afterEach, describe, expect, it, vi } from 'vitest';
import { foundLineage } from '../../src/sim/lineage';
import { clearSave, readSave, saveProblem, saveReadFailed, SCHEMA_VERSION, writeSave, type SaveFile } from '../../src/save/save';
import { params } from './helpers';

// Where a save lands when IndexedDB is missing or misbehaves, as it can in Safari (a transaction aborted
// without an error event, a lost connection) or a private window: never hang, never lose the save.

const save = (at: string, name = 'Alder'): SaveFile => ({
  schemaVersion: SCHEMA_VERSION,
  savedAt: at,
  game: 'homewater',
  lineage: foundLineage(params(), { preset: 'quick', sex: 'F', name, difficulty: 'fieldGuide', seed: 4 }),
  life: null,
  pendingOffspring: null,
  archive: [],
});

function fakeLocalStorage(): Map<string, string> {
  const m = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  });
  return m;
}

type Mode = 'ok' | 'abort' | 'throw';
/** A minimal IndexedDB: one store, requests settle on a later tick; `mode` makes every transaction succeed, abort silently or throw. */
function fakeIndexedDB(mode: () => Mode): Map<string, unknown> {
  const data = new Map<string, unknown>();
  const later = (f: () => void) => setTimeout(f, 0);
  const db = {
    closed: 0,
    close() {
      this.closed++;
    },
    transaction() {
      if (mode() === 'throw') throw new Error('Connection to Indexed Database server lost');
      const tx: Record<string, (() => void) | null> = { oncomplete: null, onerror: null, onabort: null };
      const finish = (req: { onsuccess: (() => void) | null }, apply: () => void) => {
        later(() => {
          if (mode() === 'abort') return tx.onabort?.();
          apply();
          req.onsuccess?.();
          tx.oncomplete?.();
        });
      };
      const store = {
        put(v: unknown, k: string) {
          const req = { onsuccess: null as (() => void) | null, result: k };
          finish(req, () => data.set(k, structuredClone(v)));
          return req;
        },
        get(k: string) {
          const req = { onsuccess: null as (() => void) | null, result: undefined as unknown };
          finish(req, () => (req.result = data.get(k)));
          return req;
        },
        delete(k: string) {
          const req = { onsuccess: null as (() => void) | null, result: undefined };
          finish(req, () => data.delete(k));
          return req;
        },
      };
      return { ...tx, objectStore: () => store, set oncomplete(f: () => void) { tx.oncomplete = f; }, set onerror(f: () => void) { tx.onerror = f; }, set onabort(f: () => void) { tx.onabort = f; } };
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

afterEach(() => vi.unstubAllGlobals());

describe('save storage', () => {
  it('without IndexedDB, saves go to localStorage and come back', async () => {
    const ls = fakeLocalStorage();
    vi.stubGlobal('indexedDB', undefined);
    await writeSave(save('2026-11-28T00:00:00.000Z'));
    expect(ls.has('homewater.save')).toBe(true);
    expect((await readSave())?.lineage.current.name).toBe('Alder');
    await clearSave();
    expect(await readSave()).toBeNull();
  });

  it('a working IndexedDB keeps the save there, with a newer backup copy in localStorage', async () => {
    const ls = fakeLocalStorage();
    ls.set('homewater.save', JSON.stringify(save('2026-01-01T00:00:00.000Z', 'Old')));
    const idb = fakeIndexedDB(() => 'ok');
    await writeSave(save('2026-11-28T00:00:00.000Z'));
    expect(idb.has('current')).toBe(true);
    expect(JSON.parse(ls.get('homewater.save')!).lineage.current.name).toBe('Alder');
    expect((await readSave())?.lineage.current.name).toBe('Alder');
  });

  it('a read that fails is not "no save": the localStorage copy is found (review fix)', async () => {
    fakeLocalStorage();
    let m: Mode = 'ok';
    fakeIndexedDB(() => m);
    await writeSave(save('2026-11-28T00:00:00.000Z', 'Kept'));
    m = 'abort';
    expect((await readSave())?.lineage.current.name).toBe('Kept');
  });

  it('a newer copy that cannot be read does not hide an older one that can (bug hunt 5)', async () => {
    const ls = fakeLocalStorage();
    fakeIndexedDB(() => 'ok');
    await writeSave(save('2026-11-01T00:00:00.000Z', 'Older'));
    // A newer copy in localStorage that fails to migrate (here: not version-stamped).
    ls.set('homewater.save', JSON.stringify({ ...save('2026-11-28T00:00:00.000Z', 'Broken'), schemaVersion: 0 }));
    expect((await readSave())?.lineage.current.name).toBe('Older');
  });

  it('when both stores fail, the load says it failed instead of "no save" (review 4)', async () => {
    fakeLocalStorage();
    let m: Mode = 'ok';
    fakeIndexedDB(() => m);
    await writeSave(save('2026-11-28T00:00:00.000Z', 'Kept'));
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem() {}, removeItem() {} });
    m = 'abort';
    expect(await readSave()).toBeNull();
    expect(saveReadFailed()).toBe(true);
    m = 'ok';
    expect((await readSave())?.lineage.current.name).toBe('Kept');
    expect(saveReadFailed()).toBe(false);
    // No IndexedDB at all and nothing saved is simply "no save".
    vi.stubGlobal('indexedDB', undefined);
    fakeLocalStorage();
    expect(await readSave()).toBeNull();
    expect(saveReadFailed()).toBe(false);
  });

  it('IndexedDB that cannot be opened is not a failed read; no store at all, or a save that will not open, says so (bug hunt 6)', async () => {
    const blockedDb = { open() { throw new DOMException('blocked', 'SecurityError'); } };
    // A first visit where IndexedDB is blocked but localStorage works: nothing saved, no warning.
    fakeLocalStorage();
    vi.stubGlobal('indexedDB', blockedDb);
    expect(await readSave()).toBeNull();
    expect(saveProblem()).toBe('none');
    expect(saveReadFailed()).toBe(false);
    // ...and a save made there comes back from localStorage.
    await writeSave(save('2026-11-28T00:00:00.000Z', 'Kept'));
    expect((await readSave())?.lineage.current.name).toBe('Kept');
    // Both blocked: nothing can be kept, and the title says that rather than "could not be read".
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() {} });
    expect(await readSave()).toBeNull();
    expect(saveProblem()).toBe('noStorage');
    expect(saveReadFailed()).toBe(false);
    // A copy is there but none migrates (a newer version's save, or damaged text): a failed read, not "no save".
    const ls = fakeLocalStorage();
    fakeIndexedDB(() => 'ok');
    ls.set('homewater.save', JSON.stringify({ ...save('2026-11-28T00:00:00.000Z'), schemaVersion: SCHEMA_VERSION + 50 }));
    expect(await readSave()).toBeNull();
    expect(saveProblem()).toBe('unknown');
    expect(saveReadFailed()).toBe(true);
    ls.set('homewater.save', '{"schemaVersion": 7, "lineage": ');
    expect(await readSave()).toBeNull();
    expect(saveReadFailed()).toBe(true);
  });

  it('a transaction that aborts without an error (or a lost connection) neither hangs nor loses the save', async () => {
    for (const bad of ['abort', 'throw'] as const) {
      const ls = fakeLocalStorage();
      let m: Mode = 'ok';
      fakeIndexedDB(() => m);
      await writeSave(save('2026-11-01T00:00:00.000Z', 'First'));
      m = bad;
      await writeSave(save('2026-11-28T00:00:00.000Z', 'Second'));
      expect(ls.has('homewater.save')).toBe(true);
      // IndexedDB still holds the older copy; the newer one wins whichever store it is in.
      m = 'ok';
      expect((await readSave())?.lineage.current.name).toBe('Second');
    }
  });
});

describe('save storage: a bad copy (review 4)', () => {
  it('a newer copy that cannot be read (corrupt, or from a newer game) does not hide a good older one', async () => {
    for (const bad of [{ schemaVersion: SCHEMA_VERSION, savedAt: '2026-12-01T00:00:00.000Z', game: 'homewater' }, { ...save('2026-12-01T00:00:00.000Z'), schemaVersion: SCHEMA_VERSION + 5 }]) {
      // The bad copy in localStorage, the good one in IndexedDB...
      let ls = fakeLocalStorage();
      fakeIndexedDB(() => 'ok');
      await writeSave(save('2026-11-28T00:00:00.000Z', 'Good'));
      ls.set('homewater.save', JSON.stringify(bad));
      expect((await readSave())?.lineage.current.name).toBe('Good');
      // ...and the other way round.
      ls = fakeLocalStorage();
      const idb = fakeIndexedDB(() => 'ok');
      ls.set('homewater.save', JSON.stringify(save('2026-11-28T00:00:00.000Z', 'Good')));
      idb.set('current', bad);
      expect((await readSave())?.lineage.current.name).toBe('Good');
    }
  });
});
