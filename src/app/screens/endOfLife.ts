/**
 * The end of a life that spawned: the post-spawn sequence, then the recap and
 * the choice of the next generation (reopened from the save after a reload).
 */
import { endCards } from '../../render/goreConfig';
import { yearFavours } from '../../sim/genetics';
import { changeCaptions } from '../../sim/riverChange';
import { advanceGeneration, peekNextYear, type LifeRecord } from '../../sim/lineage';
import type { FishIdentity, YearConditions } from '../../sim/types';
import type { World } from '../../sim/world';
import { $, h } from '../../ui/dom';
import { playEndSequence } from '../../ui/endSequence';
import { seasonPassed } from '../../sim/stages/spawn/seasonPass';
import { fitFor } from '../../ui/offspringFit';
import { recapPanel, traitBars, type RecapStart } from '../../ui/recap';
import { caption, sexSymbol } from '../../ui/text';
import type { App } from '../App';
import type { FinishedLife } from '../lifeEnd';
import { showNaming } from './naming';
import { showScreen } from './screen';

/** The post-spawn sequence, then the recap and the choice (the life already recorded by App, src/app/lifeEnd.ts). */
export async function onLifeComplete(app: App, w: World, done: FinishedLife): Promise<void> {
  const { rec, kids } = done;
  // Gore: the post-spawn sequence, a series of fades (skippable); the renderer shows the spent fish and its carcass.
  await playEndSequence($('screen'), endCards(w.fish.sex, app.settings.gore, seasonPassed(w), w.afterSpawnDeath === 'bear' ? 'bear' : null), {
    // Brief under test automation, but not in the AI play harness, which plays as a person sees it (AI first-timer round
    // 8 saw the cards pass in about a second and took it for the game's pace).
    fast: app.debug || (navigator.webdriver && !(window as { __hwRealTime?: boolean }).__hwRealTime),
    onCard: (card) => {
      app.messages.narrate(card.id);
      app.renderer.gore.setEnding(w, card.scene);
    },
  });
  showOffspringChoice(app, rec, kids, 'life');
}

/**
 * The recap of a finished life, in pages, ending with the choice of the next generation (src/ui/recap.ts).
 * Built from the saved record, so it can reopen after a reload; then it opens on the choice.
 */
export function showOffspringChoice(app: App, rec: LifeRecord, kids: FishIdentity[], start: RecapStart = 'next'): void {
  const l = app.lineage;
  if (!l) return;
  app.mode = 'menu';
  app.ending = true;
  app.noteJournal(['year.betHedging', ...yearFavours(rec.conditions), ...changeCaptions(app.params, null, rec.conditions)]);
  const coming = peekNextYear(app.params, l, (kids[0]?.generation ?? l.generation + 1));
  showScreen(
    recapPanel({
      p: app.params,
      l,
      rec,
      kids,
      archive: app.archive,
      coming,
      suggest: l.difficulty === 'fieldGuide',
      start,
      onChoose: (k) => chooseOffspring(app, k, kids, coming),
    }),
  );
}

function chooseOffspring(app: App, kid: FishIdentity, kids: FishIdentity[], coming: YearConditions): void {
  const l = app.lineage;
  if (!l) return;
  const used = [...l.usedNames, ...kids.filter((k) => k !== kid).map((k) => k.name)];
  showNaming(
    Math.floor(Math.random() * 1e9),
    used,
    (name) => {
      advanceGeneration(app.params, l, kid, name);
      app.pendingKids = null;
      app.startLife(null);
    },
    h('div', { class: 'naming-kid' }, h('p', {}, `${sexSymbol(kid.sex)}. ${caption(fitFor(app.params, kid, coming).line) ?? ''}`), traitBars(app.params, kid)),
    // The name on the card chosen is the one suggested (Accept keeps it; Another name or the field changes it).
    kid.name,
  );
}
