/**
 * Saves the lineage in IndexedDB (falling back to localStorage), with a
 * schema version and migrations, plus export and import as a .json file.
 * Saves store seeds and trait values, not derived data.
 */
import paramFile from '../data/params.json';
import type { Lineage } from '../sim/lineage';
import { Params, type Difficulty, type ParamFile } from '../sim/params';
import { populationFromConditions, yearFromPopulation } from '../sim/population';
import type { Warmth } from '../sim/stages/oceanRoute';
import type { FishIdentity, YearConditions } from '../sim/types';
import type { Checkpoint } from '../sim/world';

export const SCHEMA_VERSION = 10;

export interface LifeSave {
  checkpoint: Checkpoint;
  siblingsLeft: number;
  firstLife: boolean;
  /** Seed for this life's world. */
  seed: number;
  /** Fish played so far in this life who died. */
  deaths: Lineage['records'][number]['deaths'];
  /** Years in the nursery lake once the fish has left it (1 or 2), for the life route map; null before then or when not known (schema 6). */
  lakeYears?: number | null;
  /** Ocean warmth rolled for each sea year once the life reached the sea, so a reload in the ocean keeps it; null before then or when not known (schema 9). */
  seaWarmth?: Warmth[] | null;
}

export interface SaveFile {
  schemaVersion: number;
  savedAt: string;
  game: 'homewater';
  lineage: Lineage;
  life: LifeSave | null;
  /** Offspring offered at the end of a life, while the player is still choosing (schema 2). */
  pendingOffspring: FishIdentity[] | null;
  /** Archived lineages (extinct or replaced), newest first, kept short. */
  archive: Lineage[];
}

type Migration = (old: Record<string, unknown>) => Record<string, unknown>;

/** migrations[n] upgrades a save from version n to n + 1. */
const migrations: Record<number, Migration> = {
  // 1 -> 2: the offspring choice is saved, so a reload at that screen reopens it.
  1: (old) => ({ ...old, pendingOffspring: null }),
  // 2 -> 3: life records keep traits, habitat and the offspring on offer; lineages may name an ancestor line.
  2: (old) => {
    const pending = Array.isArray(old.pendingOffspring) ? (old.pendingOffspring as FishIdentity[]) : null;
    const lineage = old.lineage ? upgradeLineage3(old.lineage as Record<string, unknown>, old.life ? null : pending) : old.lineage;
    const archive = Array.isArray(old.archive) ? (old.archive as Record<string, unknown>[]).map((l) => upgradeLineage3(l, null)) : [];
    return { ...old, lineage, archive };
  },
  // 3 -> 4: lineages carry the river's population; old saves get one rebuilt from their recorded run sizes.
  3: (old) => {
    const lineage = old.lineage ? upgradeLineage4(old.lineage as Record<string, unknown>) : old.lineage;
    const archive = Array.isArray(old.archive) ? (old.archive as Record<string, unknown>[]).map(upgradeLineage4) : [];
    return { ...old, lineage, archive };
  },
  // 4 -> 5: life progress gains the imprint (how well the fish learned home); a life saved before then gets an average one.
  4: (old) => {
    const life = old.life as { checkpoint?: { progress?: Record<string, unknown> } } | null | undefined;
    const progress = life?.checkpoint?.progress;
    if (!life || !progress || typeof progress.imprint === 'number') return old;
    return { ...old, life: { ...life, checkpoint: { ...life.checkpoint, progress: { ...progress, imprint: averageImprint() } } } };
  },
  // 5 -> 6: life records and the life in progress note the years spent in the lake (route map); older ones are not known.
  5: (old) => {
    const lineage = old.lineage ? upgradeLineage6(old.lineage as Record<string, unknown>) : old.lineage;
    const archive = Array.isArray(old.archive) ? (old.archive as Record<string, unknown>[]).map(upgradeLineage6) : [];
    const life = old.life && typeof old.life === 'object' ? { lakeYears: null, ...(old.life as Record<string, unknown>) } : old.life;
    return { ...old, lineage, archive, life };
  },
  // 6 -> 7: a death may note where on the return it happened (`where: 'lake'`, the lake crossing); older deaths don't say, which reads as the river.
  6: (old) => old,
  // 7 -> 8: lineages say whether their river is healthy or changing (the changing river mode); older lines are healthy.
  // Year conditions and population years gain optional change fields (absent on a healthy river), so nothing else moves.
  7: (old) => {
    const lineage = old.lineage ? upgradeLineage8(old.lineage as Record<string, unknown>) : old.lineage;
    const archive = Array.isArray(old.archive) ? (old.archive as Record<string, unknown>[]).map(upgradeLineage8) : [];
    return { ...old, lineage, archive };
  },
  // 8 -> 9: the life in progress keeps the ocean warmth rolled for each sea year (a reload at an ocean checkpoint
  // keeps it). A life saved before then doesn't know it (null): if it reloads in the ocean, the years are rolled as
  // they always were, so warm and cool years keep their odds rather than all reading typical.
  8: (old) => {
    const life = old.life && typeof old.life === 'object' ? { seaWarmth: null, ...(old.life as Record<string, unknown>) } : old.life;
    return { ...old, life };
  },
  // 9 -> 10: a line may be founded by a stray adult in from the sea (Wild, lineage.strayAdult.wild), whose first life
  // starts at the return; lineages say so (`strayAdult`) and life records say where each life began (`joined`). Every
  // line and life saved before then began as an egg, stray founders included, so their maps and trees stay as drawn.
  // An extinct line waiting on the stray offer needs nothing: its stray is founded from it afresh.
  9: (old) => {
    const lineage = old.lineage ? upgradeLineage10(old.lineage as Record<string, unknown>) : old.lineage;
    const archive = Array.isArray(old.archive) ? (old.archive as Record<string, unknown>[]).map(upgradeLineage10) : [];
    return { ...old, lineage, archive };
  },
};

