import { describe, expect, it } from 'vitest';
import { askPersistOnce, PERSIST_ASKED_KEY, type FlagStore, type StorageManagerLike } from '../../src/save/persist';

/** A localStorage stand-in. */
function flags(init: Record<string, string> = {}): FlagStore & { data: Record<string, string> } {
  const data = { ...init };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
}

/** A navigator.storage stand-in that counts persist() calls. */
function storage(persisted: boolean, grant: boolean | 'throw' = true): StorageManagerLike & { asks: number } {
  const s = {
    asks: 0,
    persisted: async () => persisted,
    persist: async () => {
      s.asks++;
      if (grant === 'throw') throw new Error('refused');
      return grant;
    },
  };
  return s;
}

describe('asking for persistent storage', () => {
  it('asks once when not persistent, and remembers it asked', async () => {
    const st = storage(false, true);
    const fl = flags();
    expect(await askPersistOnce(st, fl)).toBe('asked-granted');
    expect(st.asks).toBe(1);
    expect(fl.data[PERSIST_ASKED_KEY]).toBe('1');
    expect(await askPersistOnce(st, fl)).toBe('askedBefore');
    expect(st.asks).toBe(1);
  });

  it('a refusal is remembered too: never asked again', async () => {
    const st = storage(false, false);
    const fl = flags();
    expect(await askPersistOnce(st, fl)).toBe('asked-refused');
    expect(await askPersistOnce(st, fl)).toBe('askedBefore');
    expect(st.asks).toBe(1);
  });

  it('does not ask when the storage is already persistent', async () => {
    const st = storage(true);
    expect(await askPersistOnce(st, flags())).toBe('already');
    expect(st.asks).toBe(0);
  });

  it('does not ask when the API is missing (and does not mark it asked)', async () => {
    const fl = flags();
    expect(await askPersistOnce(undefined, fl)).toBe('unavailable');
    expect(await askPersistOnce({ persist: async () => true }, fl)).toBe('unavailable');
    expect(fl.data[PERSIST_ASKED_KEY]).toBeUndefined();
  });

  it('does not ask a browser that was asked on an earlier visit', async () => {
    const st = storage(false);
    expect(await askPersistOnce(st, flags({ [PERSIST_ASKED_KEY]: '1' }))).toBe('askedBefore');
    expect(st.asks).toBe(0);
  });

  it('swallows every failure', async () => {
    expect(await askPersistOnce(storage(false, 'throw'), flags())).toBe('failed');
    const broken: StorageManagerLike = { persisted: () => Promise.reject(new Error('x')), persist: async () => true };
    expect(await askPersistOnce(broken, flags())).toBe('failed');
    const throwing: FlagStore = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    // localStorage blocked: it still asks (it just can't remember having asked).
    const st = storage(false);
    expect(await askPersistOnce(st, throwing)).toBe('asked-granted');
    expect(await askPersistOnce(st, undefined)).toBe('asked-granted');
  });

  it('runs with the real globals (none in Node) without throwing', async () => {
    await expect(askPersistOnce()).resolves.toBeTypeOf('string');
  });
});
