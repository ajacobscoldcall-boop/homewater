/**
 * A screen-only feeder at sea (AI first-timer 9 #1, AI Wild playtest 9 #7; docs/aiplay/fixes-sea9.md). The literal player
 * of tests/unit/marksScreen.ts (the real play camera, the marks drawn as screens/play.ts draws them, read 0.8 s late every
 * 0.5 s, turn words as a short tap of the steer key, rise and dive held to the next read) follows the "food" mark, and the
 * season's patch mark ("thick food" or "thin food", as chosen) when no bite is marked. Words that say to hold still ("wait")
 * are a press of ease off. Hunters are taken out so the count is of feeding alone. Written so it runs unchanged against
 * the build before the fixes: `before` switches this round's food meeting (SEA_MEET) off, so the bite itself is marked.
 */
import { foodMarks, SEA_MEET, type SeaMeet } from '../../src/render/foodMarks';
import { oceanView } from '../../src/sim/stages/ocean';
import { foodMarkLabel, placeOnScreen } from '../../src/ui/vitals';
import type { Difficulty } from '../../src/sim/params';
import type { ThreatMarker } from '../../src/ui/hudView';
import type { World } from '../../src/sim/world';
import { newWorld } from './helpers';
import { MarkScreen, ScreenReader, threatSource, type Source } from './marksScreen';
import type { Key } from './player';

export interface SeaFeed {
  /** Bites in the season(s) played. */
  bites: number;
  /** Bites in each season. */
  perSeason: number[];
  /** Reads of the food mark whose turn words named the other side from the read before. */
  flips: number;
  /** Reads of the food mark. */
  reads: number;
  /** Reads the marked bite changed from the read before (a new bite marked; -1 if marks carry no id). */
  hops: number;
}

/** The marks screens/play.ts draws at sea: hunters, and the food marks with the season's age and the time since a bite. */
export function seaSource(st: { seasonAt: number; biteAt: number; bites: number; key: string; keep?: SeaMeet | null }, pointFood: (index: number) => boolean): Source {
  return (w, project, screen) => {
    const v = oceanView(w);
    const key = v ? `${v.index}|${v.phase}` : '';
    if (key !== st.key) {
      st.key = key;
      st.seasonAt = w.stageTime;
      st.biteAt = w.stageTime;
      st.bites = v?.bites ?? 0;
    }
    if (v && v.bites > st.bites) {
      st.bites = v.bites;
      st.biteAt = w.stageTime;
    }
    const seasonAge = v?.phase === 'season' ? w.stageTime - st.seasonAt : Infinity;
    const marks = foodMarks(w, { pointFood: pointFood(v?.index ?? 0), day: false, seasonAge, sinceBite: w.stageTime - st.biteAt, keepSea: st.keep ?? null });
    const meet = marks.find((m) => m.kind === 'food' && m.meetAt !== undefined);
    st.keep = meet ? { id: meet.id!, at: meet.meetAt! } : null;
    return [...threatSource(w, project, screen), ...marks.map((m) => ({ ...placeOnScreen(project(m.x, m.y, m.z)), label: foodMarkLabel(m), hot: false, kind: m.kind, ...(m.wait ? { still: true } : {}), dy: m.y - w.body.pos.y, ...(m.id !== undefined ? { memo: `${m.kind}#${m.id}` } : {}) }))];
  };
}

/** Is a drawn mark a single bite (not the season's patch marks)? */
const isBite = (m: ThreatMarker) => m.kind === 'food' && /^food\b/.test(m.label);

/**
 * Seasons at sea for one fish, fed by a player who sees only the screen. `patch`: which patch mark to follow when no bite
 * is marked. `seasons`: how many seasons to play (the first life's first summer and autumn feed maturation).
 */
export function seaFeed(seed: number, d: Difficulty, o: { before?: boolean; patch?: 'thick' | 'thin'; seasons?: number; pointFood?: boolean; lag?: number; tap?: number; vTap?: number } = {}): SeaFeed {
  const { w } = newWorld({ startStage: 3, seed, difficulty: d, firstLife: true });
  SEA_MEET.on = !o.before;
  const screen = new MarkScreen();
  screen.oldSea = !!o.before;
  const reader = new ScreenReader(w, screen, { lag: o.lag ?? 0.8, tap: o.tap ?? 0.25, ...(o.vTap !== undefined ? { vTap: o.vTap } : {}) });
  const st = { seasonAt: 0, biteAt: 0, bites: 0, key: '' };
  const src = seaSource(st, (index) => o.pointFood ?? (d === 'fieldGuide' && index === 0));
  const want = o.patch === 'thin' ? 'thin food' : 'thick food';
  const out: SeaFeed = { bites: 0, perSeason: [], flips: 0, reads: 0, hops: 0 };
  const seasons = o.seasons ?? 2;
  let seen = 0;
  let lastIndex = -1;
  let lastBiteId: string | undefined;
  let lastBites = 0;
  for (let i = 0; i < 60 * 260 && w.status === 'playing'; i++) {
    for (const e of w.entities) if (e.alive && ['seal', 'orca', 'shark'].includes(e.kind) && e.state !== 'pass') e.alive = false;
    const v = oceanView(w);
    if (!v) break;
    if (v.phase === 'season' && v.index !== lastIndex) {
      if (seen >= seasons) break;
      lastIndex = v.index;
      seen++;
      out.perSeason.push(0);
      lastBites = v.bites;
    }
    if (v.phase === 'season' && v.bites > lastBites) {
      out.perSeason[out.perSeason.length - 1]! += v.bites - lastBites;
      out.bites += v.bites - lastBites;
      lastBites = v.bites;
    }
    if (v.phase !== 'season') {
      reader.step(src, () => undefined);
      if (seen >= seasons) break;
      continue;
    }
    const before = reader.stats.flips;
    const reads = reader.stats.reads;
    reader.step(
      src,
      (ms) => ms.find(isBite) ?? ms.find((m) => m.label.startsWith(want)) ?? ms.find((m) => /food/.test(m.label)),
      (m): Key[] => (m && /\bwait\b/.test(m.label) ? ['easeOff'] : []),
    );
    if (reader.stats.reads > reads && reader.seen && isBite(reader.seen)) {
      out.reads++;
      out.flips += reader.stats.flips - before;
      const id = reader.seen.memo;
      if (id !== undefined && lastBiteId !== undefined && id !== lastBiteId) out.hops++;
      lastBiteId = id;
    }
  }
  SEA_MEET.on = true;
  return out;
}
