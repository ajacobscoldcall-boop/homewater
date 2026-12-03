/**
 * The "Running dry" challenge's screens: the intro card (place, situation, goal, difficulty, best results)
 * and the result screen (time, close calls, strands, fat and energy left, best per difficulty; Try again,
 * Title). The challenge is played outside the lineage and never saved (App.startChallenge).
 */
import { dryView } from '../../sim/challenges/dryRun';
import type { Difficulty } from '../../sim/params';
import type { ChallengeId } from '../../sim/challenges';
import type { World } from '../../sim/world';
import { deathBeatPlan } from '../../render/goreConfig';
import { $, h } from '../../ui/dom';
import { playDeathBeat } from '../../ui/endSequence';
import { caption, DEATH_TITLES } from '../../ui/text';
import type { App } from '../App';
import { clock, loadBests, recordResult, type ChallengeResult } from '../challengeStore';
import { showScreen, stat } from './screen';

const DIFF: Record<Difficulty, { title: string; desc: string }> = {
  fieldGuide: { title: 'Field guide', desc: 'Longer warnings, gentler draws, slower drying, and tips along the way.' },
  wild: { title: 'Wild', desc: 'Short warnings, deep draws, and a creek that dries fast.' },
};

function bestLine(r: ChallengeResult | undefined): string {
  if (!r) return 'Not tried yet';
  return r.won ? `Best: up the creek in ${clock(r.time)}` : `Best so far: ${Math.round(r.progress * 100)}% of the way up`;
}

/** The intro card, from the title. `back` returns to the title. */

/** Each challenge's own Field journal entry: the only one it can unlock. */
export const CHALLENGE_ENTRY: Record<ChallengeId, string> = { dryRun: 'dry.runningDry' };

export function showDryIntro(app: App, back: () => void, chosen: Difficulty = 'fieldGuide'): void {
  let difficulty = chosen;
  const bests = loadBests().dryRun ?? {};
  const render = () => {
    const diffBtn = (d: Difficulty) =>
      h('button', { class: 'choice', id: `dry-${d}`, 'aria-pressed': String(difficulty === d), onclick: () => ((difficulty = d), render()) }, DIFF[d].title, h('span', {}, DIFF[d].desc), h('span', { class: 'muted small' }, bestLine(bests[d])));
    showScreen(
      h(
        'div',
        { class: 'panel stage-card', id: 'dry-intro' },
        h('p', { class: 'label' }, 'Challenge · not part of your lineage'),
        h('h2', {}, 'Running dry'),
        h('p', { class: 'muted small' }, 'Played on its own: nothing here is saved to your lineage, and no line can end here.'),
        h('p', { id: 'dry-place' }, caption('card.dry.place') ?? ''),
        h('p', { class: 'muted', id: 'dry-situation' }, caption('card.dry.situation') ?? ''),
        h('p', { id: 'dry-goal' }, caption('card.dry.goal') ?? ''),
        h('p', { class: 'label', id: 'dry-difficulty' }, 'Difficulty'),
        h('div', { class: 'grid2', role: 'group', 'aria-labelledby': 'dry-difficulty' }, diffBtn('fieldGuide'), diffBtn('wild')),
        h(
          'div',
          { class: 'row sticky-actions' },
          h('button', { id: 'btn-dry-back', 'data-back': true, onclick: back }, 'Back'),
          h('button', { class: 'primary', id: 'btn-dry-begin', onclick: () => app.startChallenge('dryRun', difficulty) }, 'Begin'),
        ),
      ),
    );
  };
  render();
  app.messages.speakLine('card.dry.place', [caption('card.dry.place'), caption('card.dry.goal')].filter(Boolean).join(' '));
}

/** The sim ended the run: a death beat if a predator-style death has one, then the result. */
export function onChallengeEnd(app: App, w: World): void {
  app.mode = 'menu';
  app.input.releaseLock();
  app.setHudVisible(false);
  const beat = w.status === 'dead' ? deathBeatPlan(w.deathCause, app.settings.gore) : null;
  if (!beat) return showChallengeResult(app, w);
  app.renderer.gore.startDeathBeat(w, beat);
  void playDeathBeat($('screen'), beat).then(() => {
    if (app.world === w) showChallengeResult(app, w);
  });
}

export function resultOf(w: World): ChallengeResult {
  const v = dryView(w);
  return {
    won: w.status === 'stageComplete',
    time: w.stageTime,
    closeCalls: v?.closeCalls ?? 0,
    strands: v?.strands ?? 0,
    fat: w.progress.fat,
    energy: w.body.energy,
    progress: w.status === 'stageComplete' ? 1 : (v?.progress ?? 0),
  };
}

/**
 * The death line for the challenge: its own where one exists (`death.<cause>.dry`: the life's heat line spoke of
 * "the river"), else the life's (Running dry bug hunt).
 */
export function dryDeathLineId(cause: string): string {
  return caption(`death.${cause}.dry`) ? `death.${cause}.dry` : `death.${cause}`;
}

/** "How far up" on the result: a try that did not reach the gravel never reads 100% (it read 100% at 99.9%). */
export function howFarUp(progress: number, won: boolean): string {
  const pct = Math.round(Math.max(0, Math.min(1, progress)) * 100);
  return `${won ? pct : Math.min(99, pct)}%`;
}

export function showChallengeResult(app: App, w: World): void {
  const d = w.difficulty;
  const r = resultOf(w);
  const isBest = recordResult('dryRun', d, r);
  const best = loadBests().dryRun?.[d];
  const cause = w.deathCause;
  // The death event already unlocked what it should (App.journalAndGuideEvents); no second, unfiltered unlock here.
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const deathId = cause ? dryDeathLineId(cause) : null;
  const line = r.won ? (caption('dry.home') ?? '') : deathId ? (caption(deathId) ?? '') : '';
  if (deathId) app.messages.narrate(deathId);
  else app.messages.speakLine('dry.result', line);
  showScreen(
    h(
      'div',
      { class: 'panel', id: 'dry-result' },
      h('p', { class: 'label' }, `Running dry · ${DIFF[d].title}`),
      h('h2', { id: 'dry-result-title' }, r.won ? 'Up the creek' : cause ? DEATH_TITLES[cause] : 'The run ended'),
      h('p', {}, line),
      h(
        'dl',
        { class: 'stats', id: 'dry-stats' },
        stat('Time', clock(r.time)),
        r.won ? null : stat('How far up', howFarUp(r.progress, r.won)),
        stat('Close calls', String(r.closeCalls)),
        stat('Times stranded', String(r.strands)),
        stat('Fat left', pct(r.fat)),
        stat('Energy left', pct(r.energy)),
      ),
      h('p', { class: 'muted', id: 'dry-best' }, isBest ? `A new best on ${DIFF[d].title}.` : bestLine(best)),
      h(
        'div',
        { class: 'row sticky-actions' },
        h('button', { id: 'btn-dry-title', 'data-back': true, onclick: () => app.leaveChallenge() }, 'Title'),
        h('button', { class: 'primary', id: 'btn-dry-again', onclick: () => app.startChallenge('dryRun', d) }, 'Try again'),
      ),
    ),
  );
}
