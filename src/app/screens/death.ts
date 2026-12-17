/**
 * A fish's death: the gore death beat, then a sibling carries on, a stray
 * rescues the line (Field guide), or the line goes extinct (Wild).
 */
import { lakeView } from '../../sim/stages/returnLake';
import { deathBeatPlan } from '../../render/goreConfig';
import { lineageName, markExtinct, namesTaken, recordLife, strayRescue, type Lineage } from '../../sim/lineage';
import type { World } from '../../sim/world';
import { addToArchive, readSave } from '../../save/save';
import { $, h } from '../../ui/dom';
import { playDeathBeat } from '../../ui/endSequence';
import { caption, deathBody, deathLineId, DEATH_TITLES, sexSymbol, siblingCarriesOn, STAGE_TITLES } from '../../ui/text';
import type { Sex } from '../../sim/types';
import { loadSetup, saveSetup } from '../setupMemory';
import type { App } from '../App';
import { lifeRecord } from '../saving';
import { showNaming } from './naming';
import { showScreen } from './screen';
import { extinctionScreen, showScreenUnavailable, withScreenFrom } from '../lazyScreens';
import { showStageCard } from './stageCard';
import { showTitle } from './title';

/** Field guide: the last of the brood died, and a stray carries the line on. */
const BROOD_GONE = 'The whole brood is gone. But salmon sometimes stray from other streams, and a stray has found its way into yours.';

/** The sim reported a death: record and save it, play the death beat if there is one, then the death screen. */
export function onDeath(app: App, w: World): void {
  app.mode = 'menu';
  app.input.releaseLock();
  app.setHudVisible(false);
  // Record the death and save at once, so a reload on the death screen (or during the beat) cannot undo it.
  app.deaths.push({ name: w.fish.name, stage: w.stageId, cause: w.deathCause ?? 'exhaustion', ...(lakeView(w)?.inside ? { where: 'lake' as const } : {}) });
  void app.save();
  // Gore: a short, skippable death beat before the death screen, when a predator, a net or a line took the fish.
  const beat = deathBeatPlan(w.deathCause, app.settings.gore);
  if (!beat) return showDeath(app, w);
  app.renderer.gore.startDeathBeat(w, beat);
  void playDeathBeat($('screen'), beat).then(() => {
    if (app.world === w && w.status === 'dead') showDeath(app, w);
  });
}

export function showDeath(app: App, w: World): void {
  const cause = w.deathCause ?? 'exhaustion';
  app.noteJournal([`death.${cause}`]);
  // A stage may have its own line for a cause (e.g. a merganser over the fry's lake, which the notes leave open).
  // Or the stage's own reason, where it knows one (AI Wild playtest 3: a male whose female spawned with another).
  const lineId = w.deathLine && caption(w.deathLine) ? w.deathLine : deathLineId(cause, w.stageId);
  const science = caption(lineId) ?? '';
  app.messages.narrate(lineId);
  const l = app.lineage;
  if (!l) return;
  if (w.canContinueWithSibling()) {
    const ctx = h(
      'div',
      { style: 'display:grid;gap:12px' },
      h('p', { class: 'label' }, `${w.fish.name} · ${STAGE_TITLES[w.stageId]}`),
      h('h2', {}, DEATH_TITLES[cause]),
      ...(deathBody(DEATH_TITLES[cause], science) ? [h('p', {}, deathBody(DEATH_TITLES[cause], science))] : []),
      h('p', { class: 'muted', id: 'death-sibling' }, siblingCarriesOn(w.siblingsLeft, l.difficulty === 'wild')),
    );
    // Read aloud after the death line (keyboard-and-voice playtest: "four siblings left" and "the last of the brood"
    // were shown but never said).
    app.messages.speakAfter(`death.sibling.${w.siblingsLeft}`, siblingCarriesOn(w.siblingsLeft, l.difficulty === 'wild'));
    showNaming(Math.floor(Math.random() * 1e9), [...l.usedNames, ...app.deaths.map((d) => d.name)], (name) => {
      l.usedNames.push(name);
      w.continueWithSibling(name);
      // The way the lost fish went down the river is not its sibling's.
      app.smoltChannel = null;
      app.messages.newFish();
      app.pending = w.drainEvents();
      void app.save();
      showStageCard(app, w);
    }, ctx);
    return;
  }
  // The whole brood is gone.
  const rec = lifeRecord(w, app.deaths, false, app.lakeYears);
  recordLife(l, rec);
  app.deaths = [];
  if (l.difficulty === 'fieldGuide') {
    app.messages.speakAfter('death.broodGone', BROOD_GONE);
    showScreen(
      h(
        'div',
        { class: 'panel' },
        h('h2', {}, DEATH_TITLES[cause]),
        ...(deathBody(DEATH_TITLES[cause], science) ? [h('p', {}, deathBody(DEATH_TITLES[cause], science))] : []),
        h('p', { id: 'death-brood' }, BROOD_GONE),
        h(
          'div',
          { class: 'row' },
          h(
            'button',
            {
              class: 'primary',
              id: 'btn-stray',
              onclick: () =>
                showNaming(Math.floor(Math.random() * 1e9), l.usedNames, (name) => {
                  strayRescue(app.params, l, name);
                  app.startLife(null);
                }),
            },
            'Continue as the stray',
          ),
        ),
      ),
    );
  } else {
    markExtinct(l);
    // Read aloud after the death line: the line has ended, and a stray could start it again.
    app.messages.speakAfter('lineage.ends', `The ${lineageName(l)} line ends.`);
    app.messages.speakAfter('lineage.extinct', null);
    app.messages.speakAfter('lineage.strayOffer', null);
    app.archive = addToArchive(app.archive, l);
    void app.save();
    showExtinction(app, l, `${DEATH_TITLES[cause]}`, science);
  }
}

