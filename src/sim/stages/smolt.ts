/**
 * Stage 3: the smolt run, a predator gauntlet (advisor: early marine and
 * outmigration predation is the key bottleneck; "think the opening of
 * Saving Private Ryan").
 * - Lake outlet: char ambush from below.
 * - River: diving birds from above; mergansers dive and chase underwater.
 * - River mouth: gull flocks and seals.
 * - Estuary (estuary.ts): brackish water at first light, where the fish
 *   finishes adjusting to salt water before the sea.
 * The player swims in a school of other smolts. Predators pick targets from
 * the whole school, so staying in the school dilutes the player's risk.
 */
import { fillImprint, finishSmoltImprint, stepSmoltImprint } from '../imprint';
import { flockStep, flockTuning, type Threat } from '../flock';
import { curvedChase, personalityOf } from '../personality';
import { currentAt, depthOf, swimStep } from '../swim';
import { slideAlongBank } from '../bankSlide';
import type { Entity, Vec3 } from '../types';
import { lakeGrowth } from './fry';
import { checkpointReady, estuaryFraction, haloclineDepth, newSalt, saltAfter, saltBefore, type SaltState } from './estuary';
import {
  channelGeometry,
  channelSpan,
  inSplit,
  islandAt,
  laySideChars,
  mateZ,
  newChannelState,
  sideCentre,
  SMOLT_HALF_WIDTH,
  splitCurrent,
  splitFloor,
  stepChannels,
  waterAt,
  type Channel,
  type ChannelGeometry,
  type ChannelState,
} from './smoltChannels';
import { dist, distXZ, headingVec, lerp, norm, scale, sub, v3 } from '../vec';
import type { World } from '../world';
import type { StageDef } from './index';

const HALF_WIDTH = SMOLT_HALF_WIDTH;
const COVER_Z = 6.2;

interface SmoltState {
  birdTimer: number;
  mergTimer: number;
  sealTimer: number;
  lost: number;
  schoolStart: number;
  /** Seconds left after a near miss during which predators pick school-mates over the player. */
  grace: number;
  /** Readiness for salt water and the salinity where the fish is (estuary.ts). */
  salt: SaltState;
  /** The choice of channel (smoltChannels.ts); absent with `smolt.channelChoice.enabled` off. */
  channel?: ChannelState;
  /** Stage time of the last bird, merganser or seal warning (one at a time: `smolt.warnGap`). */
  lastWarnAt?: number;
  /** Stage time each warning line was last said (sayWarning). */
  said?: Record<string, number>;
}

const st = (w: World) => w.stage as unknown as SmoltState;

/** The split's geometry while the choice is on (smoltChannels.ts), else null: today's straight river. */
const geo = (w: World): ChannelGeometry | null => (st(w).channel ? channelGeometry(w.p) : null);

/**
 * Bank cover overhead: along the river the whole bank edge counts; through the split the main channel is open
 * water and the side channel runs under overhanging roots (smoltChannels.ts).
 */
function covered(g: ChannelGeometry | null, pos: Vec3): boolean {
  if (g && inSplit(g, pos.x)) return waterAt(g, pos.x, pos.z) === 'side';
  return Math.abs(pos.z) > COVER_Z;
}

/** Cover overhead from birds where `pos` is (bank cover along the river, the side channel's roots): for the HUD. */
export function smoltBirdCover(w: World, pos: Vec3): boolean {
  return covered(geo(w), pos);
}

/**
 * A school-mate the birds can't reach: under the side channel's roots (smoltChannels.ts). Only there: along the rest
 * of the river birds take school-mates under the bank cover as they did before the split (review 8; with the choice
 * on, mates under any bank cover had been spared too).
 */
const underRoots = (g: ChannelGeometry | null, pos: Vec3): boolean => !!g && inSplit(g, pos.x) && waterAt(g, pos.x, pos.z) === 'side';

export type SmoltSection = 'outlet' | 'river' | 'mouth' | 'estuary';

export function smoltSection(w: World, x = w.body.pos.x): SmoltSection {
  if (x < w.p.get('smolt.outletEnd')) return 'outlet';
  if (x < w.p.get('smolt.mouthStart')) return 'river';
  if (x < w.p.get('smolt.estuaryStart')) return 'mouth';
  return 'estuary';
}

/** Gulls and seals hunt the river mouth and the estuary. */
const seaward = (section: SmoltSection): boolean => section === 'mouth' || section === 'estuary';

/** Close school-mates around the player: the more, the safer. */
function schoolmatesNear(w: World, r = 6): Entity[] {
  return w.live('smolt').filter((s) => dist(s.pos, w.body.pos) < r);
}

/**
 * Choose who a predator goes after. With n school-mates nearby, the chance
 * it picks the player is 1 / (1 + shield * n).
 */
