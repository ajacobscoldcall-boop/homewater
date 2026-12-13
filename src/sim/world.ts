/**
 * The simulation world for one life. Pure TypeScript: no rendering, no DOM.
 * The app calls step() at a fixed rate with the player's Intent; the
 * renderer reads the state; the UI drains `events`.
 */
import { makeSibling } from './genetics';
import type { Difficulty, Params } from './params';
import { Rng } from './rng';
import { CHALLENGES, type ChallengeId } from './challenges';
import { STAGES, type Arena, type StageDef } from './stages';
import { SEA_WARMTH_YEARS, validWarmth, type Warmth } from './stages/oceanRoute';
import {
  STAGE_IDS,
  type DeathCause,
  type Entity,
  type EntityKind,
  type FishIdentity,
  type Intent,
  type LifeProgress,
  type SimEvent,
  type SimEventType,
  type SpawnResult,
  type StageId,
  type Vec3,
  type YearConditions,
} from './types';
import { v3 } from './vec';

export type WorldStatus = 'playing' | 'dead' | 'stageComplete' | 'lifeComplete';

export interface Body {
  pos: Vec3;
  vel: Vec3;
  yaw: number;
  pitch: number;
  energy: number;
  /** Visual and physical scale, about 1 = adult. */
  scale: number;
  burst: boolean;
  thrust: number;
}

export interface Checkpoint {
  stageIndex: number;
  marker: number;
  progress: LifeProgress;
}

export interface LifeSetup {
  fish: FishIdentity;
  conditions: YearConditions;
  difficulty: Difficulty;
  siblings: number;
  seed: number;
  startStage?: number;
  firstLife?: boolean;
  /**
   * The fry's teaching Dolly Varden keeps a first life's timing (it waits for the guide's feeding goal, never before
   * `fry.lessonMinFirst`): a first life, and any life the Field guide still guides (AI first-timer round 2b: a guided
   * stray's fry was taken 11 s into the lake). Defaults to `firstLife`.
   */
  lessonGrace?: boolean;
  /** A stand-alone challenge level (challenges/): its StageDef replaces the life's stages; never saved. */
  challenge?: ChallengeId;
  /**
   * A stray adult founding a line (lineage.strayAdult.*): the life starts at the return, in from the sea, with its
   * earlier stages filled in from a typical life elsewhere and a faint memory of this river (imprint.strayAdult).
   */
  strayAdult?: boolean;
}

export const freshProgress = (): LifeProgress => ({
  yolk: 1,
  fryBites: 0,
  fryRichBites: 0,
  oceanBites: 0,
  growthPerf: 0.5,
  isJack: null,
  oceanYears: null,
  adultSize: null,
  fat: 1,
  imprint: 0,
});

export class World {
  readonly rng: Rng;
  readonly dt: number;
  fish: FishIdentity;
  readonly conditions: YearConditions;
  readonly difficulty: Difficulty;
  readonly firstLife: boolean;
  /** The fry lesson's first-life timing (LifeSetup.lessonGrace). */
  readonly lessonGrace: boolean;
  /** The challenge being played, or null for a life (challenges/). */
  readonly challenge: ChallengeId | null;
  /** This fish is a stray adult that founded the line, in from the sea (LifeSetup.strayAdult); its life began at the return. */
  readonly strayAdult: boolean;
  progress: LifeProgress = freshProgress();
  body: Body = { pos: v3(), vel: v3(), yaw: 0, pitch: 0, energy: 1, scale: 1, burst: false, thrust: 0 };
  stageIndex = 0;
  stageTime = 0;
  time = 0;
  /** Stage-specific scratch state. */
  stage: Record<string, unknown> = {};
  arena!: Arena;
  entities: Entity[] = [];
  events: SimEvent[] = [];
  status: WorldStatus = 'playing';
  deathCause: DeathCause | null = null;
  /**
   * A caption id saying why this fish died more exactly than its cause's line, when the stage knows (AI Wild playtest
   * 3: a male whose female spawned with another was told "the season ended"). Not saved; the death screen falls back
   * to the cause's line.
   */
  deathLine: string | null = null;
  /**
   * How this fish died on the grounds after it had spawned (AI Wild playtest 7: a female who laid and covered her eggs
   * and was then taken by a bear was treated as never having spawned). Her eggs are in the gravel, so her life ends as a
   * spawned life (`finishLife`), and this names the death for the result's detail and the post-spawn sequence. Not
   * saved; null for every other end. `spawn.afterSpawnDeath.enabled` 0 restores the old death.
   */
  afterSpawnDeath: DeathCause | null = null;
  siblingsLeft: number;
  checkpoint: Checkpoint;
  spawnResult: SpawnResult | null = null;
  /**
   * Values one stage hands to the next within this fish's life that are not
   * saved (e.g. the heat toll carried up the river, heatToll.ts). Cleared for a
   * sibling, a restored save or a playtest jump, whose next stage then derives them.
   */
  carry: { heatToll?: number } = {};
  /**
   * Ocean warmth rolled for each sea year when this life first reached the sea
   * (ocean.ts). Kept for a sibling and saved with the life (saves schema 9), so a
   * resume at an ocean checkpoint keeps the years already rolled; null until then.
   */
  seaWarmth: Warmth[] | null = null;
  /**
   * This fish restarts the nest after a brood-mate died in it (a sibling at the egg stage's checkpoint). Not saved:
   * continueWithSibling sets it, and App sets it before restore() from the life's saved deaths. On a difficulty with
   * `alevin.siblingShortNest.<difficulty>` on, the nest then plays as in a later life (eggThreats.ts `fullNest`).
   */
  nestRetry = false;
  /**
   * The home river's mouth and which branch at the fork is home, as this life's first fish to reach the return found
   * them (return.ts init). Not saved and not in the determinism snapshot: a sibling resuming on the return is given the
   * same (`return.siblingSameHome`), so its brood-mate's tried branch is still the wrong one (AI Wild playtest 6: a
   * sibling went up the branch its line had already tried). A playtest jump and a restored save clear it.
   */
  homeWater: { mouth: number; side: 1 | -1 } | null = null;
  private nextEntityId = 1;
  private shownOnce = new Set<string>();