/**
 * A Wild line is gone: its records, and a stray, a new lineage or the title. The screen (its family tree, records and
 * trait drift: src/ui/lineageView.ts) loads with its own file (lazyScreens.ts extinctionScreen; the title's file was
 * at 494 of its 495 KB, review 18), fetched in the background after the title like the others; the line is marked
 * extinct and saved before, so nothing waits on it. Shown only while nothing else has been put up meanwhile.
 */
export function showExtinction(app: App, l: Lineage, deathTitle: string, science: string): void {
  const toTitle = () => void readSave().then((s) => showTitle(app, s));
  const at = document.getElementById('screen')?.dataset.screenKey ?? '';
  const stillThere = () => app.lineage === l && (document.getElementById('screen')?.dataset.screenKey ?? '') === at;
  withScreenFrom(stillThere, extinctionScreen, (m) => m.showExtinctionPanel(app, l, deathTitle, science, toTitle), () => showScreenUnavailable(toTitle));
}

/** After a reload, an extinct line can still be carried on by a stray into the same river. */
export function strayFromTitle(app: App, save: { lineage: Lineage; archive?: Lineage[] }): void {
  const l = save.lineage;
  app.setDifficulty(l.difficulty);
  app.archive = save.archive ?? [];
  showStrayNaming(app, l);
}

/**
 * Name the stray that founds a new line in an extinct line's river, and choose its sex (owner decision 13 Dec: it had
 * been drawn at random, so a player who wanted a female could get males again and again). The choice starts on the
 * one made last time on this browser (female the first time) and is kept for next time (setupMemory.ts).
 */
export function showStrayNaming(app: App, l: Lineage): void {
  const seed = Math.floor(Math.random() * 2 ** 31);
  let sex: Sex = loadSetup().straySex;
  const buttons = (['F', 'M'] as Sex[]).map((s) =>
    h(
      'button',
      {
        class: 'choice',
        id: `btn-stray-sex-${s === 'F' ? 'female' : 'male'}`,
        'data-sex': s,
        'aria-pressed': String(sex === s),
        'aria-label': s === 'F' ? 'Female stray' : 'Male stray',
        onclick: () => {
          sex = s;
          for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.sex === s));
          saveSetup({ straySex: s });
        },
      },
      sexSymbol(s),
    ),
  );
  const ctx = h(
    'div',
    { style: 'display:grid;gap:8px' },
    h('p', { class: 'label', id: 'stray-sex-label' }, "The stray's sex"),
    h('div', { class: 'grid3', role: 'group', 'aria-labelledby': 'stray-sex-label', id: 'stray-sex' }, ...buttons),
  );
  showNaming(seed, namesTaken(l), (name) => app.foundFromStray(l, seed, name, sex), ctx);
}
