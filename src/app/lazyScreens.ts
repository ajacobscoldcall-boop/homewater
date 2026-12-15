/**
 * Screens a player reaches only from a menu or at the end of a life, loaded as separate files when first wanted
 * (docs/performance.md, "Load"): the Lineages page, About and How to play, the end-of-life recap and offspring
 * choice, Settings (and its Play log tab), the field journal's page, the Running dry challenge's screens, the new-lineage setup page, the extinction screen, and the ?debug=1 panel. They are left out of the file the title waits for, and fetched in the background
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
/** Settings' Play log tab (AI phone playtest 6's marks brought the title's file past its budget; this tab is a menu's). */
export const playLogModule = () => import('../ui/playLogPanel');
/** The Running dry challenge's intro card and result screen (from the title's menu). */
export const challengeScreens = () => import('./screens/challenge');
/** Settings, from the title and the pause menu (AI Documentary playtest 6's round took the title's file past its budget). */
export const settingsScreen = () => import('./screens/settings');
/** The field journal's page and the claims it shows (AI first-timer 7's round took the title's file past its budget). */
export const journalPage = () => import('../ui/journalPage');
/** The new-lineage setup page, from the title and the extinction screen (review 17: the grounds bear's short line took the title's file past its budget by 16 bytes). */
export const setupScreen = () => import('./screens/setup');
/** The extinction screen and the family tree, records and trait drift it draws (review 18: the title's file was at 494 of its 495 KB). */
export const extinctionScreen = () => import('./screens/extinction');

/**
 * Load a screen's module and use it. A failed fetch (a dropped connection) is tried again a few times, a second
 * apart; if it still fails, `onFail` runs (review 10: before, the click or the end of a life did nothing at all, with
 * only a console error; callers show a screen that says so and offers a reload).
 */
export function withScreen<M>(load: () => Promise<M>, use: (m: M) => void, onFail?: () => void, tries = 4): void {
  // The button just pressed says "Loading…" if the file takes a moment (review 16: on a slow line, Settings, Running
  // dry or About did nothing visible until it came).
  const done = busy(pressedNow());
  const attempt = (left: number): void => {
    load().then(
      (m) => {
        done();
        use(m);
      },
      (err: unknown) => {
        if (left > 1) return void setTimeout(() => attempt(left - 1), 1000);
        done();
        console.error(err);
        onFail?.();
      },
    );
  };
  attempt(tries);
}

/** Milliseconds a load may take before its button says "Loading…" (a file already fetched opens with no flicker). */
export const LOADING_AFTER_MS = 150;

/** The words a button shows while its screen loads. */
export const LOADING_WORDS = 'Loading…';

/** The button the player pressed in this very task (a click, a tap, or Enter through the menu keys), or null. */
let pressed: { el: HTMLElement; at: number } | null = null;
if (typeof document !== 'undefined') {
  document.addEventListener(
    'click',
    (e) => {
      const el = e.target instanceof Element ? e.target.closest<HTMLElement>('button, [role="button"]') : null;
      pressed = el ? { el, at: performance.now() } : null;
    },
    true,
  );
}
function pressedNow(): HTMLElement | null {
  return pressed && performance.now() - pressed.at < 50 && pressed.el.isConnected ? pressed.el : null;
}

/**
 * Mark a button as loading after LOADING_AFTER_MS (class `loading`, aria-busy, its words as LOADING_WORDS in a small
 * line under its own); the returned function takes it off. Nothing happens for a load that finishes sooner.
 */
export function busy(el: HTMLElement | null): () => void {
  if (!el) return () => undefined;
  let note: HTMLElement | null = null;
  const timer = setTimeout(() => {
    if (!el.isConnected) return;
    el.classList.add('loading');
    el.setAttribute('aria-busy', 'true');
    note = h('span', { class: 'loading-note', 'aria-hidden': 'true' }, LOADING_WORDS);
    el.append(note);
  }, LOADING_AFTER_MS);
  return () => {
    clearTimeout(timer);
    el.classList.remove('loading');
    el.removeAttribute('aria-busy');
    note?.remove();
  };
}

/** Seconds after the title shows before the other screens are fetched (the title's own work comes first). */
const PREFETCH_AFTER_S = 3;
let prefetched = false;

/** Fetch the lazily loaded screens once, in the background, when the page is otherwise idle. */
export function prefetchScreens(): void {
  if (prefetched) return;
  prefetched = true;
  setTimeout(() => {
    for (const load of [endOfLifeScreens, lineagesScreen, aboutScreens, settingsScreen, playLogModule, challengeScreens, setupScreen, journalPage, extinctionScreen]) void load().catch(() => undefined);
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
      h('p', {}, UNAVAILABLE_WHY),
      h(
        'div',
        { class: 'row' },
        h('button', { class: 'primary', id: 'btn-reload', onclick: () => location.reload() }, 'Reload'),
        back ? h('button', { id: 'btn-unavailable-back', 'data-back': '', onclick: back }, 'Back') : null,
      ),
    ),
  );
}

const UNAVAILABLE_WHY = 'The connection may have dropped, or the game was updated since this page was opened. Your lineage is saved in this browser: reload the page and choose Continue.';

/**
 * The same, inside a screen that is otherwise there (Settings' Play log tab): the rest of the screen, its tabs and its
 * Back stay as they are (review 16: the tab's failure put the whole "could not be loaded" screen up, whose Back reopened
 * the same tab and failed again, and it came up over whatever the player had gone on to, even over play).
 */
export function unavailableNote(id: string, back: () => void): HTMLElement {
  return h(
    'div',
    { class: 'panel options', id },
    h('p', {}, 'This page could not be loaded. ' + UNAVAILABLE_WHY),
    h(
      'div',
      { class: 'row' },
      h('button', { id: `${id}-reload`, onclick: () => location.reload() }, 'Reload'),
      h('button', { class: 'primary', id: 'btn-settings-back', 'data-back': true, onclick: back }, 'Back'),
    ),
  );
}

/**
 * Use a lazily loaded screen only while the screen it was asked for from is still showing (`stillThere`): on a slow or
 * dropped connection the load (or its last failed try) can come seconds later, after the player has gone on, and must
 * not then put a screen over the one they are on (review 16: the title's Running dry, after New lineage). Same tries.
 */
export function withScreenFrom<M>(stillThere: () => boolean, load: () => Promise<M>, use: (m: M) => void, onFail?: () => void): void {
  withScreen(
    load,
    (m) => {
      if (stillThere()) use(m);
    },
    () => {
      if (stillThere()) onFail?.();
    },
  );
}
