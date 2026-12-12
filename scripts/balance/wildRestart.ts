/**
 * Wild restart options (a study for the owner, not part of the report): what a lost
 * Wild line costs a player, and five ways to make it cost less.
 *
 * A "career" is one player's run of Wild lines: a fresh lineage, and each time a
 * line dies out, "A stray from this river" founds the next one (foundFromStray), as
 * the game does. A career stops starting new lines after --budget minutes of play;
 * a line already started is played to its end (extinct, or --gens generations), so
 * no line is cut short. Every option plays the same seeds (the same founders,
 * years and bot dice) until its rule first makes a difference.
 *
 *   npx vite-node scripts/balance/wildRestart.ts -- all 60 --workers 3 --out docs/balance/wild-restart.json
 *   npx vite-node scripts/balance/wildRestart.ts -- current,grace 10 --budget 60
 *   (options: a comma list of names from OPTIONS or "all"; then careers per skill;
 *    --budget 90 (minutes), --gens 10, --seed 20261212, --workers 3)
 *   npx vite-node scripts/balance/wildRestart.ts -- --screen   (the screen-player model only, no bots)
 *
 * Harness only: the options are applied here, through the public World and lineage
 * API (a sibling count, World.siblingsLeft, World.debugJumpTo for a later start),
 * never by editing src/ or params.json.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { foundFromStray, foundLineage, markExtinct, offerOffspring, recordLife, advanceGeneration, siblingsFor, type Lineage } from '../../src/sim/lineage';
import { Rng } from '../../src/sim/rng';
import { STAGE_IDS, type StageId } from '../../src/sim/types';
import { World } from '../../src/sim/world';
import { Bot } from './bots';
import { hashSeed, paramsFor } from './play';
import { SKILLS, SKILL_NAMES, type SkillName } from './skills';

export interface RestartOption {
  /** One plain sentence for the owner. */
  label: string;
  /** Siblings in a line's first life (later lives keep the game's number). */
  firstLifeSiblings?: number;
  /** Once per line: if its first life would end before the sea, one more brood-mate carries on from the checkpoint. */
  graceBeforeSea?: boolean;
  /**
   * Where a stray line's first fish starts: the egg (today), the stage where the last
   * line's last fish died, the smolt run, or the lake once any fish of the player's
   * has come through the nest, or (adult) as a stray adult in the home river's approach (the return).
   */
  strayStart: 'egg' | 'died' | 'smolt' | 'fryAfterEgg' | 'adult';
}

export const OPTIONS: Record<string, RestartOption> = {
  current: { label: 'As now: a stray line starts as an egg, two siblings.', strayStart: 'egg' },
  died: { label: 'A stray joins the line at the stage where the last line died.', strayStart: 'died' },
  smolt: { label: 'A stray joins the line on the smolt run.', strayStart: 'smolt' },
  first3: { label: "A line's first life has three siblings; later lives two.", strayStart: 'egg', firstLifeSiblings: 3 },
  grace: { label: "A line's first life gets one more sibling, once, if it would end before the sea.", strayStart: 'egg', graceBeforeSea: true },
  skipEgg: { label: 'Once the player has come through the nest, a stray line starts as a fry in the lake.', strayStart: 'fryAfterEgg' },
  adult: { label: 'A stray line starts as what a stray really is: an adult coming home from the sea to this river (the return).', strayStart: 'adult' },
  graceSkip: { label: 'Both the grace sibling and the stray starting as a fry (grace + skipEgg).', strayStart: 'fryAfterEgg', graceBeforeSea: true },
};

const OCEAN = STAGE_IDS.indexOf('ocean');
const MAX_ATTEMPT_SECONDS = 400;

interface LifeOut {
  /** Seconds of play in this life. */
  seconds: number;
  /** Seconds into this life when the ocean / return stage first began, or null. */
  seaAt: number | null;
  returnAt: number | null;
  completed: boolean;
  timeout: boolean;
  /** Stage of the last attempt (where the brood's last fish died, for a lost life). */
  lastStage: StageId;
  eggDone: boolean;
  fishUsed: number;
  graceUsed: boolean;
  /** Per-attempt record: stage, outcome, seconds. */
  attempts: { stage: StageId; ok: boolean; s: number }[];
}