/** Schema 10 lineage: not founded by a stray adult, and every recorded life began as an egg. */
function upgradeLineage10(l: Record<string, unknown>): Record<string, unknown> {
  const records = Array.isArray(l.records) ? (l.records as Record<string, unknown>[]).map((r) => ({ joined: 'egg', ...r })) : l.records;
  return { strayAdult: false, ...l, records };
}

/** Schema 8 lineage: a river mode, healthy for every line founded before the mode existed. */
function upgradeLineage8(l: Record<string, unknown>): Record<string, unknown> {
  return { riverMode: 'healthy', ...l };
}

/** Schema 6 lineage: records gain lakeYears, unknown (null) for lives recorded before. */
function upgradeLineage6(l: Record<string, unknown>): Record<string, unknown> {
  const records = Array.isArray(l.records) ? (l.records as Record<string, unknown>[]).map((r) => ({ lakeYears: null, ...r })) : l.records;
  return { ...l, records };
}

/** Schema 4 lineage: a population rebuilt from the run sizes it has already lived through. */
function upgradeLineage4(l: Record<string, unknown>): Record<string, unknown> {
  if (l.population) return l;
  const difficulty: Difficulty = l.difficulty === 'wild' ? 'wild' : 'fieldGuide';
  const p = new Params(paramFile as ParamFile, difficulty);
  const records = Array.isArray(l.records) ? (l.records as { generation: number; conditions: YearConditions }[]) : [];
  const byGen = new Map<number, YearConditions>();
  for (const r of records) if (r?.conditions) byGen.set(r.generation, r.conditions);
  const generation = Number(l.generation) || 1;
  const current = l.conditions as YearConditions | undefined;
  if (current) byGen.set(generation, current);
  const years = [...byGen.entries()].sort((a, b) => a[0] - b[0]).map(([g, conditions]) => ({ generation: g, conditions }));
  const population = populationFromConditions(p, years);
  const now = population.history.find((y) => y.generation === generation);
  return { ...l, population, conditions: current && now ? yearFromPopulation(current, now) : current };
}

/** The imprint given to lives saved before imprinting (params: imprint.default). */
function averageImprint(): number {
  const e = (paramFile as { params: { id: string; value: number }[] }).params.find((x) => x.id === 'imprint.default');
  if (!e) throw new Error('params.json lacks imprint.default');
  return e.value;
}

/** Schema 3 lineage: older records get the new fields with what can be recovered. */
function upgradeLineage3(l: Record<string, unknown>, pending: FishIdentity[] | null): Record<string, unknown> {
  const current = l.current as FishIdentity | undefined;
  const habitat = current?.habitat ?? 'creek';
  const records = Array.isArray(l.records) ? (l.records as Record<string, unknown>[]) : [];
  const upgraded = records.map((r, i) => {
    const last = i === records.length - 1;
    // A pending choice belongs to the last life: keep it so the tree can show the offspring.
    const offspring = last && pending ? pending.map((k) => ({ id: k.id, name: k.name, sex: k.sex, bv: k.bv })) : [];
    return { bv: null, habitat, chosenId: null, ...r, offspring: Array.isArray(r.offspring) ? r.offspring : offspring };
  });
  return { ancestor: null, ...l, records: upgraded };
}

