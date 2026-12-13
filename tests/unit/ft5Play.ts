/**
 * Literal-player scenes for the fifth AI first-timer round (docs/aiplay/fixes-firsttimer5.md), shared by
 * aifixFt5.test.ts and the scratch probes. A screen-only player acts SCREEN s after a line or mark appears.
 */
import { bearEscapeView, bearGoView } from '../../src/sim/stages/return';
import { lakeBearSite, lakeHomeView, lakeState, plumeAt, siteWater } from '../../src/sim/stages/returnLake';
import type { Difficulty } from '../../src/sim/params';
import { oceanView } from '../../src/sim/stages/ocean';
import { acrossTurn } from '../../src/render/threats';
import { newWorld } from './helpers';
import { Player } from './player';

/** A screen-only player sees a line or a mark and acts on it this long after (s), as in the earlier rounds. */
export const SCREEN = 0.8;

// ---------------------------------------------------------------- 1. home across the lake

/** A world at the lake checkpoint, colours on, with only the home site's bear (and no migrants). */
export function atLake(seed: number, difficulty: Difficulty = 'fieldGuide', set: Record<string, number> = {}, habitat?: 'creek' | 'beach') {
  const { w } = newWorld({ startStage: 4, seed, difficulty, set, ...(habitat ? { habitat } : {}) });
  w.startStage(4, 3);
  const L = lakeState(w)!;
  L.entered = true;
  L.ripe = 1;
  const lay = L.layout;
  const home = lay.sites[lay.home]!;
  const bears = w.live('bear').filter((b) => b.pos.x > lay.start);
  const bear = bears.find((b) => lakeBearSite(lay, b) === home)!;
  for (const o of w.live('bear')) if (o !== bear) o.alive = false;
  for (const m of w.live('migrant')) m.alive = false;
  return { w, L, lay, home, bear };
}

/** The last 'now' run's wait: whether "Go now" came, and how many bear warnings it saw meanwhile. */
export const lastWait = { go: false, warnings: 0 };

export type LakeOutcome = 'home' | 'takenWaiting' | 'takenGoing' | 'stuck' | null;

/**
 * The home site's bear: the fish comes in along the home water from off the site, as the playtest's did. 'now': on the
 * bear's warning drop back to the out-of-reach mark until "It has swiped. Go now" comes, then follow the go mark.
 * 'before': the old line ("Stay out there until it swipes and misses, then dash past"): drop back out of the bear's
 * notice and wait, then dash in once its mark has gone.
 */
