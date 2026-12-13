/** Spawning grounds: the life's result, and how the season ends. */
import type { DeathCause, SpawnResult } from '../../types';
import type { World } from '../../world';
import { eggSurvival } from './female';
import { siltEggSurvival } from '../../riverChange';
import { st } from './shared';
import { noSpawnCause } from '../heatToll';

export function meanEggs(w: World): number {
  return w.p.get('spawn.eggCountBase') * w.p.get('spawn.meanEggShare');
}

/** How the result's detail names a death after spawning (World.afterSpawnDeath). */
const AFTER_SPAWN_DETAIL: Partial<Record<DeathCause, string>> = { bear: 'taken by a bear after spawning' };

export function result(w: World): SpawnResult {
  const r = baseResult(w);
  const after = w.afterSpawnDeath ? AFTER_SPAWN_DETAIL[w.afterSpawnDeath] : undefined;
  return after ? { ...r, detail: `${r.detail}; ${after}` } : r;
}

/**
 * A fish taken after it had spawned (AI Wild playtest 7): her eggs are in the gravel (his fertilized), so the life ends
 * as a spawned life, scored as the rules give it at that moment (her eggs as covered so far, the digging-over so far;
 * no more guarding after), with the death named in the result and the post-spawn sequence.
 */
export function endAfterSpawn(w: World, cause: DeathCause): void {
  w.afterSpawnDeath = cause;
  w.finishLife(result(w));
}

function baseResult(w: World): SpawnResult {
  const p = w.p;
  const s = st(w);
  const base = p.get('spawn.eggCountBase');
  if (s.role === 'female') {
    const t = Math.max(-1, Math.min(1, w.fish.z.eggTradeoff / 2)) * p.get('spawn.eggTradeoffStrength');
    const eggs = Math.round(base * (1 - t));
    // A changing river's silt year: fine silt in the gravel (riverChange.ts; 1 on a healthy river).
    const silt = siltEggSurvival(p, w.conditions);
    const survival = eggSurvival(p, s.quality, s.burial, s.superimposed, s.eggsTaken) * silt;
    const young = eggs * (1 + t) * survival;
    const dug = s.superimposed + s.steals;
    const taken = Math.round(s.eggsTaken * 100);
    return {
      eggs,
      young,
      relativeFitness: young / meanEggs(w),
      detail: `Redd quality ${(s.quality * 100).toFixed(0)}%, eggs covered ${(s.burial * 100).toFixed(0)}%, ${dug === 0 ? 'never dug into' : `dug into ${dug === 1 ? 'once' : `${dug} times`}`}${taken > 0 ? `, ${taken}% of the eggs taken by char and gulls` : ''}${silt < 1 ? ', silt in the gravel this year' : ''}`,
    };
  }
  const share = s.role === 'largeMale' ? s.firstShare + s.secondShare : s.share;
  // Eggs fertilized: his share of a clutch. Not of the average spawner's young (meanEggs), which counts only the
  // eggs that survive the gravel and is far smaller than a clutch (bug hunt 5: 1,050 fertilized beside a 3,500 clutch).
  const eggs = Math.round(base * share);
  const detail =
    s.role === 'jack'
      ? `${s.sneaks} successful sneak${s.sneaks === 1 ? '' : 's'}${s.jacksBeat ? `, ${s.jacksBeat} lost to other jacks` : ''}; jacks ${(s.jackFraction * 100).toFixed(1)}% of males`
      : `Fights won ${s.fightsWon}, lost ${s.fightsLost}; spawned with ${s.secondShare > 0 ? 'two females' : 'one female'}`;
  // A silt year smothers fertilized eggs too (1 on a healthy river).
  const silt = siltEggSurvival(p, w.conditions);
  // His young and score, against an average male: his share of the eggs, over what an average male gets
  // (spawn.meanMaleShare), times what an average spawner leaves. An average male then leaves about as many young as an
  // average female, as he must (each young fish has one mother and one father), and reads about 1x.
  const young = (meanEggs(w) * share * silt) / p.get('spawn.meanMaleShare');
  return { eggs, young, relativeFitness: young / meanEggs(w), detail: silt < 1 ? `${detail}; silt in the gravel this year` : detail };
}

/** The season ends when strength runs out, or at the latest when the stage's time is up. */
export function seasonOver(w: World, spent: boolean): boolean {
  return spent || w.stageTime >= w.p.get('spawn.duration');
}

export function endLife(w: World, caption: string): void {
  const s = st(w);
  if (s.spawned) {
    w.emit('caption', caption);
    w.finishLife(result(w));
  } else w.die(noSpawnCause(w, s.vigour));
}