  constructor(
    readonly p: Params,
    setup: LifeSetup,
  ) {
    this.rng = new Rng(setup.seed);
    this.dt = 1 / p.get('sim.stepHz');
    this.fish = setup.fish;
    this.conditions = setup.conditions;
    this.difficulty = setup.difficulty;
    this.firstLife = setup.firstLife ?? false;
    this.lessonGrace = setup.lessonGrace ?? this.firstLife;
    this.challenge = setup.challenge ?? null;
    this.siblingsLeft = this.challenge ? 0 : setup.siblings;
    this.strayAdult = !this.challenge && !!setup.strayAdult;
    // A challenge plays as the adult stage it is drawn like (the return: an adult fish in fresh water).
    const returnAt = STAGE_IDS.indexOf('return');
    if (this.strayAdult) this.fillStrayAdult(returnAt);
    const start = this.strayAdult ? returnAt : (setup.startStage ?? (this.challenge ? returnAt : 0));
    this.checkpoint = { stageIndex: start, marker: 0, progress: { ...this.progress } };
    this.startStage(start, 0);
  }

  /**
   * A stray adult's life before it came in from the sea, filled in as a typical life elsewhere (the same values a
   * playtest jump uses: lake and sea growth, then its role, sea years and adult size decided as for any fish), with
   * this river's smell only faintly known (imprint.strayAdult): it was born in another river.
   */
  private fillStrayAdult(upTo: number): void {
    for (let i = 0; i < upTo; i++) STAGES[STAGE_IDS[i] as StageId].fillProgress?.(this);
    this.progress.imprint = this.p.get('imprint.strayAdult');
  }

  get stageId(): StageId {
    return STAGE_IDS[this.stageIndex] as StageId;
  }

  get stageDef(): StageDef {
    if (this.challenge) return CHALLENGES[this.challenge];
    return STAGES[this.stageId];
  }

  startStage(index: number, marker: number): void {
    this.stageIndex = index;
    this.stageTime = 0;
    this.stage = {};
    this.entities = [];
    this.status = 'playing';
    this.deathCause = null;
    this.deathLine = null;
    this.afterSpawnDeath = null;
    this.body = { pos: v3(), vel: v3(), yaw: 0, pitch: 0, energy: 1, scale: 1, burst: false, thrust: 0 };
    const def = this.stageDef;
    this.arena = def.arena(this);
    // A stray adult comes in from the sea to a river it was not born in: its own opening line, said before the
    // lines the return's start emits (the track's), so it is seen first (stray adult playtest).
    const strayIntro = marker === 0 && this.strayAdult && this.stageId === 'return';
    if (strayIntro) this.emit('caption', 'return.introStray');
    def.init(this, marker);
    // The stage's opening line describes its start; a sibling or reload at a mid-stage checkpoint starts elsewhere,
    // and its stage card already says where (bug hunt 4: "Nearing the coast" for a fish starting in the lake).
    if (marker === 0 && !strayIntro) this.emit('caption', def.intro ?? `${this.stageId}.intro`);
  }

  step(intent: Intent): void {
    if (this.status !== 'playing') return;
    this.time += this.dt;
    this.stageTime += this.dt;
    this.stageDef.step(this, intent, this.dt);
    if (this.entities.length > 400) this.entities = this.entities.filter((e) => e.alive);
  }

  emit(type: SimEventType, key?: string, vars?: Record<string, string | number>): void {
    const ev: SimEvent = { t: this.time, type };
    if (key !== undefined) ev.key = key;
    if (vars !== undefined) ev.vars = vars;
    this.events.push(ev);
  }

  /** Emit a caption or warning only the first time in this world. */
  emitOnce(type: SimEventType, key: string, vars?: Record<string, string | number>): void {
    if (this.shownOnce.has(key)) return;
    this.shownOnce.add(key);
    this.emit(type, key, vars);
  }

