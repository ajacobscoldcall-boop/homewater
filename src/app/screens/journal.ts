/**
 * The field journal page, from the title screen or the pause menu.
 * Journal unlocks are kept per browser (src/ui/journal.ts), not in the save. The page itself (src/ui/journalPage.ts,
 * with the claims it shows) loads when first wanted (src/app/lazyScreens.ts).
 */
import type { JournalOptions } from '../../ui/journalPage';
import type { App } from '../App';
import { journalPage, showScreenUnavailable, withScreen } from '../lazyScreens';
import { showScreen } from './screen';

/** Open the journal; `back` reopens the screen it came from (also on Esc, see App.onKey). */
export function openJournal(app: App, back: () => void): void {
  const close = () => {
    app.journalBack = null;
    back();
  };
  app.journalBack = close;
  // In a life, the "This life" page holds every caption line in full (src/app/messages.ts); new entries are marked.
  const opts: JournalOptions = { fresh: new Set(app.messages.fresh), ...(app.world && !app.atTitle ? { life: app.messages.log } : {}) };
  app.messages.journalOpened();
  app.messages.journalSeen();
  // Shown only while the journal is still wanted: Esc (or Back) while it loads closes it first (review 16's rule).
  const wanted = () => app.journalBack === close;
  withScreen(
    journalPage,
    (m) => {
      if (wanted()) showScreen(m.journalPanel(app.journal, close, m.journalStartPage(app.journal, opts), opts));
    },
    () => {
      if (wanted()) showScreenUnavailable(close);
    },
  );
}