function pickTarget(w: World): Entity | null {
  const near = schoolmatesNear(w);
  // Just after a near miss the fish is lost among the others for a moment.
  if (st(w).grace > 0 && near.length) return w.rng.pick(near);
  const pPlayer = 1 / (1 + w.p.get('smolt.schoolShield') * near.length);
  if (!near.length || w.rng.chance(pPlayer)) return null;
  return w.rng.pick(near);
}

const targetPos = (w: World, t: Entity | null): Vec3 => (t ? t.pos : w.body.pos);
const targetVel = (w: World, t: Entity | null): Vec3 => (t ? t.vel : w.body.vel);

function takeSchoolmate(w: World, s: Entity): void {
  s.alive = false;
  st(w).lost += 1;
  // School-mates lost while the fish is in either channel of the split (smoltChannels.ts), for the probe and tests.
  const c = st(w).channel;
  const g = geo(w);
  if (c && g && inSplit(g, w.body.pos.x)) c.lost[waterAt(g, w.body.pos.x, w.body.pos.z)] += 1;
}

/**
 * A strike that reaches the player among school-mates takes only one fish:
 * with n others in reach, the player is the one with chance 1 / (1 + dilution * n).
 * Returns true if the player is caught; otherwise one of the others is taken.
 */
function strikeLands(w: World, others: Entity[]): boolean {
  const n = others.length;
  if (!n || w.rng.chance(1 / (1 + w.p.get('smolt.strikeDilution') * n))) return true;
  takeSchoolmate(w, w.rng.pick(others));
  nearMiss(w);
  return false;
}

/** A strike or lunge just missed the player: a moment's grace, and the lesson once. */
function nearMiss(w: World): void {
  st(w).grace = w.p.get('smolt.nearMissGrace');
  w.emitOnce('caption', 'smolt.nearMiss');
}

/**
 * Another predator is already warning or attacking this fish, or one began to warn less than `smolt.warnGap` ago:
 * a new bird, merganser or seal waits (its clock stays run out), so each warning comes with its own marker and its
 * own line, and the two escapes (dive for a bird, burst on past a merganser) never ask for opposite things at once
 * (AI playtest, 11 Dec: the first bird and merganser of the river always came on the same step). A char or merganser
 * chasing a school-mate doesn't count. With the gap at 0 the old timing returns exactly.
 */
function predatorBusy(w: World): boolean {
  const gap = w.p.get('smolt.warnGap');
  if (gap <= 0) return false;
  const last = st(w).lastWarnAt;
  if (last !== undefined && w.stageTime - last < gap) return true;
  return predatorWarning(w) || splitMoment(w);
}

/** A predator is warning or attacking this fish now (a chase after a school-mate doesn't count). */
function predatorWarning(w: World): boolean {
  for (const e of w.entities) {
    if (!e.alive) continue;
    if (e.kind === 'birdShadow' && e.state === 'warn') return true;
    if (e.kind === 'seal' && (e.state === 'warn' || e.state === 'lunge')) return true;
    if ((e.kind === 'merganser' || e.kind === 'trout') && (e.state === 'warn' || e.state === 'dive' || (e.state === 'chase' && !e.value))) return true;
  }
  return false;
}

/**
 * The split's own moment: from its line until the fish has chosen a channel, no new bird or merganser comes, so the
 * choice is read and made, not lost under an attack (AI playtest, 11 Dec). Only with `smolt.warnGap` on.
 */
function splitMoment(w: World): boolean {
  const c = st(w).channel;
  const g = geo(w);
  return !!c && !!g && c.seen && c.chosen === null && w.body.pos.x < g.x1;
}

/**
 * A warning's own line, with each warning of that kind: again after `smolt.sayAgainGap` (the first was said once a
 * life, so a later merganser came as a marker with no word of what to do: AI playtests, 11 Dec). With the gap at 0,
 * once a life as before.
 */
function sayWarning(w: World, key: string): void {
  const again = w.p.get('smolt.sayAgainGap');
  if (again <= 0) return void w.emitOnce('caption', key);
  const said = (st(w).said ??= {});
  const last = said[key];
  if (last !== undefined && w.stageTime - last < again) return;
  said[key] = w.stageTime;
  w.emit('caption', key);
}

const warned = (w: World): void => {
  if (w.p.get('smolt.warnGap') > 0) st(w).lastWarnAt = w.stageTime;
};

/**
 * What the school bursts away from: a strike that has just landed (a bird's plunge, a seal turning away
 * with its fish, a merganser surfacing, a char that has taken a fish). Not the approach: school-mates
 * stay put while a predator closes in, so the school's shielding (pickTarget, strikeLands) is unchanged.
 */
