/**
 * Pacing probe (pacing stream): plays first and later lives with the balance bot and
 * measures where the time goes and where nothing happens on screen.
 *
 *   npx vite-node scripts/balance/pacing.ts            (N=12 lives per row; N=40 for more)
 *   SKILL=average DIFF=fieldGuide npx vite-node scripts/balance/pacing.ts
 *
 * Per life it records, per second of stage time, whether something was there to see or
 * do besides food: any caption, warning, reveal or leap event that second, or a living
 * thing other than food (predator, other fish, birds) within `NEAR` units of the fish. A run of 10 s or more
 * without either is a "quiet stretch", tagged with where it was (ocean season, fry time
 * of day, the return's lake wait). It prints time per ocean season, the lake wait, the
 * fry's nights, and the quiet stretches by place.
 */
import { foundLineage } from '../../src/sim/lineage';
import { randomPopulationYear } from '../../src/sim/population';
import { Rng } from '../../src/sim/rng';
import type { Difficulty } from '../../src/sim/params';
import type { World } from '../../src/sim/world';
import { oceanView } from '../../src/sim/stages/ocean';
import { fryView } from '../../src/sim/stages/fry';
import { lakeView } from '../../src/sim/stages/returnLake';
import { playLife, paramsFor, hashSeed } from './play';
import type { SkillName } from './skills';

const N = Number(process.env.N ?? 12);
const NEAR = Number(process.env.NEAR ?? 30);
const QUIET = Number(process.env.QUIET ?? 10);
/** Scenery and markers: present, but not something happening. */
const INERT = new Set(['weed', 'wall', 'gravelPatch', 'cover', 'redd', 'eggs', 'ice', 'netLine', 'netGap', 'track', 'scent', 'crowdRedd']);
/** Food is something to do only when the fish is close enough to go for it. */
const FOOD = new Set(['plankton', 'herring']);
const SEEN = new Set(['caption', 'warning', 'reveal', 'leap', 'checkpoint']);

function placeOf(w: World): string {
  const o = oceanView(w);
  if (o) {
    if (o.phase === 'skip') return 'ocean:skip';
    if (o.moment === 'reveal') return 'ocean:reveal';
    const s = o.season;
    return s ? `ocean:y${s.year}-${s.season}-${s.encounter}` : 'ocean';
  }
  const f = fryView(w);
  if (f) {
    if (f.phase === 'summer' || f.phase === 'second') return `fry:${f.phase}-${f.tod ?? '?'}`;
    return `fry:${f.phase}`;
  }
  const l = lakeView(w);
  if (l?.inside) return l.ripe < 1 ? 'return:lakeWait' : 'return:lakeReady';
  return w.stageId;
}

interface Sec { place: string; busy: boolean; }
interface Tally { time: Map<string, number>; quiet: Map<string, number[]>; lives: number; total: number[]; stage: Map<string, number[]>; }

function run(d: Difficulty, skill: SkillName, first: boolean): Tally {
  const p = paramsFor(d);
  const T: Tally = { time: new Map(), quiet: new Map(), lives: 0, total: [], stage: new Map() };
  for (let i = 0; i < N; i++) {
    const seed = hashSeed(4242, d, skill, i);
    const r = new Rng(seed);
    const sex = r.chance(0.5) ? 'F' : 'M';
    const l = foundLineage(p, { preset: 'quick', sex, name: 'P', difficulty: d, seed: r.int(1, 2 ** 31) });
    const conditions = randomPopulationYear(p, r, 1 + (i % 2));
    let secs: Sec[] = [];
    const all: Sec[][] = [];
    let curStage = '';
    let curSec = -1;
    let busy = false;
    let place = '';
    const flush = () => { if (curSec >= 0) secs.push({ place, busy }); };
    const { result } = playLife({
      difficulty: d, skill, fish: l.current, conditions, siblings: 5, seed: r.int(1, 2 ** 31), firstLife: first,
      onStep: (w) => {
        const key = `${w.stageId}#${w.stageIndex}`;
        if (key !== curStage || w.stageTime < curSec) { flush(); if (secs.length) all.push(secs); secs = []; curStage = key; curSec = -1; }
        const s = Math.floor(w.stageTime);
        if (s !== curSec) { flush(); curSec = s; busy = false; place = placeOf(w); }
        for (const e of w.drainEvents()) if (SEEN.has(e.type)) busy = true;
        if (!busy) {
          const f = w.body.pos;
          for (const e of w.entities) {
            if (!e.alive || INERT.has(e.kind)) continue;
            if (FOOD.has(e.kind)) continue;
            const near = NEAR;
            if (Math.abs(e.pos.x - f.x) < near && Math.abs(e.pos.z - f.z) < near && Math.hypot(e.pos.x - f.x, e.pos.y - f.y, e.pos.z - f.z) < near) { busy = true; break; }
          }
        }
      },
    });
    flush(); if (secs.length) all.push(secs);
    if (!result.completed) continue;
    T.lives++;
    T.total.push(result.playSeconds);
    for (const a of result.attempts) if (a.outcome === 'ok') { const v = T.stage.get(a.stage) ?? []; v.push(a.seconds); T.stage.set(a.stage, v); }
    for (const run of all) {
      for (const x of run) T.time.set(x.place, (T.time.get(x.place) ?? 0) + 1);
      let k = 0;
      for (let j = 0; j <= run.length; j++) {
        if (j < run.length && !run[j]!.busy) { k++; continue; }
        if (k >= QUIET) { const where = run[j - 1]!.place; const v = T.quiet.get(where) ?? []; v.push(k); T.quiet.set(where, v); }
        k = 0;
      }
    }
  }
  return T;
}

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const diffs = (process.env.DIFF ? process.env.DIFF.split(',') : ['fieldGuide']) as Difficulty[];
const skills = (process.env.SKILL ? process.env.SKILL.split(',') : ['average', 'skilled']) as SkillName[];
for (const d of diffs) for (const sk of skills) for (const first of [true, false]) {
  const T = run(d, sk, first);
  const n = Math.max(1, T.lives);
  console.log(`\n## ${d} ${sk} ${first ? 'first life' : 'later life'}: ${T.lives}/${N} completed, life ${(mean(T.total) / 60).toFixed(1)} min`);
  console.log('stages:', [...T.stage].map(([k, v]) => `${k} ${Math.round(mean(v))}s`).join(', '));
  const rows = [...T.time].filter(([k]) => k.startsWith('ocean') || k.startsWith('fry') || k.startsWith('return:lake')).sort();
  console.log('time per life (s):', rows.map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join(', '));
  const byStage = new Map<string, number>();
  for (const [k, v] of T.quiet) { const st = k.split(':')[0]!; byStage.set(st, (byStage.get(st) ?? 0) + v.reduce((x, y) => x + y, 0)); }
  console.log('quiet per life by stage (s):', [...byStage].map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join(', ') || 'none');
  const q = [...T.quiet].sort((a, b) => b[1].reduce((x, y) => x + y, 0) - a[1].reduce((x, y) => x + y, 0));
  console.log(`quiet stretches >= ${QUIET}s per life:`, q.length ? q.map(([k, v]) => `${k} ${(v.reduce((x, y) => x + y, 0) / n).toFixed(1)}s (${(v.length / n).toFixed(2)}x, longest ${Math.max(...v)}s)`).join('; ') : 'none');
}
