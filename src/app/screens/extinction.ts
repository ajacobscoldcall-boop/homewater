/**
 * The extinction screen (a Wild line's last fish is gone): its pages, records and the choices after (a stray from this
 * river, a new lineage, the title). Loaded with its own file when first wanted (src/app/lazyScreens.ts), with the
 * family tree, records and trait drift it draws (src/ui/lineageView.ts), which the Lineages page and the recap load too.
 */
import type { Lineage } from '../../sim/lineage';
import { extinctionPanel } from '../../ui/lineageView';
import type { App } from '../App';
import { setupScreen, showScreenUnavailable, withScreenFrom } from '../lazyScreens';
import { showStrayNaming } from './death';
import { showScreen } from './screen';

export function showExtinctionPanel(app: App, l: Lineage, deathTitle: string, science: string, toTitle: () => void): void {
  showScreen(
    extinctionPanel(app.params, l, {
      deathTitle,
      science,
      archive: app.archive,
      onTitle: toTitle,
      // The setup page loads with its file (lazyScreens.ts); a late arrival never covers a screen moved on to.
      onNewLineage: () => {
        const stillThere = () => !!document.getElementById('btn-new-lineage')?.isConnected;
        withScreenFrom(stillThere, setupScreen, (m) => m.showSetup(app), () => showScreenUnavailable(toTitle));
      },
      onStray: () => showStrayNaming(app, l),
    }),
  );
}