function playOne(w: World, bot: Bot, grace: boolean): LifeOut {
  const attempts: LifeOut['attempts'] = [];
  let seconds = 0;
  let seaAt: number | null = null;
  let returnAt: number | null = null;
  let eggDone = false;
  let fishUsed = 1;
  let graceUsed = false;
  let timeout = false;
  const maxSteps = Math.round(MAX_ATTEMPT_SECONDS / w.dt);
  let sib = 0;
  for (;;) {
    bot.begin();
    if (w.stageId === 'ocean' && seaAt === null) seaAt = seconds;
    if (w.stageId === 'return' && returnAt === null) returnAt = seconds;
    let steps = 0;
    while (w.status === 'playing' && steps < maxSteps) {
      w.step(bot.act(w));
      steps++;
      if ((steps & 255) === 0) w.drainEvents();
    }
    w.drainEvents();
    seconds += w.stageTime;
    attempts.push({ stage: w.stageId, ok: w.status === 'stageComplete' || w.status === 'lifeComplete', s: Math.round(w.stageTime) });
    if (w.stageId === 'egg' && w.status === 'stageComplete') eggDone = true;
    if (w.status === 'playing') {
      timeout = true;
      break;
    }
    if (w.status === 'lifeComplete') break;
    if (w.status === 'stageComplete') {
      if (!w.advance()) break;
      continue;
    }
    if (!w.canContinueWithSibling() && grace && !graceUsed && w.stageIndex < OCEAN) {
      w.siblingsLeft += 1;
      graceUsed = true;
    }
    if (!w.canContinueWithSibling()) break;
    w.continueWithSibling(`Sib${++sib}`);
    fishUsed++;
  }
  return { seconds, seaAt, returnAt, completed: w.status === 'lifeComplete', timeout, lastStage: w.stageId, eggDone, fishUsed, graceUsed, attempts };
}

export interface LineOut {
  /** 0 for the player's first (founded) line, then each stray line. */
  index: number;
  /** Stage the line's first fish started at. */
  start: StageId;
  /** Career minutes when the line began. */
  beganMin: number;
  /** Generations played (1 = only the first life). */
  gens: number;
  firstLifeSea: boolean;
  firstLifeSpawned: boolean;
  /** Generation at which it died out, or null (reached --gens). */
  extinctAt: number | null;
  /** Minutes of play in the line. */
  minutes: number;
  /** Fish used in the first life (first fish plus siblings). */
  firstLifeFish: number;
  graceUsed: boolean;
  /** Stage where the line's last fish died (lost lines). */
  diedAt: StageId | null;
  spawns: number;
  timeouts: number;
}

export interface CareerOut {
  option: string;
  skill: SkillName;
  index: number;
  /** Career minutes of play before the first fish of any line reached the sea, or null. */
  firstSeaMin: number | null;
  /** Career minutes before the first fish began the return / first spawned, or null. */
  firstReturnMin: number | null;
  firstSpawnMin: number | null;
  /** Lines begun before the first fish reached the sea (1 = the first line). */
  linesToSea: number | null;
  /** Fish played before the first reached the sea (counting that one). */
  fishToSea: number | null;
  minutes: number;
  spawns: number;
  lines: LineOut[];
  /** Seconds per stage attempt by stage and outcome, for the screen model's later stages. */
  attempts: Record<string, { ok: number; dead: number; okS: number; deadS: number }>;
}

