/**
 * Runs scripts/perf.mjs over several builds in turn, round after round, so a busy machine's
 * swings fall on every build alike, and prints the median GPU ms and fps per build, case and stage.
 *
 *   PW_PORT=4230 node scripts/perf-rounds.mjs --builds=before:/tmp/dist-a,after:dist [--rounds=3] [--presets=low,medium]
 *     [--cases=base,silt,ocean2,ocean4,lake,bigrun,rain,frynight] [--log=file]
 *
 * Cases: base (every stage), silt (--egg=silt), ocean2/ocean4 (--ocean=2/4), lake (--lake), coast (--coast: the return by the set nets), nets (--nets: before the first gillnet line, gillnet.ts),
 * smoltmain/smoltside (--smolt=main|side: the smolt run's split, smoltChannels.ts),
 * stage:<name> (that stage alone), bigrun (--run=2.4), rain (--weather=rain on fry, return, spawn), frynight (--fry=night).
 * Every perf.mjs run founds a new random lineage, so read the medians, not single runs; --seeds=1,2,3 instead gives
 * round r the seed seeds[r % n] on every build (perf.mjs --seed), so each round compares the builds on one lineage.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const builds = opt('builds', 'after:dist').split(',').map((b) => {
  const [name, dir] = b.split(':');
  return { name, dir };
});
const rounds = Number(opt('rounds', 3));
const presets = opt('presets', 'low,medium').split(',');
const log = opt('log', '');
const seeds = opt('seeds', '').split(',').filter(Boolean);
const CASES = {
  base: [],
  silt: ['--stages=egg', '--egg=silt'],
  ocean2: ['--stages=ocean', '--ocean=2'],
  ocean4: ['--stages=ocean', '--ocean=4'],
  lake: ['--stages=return', '--lake'],
  nets: ['--stages=return', '--nets'],
  coast: ['--stages=return', '--coast'],
  smoltmain: ['--stages=smolt', '--smolt=main'],
  smoltside: ['--stages=smolt', '--smolt=side'],
  bigrun: ['--stages=spawn', '--run=2.4'],
  rain: ['--stages=fry,return,spawn', '--weather=rain'],
  frynight: ['--stages=fry', '--fry=night'],
};
const cases = opt('cases', Object.keys(CASES).join(',')).split(',');
// stage:<name> measures one stage alone (e.g. stage:egg), for more runs of one cell.
for (const c of cases) if (c.startsWith('stage:')) CASES[c] = [`--stages=${c.slice(6)}`];
if (log) writeFileSync(log, '');

// results[build][case][preset][stage] = [{fps, ms, calls, tris}]
const results = {};
const line = /^(\w+) (\w+) \((\w+), (\w+)\): ([\d.]+) fps, ([\d.]+) ms\/frame GPU, (\d+) calls, (\d+) tris/;
for (let r = 0; r < rounds; r++) {
  for (const c of cases) {
    for (const b of builds) {
      const run = spawnSync(process.execPath, ['scripts/perf.mjs', ...presets, `--dir=${b.dir}`, ...CASES[c], ...(seeds.length ? [`--seed=${seeds[r % seeds.length]}`] : [])], {
        encoding: 'utf8',
        env: process.env,
        timeout: 20 * 60_000,
      });
      const out = `${run.stderr ?? ''}`;
      if (log) appendFileSync(log, `## round ${r + 1} ${c} ${b.name}\n${out}\n`);
      for (const l of out.split('\n')) {
        const m = l.match(line);
        if (!m) continue;
        const [, preset, stage, , status, fps, ms, calls, tris] = m;
        if (status !== 'playing') continue;
        ((((results[b.name] ??= {})[c] ??= {})[preset] ??= {})[stage] ??= []).push({ fps: +fps, ms: +ms, calls: +calls, tris: +tris });
      }
      process.stderr.write(`round ${r + 1}/${rounds} ${c} ${b.name} done\n`);
    }
  }
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  return n === 0 ? NaN : n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
};
const STAGES = ['egg', 'fry', 'smolt', 'ocean', 'return', 'spawn'];
for (const c of cases) {
  for (const preset of presets) {
    console.log(`\n### ${c}, ${preset}: GPU ms (fps) · draw calls, median of runs\n`);
    console.log(`| Build | ${STAGES.join(' | ')} |`);
    console.log(`|---|${STAGES.map(() => '---').join('|')}|`);
    for (const b of builds) {
      const cells = STAGES.map((s) => {
        const xs = results[b.name]?.[c]?.[preset]?.[s];
        if (!xs?.length) return '-';
        const f = (k, d = 1) => median(xs.map((x) => x[k])).toFixed(d);
        return `${f('ms')} (${f('fps')}) · ${f('calls', 0)} dc · n${xs.length}`;
      });
      console.log(`| ${b.name} | ${cells.join(' | ')} |`);
    }
  }
}
