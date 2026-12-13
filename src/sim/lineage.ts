/**
 * The bloodline across lives: founding fish, records of each life,
 * offspring choice and extinction. Pure data so it can be saved.
 */
import { habitatOffset, makeFish, makeOffspring, populationBv } from './genetics';
import { nextYear, seedPopulation, type Population } from './population';
import { mateShift, type RiverMode } from './riverChange';
import type { Difficulty, Params } from './params';
import { Rng } from './rng';
import { HABITATS, TRAIT_IDS, type DeathCause, type Habitat, type FishIdentity, type Sex, type SpawnResult, type StageId, type TraitValues, type YearConditions } from './types';

export const NAMES = [
  'Alder', 'Tamarack', 'Silt', 'Ember', 'Sedge', 'Rill', 'Shale', 'Willow', 'Tern', 'Fern', 'Cobble', 'Riffle', 'Birch', 'Spruce',
  'Kelp', 'Drift', 'Moss', 'Flint', 'Heron', 'Sorrel', 'Ash', 'Aspen', 'Cedar', 'Larch', 'Rowan', 'Brook', 'Marsh', 'Reed',
  'Basalt', 'Talus', 'Eddy', 'Swale', 'Lichen', 'Juniper', 'Bramble', 'Thistle', 'Wren', 'Osprey', 'Lupine', 'Yarrow', 'Fireweed',
  'Cotton', 'Glacier', 'Tundra', 'Harrow', 'Pebble', 'Crane', 'Loon', 'Sable', 'Hazel', 'Quill', 'Rush', 'Tansy', 'Vetch',
] as const;

export type StartPreset = 'quick' | 'custom' | 'jack';

export interface LifeRecord {
  fishId: string;
  name: string;
  sex: Sex;
  generation: number;
  isJack: boolean | null;
  oceanYears: number | null;
  adultSize: number | null;
  conditions: YearConditions;
  /** Every fish played in this life, including siblings that died; `where: 'lake'` for a death on the lake crossing at the end of the return (schema 7). */
  deaths: { name: string; stage: StageId; cause: DeathCause; where?: 'lake' }[];
  spawned: boolean;
  result: SpawnResult | null;
  isStray: boolean;
  lockedJack: boolean;
  /** The played fish's breeding values (null in records from saves before schema 3). */
  bv: TraitValues | null;
  habitat: Habitat;
  /** Offspring offered after this life's spawn, the chosen one included (schema 3). */
  offspring: OffspringNote[];
  /** Which offspring carried the line on, once chosen. */
  chosenId: string | null;
  /** Years the fish spent in the nursery lake (1 or 2), for the life route map; null when not known (schema 6). */
  lakeYears?: number | null;
  /**
   * Where this fish's life began: 'return' for a stray adult that founded the line, coming in from the sea
   * (lineage.strayAdult.*); 'egg' for every other life (schema 10; records saved before then are 'egg').
   */
  joined?: LifeStart;
}

/** Where a life begins: as an egg in the gravel, or (a stray adult founding a line) at the return, in from the sea. */
export type LifeStart = 'egg' | 'return';

/** What is kept of an offspring on offer, chosen or not, for the family tree and trait history. */
export interface OffspringNote {
  id: string;
  name: string;
  sex: Sex;
  bv: TraitValues;
}

export interface Lineage {
  id: string;
  createdAt: string;
  difficulty: Difficulty;
  seed: number;
  rngState: number;
  generation: number;
  current: FishIdentity;
  conditions: YearConditions;
  records: LifeRecord[];
  extinct: boolean;
  usedNames: string[];
  /** A line founded by a stray after another line died out in the same river (schema 3). */
  ancestor: { id: string; name: string } | null;
  /** The river's run, carried from generation to generation (schema 4). */
  population: Population;
  /** Healthy (the main game) or a changing river, chosen when the line was founded (schema 8; older lines are healthy). */
  riverMode: RiverMode;
  /**
   * The line was founded by a stray adult in from the sea (after a Wild line died out here): its first life starts
   * at the return, not as an egg (schema 10; false for lines before then and for every founded line).
   */
  strayAdult: boolean;
}

/** Whether the line's first life starts at the return: a stray adult's line, before its founder's life is recorded. */
export const startsAsAdult = (l: Pick<Lineage, 'strayAdult' | 'records'>): boolean => !!l.strayAdult && l.records.length === 0;