export function playCareer(optName: string, skill: SkillName, index: number, seed: number, budgetMin: number, gens: number): CareerOut {
  const opt = OPTIONS[optName];
  if (!opt) throw new Error(`Unknown option ${optName}`);
  const p = paramsFor('wild');
  const r = new Rng(hashSeed(seed, 'career', skill, index));
  let l: Lineage = foundLineage(p, { preset: 'quick', sex: r.chance(0.5) ? 'F' : 'M', name: 'Line', difficulty: 'wild', seed: r.int(1, 2 ** 31) });
  const out: CareerOut = { option: optName, skill, index, firstSeaMin: null, firstReturnMin: null, firstSpawnMin: null, linesToSea: null, fishToSea: null, minutes: 0, spawns: 0, lines: [], attempts: {} };
  let seconds = 0;
  let eggDone = false;
  let fishSoFar = 0;
  let lastDied: StageId = 'egg';
  let names = 0;
  for (let li = 0; ; li++) {
    let start: StageId = 'egg';
    if (li > 0) {
      if (opt.strayStart === 'died') start = lastDied;
      else if (opt.strayStart === 'smolt') start = 'smolt';
      else if (opt.strayStart === 'fryAfterEgg' && eggDone) start = 'fry';
      else if (opt.strayStart === 'adult') start = 'return';
    }
    const line: LineOut = { index: li, start, beganMin: seconds / 60, gens: 0, firstLifeSea: false, firstLifeSpawned: false, extinctAt: null, minutes: 0, firstLifeFish: 0, graceUsed: false, diedAt: null, spawns: 0, timeouts: 0 };
    const lineStart = seconds;
    for (let g = 0; g < gens; g++) {
      const first = l.records.length === 0;
      const siblings = first && opt.firstLifeSiblings !== undefined ? opt.firstLifeSiblings : siblingsFor(p, l);
      // The game's own stray adult (lineage.strayAdult.wild, World.strayAdult) for option (f); the other options
      // start the stray's line as an egg (foundFromStray's flag cleared below) or by a playtest jump.
      const w = new World(p, { fish: l.current, conditions: l.conditions, difficulty: 'wild', siblings, seed: r.int(1, 2 ** 31), firstLife: first, strayAdult: first && l.strayAdult });
      if (first && start !== 'egg' && !w.strayAdult) w.debugJumpTo(STAGE_IDS.indexOf(start));
      const bot = new Bot(SKILLS[skill], r.int(1, 2 ** 31));
      const life = playOne(w, bot, first && !!opt.graceBeforeSea);
      for (const a of life.attempts) {
        const k = `${a.stage}${first ? '' : ':later'}`;
        const s = (out.attempts[k] ??= { ok: 0, dead: 0, okS: 0, deadS: 0 });
        if (a.ok) {
          s.ok++;
          s.okS += a.s;
        } else {
          s.dead++;
          s.deadS += a.s;
        }
      }
      if (life.seaAt !== null && out.firstSeaMin === null) {
        out.firstSeaMin = (seconds + life.seaAt) / 60;
        out.linesToSea = li + 1;
        // Fish before this life plus the fish of this life up to the first ocean attempt.
        const upTo = life.attempts.findIndex((a) => a.stage === 'ocean');
        const deadBefore = life.attempts.slice(0, upTo).filter((a) => !a.ok).length;
        out.fishToSea = fishSoFar + deadBefore + 1;
      }
      if (life.returnAt !== null && out.firstReturnMin === null) out.firstReturnMin = (seconds + life.returnAt) / 60;
      if (life.completed && out.firstSpawnMin === null) out.firstSpawnMin = (seconds + life.seconds) / 60;
      fishSoFar += life.fishUsed;
      seconds += life.seconds;
      eggDone ||= life.eggDone;
      line.gens++;
      if (life.timeout) line.timeouts++;
      if (first) {
        line.firstLifeSea = life.seaAt !== null;
        line.firstLifeSpawned = life.completed;
        line.firstLifeFish = life.fishUsed;
        line.graceUsed = life.graceUsed;
      }
      recordLife(l, {
        fishId: w.fish.id,
        name: w.fish.name,
        sex: w.fish.sex,
        generation: w.fish.generation,
        isJack: w.progress.isJack,
        oceanYears: w.progress.oceanYears,
        adultSize: w.progress.adultSize,
        conditions: w.conditions,
        deaths: [],
        spawned: life.completed,
        result: w.spawnResult,
        isStray: w.fish.isStray,
        lockedJack: w.fish.lockedJack,
        bv: { ...w.fish.bv },
        habitat: w.fish.habitat,
        offspring: [],
        chosenId: null,
      });
      if (life.completed) {
        line.spawns++;
        out.spawns++;
        if (g === gens - 1) break;
        const kids = offerOffspring(p, l, w.fish);
        const kid = kids[r.int(0, kids.length)];
        if (!kid) throw new Error('no offspring');
        advanceGeneration(p, l, kid, `K${++names}`);
      } else {
        markExtinct(l);
        line.extinctAt = g + 1;
        line.diedAt = life.lastStage;
        lastDied = life.lastStage;
        break;
      }
    }
    line.minutes = (seconds - lineStart) / 60;
    out.lines.push(line);
    if (line.extinctAt === null) break; // the line lasted --gens generations: the career's story is told
    if (seconds / 60 >= budgetMin) break;
    l = foundFromStray(p, l, r.int(1, 2 ** 31), `S${++names}`);
    // Since 12 Dec the game's Wild stray is an adult (option f). Every other option starts its stray line as the study did.
    if (opt.strayStart !== 'adult') l.strayAdult = false;
  }
  out.minutes = seconds / 60;
  return out;
}

