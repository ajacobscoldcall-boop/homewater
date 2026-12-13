/**
 * The content warning and the gore choice, shared by Settings (Content) and first-run setup (screens/setup.ts). Kept
 * apart from screens/settings.ts so the setup page doesn't pull Settings into the file the title waits for (Settings
 * is loaded when first opened, lazyScreens.ts).
 */
import { h } from '../../ui/dom';
import type { App } from '../App';
import { saveSettings, type Settings } from '../settings';

/** The content warning, shared by Settings (Content) and first-run setup (screens/setup.ts). */
export const CONTENT_WARNING =
  'this game shows predation, deaths from fishing, wounds and decay. Unflinching shows them plainly, with blood in the water; Documentary cuts away before the worst.';

/** The two gore choices; picking one saves it and calls `changed`. */
export function goreChoice(app: App, changed: () => void): HTMLElement {
  const btn = (g: Settings['gore'], label: string, desc: string) =>
    h(
      'button',
      {
        class: 'choice',
        'data-gore': g,
        'aria-pressed': String(app.settings.gore === g),
        onclick: () => {
          app.settings.gore = g;
          app.renderer.gore.mode = g;
          saveSettings(app.settings);
          changed();
        },
      },
      label,
      h('span', {}, desc),
    );
  return h('div', { class: 'grid3', role: 'group', 'aria-label': 'Gore' }, btn('unflinching', 'Unflinching', 'Predation and decay shown plainly.'), btn('documentary', 'Documentary', 'Deaths cut away before the worst of it.'));
}