function schoolThreats(w: World): Threat[] {
  const out: Threat[] = [];
  for (const e of w.entities) {
    if (!e.alive) continue;
    if (e.kind === 'birdShadow' && e.state === 'strike') out.push({ pos: v3(e.pos.x, -0.4, e.pos.z), striking: true });
    else if (e.kind === 'seal' && e.state === 'away') out.push({ pos: e.pos, striking: true });
    else if (e.kind === 'merganser' && e.state === 'surface') out.push({ pos: e.pos, striking: true });
    else if (e.kind === 'trout' && e.state === 'done') out.push({ pos: e.pos, striking: true });
  }
  return out;
}

function stepSchool(w: World, dt: number): void {
  const b = w.body;
  const h = headingVec(b.yaw, 0);
  const side = v3(-h.z, 0, h.x);
  const school = w.live('smolt');
  const g = geo(w);
  // Through the split the school keeps to the player's channel (its places are round the player; mateZ below).
  const mine: Channel = waterAt(g, b.pos.x, b.pos.z);
  const tuned = flockTuning(w.p, 'flock.smolt');
  // The school keeps up with a fish swimming on (AI Wild playtest 9: holding W the player left the school behind and
  // was alone at the outlet; riding the current it stayed in the middle): while the player is not bursting, a
  // school-mate may swim as fast as the player goes, × smolt.schoolKeepUp (0: the school's own top speed, as before).
  const keep = w.p.get('smolt.schoolKeepUp');
  const flock = keep > 0 && !b.burst ? { ...tuned, maxSpeed: Math.max(tuned.maxSpeed, keep * Math.hypot(b.vel.x, b.vel.z)) } : tuned;
  // Each school-mate's place: offsets behind and beside the player, plus a little wander.
  // Flocking (separation, alignment, cohesion, flight from strikes) works around those places.
  // Led by where the player is going (smolt.schoolLead s of its own way through the water; AI Wild playtest 9): the pull
  // to a place trails it by about speed / flock.smolt.anchor, so a fish swimming on found the school some 4 u behind its
  // places, behind the camera. 0: places at the player, as before.
  const lead = w.p.get('smolt.schoolLead');
  const cp = lead > 0 ? currentAt(w, b.pos) : v3();
  const lx = lead * (b.vel.x - cp.x * 0.9);
  const lz = lead * (b.vel.z - cp.z * 0.9);
  flockStep(
    school,
    (f) => {
      const o = f.home ?? v3();
      return {
        pos: v3(
          b.pos.x + lx + h.x * o.x + side.x * o.z + Math.sin(w.stageTime * 1.3 + f.id) * 0.4,
          Math.min(-0.4, b.pos.y * 0.7 + o.y),
          b.pos.z + lz + h.z * o.x + side.z * o.z + Math.cos(w.stageTime * 1.1 + f.id) * 0.4,
        ),
      };
    },
    schoolThreats(w),
    flock,
    dt,
  );
  for (const f of school) {
    // School-mates ride the current like the player does.
    const c = currentAt(w, f.pos);
    f.pos.x += (f.vel.x + c.x * 0.9) * dt;
    f.pos.y += f.vel.y * dt;
    // Through the split the school keeps to the player's channel, closing in where the waters join and never
    // crossing the island (smoltChannels.ts mateZ; review 8).
    const zNext = f.pos.z + (f.vel.z + c.z * 0.9) * dt;
    f.pos.z = g ? mateZ(g, f.pos.x, f.pos.z, zNext, mine, 0.3, flock.maxSpeed * dt) : Math.max(-HALF_WIDTH + 0.3, Math.min(HALF_WIDTH - 0.3, zNext));
    f.pos.y = Math.min(-0.2, Math.max(w.arena.floor(f.pos.x, f.pos.z) + 0.3, f.pos.y));
    f.yaw = Math.atan2(f.vel.z + c.z * 0.9, f.vel.x + c.x * 0.9);
  }
}

