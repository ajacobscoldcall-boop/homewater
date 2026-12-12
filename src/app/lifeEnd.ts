/**
 * The end of a life that spawned, the part that must not wait for a download (review 10). The post-spawn sequence, the
 * recap and the offspring choice are fetched when wanted (lazyScreens.ts, screens/endOfLife.ts); the life itself is
 * recorded and the offspring on offer saved here, in the game's own file, the moment the life ends. Before, that too
 * waited for the fetch, so a life that ended while it could not be fetched (offline, a dropped connection) was neither
 * recorded nor saved, and the game sat on the grounds with no screen. A sequence that still can't be fetched shows
 * lazyScreens.ts `showScreenUnavailable` instead.
 */
import { offerOffspring, recordLife, type LifeRecord } from '../sim/lineage';
import type { FishIdentity } from '../sim/types';
import type { World } from '../sim/world';
import type { App } from './App';
import { lifeRecord } from './saving';

export interface FinishedLife {
  rec: LifeRecord;
  kids: FishIdentity[];
}

/** Record the life and save the offspring on offer, so a reload (or Continue) reopens the choice. */
export function recordFinishedLife(app: App, w: World): FinishedLife | null {
  app.mode = 'menu';
  app.ending = true;
  app.input.releaseLock();
  app.setHudVisible(false);
  const l = app.lineage;
  if (!l) return null;
  const rec = lifeRecord(w, app.deaths, true, app.lakeYears);
  recordLife(l, rec);
  app.deaths = [];
  const kids = offerOffspring(app.params, l, w.fish);
  app.pendingKids = kids;
  void app.save();
  return { rec, kids };
}