/** Whether a stray founding a new line on this difficulty arrives as an adult (lineage.strayAdult.*). */
export const strayArrivesAdult = (p: Params, difficulty: Difficulty): boolean =>
  p.get(difficulty === 'wild' ? 'lineage.strayAdult.wild' : 'lineage.strayAdult.fieldGuide') > 0;

/** A lineage is known by its founder's name. */
export const lineageName = (l: Lineage): string => l.usedNames[0] ?? l.records[0]?.name ?? l.current.name;

/** Every name a line has used (its named fish, its records and its current fish), so a stray founding a new line in the same river is offered fresh names (bug hunt 7). */
export const namesTaken = (l: Pick<Lineage, 'usedNames' | 'records' | 'current'>): string[] => [...new Set([...l.usedNames, ...l.records.map((r) => r.name), l.current.name])];

/**
 * Names that are also words the game uses for a danger or an instruction, never suggested (AI first-timer round 4: a
 * first fish called "Silt" in a nest where "silt" is a hazard on screen). They stay in NAMES, so a player may still
 * type one; the naming screen's suggestions and the offspring's names leave them out (review 13: the offspring were
 * still named from the whole list, and the naming screen keeps a chosen offspring's name).
 */
export const HAZARD_NAMES: ReadonlySet<string> = new Set(['Silt', 'Drift', 'Rush', 'Eddy']);
const SUGGESTED: readonly string[] = NAMES.filter((n) => !HAZARD_NAMES.has(n));

export function suggestName(rng: Rng, used: readonly string[]): string {
  const free = SUGGESTED.filter((n) => !used.includes(n));
  if (free.length) return rng.pick(free);
  return `${rng.pick(SUGGESTED)} ${['II', 'III', 'IV', 'V'][rng.int(0, 4)] ?? 'II'}`;
}

export interface FoundOptions {
  preset: StartPreset;
  sex: Sex;
  name: string;
  difficulty: Difficulty;
  seed: number;
  habitat?: Habitat;
  /** For custom starts: trait z-scores the player chose (-2..2). */
  custom?: Partial<TraitValues>;
  /** The changing river mode (off by default). */
  riverMode?: RiverMode;
}

export function foundLineage(p: Params, o: FoundOptions): Lineage {
  const rng = new Rng(o.seed);
  const habitat = o.habitat ?? 'creek';
  let bv = populationBv(p, rng, habitat);
  if (o.preset === 'custom' && o.custom) {
    // Custom values are relative to the chosen habitat's population.
    bv = Object.fromEntries(TRAIT_IDS.map((t) => [t, o.custom?.[t] !== undefined ? o.custom[t] + habitatOffset(p, habitat, t) : bv[t]])) as TraitValues;
  }
  const lockedJack = o.preset === 'jack';
  if (lockedJack) bv.jack = p.get('genetics.jackStartBreedingValue');
  const fish = makeFish(p, rng, { sex: lockedJack ? 'M' : o.sex, name: o.name, generation: 1, bv, lockedJack, habitat });
  const population = seedPopulation(p, rng);
  const riverMode: RiverMode = o.riverMode ?? 'healthy';
  const conditions = nextYear(p, rng, population, 1, riverMode);
  return {
    id: `L${o.seed.toString(36)}`,
    createdAt: new Date().toISOString(),
    difficulty: o.difficulty,
    seed: o.seed,
    rngState: rng.state,
    generation: 1,
    current: fish,
    conditions,
    records: [],
    extinct: false,
    usedNames: [o.name],
    ancestor: null,
    population,
    riverMode,
    strayAdult: false,
  };
}

export function lineageRng(l: Lineage): Rng {
  const r = new Rng(l.seed);
  r.state = l.rngState;
  return r;
}

export function siblingsFor(p: Params, l: Lineage): number {
  return p.get(l.difficulty === 'wild' ? 'lineage.siblings.wild' : 'lineage.siblings.fieldGuide');
}

/** Offspring offered after a successful spawn. */
export function offerOffspring(p: Params, l: Lineage, parent: FishIdentity): FishIdentity[] {
  const rng = lineageRng(l);
  const used = [...l.usedNames];
  // On a changing river the mate comes from a run that hatchery strays have joined (riverChange.mateShift; nothing on a healthy river).
  const shift = mateShift(p, rng, l.conditions);
  const kids = makeOffspring(
    p,
    rng,
    parent,
    p.get('lineage.offspringChoices'),
    () => {
      const n = suggestName(rng, used);
      used.push(n);
      return n;
    },
    shift,
  );
  l.rngState = rng.state;
  const last = l.records.at(-1);
  if (last && last.generation === parent.generation) last.offspring = kids.map((k) => ({ id: k.id, name: k.name, sex: k.sex, bv: { ...k.bv } }));
  return kids;
}

