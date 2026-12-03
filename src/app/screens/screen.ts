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
  show(el, ...nodes);
  el.setAttribute('role', 'main');
  const head = el.querySelector<HTMLElement>('h1, h2, [role="heading"]');
  const name = head?.textContent?.trim() || el.querySelector<HTMLElement>('[aria-label]')?.getAttribute('aria-label') || '';
  if (name) el.setAttribute('aria-label', name);
  else el.removeAttribute('aria-label');
}

export function hideScreen(): void {
  const el = $('screen');
  el.replaceChildren();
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
