/**
 * Ask the browser to keep this site's storage (the lineage save) when space runs low: `navigator.storage.persist()`.
 *
 * Asked once per browser, right after a click that starts or continues a line, so Firefox's permission question
 * (if it shows one) follows the player's own action; Chrome decides quietly. Never asked when the API is missing
 * or the storage is already persistent; never awaited by the game; every failure is swallowed. That it asked is
 * remembered in localStorage (`homewater.persistAsked`), not in the save.
 */

export const PERSIST_ASKED_KEY = 'homewater.persistAsked';

/** The parts of `navigator.storage` this uses (fakeable in tests). */
export interface StorageManagerLike {
  persisted?: () => Promise<boolean>;
  persist?: () => Promise<boolean>;
}

/** The parts of localStorage this uses. */
export interface FlagStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type PersistOutcome = 'asked-granted' | 'asked-refused' | 'already' | 'askedBefore' | 'unavailable' | 'failed';

function browserStorage(): StorageManagerLike | undefined {
  try {
    return typeof navigator === 'undefined' ? undefined : (navigator.storage as StorageManagerLike | undefined);
  } catch {
    return undefined;
  }
}

function browserFlags(): FlagStore | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

function askedBefore(flags: FlagStore | undefined): boolean {
  try {
    return flags?.getItem(PERSIST_ASKED_KEY) === '1';
  } catch {
    return false;
  }
}

function markAsked(flags: FlagStore | undefined): void {
  try {
    flags?.setItem(PERSIST_ASKED_KEY, '1');
  } catch {
    // storage unavailable: it may ask again on a later visit, which is harmless
  }
}

/**
 * Ask once for persistent storage. Resolves with what happened; never rejects. Call without awaiting
 * (`void askPersistOnce()`): the game must not wait on it.
 */
export async function askPersistOnce(
  storage: StorageManagerLike | undefined = browserStorage(),
  flags: FlagStore | undefined = browserFlags(),
): Promise<PersistOutcome> {
  try {
    if (askedBefore(flags)) return 'askedBefore';
    if (!storage || typeof storage.persist !== 'function' || typeof storage.persisted !== 'function') {
      return 'unavailable';
    }
    if (await storage.persisted()) {
      markAsked(flags);
      return 'already';
    }
    // Marked before the answer comes, so a question left open (or a reload while it shows) is never asked twice.
    markAsked(flags);
    return (await storage.persist()) ? 'asked-granted' : 'asked-refused';
  } catch {
    return 'failed';
  }
}
