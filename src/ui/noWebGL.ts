/**
 * Shown instead of the title when the browser can't start 3D graphics (WebGL 2): blocklisted or turned-off
 * graphics acceleration, a very old browser, or a locked-down machine. Without it the page stayed blank.
 */
import { h } from './dom';

export function showNoWebGL(screen: HTMLElement, err: unknown): void {
  const detail = err instanceof Error ? err.message : String(err);
  screen.replaceChildren(
    h(
      'div',
      { class: 'panel', id: 'no-webgl', role: 'alert' },
      h('h1', {}, 'Homewater'),
      h('p', {}, "This browser couldn't start the game's 3D graphics (WebGL 2), so the game can't run here."),
      h(
        'ul',
        {},
        h('li', {}, 'Turn on hardware or graphics acceleration in the browser\'s settings, then reload.'),
        h('li', {}, 'Or try a recent Chrome, Edge, Firefox or Safari.'),
        h('li', {}, 'On a work or school computer, 3D graphics may be switched off for you.'),
      ),
      h('p', { class: 'muted' }, `The browser said: ${detail}`),
    ),
  );
  screen.hidden = false;
}