// ---------------------------------------------------------------------------------------------
// The screen-player model: the same restart rules applied to stage odds and times taken from the
// two round-two Wild playtests (docs/aiplay/wildgamer2.md, wildgamer2b.md), for the stages they
// played for real (egg, lake, smolt run). Small samples: odds are (deaths + 1) / (tries + 2).
// It answers only "how long until the sea" and "how often does a line's first life reach it".

export const SCREEN = {
  /**
   * Per-try death chance. The playtests' real tries (deaths/tries) were egg 2/7, lake 6/10, smolt run 6/7 (`raw`);
   * `die` softens these small samples as (deaths + 1) / (tries + 2).
   */
  die: { egg: 3 / 9, fry: 7 / 12, smolt: 7 / 9 } as Record<string, number>,
  raw: { egg: 2 / 7, fry: 6 / 10, smolt: 6 / 7 } as Record<string, number>,
  /** Seconds of play: a first life's whole nest, a sibling's or a later nest, a death in the nest. */
  eggFirst: 102,
  eggShort: 57,
  eggDead: 48,
  /** Lake: through both summers; a death there (the playtests' median, the replayed Larch left out). */
  fryOk: 200,
  fryDead: 35,
  /** Smolt run: through to the sea; a death on it. */
  smoltOk: 75,
  smoltDead: 65,
};

// SCREEN_DIE='egg=0.29,fry=0.6,smolt=0.86' tries other odds (sensitivity).
for (const kv of (process.env.SCREEN_DIE ?? '').split(',').filter(Boolean)) {
  const [k, v] = kv.split('=');
  if (!k || !Number.isFinite(Number(v))) throw new Error(`Bad SCREEN_DIE entry ${kv}`);
  SCREEN.die[k] = Number(v);
}

export interface ScreenOut {
  option: string;
  careers: number;
  firstSeaMin: number[];
  linesToSea: number[];
  fishToSea: number[];
  firstLifeSea: number;
  lines: number;
}