export function lakeBear(seed: number, difficulty: Difficulty, plan: 'now' | 'before', set: Record<string, number> = {}, habitat?: 'creek' | 'beach'): LakeOutcome {
  const { w, lay, home, bear } = atLake(seed, difficulty, set, habitat);
  const water = siteWater(home);
  // Start a little out in the lake on the home water, facing home.
  const dx = water.x - lay.start;
  const start = plumeAt(lay, home, Math.max(0, 1 - 14 / Math.max(1, Math.hypot(dx, water.z))));
  w.body.pos = { x: start.x, y: -1.5, z: start.z };
  w.body.yaw = Math.atan2(water.z - start.z, water.x - start.x);
  const p = new Player(w);
  /** The world's status, read afresh (TypeScript narrows w.status after a check). */
  const status = (): string => w.status;
  const homeWard = () => {
    const v = lakeHomeView(w);
    if (v) p.toward(v.pull.x, v.pull.z, ['forward']);
  };
  if (!p.until((pp) => pp.saw('bear') || status() !== 'playing', 20, homeWard)) return status() === 'stageComplete' ? 'home' : null;
  if (status() !== 'playing') return status() === 'stageComplete' ? 'home' : 'takenGoing';
  p.for(SCREEN, homeWard);
  const from = p.seen.length;
  if (plan === 'now') {
    const goSaid = () => p.seen.slice(from).some((e) => e.key === 'return.bearGo');
    // Out of reach: the green mark while it shows, else a few lengths back from the bear, then hold still there.
    const a = Math.atan2(w.body.pos.z - bear.pos.z, w.body.pos.x - bear.pos.x);
    const back = { x: w.body.pos.x + Math.cos(a) * 4, z: w.body.pos.z + Math.sin(a) * 4 };
    p.until(goSaid, 14, () => {
      const e = bearEscapeView(w);
      if (e?.drift) return void p.letGo();
      if (e) return void p.toward(e.at.x, e.at.z, ['forward']);
      if (Math.hypot(w.body.pos.x - back.x, w.body.pos.z - back.z) > 1.2) return void p.toward(back.x, back.z, ['forward']);
      p.hold('easeOff');
    });
    lastWait.go = goSaid();
    lastWait.warnings = p.seen.slice(from).filter((e) => e.type === 'warning' && e.key === 'bear').length;
    if (!lastWait.go) return status() === 'playing' ? 'stuck' : status() === 'stageComplete' ? 'home' : 'takenWaiting';
    if (status() === 'stageComplete') return 'home';
    if (status() !== 'playing') return 'takenWaiting';
    p.letGo().for(SCREEN);
    const ok = p.until(() => status() !== 'playing', 15, () => {
      const g = bearGoView(w);
      if (g) p.toward(g.at.x, g.at.z, ['forward']);
      else homeWard();
    });
    if (status() === 'stageComplete') return 'home';
    return status() === 'dead' ? 'takenGoing' : ok ? 'home' : 'stuck';
  }
  // Before: the same lines as the player read them with no go time and no marks: drop back out of the bear's reach
  // (away from it) until it swipes (its mark goes), then swim on past (no burst: the low-fat line offers none).
  p.until(() => bear.state !== 'warn', 8, () => {
    const a = Math.atan2(w.body.pos.z - bear.pos.z, w.body.pos.x - bear.pos.x);
    p.toward(w.body.pos.x + Math.cos(a) * 5, w.body.pos.z + Math.sin(a) * 5, ['forward']);
  });
  if (status() === 'stageComplete') return 'home';
  if (status() !== 'playing') return 'takenWaiting';
  p.letGo().for(SCREEN);
  const ok = p.until(() => status() !== 'playing', 15, homeWard);
  if (status() === 'stageComplete') return 'home';
  return status() === 'dead' ? 'takenGoing' : ok ? 'home' : 'stuck';
}

export function tallyLake(difficulty: Difficulty, plan: 'now' | 'before', set: Record<string, number> = {}, habitat?: 'creek' | 'beach', seeds = 16) {
  const out = { home: 0, takenWaiting: 0, takenGoing: 0, stuck: 0, n: 0, goSaid: 0, warnings: 0 };
  for (let seed = 1; seed <= seeds; seed++) {
    lastWait.go = false;
    lastWait.warnings = 0;
    const r = lakeBear(seed, difficulty, plan, set, habitat);
    if (!r) continue;
    out[r]++;
    out.n++;
    if (lastWait.go) out.goSaid++;
    out.warnings += lastWait.warnings;
  }
  return out;
}


/**
 * A whole crossing once the colours are on, from where a sibling resumes at the lake, following only what the screen
 * shows: the HOME mark when it is up (else holding still, as the playtest's player did with nothing on screen), the
 * out-of-reach mark while a bear warns and the go mark once it has swiped. Returns the outcome and the seconds taken.
 */
