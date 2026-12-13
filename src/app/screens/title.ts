/**
 * The title screen: Continue (when there is a save), New lineage, Lineages and records, Field journal,
 * Settings, and About with How to play beside it. Lineage files are imported and exported on the
 * Lineages page; the content warning and gore choice are in first-run setup and Settings, Content.
 */
import { saveProblem, saveReadFailed, type SaveFile } from '../../save/save';
import { h } from '../../ui/dom';
import type { App } from '../App';
import { strayFromTitle } from './death';
import { openJournal } from './journal';
import { showScreen } from './screen';
import { aboutScreens, challengeScreens, lineagesScreen, prefetchScreens, settingsScreen, setupScreen, showScreenUnavailable, withScreenFrom } from '../lazyScreens';

/** Whether the title's menu is the screen up (its New lineage button is only there): lazily loaded screens wait on it. */
const onTitle = (): boolean => !!document.getElementById('btn-new')?.isConnected;

export function showTitle(app: App, save: SaveFile | null): void {
  app.renderer.cinematics.stop();
  app.titleSave = save;
  app.mode = 'menu';
  app.atTitle = true;
  app.titleView.ready = true; // the save is known: the backdrop can show where the line is
  app.ending = false;
  app.input.releaseLock();
  app.setHudVisible(false);
  const again = () => showTitle(app, save);
  const live = save && !save.lineage.extinct ? save : null;
  const item = (id: string, label: string, onclick: () => void, sub: string | null = null, primary = false) =>
    h('button', { class: `menu-item${primary ? ' primary' : ''}`, id, onclick }, label, sub ? h('span', {}, sub) : null);
  // The screens left out of the first download are fetched once the title is up (lazyScreens.ts).
  prefetchScreens();
  showScreen(
    h(
      'div',
      { class: 'panel title', id: 'title' },
      // The name and the warnings in one block, so a short landscape window can put the menu beside them (styles.css).
      h(
        'div',
        { class: 'title-head' },
        h('p', { class: 'label' }, 'A sockeye salmon lifecycle simulator'),
        h('h1', {}, 'Home', h('span', {}, 'water')),
        h('p', {}, 'Live one sockeye’s whole life, from an egg in the gravel to its death on the spawning grounds. Then carry on as one of its offspring.'),
        // The browser's storage failed while loading: a saved line may be there. Say so before New lineage can replace it.
        !save && saveReadFailed()
          ? h(
              'p',
              { class: 'warning-box', id: 'save-unreadable', role: 'alert' },
              saveProblem() === 'unknown'
                ? 'A saved lineage is here, but this version of the game cannot open it (it may be from a newer version). A new lineage would replace it.'
                : 'Your saved lineage could not be read just now. Reload the page to try again before starting a new one: a new lineage would replace it.',
            )
          : null,
        // Bug hunt 6: neither store can be used (some private windows, blocked site data): say so once, plainly.
        !save && saveProblem() === 'noStorage'
          ? h('p', { class: 'warning-box', id: 'save-nostorage', role: 'alert' }, 'This browser is not letting the game keep anything, so your lineage will not be saved when you close the page. Allowing site data for this page fixes it.')
          : null,
      ),
      h(
        'nav',
        { class: 'menu', 'aria-label': 'Main menu' },
        live
          ? item(
              'btn-continue',
              'Continue',
              () => app.continueSave(live),
              !live.life && live.pendingOffspring?.length ? `Choose ${live.lineage.current.name}’s offspring` : `${live.lineage.current.name}, generation ${live.lineage.generation}`,
              true,
            )
          : null,
        save?.lineage.extinct
          ? item('btn-stray-title', 'A stray from this river', () => strayFromTitle(app, save), save.lineage.difficulty === 'wild' && app.params.get('lineage.strayAdult.wild') > 0 ? 'Start a new line here with a stray adult, in from the sea' : 'Carry on the extinct line', true)
          : null,
        item('btn-new', 'New lineage', () => withScreenFrom(onTitle, setupScreen, (m) => m.showSetup(app), () => showScreenUnavailable(again)), live ? 'Start a new line; this one is kept in Lineages and records' : null, !save && !saveReadFailed()),
        warnFocus(item('btn-lineages', 'Lineages and records', () => withScreenFrom(onTitle, lineagesScreen, (m) => m.showLineages(app, save), () => showScreenUnavailable(again)), 'Family trees, records, and lineage files'), !save && saveReadFailed()),
        item('btn-challenge', 'Running dry', () => withScreenFrom(onTitle, challengeScreens, (m) => m.showDryIntro(app, again), () => showScreenUnavailable(again)), 'A challenge: swim up a creek that keeps going dry'),
        item('btn-journal', 'Field journal', () => openJournal(app, again)),
        item('btn-settings', 'Settings', () => withScreenFrom(onTitle, settingsScreen, (m) => m.showSettings(app, again), () => showScreenUnavailable(again))),
        h('div', { class: 'menu-pair' }, item('btn-about', 'About', () => withScreenFrom(onTitle, aboutScreens, (m) => showScreen(m.aboutPanel(again)), () => showScreenUnavailable(again))), item('btn-howto', 'How to play', () => withScreenFrom(onTitle, aboutScreens, (m) => showScreen(m.howToPlayPanel(again)), () => showScreenUnavailable(again)))),
      ),
      h('p', { class: 'muted small' }, 'Free to play. Your lineage is saved in this browser only; export it from Lineages and records to keep it safe.'),
    ),
  );
}

/**
 * While the title warns that a saved lineage could not be loaded, keys and the pad start on Lineages and records,
 * not on New lineage (the first button), so Enter can't replace the save at once (review 5). menuNav reads it.
 */
function warnFocus(el: HTMLButtonElement, on: boolean): HTMLButtonElement {
  if (on) el.setAttribute('autofocus', '');
  return el;
}