/** One screen player's career, until the first fish reaches the sea (or 40 lines). */
function screenCareer(opt: RestartOption, r: Rng, die: Record<string, number>): { min: number; lines: number; fish: number; firstLifeSea: boolean[] } {
  const order = ['egg', 'fry', 'smolt'];
  let t = 0;
  let fish = 0;
  let eggDone = false;
  let lastDied = 'egg';
  const fl: boolean[] = [];
  for (let li = 0; li < 40; li++) {
    let stage = 0;
    if (li > 0) {
      if (opt.strayStart === 'died') stage = order.indexOf(lastDied);
      else if (opt.strayStart === 'smolt') stage = 2;
      else if (opt.strayStart === 'fryAfterEgg' && eggDone) stage = 1;
      else if (opt.strayStart === 'adult') return { min: Number.NaN, lines: Number.NaN, fish: Number.NaN, firstLifeSea: [] };
    }
    let sibs = opt.firstLifeSiblings ?? 2;
    let grace = !!opt.graceBeforeSea;
    let nestRetry = false;
    fish++;
    for (;;) {
      const st = order[stage] as string;
      const dies = r.chance(die[st] ?? 0);
      // Every line's first life plays a first life's whole nest; a sibling that restarts it plays the shorter one.
      if (st === 'egg') t += dies ? SCREEN.eggDead : nestRetry ? SCREEN.eggShort : SCREEN.eggFirst;
      else if (st === 'fry') t += dies ? SCREEN.fryDead : SCREEN.fryOk;
      else t += dies ? SCREEN.smoltDead : SCREEN.smoltOk;
      if (!dies) {
        if (st === 'egg') eggDone = true;
        stage++;
        if (stage === 3) {
          fl.push(true);
          return { min: t / 60, lines: li + 1, fish, firstLifeSea: fl };
        }
        continue;
      }
      if (sibs === 0 && grace) {
        sibs = 1;
        grace = false;
      }
      if (sibs === 0) {
        lastDied = st;
        fl.push(false);
        break;
      }
      sibs--;
      fish++;
      if (st === 'egg') nestRetry = true;
    }
  }
  return { min: Number.NaN, lines: 40, fish, firstLifeSea: fl };
}

export function screenModel(optName: string, careers: number, seed: number, die: Record<string, number> = SCREEN.die): ScreenOut {
  const opt = OPTIONS[optName];
  if (!opt) throw new Error(`Unknown option ${optName}`);
  const r = new Rng(hashSeed(seed, 'screen', optName));
  const out: ScreenOut = { option: optName, careers, firstSeaMin: [], linesToSea: [], fishToSea: [], firstLifeSea: 0, lines: 0 };
  for (let i = 0; i < careers; i++) {
    const c = screenCareer(opt, r, die);
    out.firstSeaMin.push(c.min);
    out.linesToSea.push(c.lines);
    out.fishToSea.push(c.fish);
    out.firstLifeSea += c.firstLifeSea.filter(Boolean).length;
    out.lines += c.firstLifeSea.length;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Workers and the summary.

type Task = { option: string; skill: SkillName; from: number; to: number; seed: number; budget: number; gens: number; cache: string };

/** Each finished task is kept in the cache folder, so a run cut short (a machine restart) picks up where it stopped. */
const taskFile = (t: Task): string => join(t.cache, `${t.option}-${t.skill}-${t.from}-${t.to}-s${t.seed}-b${t.budget}-g${t.gens}.json`);

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

async function runWorkers(tasks: Task[], workers: number): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'hw-wildrestart-'));
  const cli = join(ROOT, 'node_modules/vite-node/vite-node.mjs');
  const script = fileURLToPath(import.meta.url);
  const n = Math.min(workers, tasks.length);
  const lists: Task[][] = Array.from({ length: n }, () => []);
  const cost = (t: Task) => t.to - t.from;
  [...tasks].sort((a, b) => cost(b) - cost(a)).forEach((t, i) => lists[i % n]?.push(t));
  let done = 0;
  const started = Date.now();
  await Promise.all(
    lists.map(
      (list, k) =>
        new Promise<void>((res, rej) => {
          const job = join(dir, `job${k}.json`);
          const out = join(dir, `out${k}.json`);
          writeFileSync(job, JSON.stringify(list));
          const child = spawn(process.execPath, [cli, script], { cwd: ROOT, env: { ...process.env, WILDRESTART_JOB: job, WILDRESTART_OUT: out }, stdio: ['ignore', 'ignore', 'pipe'] });
          child.stderr.on('data', (d: Buffer) => {
            for (const line of d.toString().split('\n')) {
              if (line.startsWith('task-done')) {
                done++;
                console.error(`  ${done}/${tasks.length} tasks, ${((Date.now() - started) / 1000).toFixed(0)} s`);
              } else if (line.trim()) process.stderr.write(`[worker ${k}] ${line}\n`);
            }
          });
          child.on('exit', (code) => (code === 0 ? res() : rej(new Error(`worker ${k} exited ${code}`))));
        }),
    ),
  );
  rmSync(dir, { recursive: true, force: true });
}