/**
 * The year the next generation will live through, without changing the line:
 * advanceGeneration rolls exactly this year (the same rng state and run history),
 * whichever offspring is chosen. For the offspring cards.
 */
export function peekNextYear(p: Params, l: Lineage, generation = l.generation + 1): YearConditions {
  const population: Population = { history: l.population.history.map((y) => ({ ...y })) };
  return nextYear(p, lineageRng(l), population, generation, l.riverMode);
}

export function recordLife(l: Lineage, rec: LifeRecord): void {
  l.records.push(rec);
}

/** Start the next generation with the chosen offspring, in a new year. */
export function advanceGeneration(p: Params, l: Lineage, chosen: FishIdentity, name: string): void {
  const rng = lineageRng(l);
  const last = l.records.at(-1);
  if (last && last.generation === chosen.generation - 1) {
    last.chosenId = chosen.id;
    const note = last.offspring.find((o) => o.id === chosen.id);
    if (note) note.name = name;
  }
  chosen.name = name;
  l.current = chosen;
  l.generation = chosen.generation;
  l.conditions = nextYear(p, rng, l.population, chosen.generation, l.riverMode);
  l.usedNames.push(name);
  l.rngState = rng.state;
}

/** Field guide: a stray from another stream carries the line on. */
export function strayRescue(p: Params, l: Lineage, name: string): void {
  const rng = lineageRng(l);
  const sex: Sex = rng.chance(0.5) ? 'F' : 'M';
  // A stray comes from another population, possibly from a different kind of spawning ground.
  const habitat = rng.pick(HABITATS);
  l.current = makeFish(p, rng, { sex, name, generation: l.generation + 1, bv: populationBv(p, rng, habitat), isStray: true, habitat });
  l.generation += 1;
  // The stray joins this river's run, so the population carries on.
  l.conditions = nextYear(p, rng, l.population, l.generation, l.riverMode);
  l.usedNames.push(name);
  l.rngState = rng.state;
}

/**
 * After a line dies out (Wild), a new line can start from a stray that has
 * joined the same river: it comes from another population but spawns here.
 * On Wild (lineage.strayAdult.wild) the stray is an adult in from the sea, as
 * real strays are: its life starts at the return (the World fills in its sea
 * years from a typical sea, World.strayAdult), and its young live whole lives here.
 * `chosen` is the sex the player picked for the stray (owner decision 13 Dec); without it the sex is drawn as before.
 * The draw is made either way, so the rest of the stray (traits, the year) is the same whichever sex is chosen.
 */
export function foundFromStray(p: Params, extinct: Lineage, seed: number, name: string, chosen?: Sex): Lineage {
  const rng = new Rng(seed);
  const origin = rng.pick(HABITATS);
  const drawn: Sex = rng.chance(0.5) ? 'F' : 'M';
  const sex: Sex = chosen ?? drawn;
  const fish = makeFish(p, rng, { sex, name, generation: 1, bv: populationBv(p, rng, origin), isStray: true, habitat: extinct.current.habitat });
  // Same river: the run's history carries on from the line that died out, renumbered so this line's first generation is 1.
  const last = extinct.population.history.at(-1)?.generation ?? 0;
  const population: Population = { history: extinct.population.history.map((y) => ({ ...y, generation: y.generation - last })) };
  // Same river, so the same mode: a changing river keeps changing.
  const riverMode: RiverMode = extinct.riverMode ?? 'healthy';
  const conditions = nextYear(p, rng, population, 1, riverMode);
  return {
    id: `L${seed.toString(36)}`,
    createdAt: new Date().toISOString(),
    difficulty: extinct.difficulty,
    seed,
    rngState: rng.state,
    generation: 1,
    current: fish,
    conditions,
    records: [],
    extinct: false,
    usedNames: [name],
    ancestor: { id: extinct.id, name: lineageName(extinct) },
    population,
    riverMode,
    strayAdult: strayArrivesAdult(p, extinct.difficulty),
  };
}

export function markExtinct(l: Lineage): void {
  l.extinct = true;
}
