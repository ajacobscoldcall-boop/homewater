/**
 * Spawning grounds, female role: "Let the season pass" (owner decision 11 Dec;
 * fresh look 2, For the owner item 1).
 *
 * Once her eggs are covered a female guards her redd until her strength runs
 * out, about a minute and a half with little to do. After
 * `spawn.seasonPass.after` seconds of guarding the player may end the season
 * early (the `pass` key, its touch button or pad button).
 *
 * Fair, not an exploit and not a penalty: the rest of the season is not
 * skipped but played, at once, by the same rules (rival females by the same
 * timer and interval, the bear choosing among her and the crowd, senescence,
 * the season's end), with the fish guarding the way she was guarding:
 * - she stays over her redd;
 * - each rival female that comes within charging reach is driven off with
 *   chance `guardSkill`: the share of the rivals that came to her redd this
 *   season (while she dug and waited as well as after) that she drove off
 *   rather than let dig in, her own record, eased a little toward
 *   `spawn.seasonPass.guardPrior` by `priorWeight` imagined rivals so that a
 *   few rivals don't decide it alone;
 * - each bear swipe aimed at her she dodges at the same rate, with each
 *   swipe meant for her that she escaped counted as one more success
 *   (`dodgeSkill`);
 * - the rivals she lets dig in and the swipes she misses are spread evenly
 *   through the rest of the season from a random start (`call`).
 * So the result (eggs dug over, or a bear) is a natural end, and the result
 * screen and recap read as one. A player who guarded well keeps guarding well,
 * one who let rivals dig keeps letting them. What was said and warned during
 * the fast run is dropped; how it ended is kept.
 *
 * How fair (tests/unit/instructions/spawnChoices.test.ts, numbers in the
 * decision log): a steady guard, who drives off (nearly) every rival or lets
 * every one dig, ends a passed season as she would have ended it guarding, on
 * average. A middling guard reads somewhat better on average: the rest of the
 * season brings about five times as many rivals as the 20 s before it, and a
 * share measured from a handful of rivals can't be pinned down; because eggs
 * lost to digging-over level off (`spawn.superimposeMax`), a lucky reading
 * gains more than an unlucky one loses. No rule from so few rivals can avoid
 * that for every player; the prior keeps the strong guard from losing.
 *
 * The large male needs no pass: after spawning he decides within about 16 s
 * (spawn.secondFemaleDelay + spawn.stayTime) and his stage ends
 * spawn.afterSpawnTime after his last spawning. Jacks keep looking for
 * openings to the end, which is play, not waiting.
 *
 * With `spawn.seasonPass.enabled` at 0 nothing here runs and nothing is written
 * into the stage's state.
 */
import { NO_INTENT, type Intent } from '../../types';
import { distXZ, wrapAngle } from '../../vec';
import type { World } from '../../world';
import { inChargeReach, reddOf, st } from './shared';

/** She let the season pass (read by the end-of-life sequence, which then opens on the pass's line). */
export const seasonPassed = (w: World): boolean => w.stageId === 'spawn' && st(w)?.passed === true;

export const seasonPassOn = (w: World): boolean => w.p.get('spawn.seasonPass.enabled') >= 0.5;

/**
 * The pass can be taken now: a female, eggs covered, guarding long enough, not taken yet, and no bear's swipe
 * coming at her this moment. (Review 8: pressed during a bear's warning at her, the pass settled that swipe by her
 * record, so a fish that would have been taken got away about nine times in ten; it waits until the swipe is over.)
 */
export function seasonPassReady(w: World): boolean {
  if (w.stageId !== 'spawn' || w.status !== 'playing' || !seasonPassOn(w)) return false;
  const s = st(w);
  return s.role === 'female' && s.spawned && s.burial >= 1 && s.buriedAt !== undefined && !s.passed && w.stageTime - s.buriedAt >= w.p.get('spawn.seasonPass.after') && !bearSwipeAtHer(w) && !bearStalkingHer(w);
}

/**
 * The pass would be offered but for a bear stalking her or swiping at her (seasonPassReady's other conditions all
 * hold): the touch controls show the Pass button held, saying why (review 17: it came and went with the bear unexplained).
 * Read-only.
 */
