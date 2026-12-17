/**
 * The card before each stage: where and when, one plain line about this year,
 * and Begin/Continue. The full year effects (bet hedging, the river's run)
 * sit behind a "This year" link (src/ui/yearView.ts). In a guided first life
 * the Field guide teaches the stage, so the card leaves the objective out.
 */
import type { World } from '../../sim/world';
import { h } from '../../ui/dom';
import { caption, GUIDED_CARD_NOTE, objectiveFor, objectiveSaid, STAGE_TITLES, stageCardLine } from '../../ui/text';
import { riverWarmth } from '../../sim/stages/returnWater';
import { stageYearLine, yearEffects } from '../../ui/yearView';
import { yearFavours } from '../../sim/genetics';
import type { App } from '../App';
import { showScreen } from './screen';
import { stageCardMap } from './stageMap';

/** `note` is the last caption of the stage before, carried onto the card; `noteSaid` the same line as read aloud. */
export function showStageCard(app: App, w: World, note: string | null = null, noteSaid: string | null = null): void {
  const marker = w.checkpoint.stageIndex === w.stageIndex ? w.checkpoint.marker : 0;
  const place = stageCardLine(w.stageId, w.progress.oceanYears, w.fish.habitat, marker, w.strayAdult);
  // A stray adult founding a line comes in from the sea: its first card says it strayed in and this river is new to it.
  const strayLine = w.strayAdult && w.stageId === 'return' ? (caption('card.strayAdult') ?? '') : '';
  // Resumed up the return (a sibling or a reload at a checkpoint): the fat it starts with is what the brood had left
  // there (AI Wild playtest 3: siblings at the river mouth began with 60% and 82% fat, with nothing saying why).
  const fatLine = w.stageId === 'return' && marker > 0 ? (caption('card.resumeFat', { fat: Math.round(w.progress.fat * 100) }) ?? '') : '';
  app.messages.clearCaptions();
  app.mode = 'menu';
  app.input.releaseLock();
  app.setHudVisible(false);
  // A warm river the year's own line doesn't name (AI first-timer round 8: the card said "High water. A small run.",
  // then the river said "Cooler water in the deep pool" and the journal "Warm, low water"): for this fish the river
  // runs warm (yearEffects: a late run in a warmer-than-usual year), and its card says so.
  const warmRiver = w.stageId === 'return' && !w.challenge && riverWarmth(w) >= w.p.get('return.water.refugeWarmth') && !yearFavours(w.conditions).includes('year.warm');
  const yearLine = [stageYearLine(app.params, w.stageId, w.conditions), warmRiver ? (caption('card.warmRiver') ?? '') : ''].filter(Boolean).join(' ');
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
      strayLine ? h('p', { class: 'card-stray', id: 'card-stray' }, strayLine) : null,
      fatLine ? h('p', { class: 'muted', id: 'card-fat' }, fatLine) : null,
      h('p', { class: 'muted', id: 'card-year' }, yearLine, ' ', toggle),
      details,
      // Fresh look 2: what to do comes before the map. Below it, the only instructions an unguided player gets
      // (a Wild life, or a later one) sat under the sticky Begin button, below the fold. AI first-timer playtest:
      // a guided life's card had no word of what to do or which keys; it shows the objective too, and says the
      // Field guide will take it step by step.
      h('p', { class: 'card-objective', id: 'card-objective' }, objectiveFor(w.stageId, marker)),
      app.guided(w) ? h('p', { class: 'muted small', id: 'card-guided' }, GUIDED_CARD_NOTE) : null,
      stageCardMap(app, w),
      h('div', { class: 'row sticky-actions' }, h('button', { class: 'primary', id: 'btn-play', onclick: () => app.play() }, w.stageIndex === 0 ? 'Begin' : 'Continue')),
    ),
  );
  // Read aloud (if on): the carried line (its caption speech was cut as play stopped), then the place and season
  // line as shown, which for a resumed sibling names where it starts (bug hunt 5), then the year and what to do
  // (keyboard-and-voice playtest: a listener never heard the objective). Begin stops it.
  app.messages.speakLine(`card.place.${w.stageId}.${marker}`, noteSaid ? `${noteSaid} ${place}` : place);
  if (strayLine) app.messages.speakAfter(`card.strayAdult.${marker}`, strayLine);
  if (yearLine) app.messages.speakAfter(`card.year.${w.stageId}.${marker}`, yearLine);
  app.messages.speakAfter(`card.objective.${w.stageId}.${marker}`, objectiveSaid(w.stageId, marker));
}