const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : Number.NaN);
const quantile = (xs: number[], q: number): number => {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return Number.NaN;
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return (s[lo] as number) + ((s[hi] as number) - (s[lo] as number)) * (i - lo);
};

export interface Summary {
  option: string;
  skill: SkillName;
  careers: number;
  /** Median and quartiles of minutes before the first fish reached the sea; never-reached careers count as infinite. */
  firstSeaMedian: number;
  firstSeaQ1: number;
  firstSeaQ3: number;
  /** Share of careers whose first fish reached the sea within 15 / 30 / 60 minutes. */
  seaWithin15: number;
  seaWithin30: number;
  seaWithin60: number;
  /** Share of careers that never reached the sea. */
  seaNever: number;
  /** Median minutes before the first fish began the return (the home approach) and before the first spawn. */
  firstReturnMedian: number;
  firstSpawnMedian: number;
  /** Mean fish played before the first reached the sea (careers that reached it). */
  fishToSea: number;
  /**
   * Share of all lines whose first life got past the smolt run (reached the sea, or began beyond it, as a stray
   * adult does); of the first (founded) lines; of stray lines.
   */
  firstLifeSea: number;
  firstLifeSeaFounded: number;
  firstLifeSeaStray: number;
  /** Share of all lines whose first life spawned. */
  firstLifeSpawned: number;
  spawnsPerHour: number;
  /** Share of lines that played generation 5 / 10 (all lines; then founded lines only). */
  alive5: number;
  alive10: number;
  alive5Founded: number;
  alive10Founded: number;
  lines: number;
  strayLines: number;
  /** Share of all play spent in the nest (egg stage) / in the lake (fry stage). */
  eggShare: number;
  lakeShare: number;
  /** Share of lines whose grace sibling was used. */
  graceUsed: number;
  timeouts: number;
  minutes: number;
}

const stageSeconds = (cs: CareerOut[], stage: string): number =>
  cs.reduce((t, c) => t + Object.entries(c.attempts).reduce((u, [k, a]) => u + (k.split(':')[0] === stage ? a.okS + a.deadS : 0), 0), 0);