export function seasonPassHeldByBear(w: World): boolean {
  if (w.stageId !== 'spawn' || w.status !== 'playing' || !seasonPassOn(w)) return false;
  const s = st(w);
  const offered = s.role === 'female' && s.spawned && s.burial >= 1 && s.buriedAt !== undefined && !s.passed && w.stageTime - s.buriedAt >= w.p.get('spawn.seasonPass.after');
  return offered && (bearSwipeAtHer(w) || bearStalkingHer(w));
}

/**
 * A bear is walking the bank toward her, or toward a fish within its reach of her, before its warning (AI Wild playtest
 * 7: the pass was offered while a bear stalked her, and pressing it settled that bear by her record, so she was taken
 * the moment she pressed). The pass waits until the bear has struck or turned away.
 */
export function bearStalkingHer(w: World): boolean {
  const reach = w.p.get('spawn.bearRadius') + w.p.get('spawn.seasonPass.dodgeMargin');
  return w.live('bear').some((b) => {
    if (b.state !== 'stalk') return false;
    if (!b.value) return true;
    const target = w.entities.find((e) => e.alive && e.id === b.value);
    return !!target && distXZ(target.pos, w.body.pos) < reach;
  });
}

/** A bear is warning with its swipe aimed within reach of her (`spawn.bearRadius` + `spawn.seasonPass.dodgeMargin`). */
export function bearSwipeAtHer(w: World): boolean {
  const reach = w.p.get('spawn.bearRadius') + w.p.get('spawn.seasonPass.dodgeMargin');
  return w.live('bear').some((b) => b.state === 'warn' && !!b.home && distXZ(b.home, w.body.pos) < reach);
}

/** For the HUD and touch controls: whether the pass is offered, and seconds of guarding until it is. */
export function seasonPassView(w: World): { ready: boolean; guarding: boolean; wait: number } | null {
  if (w.stageId !== 'spawn' || !seasonPassOn(w)) return null;
  const s = st(w);
  if (s.role !== 'female') return null;
  const guarding = s.buriedAt !== undefined && !s.passed;
  const wait = guarding ? Math.max(0, w.p.get('spawn.seasonPass.after') - (w.stageTime - (s.buriedAt ?? 0))) : Infinity;
  return { ready: seasonPassReady(w), guarding, wait };
}

/**
 * How she has been guarding: the share of the rivals that came to her redd
 * this season that she drove off rather than let dig in (steals before the
 * eggs, superimposition after), eased toward `guardPrior` by `priorWeight`.
 */
export function guardSkill(w: World): number {
  const s = st(w);
  const won = s.rivalsDriven ?? 0;
  const k = w.p.get('spawn.seasonPass.priorWeight');
  const n = won + s.steals + s.superimposed + k;
  return n > 1e-9 ? (won + k * w.p.get('spawn.seasonPass.guardPrior')) / n : w.p.get('spawn.seasonPass.guardPrior');
}

/** Female role: count a rival driven off from her redd (for guardSkill). Writes nothing when the pass is off. */
export function noteRivalDriven(w: World): void {
  const s = st(w);
  if (seasonPassOn(w)) s.rivalsDriven = (s.rivalsDriven ?? 0) + 1;
}

/** Female role: a bear's swipe meant for her missed (for the dodge rate while the season passes). Nothing when the pass is off. */
export function noteBearEscaped(w: World): void {
  const s = st(w);
  if (s.role === 'female' && seasonPassOn(w)) s.bearsEscaped = (s.bearsEscaped ?? 0) + 1;
}

/**
 * How often she gets out of a bear's way, for the passed season: her rival record with each swipe meant for her
 * that she escaped counted as one more success. (Every swipe she met she escaped, or she would not be passing; with
 * few rivals, as on the quiet site, those swipes are most of what is known of how watchful she is.)
 */
export function dodgeSkill(w: World): number {
  const s = st(w);
  const won = (s.rivalsDriven ?? 0) + (s.bearsEscaped ?? 0);
  const k = w.p.get('spawn.seasonPass.priorWeight');
  const n = won + s.steals + s.superimposed + k;
  return n > 1e-9 ? (won + k * w.p.get('spawn.seasonPass.guardPrior')) / n : w.p.get('spawn.seasonPass.guardPrior');
}

/** Female role: the eggs are covered now (the pass is offered after spawn.seasonPass.after). */
export function noteBuried(w: World): void {
  if (seasonPassOn(w)) st(w).buriedAt = w.stageTime;
}

