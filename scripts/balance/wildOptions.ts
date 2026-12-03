/**
 * Wild balance options (not part of the report): plays Wild single lives and
 * Wild lineages under named sets of Wild-only difficulty multipliers, so the
 * owner can compare candidate changes side by side without editing params.json.
 *
 *   npx vite-node scripts/balance/wildOptions.ts -- current,fat 300 0
 *   npx vite-node scripts/balance/wildOptions.ts -- all 800 100 --workers 4 --out docs/balance/wild-options.json
 *   (options: a comma list of names from OPTIONS below or "all"; then single lives
 *    per skill and lineages per skill; --gens 10, --seed 20261119, --workers N,
 *    --seed2 runs the "current" option a second time on another seed to show the noise)
 *   WILD_EXTRA='name:id=mult,id=mult;name2:...' adds options on the fly for tuning.
 *
 * Every option plays the same seeds (the same fish, years and bot dice), so the
 * differences between options are not blurred by luck of the draw. A multiplier
 * given here replaces the Wild multiplier in params.json for that id (it is not
 * stacked on it), exactly as the balance run's --mult does.
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FILE, playLineage, playSingleLife, setOverrides, type LifeResult, type LineageResult } from './play';
import { SKILL_NAMES, type SkillName } from './skills';
import { cellStats, lineageStats, ROWS, type CellStats, type LineageStats } from './stats';

export interface WildOption {
  /** One plain sentence for the owner. */
  label: string;
  /** Wild multipliers by param id (absolute: they replace params.json's difficulty.wild value). */
  mults: Record<string, number>;
  /** Base values by param id, for Wild-only params that are not multipliers (e.g. lineage.siblings.wild). */
  values?: Record<string, number>;
}

const W = FILE.difficulty.wild ?? {};

const EASE: Record<string, number> = {
  // The nest: drift, floods and the sculpin as on a plain (unmultiplied) game.
  'alevin.driftRate': 1.0,
  'alevin.floodWarning': 1.0,
  'alevin.pulseWarning': 1.0,
  'alevin.floodScour': 1.0,
  'alevin.floodWobble': 1.0,
  'alevin.sculpinNotice': 1.0,
  // The night run to sea: longer warnings and the school's protection as on a plain game.
  'smolt.birdWarning': 1.3,
  'smolt.sealWarning': 1.3,
  'smolt.mergWarning': 1.2,
  'smolt.strikeDilution': 1.0,
  'smolt.nearMissGrace': 1.0,
  'smolt.schoolShield': 1.0,
  // The home river: a longer bear warning.
  'return.bearWarning': 1.3,
};

export const OPTIONS: Record<string, WildOption> = {
  current: { label: 'The game as it is now.', mults: {} },
  // (a) The return: the fish burns its stored fat faster on the way home (Wild has 0.8 today).
  fat: {
    label: 'The fish burns its fat faster on the way home.',
    mults: { 'return.fatDrainBase': 1.5, 'return.fatDrainSwim': 1.5 },
  },
  // (b) The later years at sea at the advisor's figure (Wild has 0.7 a year today), and no longer warnings after the reveal.
  sea: {
    label: 'The later years at sea are as dangerous as the science says.',
    mults: { 'life.lateOceanSurvival': 1.0, 'ocean.lateWarningScale': 0.75 },
  },
  // (c) The spawning grounds: bears come more often and pay more heed to the player's fish.
  bears: {
    label: 'Bears come to the spawning grounds more often and pick out your fish more.',
    mults: { 'spawn.bearInterval': 0.6, 'spawn.crowd.bearAttention': 1.6, 'spawn.bearWarning': 0.85 },
  },
  // (d) A combination tuned so skilled Wild lands mid-band: one sibling fewer, some extra fat burn, the real sea odds.
  mix: {
    label: 'One fewer brother or sister to carry on, a somewhat faster fat burn on the way home, and the real later-years-at-sea odds.',
    mults: { 'return.fatDrainBase': 1.3, 'return.fatDrainSwim': 1.3, 'life.lateOceanSurvival': 1.0 },
    values: { 'lineage.siblings.wild': 2 },
  },
  // (e) Easing Wild novices where they die most (nest, smolt run, home-river bears), with a stronger fat burn on the way home.
  easeFat: {
    label: 'Gentler nest and longer warnings on the run to sea and from bears, paid for by a much faster fat burn on the way home.',
    mults: { ...EASE, 'return.fatDrainBase': 1.8, 'return.fatDrainSwim': 1.8 },
  },
};