function stepChar(w: World, c: Entity, dt: number): void {
  const p = w.p;
  c.timer -= dt;
  const fish = w.body.pos;
  const g = geo(w);
  // A char under the side channel's roots notices only a fish in the side channel (not one across the island).
  const sideChar = !!g && (st(w).channel?.sideChars.includes(c.id) ?? false);
  if (c.state === 'lurk') {
    c.vel = v3();
    // A char under the side channel's roots waits for a fish in the side channel to pass, then comes out from the
    // bank behind it: bursting on downstream gets away (smoltChannels.ts).
    const sees = sideChar
      ? waterAt(g, fish.x, fish.z) === 'side' && dist(c.pos, fish) < p.get('smolt.channel.charReach') && fish.x > c.pos.x
      : dist(c.pos, fish) < 11 && fish.x < c.pos.x + 4;
    // Not in the first moments after the card: the fish can't have done anything wrong yet (fresh-eyes review).
    if (sees && w.stageTime >= p.get('smolt.charStartGrace')) {
      c.state = 'warn';
      c.timer = p.get('smolt.charWarning') * personalityOf(w, c).patience;
      w.emit('warning', 'char');
      w.emitOnce('caption', sideChar ? 'smolt.sideChar' : 'smolt.char');
    }
  } else if (c.state === 'warn') {
    if (c.timer <= 0) {
      c.state = 'chase';
      c.timer = p.get('smolt.charChase');
      const t = pickTarget(w);
      c.home = t ? t.pos : undefined;
      c.value = t ? t.id : 0;
    }
  } else if (c.state === 'chase') {
    const target = c.value ? w.entities.find((e) => e.id === c.value && e.alive) ?? null : null;
    // Its school-mate was taken by something else: the char gives up rather than switching to the player.
    if (c.value && !target) {
      c.state = 'done';
      return;
    }
    // The fish slipped into the other channel: the char can't follow it across the island.
    if (!target && g && waterAt(g, c.pos.x, c.pos.z) !== waterAt(g, fish.x, fish.z)) {
      c.state = 'done';
      return;
    }
    const tp = target ? target.pos : fish;
    // Each char comes in at its own speed and from its own angle.
    const me = personalityOf(w, c);
    const d = sub(tp, c.pos);
    c.vel = scale(curvedChase(d.x, d.y, d.z, me.angle, p.get('behaviour.curveCloseAt')), p.get('smolt.charSpeed') * me.speed);
    if (target && dist(c.pos, target.pos) < 0.9) {
      takeSchoolmate(w, target);
      c.state = 'done';
    } else if (!target && dist(c.pos, fish) < 0.9) {
      w.die('char');
      return;
    }
    if (c.timer <= 0) c.state = 'done';
  } else if (sideChar) {
    // Back under the roots, still: one strike from each (a 'done' char is a strike the school bursts away from,
    // and a slow side channel would keep it among the school-mates trailing past).
    c.state = 'hide';
    c.vel = v3(0, -0.3, 0);
  } else {
    c.vel = v3(-1, -0.3, 0);
  }
  c.pos.x += c.vel.x * dt;
  c.pos.y = Math.max(w.arena.floor(c.pos.x, c.pos.z) + 0.4, Math.min(-0.5, c.pos.y + c.vel.y * dt));
  c.pos.z += c.vel.z * dt;
  if (sideChar && g && inSplit(g, c.pos.x)) {
    // It stays in its channel's water.
    const [lo, hi] = channelSpan(g, 'side', c.pos.x, 0.4);
    c.pos.z = Math.max(lo, Math.min(hi, c.pos.z));
    c.pos.y = Math.max(w.arena.floor(c.pos.x, c.pos.z) + 0.4, c.pos.y);
  }
}

function stepBirds(w: World, dt: number, section: SmoltSection): void {
  const p = w.p;
  const s = st(w);
  const fish = w.body.pos;
  const g = geo(w);
  const where = waterAt(g, fish.x, fish.z);
  // Through the split the open main channel draws birds more often; under the side channel's roots none come.
  const split = !!g && inSplit(g, fish.x);
  s.birdTimer -= (split && where === 'main' ? dt / p.get('smolt.channel.mainBirdScale') : dt) * readyCalm(w, section);
  // Under the roots the birds' clock waits, so a flock isn't due the moment the fish comes out into the open.
  if (split && where === 'side') s.birdTimer = Math.max(s.birdTimer, p.get('smolt.birdInterval') * 0.5);
  if (section !== 'outlet' && s.birdTimer <= 0 && !(split && where === 'side') && !predatorBusy(w)) {
    const flock = seaward(section) ? 2 : 1;
    for (let i = 0; i < flock; i++) {
      const t = pickTarget(w);
      const warn = p.get('smolt.birdWarning');
      const tp = targetPos(w, t);
      const tv = targetVel(w, t);
      const aim = v3(tp.x + tv.x * warn + (i ? w.rng.range(-3, 3) : 0), 0, tp.z + tv.z * warn * 0.5 + (i ? w.rng.range(-3, 3) : 0));
      w.spawn('birdShadow', aim, { radius: p.get('smolt.birdStrikeRadius'), state: 'warn', timer: warn });
    }
    w.emit('warning', 'bird');
    warned(w);
    // In the estuary the dive is only for a moment: the salt below costs energy (AI Wild playtest 2b: "go deep" and
    // "rise into fresher water" came two seconds apart).
    sayWarning(w, section === 'estuary' ? 'estuary.gulls' : seaward(section) ? 'smolt.gulls' : 'smolt.bird');
    const interval = section === 'estuary' ? 'estuary.gullInterval' : section === 'mouth' ? 'smolt.gullInterval' : 'smolt.birdInterval';
    s.birdTimer = p.get(interval) * w.rng.range(0.7, 1.3);
  }
  for (const b of w.live('birdShadow')) {
    b.timer -= dt;
    if (b.state === 'warn' && b.timer <= 0) {
      b.state = 'strike';
      b.timer = 0.5;
      const reach = p.get('smolt.birdReachDepth');
      for (const f of w.live('smolt')) {
        if (underRoots(g, f.pos)) continue;
        if (distXZ(b.pos, f.pos) < b.radius * 0.8 && -f.pos.y < reach + 0.6 && w.rng.chance(0.85)) takeSchoolmate(w, f);
      }
      const underCover = covered(g, fish);
      const d = distXZ(b.pos, fish);
      if (d < b.radius && depthOf(w) < reach && !underCover) {
        // School-mates in the same strike zone and depth: the bird takes one fish.
        const others = w.live('smolt').filter((f) => distXZ(b.pos, f.pos) < b.radius && -f.pos.y < reach + 0.6 && !underRoots(g, f.pos));
        if (strikeLands(w, others)) {
          // Gull flocks hunt the river mouth and the estuary; other diving birds the river above.
          w.die(seaward(section) ? 'gull' : 'bird');
          return;
        }
      } else if (d < b.radius * p.get('smolt.nearMissRange')) nearMiss(w);
    } else if (b.state === 'strike' && b.timer <= 0) {
      b.alive = false;
    }
  }
}

