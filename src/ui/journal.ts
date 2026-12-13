/**
 * The field journal: short entries of deeper science that unlock the first
 * time the player experiences something (a predator, a death, a stage, a
 * life-history turn). Entries live in src/data/journal.json. Which ones are
 * unlocked is kept per browser in localStorage, not in the save file, so it
 * carries across lineages and needs no save migration. Everything works
 * without storage; unlocks then last only for the session.
 */
import journalFile from '../data/journal.json';
import type { SimEvent, StageId } from '../sim/types';

export interface JournalEntry {
  id: string;
  stage: StageId;
  title: string;
  text: string;
  /** Trigger keys; any one of them unlocks the entry. */
  unlock: string[];
  /** "How true is this?": on entries tagged simplified or device in src/data/claims.json. */
  howTrue?: string;
}

/** A published source on the journal's Sources page; src/data/claims.json cites it as `src:<id>`. */
export interface JournalSource {
  id: string;
  /** Author and year, as shown under an entry. */
  short: string;
  cite: string;
  about: string;
}

export interface JournalFact {
  title: string;
  text: string;
}

export interface JournalData {
  facts: { title: string; intro: string; items: JournalFact[] };
  entries: JournalEntry[];
  sources: { title: string; intro: string; items: JournalSource[] };
}

export const JOURNAL = journalFile as unknown as JournalData;

const STORAGE_KEY = 'homewater.journal';

/**
 * The trigger keys an event stands for. Captions, reveals and spawns use
 * their caption id; warnings become 'warning.<kind>'; deaths keep their
 * 'death.<cause>' key; a spawn also gives 'spawned.<habitat>'; the end of a
 * life gives 'life.complete'.
 */
export function triggersFor(ev: SimEvent, ctx: { habitat?: string } = {}): string[] {
  switch (ev.type) {
    case 'caption':
    case 'reveal':
    case 'death':
      return ev.key ? [ev.key] : [];
    case 'spawned':
      return [...(ev.key ? [ev.key] : []), ...(ctx.habitat ? [`spawned.${ctx.habitat}`] : [])];
    case 'warning':
      return ev.key ? [`warning.${ev.key}`] : [];
    case 'lifeComplete':
      return ['life.complete'];
    default:
      return [];
  }
}

/** Entries that the triggers unlock and that are not unlocked yet, in journal order. */
export function newlyUnlocked(entries: readonly JournalEntry[], unlocked: ReadonlySet<string>, triggers: Iterable<string>): JournalEntry[] {
  const fired = new Set(triggers);
  if (fired.size === 0) return [];
  return entries.filter((e) => !unlocked.has(e.id) && e.unlock.some((t) => fired.has(t)));
}

/** Minimal storage interface, so tests can pass a fake and the game can pass none. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStore(): KeyValueStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export class FieldJournal {
  readonly unlocked = new Set<string>();
  private readonly store: KeyValueStore | null;

  constructor(
    store: KeyValueStore | null | undefined = undefined,
    readonly data: JournalData = JOURNAL,
  ) {
    this.store = store === undefined ? defaultStore() : store;
    try {
      const raw = this.store?.getItem(STORAGE_KEY);
      const ids = raw ? (JSON.parse(raw) as unknown) : [];
      if (Array.isArray(ids)) for (const id of ids) if (typeof id === 'string') this.unlocked.add(id);
    } catch {
      // Unreadable or blocked storage: start empty.
    }
  }

  /** Unlock whatever these triggers unlock. Returns the entries that are new. */
  record(triggers: Iterable<string>): JournalEntry[] {
    const fresh = newlyUnlocked(this.data.entries, this.unlocked, triggers);
    if (!fresh.length) return fresh;
    for (const e of fresh) this.unlocked.add(e.id);
    try {
      this.store?.setItem(STORAGE_KEY, JSON.stringify([...this.unlocked]));
    } catch {
      // Storage full or blocked: keep the unlocks for this session only.
    }
    return fresh;
  }

  /** Feed simulation events; returns newly unlocked entries. */
  recordEvents(events: readonly SimEvent[], ctx: { habitat?: string } = {}, onlyEntry?: string): JournalEntry[] {
    const triggers = events.flatMap((ev) => triggersFor(ev, ctx));
    if (onlyEntry === undefined) return this.record(triggers);
    // Only that entry's own triggers count (a challenge must not unlock the lineage's entries).
    const own = new Set(this.data.entries.find((e) => e.id === onlyEntry)?.unlock ?? []);
    return this.record(triggers.filter((t) => own.has(t)));
  }

  get total(): number {
    return this.data.entries.length;
  }

  get count(): number {
    return this.data.entries.filter((e) => this.unlocked.has(e.id)).length;
  }
}