export function migrate(raw: unknown): SaveFile {
  if (!raw || typeof raw !== 'object') throw new Error('Not a Homewater save.');
  let data = raw as Record<string, unknown>;
  if (data.game !== 'homewater') throw new Error('Not a Homewater save.');
  let v = Number(data.schemaVersion);
  if (!Number.isInteger(v) || v < 1) throw new Error('Save has no valid version.');
  if (v > SCHEMA_VERSION) throw new Error('This save comes from a newer version of the game.');
  while (v < SCHEMA_VERSION) {
    const m = migrations[v];
    if (!m) throw new Error(`No upgrade path from save version ${v}.`);
    data = m(data);
    v += 1;
    data.schemaVersion = v;
  }
  const lineage = data.lineage as Lineage | undefined;
  if (!lineage || typeof lineage !== 'object' || !lineage.current || !Array.isArray(lineage.records)) throw new Error('Save is missing its lineage.');
  return data as unknown as SaveFile;
}

const DB = 'homewater';
const STORE = 'saves';
const KEY = 'current';
const LS_KEY = 'homewater.save';

/** How long to wait for IndexedDB to open before using localStorage instead (some WebKit builds never answer). */
const OPEN_TIMEOUT_MS = 4000;

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (db: IDBDatabase | null) => {
      if (settled) {
        // A connection that opened after we gave up: close it.
        try {
          db?.close();
        } catch {
          // ignore
        }
        return;
      }
      settled = true;
      resolve(db);
    };
    const timer = setTimeout(() => finish(null), OPEN_TIMEOUT_MS);
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => {
        clearTimeout(timer);
        finish(req.result);
      };
      req.onerror = () => {
        clearTimeout(timer);
        finish(null);
      };
      // Another tab holds an older version open: fall back rather than wait.
      req.onblocked = () => {
        clearTimeout(timer);
        finish(null);
      };
    } catch {
      clearTimeout(timer);
      finish(null);
    }
  });
}

/**
 * One request in its own transaction; resolves with its result, or `undefined` if it failed. Safari can abort a
 * transaction (or have lost its connection) without an error event, so abort and a synchronous throw count as
 * failures too, and the connection is closed when done.
 */
function inStore<T>(db: IDBDatabase, mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  return new Promise((resolve) => {
    let result: T | undefined;
    const done = (v: T | undefined) => {
      try {
        db.close();
      } catch {
        // already closed
      }
      resolve(v);
    };
    try {
      const tx = db.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      req.onsuccess = () => (result = req.result);
      tx.oncomplete = () => done(result === undefined ? (null as T) : result);
      tx.onerror = () => done(undefined);
      tx.onabort = () => done(undefined);
    } catch {
      done(undefined);
    }
  });
}

/**
 * localStorage flag: IndexedDB has held a save in this browser. If IndexedDB later won't open and no other copy
 * loads, the title warns instead of offering New lineage as if nothing were saved (a save that lived only in
 * IndexedDB, when the localStorage copy did not fit; review 5). Cleared with the save.
 */
const DB_HELD = 'homewater.save.inDb';
function lsFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}
function setLsFlag(key: string, on: boolean): void {
  try {
    if (on) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch {
    // storage unavailable
  }
}

export async function writeSave(save: SaveFile): Promise<void> {
  const db = await openDb();
  if (db) {
    const put = await inStore(db, 'readwrite', (st) => st.put(save, KEY));
    if (put !== undefined) setLsFlag(DB_HELD, true);
  }
  // Always keep a copy in localStorage as well (when it fits): if IndexedDB is missing, a write fails, or a later
  // read fails (Safari can abort a transaction without an error), the newer copy is still found on load.
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(save));
  } catch {
    // Storage unavailable or full (private window). IndexedDB holds it, or export keeps the lineage.
  }
}

