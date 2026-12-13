/**
 * The pause menu: Resume, Settings, Field journal, Photo mode, Save and quit, over the dimmed scene
 * (body.paused in styles.css hides captions, toasts and the guide while paused).
 */
import { k } from '../../input/bindings';
import { touchActive } from '../../input/touchMode';
import { readSave } from '../../save/save';
import { controlsSummary, touchSummary } from '../../ui/controls';
import { h } from '../../ui/dom';
import type { App } from '../App';
import { openJournal } from './journal';
import { showScreen } from './screen';
import { showTitle } from './title';
import { settingsScreen, showScreenUnavailable, withScreenFrom } from '../lazyScreens';

/**
 * Whether the pause menu is the screen up (its Resume is only there): Settings, loaded when first wanted, opens only
 * then (review 16: chosen and then Resume pressed while it loaded, it came up over play seconds later).
 */
const onPause = (): boolean => !!document.getElementById('btn-resume')?.isConnected;

export function showPauseMenu(app: App): void {
  const again = () => showPauseMenu(app);
  const item = (id: string, label: string, key: string | null, onclick: () => void, extra: Record<string, string | boolean> = {}) =>
    h('button', { class: 'menu-item', id, onclick, ...extra }, label, key && !touchActive() ? h('kbd', {}, key) : null);
  const resume = item('btn-resume', 'Resume', touchActive() ? null : k('pause'), () => app.resume(), { 'data-back': true });
  resume.classList.add('primary');
  showScreen(
    h(
      'div',
      { class: 'panel pause', id: 'pause' },
      h('h2', {}, 'Paused'),
      h(
        'nav',
        { class: 'menu', 'aria-label': 'Pause menu' },
        resume,
        item('btn-pause-settings', 'Settings', null, () => withScreenFrom(onPause, settingsScreen, (m) => m.showSettings(app, again), () => showScreenUnavailable(again))),
        item('btn-pause-journal', 'Field journal', k('journal'), () => openJournal(app, again)),
        item('btn-photo', 'Photo mode', k('photo'), () => app.openPhoto()),
        app.world?.challenge
          ? item('btn-quit', 'Quit to title', null, () => app.leaveChallenge())
          : item('btn-quit', 'Save and quit', null, () => void app.save().then(() => readSave()).then((s) => showTitle(app, s))),
      ),
      h('p', { class: 'muted small', id: 'pause-controls' }, touchActive() ? touchSummary({ act: !app.world?.challenge }) : controlsSummary({ act: !app.world?.challenge })),
    ),
  );
}
