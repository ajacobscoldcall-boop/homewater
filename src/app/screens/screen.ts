/**
 * The menu layer (#screen) that every screen draws into: one screen at a time.
 * Each screen module has a `show…` function that replaces what is there;
 * `hideScreen` clears it when play resumes.
 */
import { $, h, show } from '../../ui/dom';

/**
 * Screen readers: the menu layer is the page's main landmark while a screen is up, named by the
 * screen's first heading (or its panel's label). Focus is moved in by MenuNav (src/ui/menuNav.ts)
 * when the player uses keys, which screen reader users do.
 */
export function showScreen(...nodes: Node[]): void {
  const el = $('screen');
  // A different screen starts at its top; the same screen redrawn in place (an option chosen, a tab) keeps its scroll
  // (AI phone playtest: Back from Settings left the pause menu scrolled with Resume off the top, and the journal
  // opened from there with its heading cut off).
  const key = screenKey(nodes);
  const same = el.dataset.screenKey === key;
  show(el, ...nodes);
  el.dataset.screenKey = key;
  if (!same) el.scrollTop = 0;
  watchMore(el);
  el.setAttribute('role', 'main');
  const head = el.querySelector<HTMLElement>('h1, h2, [role="heading"]');
  const name = head?.textContent?.trim() || el.querySelector<HTMLElement>('[aria-label]')?.getAttribute('aria-label') || '';
  if (name) el.setAttribute('aria-label', name);
  else el.removeAttribute('aria-label');
}

export function hideScreen(): void {
  const el = $('screen');
  el.replaceChildren();
  delete el.dataset.screenKey;
  el.scrollTop = 0;
  watchMore(el);
  el.removeAttribute('role');
  el.removeAttribute('aria-label');
}

/** A message with an OK button. */
export function alertBox(message: string, back: () => void): void {
  showScreen(h('div', { class: 'panel' }, h('p', {}, message), h('div', { class: 'row' }, h('button', { class: 'primary', onclick: back }, 'OK'))));
}

/** One term and value in a stats list. */
export function stat(label: string, value: string): HTMLElement {
  return h('div', {}, h('dt', {}, label), h('dd', {}, value));
}

/** Which screen a set of nodes draws: its first element's id and class (a redraw of the same screen gives the same key). */
export function screenKey(nodes: readonly Node[]): string {
  const first = nodes.find((n): n is Element => n.nodeType === 1);
  return first ? `${first.id}|${first.getAttribute('class') ?? ''}` : '';
}

/**
 * Whether more of the screen lies below the fold: true when it scrolls by more than `slack` px past what shows and
 * its main buttons are not pinned at the bottom already (a `.sticky-actions` row says there is more by itself).
 */
export function moreBelow(s: { scrollHeight: number; scrollTop: number; clientHeight: number }, pinned: boolean, slack = MORE_SLACK): boolean {
  return !pinned && s.scrollHeight - s.scrollTop - s.clientHeight > slack;
}

/** Pixels of a screen that may hide below the fold before the "More below" hint shows. */
const MORE_SLACK = 24;

let moreEl: HTMLElement | null = null;
let watched: HTMLElement | null = null;

/** Show or hide the hint for the screen as it is now. */
function updateMore(): void {
  const el = watched;
  if (!moreEl || !el) return;
  // A stage card says so above its pinned button (AI phone playtest 4: its objective was under it, nothing said so).
  const card = !!el.querySelector('.stage-card');
  moreEl.hidden = el.childElementCount === 0 || !moreBelow(el, !card && !!el.querySelector('.sticky-actions'));
  moreEl.classList.toggle('over-pinned', card);
}

/**
 * A small "More below" hint at the bottom of a short window while a menu scrolls on (AI phone playtest: the title hid
 * half its menu below the fold with nothing to say so). Shown only on short windows (styles.css); not a control, so
 * screen readers and menu keys pass it by.
 */
function watchMore(el: HTMLElement): void {
  if (typeof document === 'undefined') return;
  if (!moreEl) {
    moreEl = h('div', { id: 'screen-more', 'aria-hidden': 'true', hidden: true }, 'More below');
    el.after(moreEl);
  }
  if (watched !== el) {
    watched = el;
    el.addEventListener('scroll', updateMore, { passive: true });
    window.addEventListener('resize', updateMore);
  }
  updateMore();
  // Fonts, maps and portraits can still grow the panel after this frame.
  requestAnimationFrame(updateMore);
}
