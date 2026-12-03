/**
 * Probe for the "Running dry" challenge: plays it many times per difficulty and skill with DryBot
 * (dryBot.ts) and prints the win rate, mean time, strands, close calls, fat and energy left, and causes
 * of death. Overrides work like probe.ts (id=value or difficulty:id=mult).
 *
 *   npx vite-node scripts/balance/dryProbe.ts -- 200
 */
import { challengeSetup } from '../../src/sim/challenges';
import { dryView } from '../../src/sim/challenges/dryRun';
import type { Difficulty } from '../../src/sim/params';
import { World } from '../../src/sim/world';
import { DryBot, DRY_SKILLS } from './dryBot';
import { paramsFor, setOverrides } from './play';
import { SKILL_NAMES } from './skills';

const args = process.argv.slice(2).filter((a) => a !== '--');
const n = Number(args[0] ?? 200);
const values: Record<string, number> = {};
const mults: Record<string, number> = {};
for (const a of args.slice(1)) {
  const [k, v] = a.split('=');
  if (!k || v === undefined) continue;
  if (k.includes(':')) mults[k] = Number(v);
  else values[k] = Number(v);
}
setOverrides({ values, mults });
const MAX = 900;
console.log('difficulty skill    win%   time(s)  strands  close  fat   energy  causes');
for (const d of ['fieldGuide', 'wild'] as Difficulty[]) {
  for (const skill of SKILL_NAMES) {
    let wins = 0;
    let time = 0;
    let strands = 0;
    let close = 0;
    let fat = 0;
    let energy = 0;
    const causes = new Map<string, number>();
    for (let i = 0; i < n; i++) {
      const w = new World(paramsFor(d), challengeSetup('dryRun', d, 1000 + i));
      const bot = new DryBot(DRY_SKILLS[skill], 77 + i);
      while (w.status === 'playing' && w.stageTime < MAX) w.step(bot.act(w));
      const v = dryView(w)!;
      strands += v.strands;
      close += v.closeCalls;
      if (w.status === 'stageComplete') {
        wins++;
        time += w.stageTime;
        fat += w.progress.fat;
        energy += w.body.energy;
      } else {
        const c = w.deathCause ?? 'timeout';
        causes.set(c, (causes.get(c) ?? 0) + 1);
      }
    }
    const cs = [...causes].sort((a, b) => b[1] - a[1]).map(([c, k]) => `${c} ${Math.round((100 * k) / n)}%`).join(', ');
    const wn = Math.max(1, wins);
    console.log(`${d.padEnd(10)} ${skill.padEnd(8)} ${((100 * wins) / n).toFixed(0).padStart(4)}  ${(time / wn).toFixed(0).padStart(7)}  ${(strands / n).toFixed(2).padStart(7)}  ${(close / n).toFixed(2).padStart(5)}  ${(fat / wn).toFixed(2)}  ${(energy / wn).toFixed(2)}    ${cs}`);
  }
}
