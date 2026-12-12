/**
 * Screens a player reaches only from a menu or at the end of a life, loaded as separate files when first wanted
 * (docs/performance.md, "Load"): the Lineages page, About and How to play, the end-of-life recap and offspring
 * choice, and the ?debug=1 panel. They are left out of the file the title waits for, and fetched in the background
 * a few seconds after the title has shown (`prefetchScreens`), so on a slow line the title comes sooner and a
 * later click still opens at once.
 *
 * Each loader is called again on every use; the browser keeps the module after the first time.
 */
import { h } from '../ui/dom';
import { showScreen } from './screens/screen';

export const lineagesScreen = () => import('./screens/lineages');
export const aboutScreens = () => import('../ui/about');
export const endOfLifeScreens = () => import('./screens/endOfLife');
export const debugPanelModule = () => import('./debugPanel');

/**
 * Load a screen's module and use it. A failed fetch (a dropped connection) is tried again a few times, a second
 * apart; if it still fails, `onFail` runs (review 10: before, the click or the end of a life did nothing at all, with
 * only a console error; callers show a screen that says so and offers a reload).
 */
export function withScreen<M>(load: () => Promise<M>, use: (m: M) => void, onFail?: () => void, tries = 4): void {
  load().then(use, (err: unknown) => {
    if (tries > 1) return void setTimeout(() => withScreen(load, use, onFail, tries - 1), 1000);
    console.error(err);
    onFail?.();
  });
}

/** Seconds after the title shows before the other screens are fetched (the title's own work comes first). */
const PREFETCH_AFTER_S = 3;
let prefetched = false;

/** Fetch the lazily loaded screens once, in the background, when the page is otherwise idle. */
export function prefetchScreens(): void {
  if (prefetched) return;
  prefetched = true;
  setTimeout(() => {
    for (const load of [endOfLifeScreens, lineagesScreen, aboutScreens]) void load().catch(() => undefined);
  }, PREFETCH_AFTER_S * 1000);
}

/**
 * A screen that could not be fetched after its tries (lazyScreens.ts withScreen): say so and offer a reload, which
 * fetches the game afresh. Nothing is lost: a finished life is saved first (lifeEnd.ts), and Continue reopens it.
 */
export function showScreenUnavailable(back?: () => void): void {
  showScreen(
    h(
      'div',
      { class: 'panel', id: 'screen-unavailable' },
      h('h2', {}, 'This screen could not be loaded'),
      h('p', {}, 'The connection may have dropped, or the game was updated since this page was opened. Your lineage is saved in this browser: reload the page and choose Continue.'),
      h(
        'div',
        { class: 'row' },
        h('button', { class: 'primary', id: 'btn-reload', onclick: () => location.reload() }, 'Reload'),
        back ? h('button', { id: 'btn-unavailable-back', 'data-back': '', onclick: back }, 'Back') : null,
      ),
    ),
  );
}