  drainEvents(): SimEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  spawn(kind: EntityKind, pos: Vec3, extra: Partial<Entity> = {}): Entity {
    const e: Entity = { id: this.nextEntityId++, kind, pos, vel: v3(), yaw: 0, radius: 0.5, state: 'idle', timer: 0, alive: true, ...extra };
    this.entities.push(e);
    return e;
  }

  live(kind: EntityKind): Entity[] {
    return this.entities.filter((e) => e.alive && e.kind === kind);
  }

  die(cause: DeathCause, line?: string): void {
    if (this.status !== 'playing') return;
    this.status = 'dead';
    this.deathCause = cause;
    this.deathLine = line ?? null;
    this.emit('death', `death.${cause}`);
  }

  /** Mark a mid-stage checkpoint the next sibling resumes from. */
  setCheckpoint(marker: number): void {
    if (this.checkpoint.stageIndex === this.stageIndex && this.checkpoint.marker >= marker) return;
    this.checkpoint = { stageIndex: this.stageIndex, marker, progress: { ...this.progress } };
    this.emit('checkpoint', `${this.stageId}.checkpoint`);
  }

  completeStage(): void {
    if (this.status !== 'playing') return;
    this.status = 'stageComplete';
    this.emit('stageComplete', this.stageId);
  }

  /** Move to the next stage after a stageComplete. Returns false at the end of life. */
  advance(): boolean {
    if (this.status !== 'stageComplete' || this.challenge) return false;
    const next = this.stageIndex + 1;
    if (next >= STAGE_IDS.length) return false;
    this.checkpoint = { stageIndex: next, marker: 0, progress: { ...this.progress } };
    this.startStage(next, 0);
    return true;
  }

  canContinueWithSibling(): boolean {
    return this.status === 'dead' && this.siblingsLeft > 0;
  }

  /** Replace a dead fish with a sibling at the last checkpoint. */
  continueWithSibling(name: string): FishIdentity {
    if (!this.canContinueWithSibling()) throw new Error('No sibling available');
    this.siblingsLeft -= 1;
    const sib = makeSibling(this.p, this.rng, this.fish, name);
    // Siblings share the fate decided so far (jack status, ocean years) from the checkpoint.
    this.fish = sib;
    this.progress = { ...this.checkpoint.progress };
    // One-time captions are per fish: a sibling sees them again.
    this.shownOnce.clear();
    this.carry = {};
    if (STAGE_IDS[this.checkpoint.stageIndex] === 'egg') this.nestRetry = true;
    this.startStage(this.checkpoint.stageIndex, this.checkpoint.marker);
    return sib;
  }

  finishLife(result: SpawnResult): void {
    if (this.status !== 'playing') return;
    this.spawnResult = result;
    this.status = 'lifeComplete';
    this.emit('lifeComplete');
  }

  /** Resume a saved life at a checkpoint, with the sea years' warmth if the life had reached the sea. */
  restore(cp: Checkpoint, seaWarmth: Warmth[] | null = null): void {
    // A damaged list (a hand-edited or damaged save) is dropped here, not only when the ocean starts: a resume past
    // the sea never re-rolls it, and a number or an object kept on the World made every later save throw (review 6).
    this.seaWarmth = validWarmth(seaWarmth, SEA_WARMTH_YEARS) ? [...seaWarmth] : null;
    this.homeWater = null;
    this.checkpoint = { stageIndex: cp.stageIndex, marker: cp.marker, progress: { ...cp.progress } };
    this.progress = { ...cp.progress };
    this.carry = {};
    this.startStage(cp.stageIndex, cp.marker);
  }

  /** Playtest helper: finish the current stage as a success. */
  debugComplete(): void {
    if (this.status !== 'playing') return;
    this.stageDef.debugComplete(this);
  }

  /** Playtest helper: jump to a stage with plausible progress. */
  debugJumpTo(index: number): void {
    for (let i = 0; i < index; i++) {
      const def = STAGES[STAGE_IDS[i] as StageId];
      def.fillProgress?.(this);
    }
    this.checkpoint = { stageIndex: index, marker: 0, progress: { ...this.progress } };
    this.carry = {};
    this.seaWarmth = null;
    this.nestRetry = false;
    this.homeWater = null;
    this.startStage(index, 0);
  }

  /** A short readable summary for the playtest feedback button. */
  summary(): Record<string, unknown> {
    return {
      stage: this.stageId,
      stageTime: Number(this.stageTime.toFixed(1)),
      status: this.status,
      deathCause: this.deathCause,
      fish: { name: this.fish.name, sex: this.fish.sex, generation: this.fish.generation, lockedJack: this.fish.lockedJack, z: this.fish.z },
      progress: this.progress,
      conditions: this.conditions,
      difficulty: this.difficulty,
      siblingsLeft: this.siblingsLeft,
      body: { pos: this.body.pos, energy: Number(this.body.energy.toFixed(2)) },
    };
  }
}