function stepMergansers(w: World, dt: number, section: SmoltSection): void {
  const p = w.p;
  const s = st(w);
  s.mergTimer -= dt;
  const g = geo(w);
  // In the game mergansers hunt the open channel, not the narrow side channel under the roots.
  const sideNow = !!g && waterAt(g, w.body.pos.x, w.body.pos.z) === 'side';
  // Their clock waits while the fish is under the roots, so one isn't due the moment it rejoins the river.
  if (sideNow) s.mergTimer = Math.max(s.mergTimer, p.get('smolt.mergInterval') * 0.4);
  if (section === 'river' && s.mergTimer <= 0 && !sideNow && !predatorBusy(w)) {
    const ahead = v3(w.body.pos.x + 20, 0, Math.max(-6, Math.min(6, w.body.pos.z + w.rng.range(-3, 3))));
    const m = w.spawn('merganser', ahead, { radius: 0.6, state: 'warn', timer: p.get('smolt.mergWarning') });
    m.timer *= personalityOf(w, m).patience;
    w.emit('warning', 'merganser');
    warned(w);
    sayWarning(w, 'smolt.merganser');
    s.mergTimer = p.get('smolt.mergInterval') * w.rng.range(0.7, 1.3);
  }
  for (const m of w.live('merganser')) {
    m.timer -= dt;
    if (m.state === 'warn') {
      m.vel = v3(w.p.get('smolt.current') * 0.6, 0, 0);
      if (m.timer <= 0) {
        // A short dive before the chase gives the fish a moment to react.
        m.state = 'dive';
        m.timer = 0.6;
        const t = pickTarget(w);
        m.value = t ? t.id : 0;
      }
    } else if (m.state === 'dive') {
      m.vel = v3(0, -4, 0);
      if (m.timer <= 0) {
        m.state = 'chase';
        m.timer = p.get('smolt.mergChase');
      }
    } else if (m.state === 'chase') {
      const target = m.value ? w.entities.find((e) => e.id === m.value && e.alive) ?? null : null;
      if (m.value && !target) {
        // Its school-mate was taken by something else: the merganser surfaces.
        m.state = 'surface';
        m.timer = 1.5;
        continue;
      }
      if (!target && g && waterAt(g, m.pos.x, m.pos.z) !== waterAt(g, w.body.pos.x, w.body.pos.z)) {
        // The fish slipped into the other channel: the merganser surfaces.
        m.state = 'surface';
        m.timer = 1.5;
        continue;
      }
      const tp = target ? target.pos : w.body.pos;
      const me = personalityOf(w, m);
      const d = sub(tp, m.pos);
      m.vel = scale(curvedChase(d.x, d.y, d.z, me.angle, p.get('behaviour.curveCloseAt')), p.get('smolt.mergSpeed') * me.speed);
      if (target && dist(m.pos, target.pos) < 0.8) {
        takeSchoolmate(w, target);
        m.state = 'surface';
        m.timer = 1.5;
      } else if (!target && dist(m.pos, w.body.pos) < 0.8) {
        w.die('merganser');
        return;
      } else if (m.timer <= 0) {
        m.state = 'surface';
        m.timer = 1.5;
      }
    } else {
      m.vel = v3(1, 3, 0);
      if (m.timer <= 0) m.alive = false;
    }
    m.pos.x += m.vel.x * dt;
    m.pos.y = Math.min(0, Math.max(w.arena.floor(m.pos.x, m.pos.z) + 0.3, m.pos.y + m.vel.y * dt));
    m.pos.z += m.vel.z * dt;
  }
}

/**
 * Once the fish is ready for salt water in the estuary, the gulls' and the seals' clocks run at 1 / estuary.readyCalm
 * (AI first-timer round 9, item 7: after the salt ring filled, about 40 s more of gull, seal, gull, seal on the way out
 * to the end, "the estuary went on and on"). 1: as before.
 */