export function summarise(cs: CareerOut[], option: string, skill: SkillName): Summary {
  const lines = cs.flatMap((c) => c.lines);
  const founded = lines.filter((l) => l.index === 0);
  const stray = lines.filter((l) => l.index > 0);
  const seaTimes = cs.map((c) => c.firstSeaMin ?? Number.POSITIVE_INFINITY);
  const past = (l: LineOut): boolean => l.firstLifeSea || STAGE_IDS.indexOf(l.start) >= OCEAN;
  const share = <T>(xs: T[], f: (x: T) => boolean): number => (xs.length ? xs.filter(f).length / xs.length : Number.NaN);
  const minutes = cs.reduce((s, c) => s + c.minutes, 0);
  const spawns = cs.reduce((s, c) => s + c.spawns, 0);
  return {
    option,
    skill,
    careers: cs.length,
    firstSeaMedian: quantile(seaTimes, 0.5),
    firstSeaQ1: quantile(seaTimes, 0.25),
    firstSeaQ3: quantile(seaTimes, 0.75),
    firstReturnMedian: quantile(cs.map((c) => c.firstReturnMin ?? Number.POSITIVE_INFINITY), 0.5),
    firstSpawnMedian: quantile(cs.map((c) => c.firstSpawnMin ?? Number.POSITIVE_INFINITY), 0.5),
    seaWithin15: share(seaTimes, (x) => x <= 15),
    seaWithin30: share(seaTimes, (x) => x <= 30),
    seaWithin60: share(seaTimes, (x) => x <= 60),
    seaNever: share(cs, (c) => c.firstSeaMin === null),
    fishToSea: mean(cs.filter((c) => c.fishToSea !== null).map((c) => c.fishToSea as number)),
    firstLifeSea: share(lines, past),
    firstLifeSeaFounded: share(founded, past),
    firstLifeSeaStray: share(stray, past),
    firstLifeSpawned: share(lines, (l) => l.firstLifeSpawned),
    spawnsPerHour: minutes > 0 ? spawns / (minutes / 60) : 0,
    alive5: share(lines, (l) => l.gens >= 5),
    alive10: share(lines, (l) => l.gens >= 10),
    alive5Founded: share(founded, (l) => l.gens >= 5),
    alive10Founded: share(founded, (l) => l.gens >= 10),
    lines: lines.length,
    strayLines: stray.length,
    eggShare: stageSeconds(cs, 'egg') / Math.max(1, minutes * 60),
    lakeShare: stageSeconds(cs, 'fry') / Math.max(1, minutes * 60),
    graceUsed: share(lines, (l) => l.graceUsed),
    timeouts: lines.reduce((s, l) => s + l.timeouts, 0),
    minutes,
  };
}

const pct = (x: number): string => (Number.isFinite(x) ? `${Math.round(x * 100)}%` : '-');
const min1 = (x: number): string => (Number.isFinite(x) ? x.toFixed(1) : 'never');

export function printTable(rows: Summary[]): void {
  console.log('| Option | Skill | Min to first sea (median, quartiles) | Sea within 30 / 60 min | Fish before sea | First life past the smolt run (all / founded / stray lines) | Min to first return / spawn | Spawns per hour | Lines at gen 5 / 10 | Lines |');
  console.log('|---|---|---|---|---:|---|---|---:|---|---:|');
  for (const s of rows) {
    console.log(
      `| ${s.option} | ${s.skill} | ${min1(s.firstSeaMedian)} (${min1(s.firstSeaQ1)}-${min1(s.firstSeaQ3)}) | ${pct(s.seaWithin30)} / ${pct(s.seaWithin60)} | ${s.fishToSea.toFixed(1)} | ${pct(s.firstLifeSea)} / ${pct(s.firstLifeSeaFounded)} / ${pct(s.firstLifeSeaStray)} | ${min1(s.firstReturnMedian)} / ${min1(s.firstSpawnMedian)} | ${s.spawnsPerHour.toFixed(1)} | ${pct(s.alive5)} / ${pct(s.alive10)} | ${s.lines} |`,
    );
  }
}

export function screenRow(o: ScreenOut): Record<string, number | string> {
  const t = o.firstSeaMin.map((x) => (Number.isFinite(x) ? x : Number.POSITIVE_INFINITY));
  return {
    option: o.option,
    firstSeaMedian: quantile(t, 0.5),
    firstSeaQ1: quantile(t, 0.25),
    firstSeaQ3: quantile(t, 0.75),
    seaWithin30: t.filter((x) => x <= 30).length / t.length,
    seaWithin60: t.filter((x) => x <= 60).length / t.length,
    meanMin: mean(t.filter(Number.isFinite)),
    linesToSea: mean(o.linesToSea),
    fishToSea: mean(o.fishToSea),
    firstLifeSea: o.firstLifeSea / o.lines,
  };
}

