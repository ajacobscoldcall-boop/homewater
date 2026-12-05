/**
 * The card before each stage: where and when, one plain line about this year,
 * and Begin/Continue. The full year effects (bet hedging, the river's run)
 * sit behind a "This year" link (src/ui/yearView.ts). In a guided first life
 * the Field guide teaches the stage, so the card leaves the objective out.
 */
import type { World } from '../../sim/world';
import { h } from '../../ui/dom';
import { OBJECTIVES, STAGE_TITLES, stageCardLine } from '../../ui/text';
import { stageYearLine, yearEffects } from '../../ui/yearView';
import type { App } from '../App';
import { showScreen } from './screen';
import { stageCardMap } from './stageMap';

/** `note` is the last caption of the stage before, carried onto the card; `noteSaid` the same line as read aloud. */
export function showStageCard(app: App, w: World, note: string | null = null, noteSaid: string | null = null): void {
  const marker = w.checkpoint.stageIndex === w.stageIndex ? w.checkpoint.marker : 0;
  const place = stageCardLine(w.stageId, w.progress.oceanYears, w.fish.habitat, marker);
  app.messages.clearCaptions();
  app.mode = 'menu';
  app.input.releaseLock();
  app.setHudVisible(false);
  const details = yearEffects(app.params, w.conditions, { stage: w.stageId });
  details.hidden = true;
  const toggle = h('button', { class: 'link', id: 'btn-this-year', 'aria-expanded': 'false', 'aria-controls': 'year-effects' }, 'This year');
  toggle.addEventListener('click', () => {
    details.hidden = !details.hidden;
    toggle.setAttribute('aria-expanded', String(!details.hidden));
    toggle.textContent = details.hidden ? 'This year' : 'Hide the year';
  });
  showScreen(
    h(
      'div',
      { class: 'panel stage-card' },
      note ? h('p', { class: 'muted', id: 'stage-note' }, note) : null,
      h('p', { class: 'label' }, `Stage ${w.stageIndex + 1} of 6 · ${w.fish.name}`),
      h('h2', {}, STAGE_TITLES[w.stageId]),
      h('p', { id: 'card-place' }, place),
      h('p', { class: 'muted', id: 'card-year' }, stageYearLine(app.params, w.stageId, w.conditions), ' ', toggle),
      details,
      // Fresh look 2: what to do comes before the map. Below it, the only instructions an unguided player gets
      // (a Wild life, or a later one) sat under the sticky Begin button, below the fold.
      app.guided(w) ? null : h('p', { class: 'card-objective', id: 'card-objective' }, OBJECTIVES[w.stageId]),
      stageCardMap(app, w),
      h('div', { class: 'row sticky-actions' }, h('button', { class: 'primary', id: 'btn-play', onclick: () => app.play() }, w.stageIndex === 0 ? 'Begin' : 'Continue')),
    ),
  );
  // Read aloud (if on): the carried line (its caption speech was cut as play stopped), then the place and season
  // line as shown, which for a resumed sibling names where it starts (bug hunt 5).
  app.messages.speakLine(`card.place.${w.stageId}.${marker}`, noteSaid ? `${noteSaid} ${place}` : place);
}