function readyCalm(w: World, section: SmoltSection): number {
  if (section !== 'estuary') return 1;
  const calm = w.p.get('estuary.readyCalm');
  return calm > 1 && st(w).salt.ready >= w.p.get('estuary.readyDone') ? 1 / calm : 1;
}

function stepSeals(w: World, dt: number, section: SmoltSection): void {
  const p = w.p;
  const s = st(w);
  s.sealTimer -= dt * readyCalm(w, section);
  if (seaward(section) && s.sealTimer <= 0 && w.live('seal').length === 0 && !predatorBusy(w)) {
    const side = w.rng.chance(0.5) ? 1 : -1;
    // In the estuary the fish holds or swims slowly, so the seal shows farther off, seaward in the deep channel:
    // the same time to react as a fish going downstream at the river's pace gets.
    const est = section === 'estuary';
    const ahead = est ? w.rng.range(p.get('estuary.sealAheadMin'), p.get('estuary.sealAheadMax')) : w.rng.range(6, 14);
    const start = v3(w.body.pos.x + ahead, -5.5, side * (est ? HALF_WIDTH * 0.5 : HALF_WIDTH - 1));
    const sl = w.spawn('seal', start, { radius: 1.2, state: 'warn', timer: p.get('smolt.sealWarning') });
    sl.timer *= personalityOf(w, sl).patience;
    w.emit('warning', 'seal');
    warned(w);
    sayWarning(w, 'smolt.seal');
    s.sealTimer = p.get(section === 'estuary' ? 'estuary.sealInterval' : 'smolt.sealInterval') * w.rng.range(0.7, 1.3);
  }
  for (const seal of w.live('seal')) {
    seal.timer -= dt;
    if (seal.state === 'warn') {
      // It drifts with the water while it sizes up the school. In the estuary it keeps ahead of an oncoming
      // school (no slower than the fish comes on), so its lunge always starts from about the same distance.
      seal.vel = v3(section === 'estuary' ? Math.max(w.p.get('estuary.current'), w.body.vel.x) : w.p.get('smolt.current'), 0, 0);
      if (seal.timer <= 0) {
        seal.state = 'lunge';
        seal.timer = 2;
        const t = pickTarget(w);
        const tp = targetPos(w, t);
        const tv = targetVel(w, t);
        // Lead the target: aim where it will be. Some seals lead more than others, and lunge faster.
        const me = personalityOf(w, seal);
        const sp = p.get('smolt.sealSpeed') * me.speed;
        const lead = (dist(tp, seal.pos) / sp) * (1 + me.angle);
        const aim = v3(tp.x + tv.x * lead, tp.y + tv.y * lead, tp.z + tv.z * lead);
        seal.vel = scale(norm(sub(aim, seal.pos)), sp);
      }
    } else if (seal.state === 'lunge') {
      const catchR = p.get('smolt.sealCatchRadius');
      const d = dist(seal.pos, w.body.pos);
      if (d < catchR) {
        // Others right beside the player: the seal may take one of them instead.
        const others = w.live('smolt').filter((f) => dist(f.pos, w.body.pos) < p.get('smolt.strikeCrowdRadius'));
        if (strikeLands(w, others)) {
          w.die('seal');
          return;
        }
        // It has its fish and turns away.
        seal.state = 'away';
        seal.timer = 1.2;
        seal.vel = v3(seal.vel.x * 0.3, -2, seal.vel.z * 0.3);
      } else {
        for (const f of w.live('smolt')) if (dist(seal.pos, f.pos) < 1.4) takeSchoolmate(w, f);
        if (d < catchR * p.get('smolt.nearMissRange')) seal.value = 1;
        if (seal.timer <= 0) {
          // The lunge passed close by without a catch.
          if (seal.value === 1) nearMiss(w);
          seal.alive = false;
        }
      }
    } else if (seal.state === 'away' && seal.timer <= 0) {
      seal.alive = false;
    }
    seal.pos.x += seal.vel.x * dt;
    seal.pos.y = Math.min(-0.5, Math.max(w.arena.floor(seal.pos.x, seal.pos.z) + 0.6, seal.pos.y + seal.vel.y * dt));
    seal.pos.z = Math.max(-HALF_WIDTH + 0.5, Math.min(HALF_WIDTH - 0.5, seal.pos.z + seal.vel.z * dt));
    seal.yaw = Math.atan2(seal.vel.z, seal.vel.x);
  }
}