for (const part of (process.env.WILD_EXTRA ?? '').split(';').filter(Boolean)) {
  const [name, list] = part.split(':');
  if (!name || !list) throw new Error(`Bad WILD_EXTRA part ${part}`);
  const mults: Record<string, number> = {};
  const values: Record<string, number> = {};
  for (const kv of list.split(',')) {
    const [k, v] = kv.split('=');
    if (!k || v === undefined || !Number.isFinite(Number(v))) throw new Error(`Bad WILD_EXTRA entry ${kv}`);
    // "!id=v" sets a base value; "id=m" a Wild multiplier.
    if (k.startsWith('!')) values[k.slice(1)] = Number(v);
    else mults[k] = Number(v);
  }
  OPTIONS[name] = { label: `(tuning) ${list}`, mults, values };
}

type Task = { option: string; seed: number; kind: 'lives' | 'lineages'; skill: SkillName; from: number; to: number; gens: number };
interface TaskResult {
  task: Task;
  lives?: LifeResult[];
  lineages?: LineageResult[];
}

function useOption(name: string): void {
  const o = OPTIONS[name];
  if (!o) throw new Error(`Unknown option ${name}`);
  setOverrides({ values: o.values ?? {}, mults: Object.fromEntries(Object.entries(o.mults).map(([k, v]) => [`wild:${k}`, v])) });
}

function runTask(t: Task): TaskResult {
  useOption(t.option);
  if (t.kind === 'lives') {
    const lives: LifeResult[] = [];
    for (let i = t.from; i < t.to; i++) {
      const { fish: _f, ...rest } = playSingleLife('wild', t.skill, i, t.seed);
      lives.push(rest as LifeResult);
    }
    return { task: t, lives };
  }
  const lineages: LineageResult[] = [];
  for (let i = t.from; i < t.to; i++) lineages.push(playLineage('wild', t.skill, i, t.gens, t.seed));
  return { task: t, lineages };
}

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

async function runWorkers(tasks: Task[], workers: number): Promise<TaskResult[]> {
  const dir = mkdtempSync(join(tmpdir(), 'hw-wildopt-'));
  const cli = join(ROOT, 'node_modules/vite-node/vite-node.mjs');
  const script = fileURLToPath(import.meta.url);
  const n = Math.min(workers, tasks.length);
  const lists: Task[][] = Array.from({ length: n }, () => []);
  // Longest first (skilled lineages), dealt round-robin so the load evens out.
  const cost = (t: Task) => (t.kind === 'lineages' ? (t.skill === 'skilled' ? 9 : t.skill === 'average' ? 4 : 1.2) : t.skill === 'novice' ? 0.5 : 1) * (t.to - t.from);
  [...tasks].sort((a, b) => cost(b) - cost(a)).forEach((t, i) => lists[i % n]?.push(t));
  let done = 0;
  const started = Date.now();
  const results = await Promise.all(
    lists.map(
      (list, k) =>
        new Promise<TaskResult[]>((res, rej) => {
          const job = join(dir, `job${k}.json`);
          const out = join(dir, `out${k}.json`);
          writeFileSync(job, JSON.stringify(list));
          const child = spawn(process.execPath, [cli, script], { cwd: ROOT, env: { ...process.env, WILDOPT_JOB: job, WILDOPT_OUT: out }, stdio: ['ignore', 'ignore', 'pipe'] });
          child.stderr.on('data', (d: Buffer) => {
            for (const line of d.toString().split('\n')) {
              if (line.startsWith('task-done')) {
                done++;
                const step = Math.max(1, Math.round(tasks.length / 10));
                if (done % step === 0 || done === tasks.length) console.error(`  ${done}/${tasks.length} tasks, ${((Date.now() - started) / 1000).toFixed(0)} s`);
              } else if (line.trim()) process.stderr.write(`[worker ${k}] ${line}\n`);
            }
          });
          child.on('exit', (code) => (code === 0 ? res(JSON.parse(readFileSync(out, 'utf8')) as TaskResult[]) : rej(new Error(`worker ${k} exited ${code}`))));
        }),
    ),
  );
  rmSync(dir, { recursive: true, force: true });
  return results.flat();
}