/**
 * Why the last readSave found no save it could load, when a save may well be there (the title says so, so
 * New lineage doesn't quietly replace it; review 4, bug hunt 6):
 * - `unreadable`: IndexedDB opened but the read failed (twice), and no localStorage copy loaded;
 * - `unknown`: a saved copy is there but none migrates (a save from a newer version of the game, or damaged);
 * - `noStorage`: neither IndexedDB nor localStorage can be used, so nothing is kept between visits.
 * IndexedDB that cannot be opened at all is not a failed read: writes then go to localStorage only, so that
 * copy (or its absence) is the whole story.
 */
export type SaveProblem = 'none' | 'unreadable' | 'unknown' | 'noStorage';
let problem: SaveProblem = 'none';
export const saveProblem = (): SaveProblem => problem;
/** True when the title should warn that a saved lineage could not be loaded. */
export const saveReadFailed = (): boolean => problem === 'unreadable' || problem === 'unknown';

export async function readSave(): Promise<SaveFile | null> {
  problem = 'none';
  // Reading the global can itself throw (blocked site data in some browsers): treat that as no IndexedDB (review 5).
  let hasDb = false;
  try {
    hasDb = typeof indexedDB !== 'undefined' && !!indexedDB;
  } catch {
    hasDb = false;
  }
  let opened = false;
  // A failed read (undefined) is not "no save" (null): try once more before treating it as missing.
  const readDb = async (): Promise<unknown> => {
    if (!hasDb) return null;
    const db = await openDb();
    if (db) opened = true;
    return db ? inStore(db, 'readonly', (st) => st.get(KEY)) : undefined;
  };
  let got = await readDb();
  // Retry only a read that failed after the database opened: one that never opened has already waited out
  // OPEN_TIMEOUT_MS, and a second wait doubled the blank page at boot and at every return to the title (review 5).
  if (got === undefined && opened) got = await readDb();
  const dbFailed = got === undefined && opened;
  const dbMissing = got === undefined && !opened;
  const fromDb: unknown = got ?? null;
  // No IndexedDB, or a write fell back to localStorage: take whichever copy is newer.
  let fromLs: unknown = null;
  let lsBlocked = false;
  try {
    const s = localStorage.getItem(LS_KEY);
    try {
      fromLs = s ? JSON.parse(s) : null;
    } catch {
      fromLs = { damaged: true };
    }
  } catch {
    lsBlocked = true;
  }
  const at = (v: unknown) => String((v as { savedAt?: unknown } | null)?.savedAt ?? '');
  // Newest first; if that copy can't be read (it fails to migrate), the other one still loads.
  const copies = [fromDb, fromLs].filter((v) => !!v).sort((a, b) => (at(b) > at(a) ? 1 : at(b) < at(a) ? -1 : 0));
  for (const raw of copies) {
    try {
      return migrate(raw);
    } catch {
      // try the older copy
    }
  }
  // A failed IndexedDB read says "reload to try again" even beside an unreadable localStorage copy (review 5: a
  // damaged copy there made it "a newer version", though a reload may well read IndexedDB). The same holds when
  // IndexedDB has held a save before and now won't open (`DB_HELD`): its copy may be the only one.
  const heldBefore = dbMissing && lsFlag(DB_HELD);
  if (dbFailed || (heldBefore && !copies.length)) problem = 'unreadable';
  else if (copies.length) problem = 'unknown';
  else if (lsBlocked && (dbMissing || !hasDb)) problem = 'noStorage';
  return null;
}

export async function clearSave(): Promise<void> {
  const db = await openDb();
  if (db) await inStore(db, 'readwrite', (st) => st.delete(KEY));
  setLsFlag(DB_HELD, false);
  try {
    localStorage.removeItem(LS_KEY);
  } catch {
    // ignore
  }
}

export function exportSave(save: SaveFile): void {
  const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const name = save.lineage.current.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  a.download = `homewater-lineage-gen${save.lineage.generation}-${name}.json`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1000);
}

export async function importSave(file: File): Promise<SaveFile> {
  const text = await file.text();
  return migrate(JSON.parse(text));
}

/** How many past lineages a save keeps for the Lineages page and records. */
export const ARCHIVE_LIMIT = 20;

/** Put a lineage at the front of the archive, replacing an older copy of the same line. */
export function addToArchive(archive: readonly Lineage[], l: Lineage): Lineage[] {
  return [l, ...archive.filter((a) => a.id !== l.id)].slice(0, ARCHIVE_LIMIT);
}