export const smoltStage: StageDef = {
  id: 'smolt',
  arena: (w) => {
    const L = w.p.get('smolt.length');
    const main = w.p.get('smolt.current');
    const edge = w.p.get('smolt.edgeCurrent');
    const mouth = w.p.get('smolt.mouthStart');
    const p = w.p;
    const deepest = p.get('estuary.floorDepth');
    // The estuary's tidal channel: a slower, broader outflow than the river.
    const estuary = p.get('smolt.estuaryStart');
    const flowAt = (x: number) => {
      const t = Math.max(0, Math.min(1, (x - estuary + 20) / 40));
      const k = t * t * (3 - 2 * t);
      return { main: lerp(main, p.get('estuary.current'), k), edge: lerp(edge, p.get('estuary.edgeCurrent'), k) };
    };
    // Deeper toward the river mouth, where seals hunt, levelling out in the estuary.
    const floor = (x: number, z: number) => -1.4 - Math.min(deepest, 5.2 + Math.max(0, (x - mouth) / 40)) * (1 - (z / HALF_WIDTH) ** 2);
    const current = (pos: Vec3) => {
      const f = flowAt(pos.x);
      return v3(lerp(f.edge, f.main, 1 - (pos.z / HALF_WIDTH) ** 2), 0, 0);
    };
    // The choice of channel (smoltChannels.ts): an island splits the river, with land between and beyond.
    const g = channelGeometry(p);
    return {
      kind: 'river',
      min: v3(0, -8, -HALF_WIDTH),
      max: v3(L, 0, g ? g.maxZ : HALF_WIDTH),
      surfaceY: 0,
      water: 'fresh',
      floor: g ? (x, z) => splitFloor(g, x, z, floor) : floor,
      current: g ? (pos) => splitCurrent(p, g, pos, current) : current,
    };
  },
  init(w, marker) {
    const p = w.p;
    // A sibling resuming at the estuary checkpoint (marker 1) starts at its edge.
    const startX = marker >= 1 ? p.get('smolt.estuaryStart') + 2 : 6;
    w.body.pos = v3(startX, -3, 0);
    // A fish that grew more in the lake (or stayed a second year) leaves it visibly bigger.
    w.body.scale = p.get('smolt.baseScale') + p.get('smolt.scalePerLakeGrowth') * Math.min(lakeGrowth(p, w.progress), p.get('fry.fullLakeGrowth'));
    const n = p.get('smolt.schoolSize');
    const ready = marker >= 1 ? checkpointReady(p) : p.get('estuary.readyStart');
    const s: SmoltState = { birdTimer: p.get('smolt.birdInterval') * 0.5, mergTimer: p.get('smolt.mergInterval') * 0.4, sealTimer: marker >= 1 ? 4 : 1, lost: 0, schoolStart: n, grace: 0, salt: newSalt(ready) };
    const g = channelGeometry(p);
    if (g) s.channel = newChannelState();
    w.stage = s as unknown as Record<string, unknown>;
    // The resumed sibling has already learned the river above the estuary.
    if (marker >= 1) w.stage.imprintGain = (p.get('imprint.smoltMax') * p.get('smolt.estuaryStart')) / p.get('smolt.length');
    for (let i = 0; i < n; i++) {
      const home = v3(w.rng.range(-5, 3), w.rng.range(-1.2, 1.2), w.rng.range(-3.5, 3.5));
      w.spawn('smolt', v3(startX + home.x, -3 + home.y, home.z), { radius: 0.2, home });
    }
    // Overhanging banks only along the river: the estuary is open water.
    const coverEnd = p.get('smolt.estuaryStart');
    for (let x = 10; x < coverEnd; x += w.rng.range(8, 16)) {
      const side = w.rng.chance(0.5) ? 1 : -1;
      const size = v3(w.rng.range(4, 8), 0.6, 1.8);
      // Through the split the main channel is open water: no overhanging bank there (the side channel has its own roots).
      if (g && x + size.x / 2 > g.x0 - 2 && x - size.x / 2 < g.x1 + 2) continue;
      w.spawn('cover', v3(x, -0.3, side * (HALF_WIDTH - 0.9)), { radius: 1.8, size });
    }
    const outletEnd = p.get('smolt.outletEnd');
    const chars = p.get('smolt.charCount');
    for (let i = 0; i < chars; i++) {
      const x = 18 + ((outletEnd - 24) * (i + 0.5)) / chars;
      w.spawn('trout', v3(x, w.arena.floor(x, 0) + 0.6, w.rng.range(-4, 4)), { radius: 0.8, state: 'lurk' });
    }
    // A sibling resuming at the estuary is past the split: no side channel char for it.
    if (g && s.channel && marker < 1) laySideChars(w, g, s.channel);
  },
  step(w, intent, dt) {
    const ss = st(w);
    // Water saltier than the fish is ready for weakens recovery and the burst (estuary.ts).
    const before = { x: w.body.pos.x, z: w.body.pos.z };
    swimStep(w, intent, dt, saltBefore(w, ss.salt));
    // Pressed into a bank that runs at a slant (the side channel's curves), the fish slides along it instead of sticking
    // (AI first-timer, round three: 140 s stuck with forward held). bankSlide.ts.
    slideAlongBank(w, before, dt, { speed: w.p.get('smolt.bankSlide'), minShare: w.p.get('smolt.bankSlideMin') });
    saltAfter(w, ss.salt, dt);
    const section = smoltSection(w);
    ss.grace = Math.max(0, ss.grace - dt);
    stepSchool(w, dt);
    stepSmoltImprint(w, schoolmatesNear(w).length, w.body.burst, dt);
    for (const c of w.live('trout')) {
      stepChar(w, c, dt);
      if (w.status !== 'playing') return;
    }
    stepBirds(w, dt, section);
    if (w.status !== 'playing') return;
    stepMergansers(w, dt, section);
    if (w.status !== 'playing') return;
    stepSeals(w, dt, section);
    if (w.status !== 'playing') return;
    const g = geo(w);
    if (g && ss.channel) stepChannels(w, g, ss.channel, dt, w.p.get('smolt.warnGap') > 0 && predatorWarning(w));
    if (section === 'mouth') w.emitOnce('caption', 'smolt.mouth');
    // Into the estuary: a sibling would resume here.
    if (section === 'estuary') w.setCheckpoint(1);
    if (schoolmatesNear(w).length < 3 && w.live('smolt').length > 6) w.emitOnce('caption', 'smolt.alone');

    if (w.body.pos.x >= w.arena.max.x - 5) {
      const s = st(w);
      w.emit('caption', 'smolt.salt', { lost: s.lost, total: s.schoolStart });
      finishSmoltImprint(w);
      w.completeStage();
    }
  },
  debugComplete(w) {
    fillImprint(w, 'smolt');
    w.completeStage();
  },
  fillProgress(w) {
    fillImprint(w, 'smolt');
  },
};