function printScreen(rows: Record<string, number | string>[]): void {
  console.log('| Option | Min to first sea (median, quartiles; mean) | Sea within 30 / 60 min | Lines before sea | Fish before sea | First life reaches sea |');
  console.log('|---|---|---|---:|---:|---:|');
  for (const s of rows) {
    const n = (k: string) => s[k] as number;
    console.log(`| ${s.option} | ${min1(n('firstSeaMedian'))} (${min1(n('firstSeaQ1'))}-${min1(n('firstSeaQ3'))}; ${min1(n('meanMin'))}) | ${pct(n('seaWithin30'))} / ${pct(n('seaWithin60'))} | ${n('linesToSea').toFixed(1)} | ${n('fishToSea').toFixed(1)} | ${pct(n('firstLifeSea'))} |`);
  }
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2).filter((a) => a !== '--');
  const flag = (name: string): string | undefined => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const pos = argv.filter((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'));
  const names = !pos[0] || pos[0] === 'all' ? Object.keys(OPTIONS) : pos[0].split(',');
  const careers = Number(pos[1] ?? 30);
  const budget = Number(flag('budget') ?? 90);
  const gens = Number(flag('gens') ?? 10);
  const seed = Number(flag('seed') ?? 20261212);
  const workers = Math.min(3, Number(flag('workers') ?? 3));
  const cache = resolve(ROOT, flag('cache') ?? 'docs/balance/wild-restart-cache');
  mkdirSync(cache, { recursive: true });
  const skills = (process.env.WILD_SKILLS?.split(',') ?? SKILL_NAMES) as SkillName[];
  const modelled = names.filter((n) => OPTIONS[n]?.strayStart !== 'adult');
  const screenRows = modelled.map((n) => screenRow(screenModel(n, 20000, seed)));
  const screenRawRows = modelled.map((n) => screenRow(screenModel(n, 20000, seed, SCREEN.raw)));
  if (argv.includes('--screen')) {
    printScreen(screenRawRows);
    console.log('');
    printScreen(screenRows);
    return;
  }
  const tasks: Task[] = [];
  for (const option of names) for (const skill of skills) for (let i = 0; i < careers; i += 2) tasks.push({ option, skill, from: i, to: Math.min(careers, i + 2), seed, budget, gens, cache });
  const todo = tasks.filter((t) => !existsSync(taskFile(t)));
  console.error(`Wild restart options ${names.join(', ')}: ${careers} careers per skill, budget ${budget} min, ${gens} generations, ${workers} workers; ${tasks.length - todo.length} of ${tasks.length} tasks cached`);
  const t0 = Date.now();
  if (todo.length) await runWorkers(todo, workers);
  const results = tasks.flatMap((t) => JSON.parse(readFileSync(taskFile(t), 'utf8')) as CareerOut[]);
  const rows: Summary[] = [];
  for (const option of names) for (const skill of skills) rows.push(summarise(results.filter((c) => c.option === option && c.skill === skill), option, skill));
  const out = flag('out');
  if (out) {
    const payload = { meta: { careers, budget, gens, seed, seconds: (Date.now() - t0) / 1000, options: Object.fromEntries(names.map((n) => [n, OPTIONS[n]])), screen: SCREEN }, summary: rows, screenRaw: screenRawRows, screen: screenRows, careers: results.map(({ attempts: _a, ...c }) => c) };
    writeFileSync(resolve(ROOT, out), `${JSON.stringify(payload)}\n`);
  }
  printTable(rows);
  console.log('');
  printScreen(screenRawRows);
  console.log('');
  printScreen(screenRows);
  console.error(`Done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

const job = process.env.WILDRESTART_JOB;
const outFile = process.env.WILDRESTART_OUT;
if (job && outFile) {
  const list = JSON.parse(readFileSync(job, 'utf8')) as Task[];
  for (const t of list) {
    const res: CareerOut[] = [];
    for (let i = t.from; i < t.to; i++) res.push(playCareer(t.option, t.skill, i, t.seed, t.budget, t.gens));
    writeFileSync(taskFile(t), JSON.stringify(res));
    process.stderr.write('task-done\n');
  }
  writeFileSync(outFile, '[]');
} else if (process.env.WILDRESTART_LIB !== '1') {
  // WILDRESTART_LIB=1 lets another script import the summary functions without starting a run.
  main().catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  });
}