export function crossLake(seed: number, difficulty: Difficulty, set: Record<string, number> = {}, habitat?: 'creek' | 'beach'): { out: 'home' | 'dead' | 'stuck'; seconds: number; blank: number } {
  const { w } = newWorld({ startStage: 4, seed, difficulty, set, ...(habitat ? { habitat } : {}) });
  w.startStage(4, 3);
  const L = lakeState(w)!;
  for (const m of w.live('migrant')) m.alive = false;
  const p = new Player(w);
  const status = (): string => w.status;
  // Into the lake, then wait (as the guide says) until the colours are on.
  p.until(() => L.entered, 20, () => p.toward(w.body.pos.x + 10, w.body.pos.z, ['forward']));
  L.ripe = 1;
  const t0 = w.stageTime;
  let blank = 0;
  let warnAt = -1;
  p.until(() => status() !== 'playing', 120, () => {
    const g = bearGoView(w);
    const e = bearEscapeView(w);
    const v = lakeHomeView(w);
    const warning = w.live('bear').some((b) => b.pos.x > L.layout.start && b.state === 'warn');
    if (warning && warnAt < 0) warnAt = w.stageTime;
    if (!warning) warnAt = -1;
    const reacted = warnAt >= 0 && w.stageTime - warnAt > SCREEN;
    if (g) return void p.toward(g.at.x, g.at.z, ['forward']);
    if (reacted && e?.drift) return void p.letGo();
    if (reacted && e) return void p.toward(e.at.x, e.at.z, ['forward']);
    if (reacted) return void p.hold('easeOff');
    if (v?.showPull) return void p.toward(v.pull.x, v.pull.z, ['forward']);
    blank += 1 / 60;
    p.hold('easeOff');
  });
  if (process.env.HW_DBG) console.log("end", w.deathCause, w.body.pos, w.progress.fat, w.live("bear").map((b) => `${b.pos.x.toFixed(0)},${b.pos.z.toFixed(0)} ${b.state}`).join(" "));
  const out = status() === 'stageComplete' ? 'home' : status() === 'dead' ? 'dead' : 'stuck';
  return { out, seconds: w.stageTime - t0, blank };
}

/**
 * A charger at sea (ocean.ts spawnCharger's own spawn), from a bearing round the fish (`deg`, 0 = straight ahead). The
 * player reacts SCREEN s after the warning and then: 'mark' does what the hunter's mark says (acrossTurn: turn the named
 * way until it says "swim on across", swimming), 'away' turns its tail to it and swims (the old reading of "keep away"),
 * 'circle' holds swim and right, as the playtest's loop did. Returns whether the fish lived.
 */
export function seaCharger(seed: number, kind: 'shark' | 'orca', deg: number, plan: 'mark' | 'away' | 'circle', difficulty: Difficulty = 'fieldGuide'): boolean | null {
  const { w } = newWorld({ startStage: 3, seed, difficulty });
  const p = new Player(w);
  const status = (): string => w.status;
  if (!p.until(() => oceanView(w)?.phase === 'season', 20, () => p.hold('easeOff'))) return null;
  for (const e of [...w.live('seal'), ...w.live('orca'), ...w.live('shark')]) e.alive = false;
  const fish = w.body.pos;
  const a = w.body.yaw + (deg * Math.PI) / 180;
  const far = kind === 'orca' ? 55 : 30;
  const start = { x: fish.x + Math.cos(a) * far, y: Math.max(-28, Math.min(-4, fish.y + (kind === 'shark' ? -10 : 0))), z: fish.z + Math.sin(a) * far };
  const o = w.spawn(kind, start, { radius: kind === 'orca' ? 3 : 1.5, state: 'warn', timer: w.p.get(kind === 'orca' ? 'ocean.orcaWarning' : 'ocean.sharkWarning') });
  p.for(SCREEN, () => void p.hold('forward'));
  p.until(() => !o.alive || status() !== 'playing', 12, () => {
    if (plan === 'circle') return void p.hold('forward', 'right');
    if (plan === 'away') {
      const back = Math.atan2(w.body.pos.z - o.pos.z, w.body.pos.x - o.pos.x);
      p.hold('forward');
      return void p.faceKeys(back);
    }
    // The mark's words, read each moment while it warns; once it charges, keep going as the last words said.
    if (o.state === 'warn') {
      const t = acrossTurn(w, o);
      p.hold(...(t < 0 ? (['forward', 'left'] as const) : t > 0 ? (['forward', 'right'] as const) : (['forward'] as const)));
    } else p.hold('forward');
  });
  return status() === 'playing';
}