/**
 * One decision per rival or bear swipe while the season passes, made once: she drives it off (or dodges) unless it is
 * the one in every 1 / (1 - passSkill) she lets through. The misses are spread evenly through the rest of the season
 * from a random start (`passLeak`, one count for rivals and one for bears), not drawn one by one: her record already
 * carries the chance (it is an estimate from the rivals so far), and drawing each one again would let a lucky reading
 * of a few rivals count twice. Over many seasons the passed ones then lose as many eggs as guarded ones.
 */
function call(w: World, key: string): boolean {
  const s = st(w);
  const calls = (s.passCalls ??= {});
  if (calls[key] === undefined) {
    const kind = key.startsWith('bear') ? 'bear' : 'rival';
    const leak = (s.passLeak ??= { rival: w.rng.next(), bear: w.rng.next() });
    leak[kind] += 1 - ((kind === 'bear' ? s.passDodge : s.passSkill) ?? 0);
    calls[key] = leak[kind] < 1;
    if (!calls[key]) leak[kind] -= 1;
  }
  return calls[key]!;
}

/** Steer toward (x, z) with the keyboard turn, as a player would. */
function steer(w: World, x: number, z: number, forward: number, burst = false): Intent {
  const b = w.body;
  const d = wrapAngle(Math.atan2(z - b.pos.z, x - b.pos.x) - b.yaw);
  return { ...NO_INTENT, forward, burst, turn: Math.max(-1, Math.min(1, d * 3)) };
}

/** What the guarding fish does each step while the season passes. */
export function guardIntent(w: World): Intent {
  const p = w.p;
  const fish = w.body.pos;
  const redd = reddOf(w);
  // A bear's swipe coming at her: out of its reach, if she would have.
  const bear = w.live('bear')[0];
  if (bear?.state === 'warn' && bear.home && distXZ(bear.home, fish) < p.get('spawn.bearRadius') + p.get('spawn.seasonPass.dodgeMargin')) {
    // One call per swipe: keyed by when it will land (a fish settled on her redd is swiped at the same spot each time).
    if (call(w, `bear:${Math.round((w.stageTime + bear.timer) * 10)}`)) {
      const ax = fish.x - bear.home.x || 0.5;
      const az = fish.z - bear.home.z;
      const len = Math.hypot(ax, az) || 1;
      // Away from the strike, and toward mid-stream rather than up the bank.
      const tz = Math.max(-6, Math.min(6, fish.z + (az / len) * 6 + (fish.z > 0 ? -2 : 2)));
      return steer(w, fish.x + (ax / len) * 6, tz, 1, true);
    }
  }
  // Otherwise back over the redd and settled there (spawn.ts holdPlace keeps her against the current).
  if (redd && distXZ(redd.pos, fish) > 1.2) return steer(w, redd.pos.x, redd.pos.z, distXZ(redd.pos, fish) > 2 ? 1 : 0.5);
  return { ...NO_INTENT };
}

/**
 * Rival females within her reach: each is driven off with chance `passSkill`, decided once, the way the share was
 * counted (per rival: driven off, or it dug in). One she would have let dig is left to dig.
 */
export function guardRivals(w: World): void {
  for (const r of w.live('rival')) {
    if (r.state !== 'approach' || !inChargeReach(w, r) || !call(w, `rival:${r.id}`)) continue;
    r.state = 'flee';
    r.timer = 4;
  }
}

/**
 * Let the season pass: play the rest of it now with `step` (the stage's own
 * step) and the guarding fish's intent, until the life ends (spent, or the
 * season's last day, or a bear).
 */
export function passSeason(w: World, step: (w: World, intent: Intent, dt: number) => void): void {
  const s = st(w);
  s.passed = true;
  s.passSkill = guardSkill(w);
  s.passDodge = dodgeSkill(w);
  s.passCalls = {};
  w.emit('caption', 'spawn.seasonPassed');
  const keep = w.events.length;
  const last = w.p.get('spawn.duration') + 1;
  while (w.status === 'playing' && w.stageTime < last) {
    w.time += w.dt;
    w.stageTime += w.dt;
    guardRivals(w);
    step(w, guardIntent(w), w.dt);
    if (w.entities.length > 400) w.entities = w.entities.filter((e) => e.alive);
  }
  // The weeks passed in a moment: the lines and warnings on the way are dropped; how it ended is kept.
  const tail = w.events.splice(keep).filter((e) => (e.type !== 'caption' && e.type !== 'warning') || !!e.key?.startsWith('spawn.spent'));
  w.events.push(...tail);
}