export const smoltLosses = (w: World): { lost: number; total: number } | null =>
  w.stageId === 'smolt' ? { lost: st(w).lost, total: st(w).schoolStart } : null;

/** What the renderer, HUD, guide and bots read of the smolt run (null in other stages). */
export interface SmoltView {
  section: SmoltSection;
  /** 0 at the estuary's start, 1 at the sea end (negative upstream of it). */
  estuary: number;
  /** Readiness for salt water, 0..1. */
  ready: number;
  /** Salinity where the fish is (fraction of sea water). */
  salinity: number;
  /** How far the water is beyond what the fish is ready for (0 within tolerance). */
  over: number;
  /** Depth of the middle of the halocline at the fish. */
  halocline: number;
  /** Readiness at which the fish counts as ready for the sea. */
  readyDone: number;
  /** The choice of channel (smoltChannels.ts), or null with it off. */
  channel: {
    /** Where the split begins and ends (x). */
    x0: number;
    x1: number;
    /** Half the side channel's width. */
    hw: number;
    /** The split is in view ahead (its caption has been said) and the fish hasn't passed it. */
    ahead: boolean;
    /** Which channel's water the fish is in now. */
    at: Channel;
    /** The channel it committed to where the island stands, or null before. */
    chosen: Channel | null;
    /** Seconds spent in each channel. */
    time: Record<Channel, number>;
    /** School-mates taken while the fish was in each channel. */
    lost: Record<Channel, number>;
    /** The side channel's centre at the fish's x + `look` (for the guide's arrow and the bots). */
    sideZ: (x: number) => number;
    /** Where the island first stands (x) and the side channel's middle there (z): its mouth, where the choice is made. */
    mouth: { x: number; z: number };
  } | null;
}

export function smoltView(w: World): SmoltView | null {
  if (w.stageId !== 'smolt') return null;
  const s = st(w).salt;
  if (!s) return null;
  return {
    section: smoltSection(w),
    estuary: estuaryFraction(w.p, w.body.pos.x),
    ready: s.ready,
    salinity: s.salinity,
    over: s.over,
    halocline: haloclineDepth(w.p, w.body.pos.x),
    readyDone: w.p.get('estuary.readyDone'),
    channel: channelView(w),
  };
}

/** The first x past the split's start where the island stands, and the side channel's middle there. Pure. */
function channelMouth(g: ChannelGeometry): { x: number; z: number } {
  let x = g.x0;
  while (x < g.x1 && !islandAt(g, x)) x += 0.5;
  return { x, z: sideCentre(g, x) };
}

function channelView(w: World): SmoltView['channel'] {
  const c = st(w).channel;
  const g = geo(w);
  if (!c || !g) return null;
  const x = w.body.pos.x;
  return {
    x0: g.x0,
    x1: g.x1,
    hw: g.hw,
    ahead: c.seen && x < g.x1,
    at: waterAt(g, x, w.body.pos.z),
    chosen: c.chosen,
    time: { ...c.time },
    lost: { ...c.lost },
    sideZ: (at: number) => sideCentre(g, at),
    mouth: channelMouth(g),
  };
}