export interface OptionCell {
  option: string;
  seed: number;
  skill: SkillName;
  cell: CellStats;
  lineage: LineageStats | null;
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2).filter((a) => a !== '--');
  const flag = (name: string): string | undefined => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const pos = argv.filter((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'));
  const names = !pos[0] || pos[0] === 'all' ? Object.keys(OPTIONS) : pos[0].split(',');
  const lives = Number(pos[1] ?? 300);
  const lineages = Number(pos[2] ?? 0);
  const gens = Number(flag('gens') ?? 10);
  const seed = Number(flag('seed') ?? 20261119);
  const seed2 = flag('seed2');
  const workers = Number(flag('workers') ?? Math.max(1, Math.min(8, availableParallelism())));
  const skills = (process.env.WILD_SKILLS?.split(',') ?? SKILL_NAMES) as SkillName[];
  const runs: { option: string; seed: number }[] = names.map((option) => ({ option, seed }));
  if (seed2) runs.push({ option: 'current', seed: Number(seed2) });
  const tasks: Task[] = [];
  for (const r of runs) {
    for (const skill of skills) {
      for (let i = 0; i < lives; i += 20) tasks.push({ ...r, kind: 'lives', skill, from: i, to: Math.min(lives, i + 20), gens });
      for (let i = 0; i < lineages; i += 2) tasks.push({ ...r, kind: 'lineages', skill, from: i, to: Math.min(lineages, i + 2), gens });
    }
  }
  console.error(`Wild options ${runs.map((r) => `${r.option}@${r.seed}`).join(', ')}: ${lives} lives and ${lineages} lineages x ${gens} per skill, ${workers} workers`);
  const t0 = Date.now();
  const results = await runWorkers(tasks, workers);
  const cells: OptionCell[] = [];
  for (const r of runs) {
    for (const skill of skills) {
      const mine = results.filter((x) => x.task.option === r.option && x.task.seed === r.seed && x.task.skill === skill);
      const ls = mine.flatMap((x) => x.lives ?? []);
      const lin = mine.flatMap((x) => x.lineages ?? []);
      cells.push({ ...r, skill, cell: cellStats('wild', skill, ls), lineage: lin.length ? lineageStats('wild', skill, lin, gens) : null });
    }
  }
  const out = flag('out');
  const payload = { meta: { lives, lineages, gens, seed, seed2: seed2 ? Number(seed2) : null, seconds: (Date.now() - t0) / 1000, options: Object.fromEntries(names.map((n) => [n, OPTIONS[n]])), wildNow: W }, cells };
  if (out) writeFileSync(resolve(ROOT, out), `${JSON.stringify(payload, null, 1)}\n`);
  printTable(cells);
  console.error(`Done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function printTable(cells: OptionCell[]): void {
  console.log('| Option | Skill | Lives completed | Lines at gen 5 | at gen 10 | Life length (completed) | ' + ROWS.join(' | ') + ' |');
  console.log('|---|---|---:|---:|---:|---:|' + ROWS.map(() => '---:').join('|') + '|');
  for (const c of cells) {
    const L = c.lineage;
    const stages = ROWS.map((r) => pct(c.cell.stages[r].rate)).join(' | ');
    console.log(`| ${c.option}${c.seed !== cells[0]?.seed ? ` (seed ${c.seed})` : ''} | ${c.skill} | ${pct(c.cell.completion)} ±${Math.round(c.cell.completionCi * 100)} | ${L ? pct(L.alive[4] ?? 0) : '-'} | ${L ? pct(L.alive[9] ?? 0) : '-'} | ${(c.cell.playSecondsCompletedMean / 60).toFixed(1)} min | ${stages} |`);
  }
}

const job = process.env.WILDOPT_JOB;
const outFile = process.env.WILDOPT_OUT;
if (job && outFile) {
  const list = JSON.parse(readFileSync(job, 'utf8')) as Task[];
  const res: TaskResult[] = [];
  for (const t of list) {
    res.push(runTask(t));
    process.stderr.write('task-done\n');
  }
  writeFileSync(outFile, JSON.stringify(res));
} else {
  main().catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  });
}
