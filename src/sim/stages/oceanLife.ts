/**
 * Life at sea between encounters (pacing stream). Two things to see, neither of
 * which changes the rules of the season:
 *
 * - **The sighting.** Early in each hunter's season the hunter shows itself once at
 *   the edge of sight: a pass across the far water at the depth where it hunts
 *   (a seal high, a salmon shark deep, an orca by the richer patch), then gone. Its
 *   hunt waits until the pass is over. Entity state `pass` (the renderer draws the
 *   usual model; threat markers, danger music and the bots ignore it).
 * - **Passing schools.** Every so often a loose school of other sockeye crosses at a
 *   distance (kind `sockeye`), while no hunter is warning or attacking. They take no
 *   food and no hunter chooses them.
 *
 * Where and when come from a hash of the fish, the season and the count, never from
 * World.rng, so the season's random draws are as before. Params `ocean.sight*` and
 * `ocean.school*` (game devices, placeholders).
 */
import { hashUnit } from '../personality';
import type { Entity, Vec3 } from '../types';
import { add, dist, scale, v3 } from '../vec';
import type { World } from '../world';
import type { Encounter } from './oceanRoute';

export interface LifeState {
  /** Season time the hunter's pass begins (or -1 for no pass this season). */
  sightAt: number;
  /** Seconds the pass has left (0 before and after it). */
  sightLeft: number;
  sighted: boolean;
  /** Season time of the next passing school. */
  nextSchool: number;
  schools: number;
  /** Centres of schools crossing now, with their velocity. */
  crossing: { c: Vec3; v: Vec3; left: number }[];
}

type Hunter = 'seal' | 'orca' | 'shark';
const isHunter = (e: Encounter): e is Hunter => e === 'seal' || e === 'orca' || e === 'shark';

/** A fresh state for a season with this encounter. */
export function lifeFor(w: World, encounter: Encounter): LifeState {
  const p = w.p;
  return {
    sightAt: isHunter(encounter) ? p.get('ocean.sightAt') : -1,
    sightLeft: 0,
    sighted: false,
    nextSchool: p.get('ocean.schoolFirst'),
    schools: 0,
    crossing: [],
  };
}

/** Is the season's hunter still making its pass (or about to)? Its hunt waits for that. */
export function sightingPending(s: LifeState): boolean {
  return s.sightAt >= 0 && (!s.sighted || s.sightLeft > 0);
}

const u = (w: World, key: string) => hashUnit(`${w.fish.id}|${w.stageIndex}|${key}`);

/** Start the hunter's pass: across the far water at the depth it hunts, never toward the fish. */
function startSighting(w: World, s: LifeState, index: number, kind: Hunter, rich: Vec3): void {
  const p = w.p;
  const fish = w.body.pos;
  const r = p.get('ocean.sightDistance');
  // Seen from the fish, off to one side of where it is heading (so it is in view ahead of the camera).
  const side = u(w, `sight-side-${index}`) < 0.5 ? -1 : 1;
  const ahead = w.body.yaw + side * (0.35 + 0.5 * u(w, `sight-ang-${index}`));
  const y = kind === 'seal' ? p.get('ocean.sightSealY') : kind === 'shark' ? p.get('ocean.sightSharkY') : rich.y;
  const at = v3(fish.x + Math.cos(ahead) * r, y, fish.z + Math.sin(ahead) * r);
  // Moving across the line of sight.
  const across = ahead + side * Math.PI / 2;
  const speed = p.get(kind === 'orca' ? 'ocean.sightOrcaSpeed' : 'ocean.sightSpeed');
  const time = p.get('ocean.sightTime');
  const start = add(at, v3(-Math.cos(across) * speed * time * 0.5, 0, -Math.sin(across) * speed * time * 0.5));
  const e = w.spawn(kind, start, { radius: 1, state: 'pass', timer: time, yaw: across });
  e.vel = v3(Math.cos(across) * speed, 0, Math.sin(across) * speed);
  s.sighted = true;
  s.sightLeft = time;
  w.emitOnce('caption', `ocean.sight.${kind}`);
}

/** Start a passing school of other sockeye. */
function startSchool(w: World, s: LifeState, index: number, light: number): void {
  const p = w.p;
  const fish = w.body.pos;
  const k = `${index}-${s.schools}`;
  const r = p.get('ocean.schoolDistance') * (0.8 + 0.4 * u(w, `school-r-${k}`));
  const ang = w.body.yaw + (u(w, `school-a-${k}`) - 0.5) * 2.2;
  const c = v3(fish.x + Math.cos(ang) * r, Math.max(-26, Math.min(-3, fish.y + (u(w, `school-y-${k}`) - 0.5) * 8)), fish.z + Math.sin(ang) * r);
  const dir = ang + (u(w, `school-d-${k}`) < 0.5 ? -1 : 1) * Math.PI / 2;
  const speed = p.get('ocean.schoolSpeed');
  const time = p.get('ocean.schoolTime');
  // Start half a crossing back, so the school passes the place it was aimed at.
  const centre = add(c, v3(-Math.cos(dir) * speed * time * 0.5, 0, -Math.sin(dir) * speed * time * 0.5));
  const vel = v3(Math.cos(dir) * speed, 0, Math.sin(dir) * speed);
  const n = Math.round(p.get('ocean.schoolSize') * (light < 0.7 ? 0.6 : 1));
  for (let i = 0; i < n; i++) {
    const a = u(w, `school-m-${k}-${i}`) * Math.PI * 2;
    const rr = 1 + 2.5 * u(w, `school-mr-${k}-${i}`);
    const off = v3(Math.cos(a) * rr, (u(w, `school-my-${k}-${i}`) - 0.5) * 2, Math.sin(a) * rr);
    const m = w.spawn('sockeye', add(centre, off), { radius: 0.4, state: 'school', yaw: dir, value: 0.85 + 0.3 * u(w, `school-ms-${k}-${i}`) });
    m.home = centre;
    m.size = off;
    m.vel = { ...vel };
  }
  s.crossing.push({ c: centre, v: vel, left: time });
  s.schools++;
}

/**
 * One step of life at sea in a season. `index` is the season's place on the route,
 * `hunting` whether a hunter is warning or attacking now, `rich` the richer patch's centre.
 */
export function stepOceanLife(w: World, s: LifeState, dt: number, o: { index: number; encounter: Encounter; phaseTime: number; duration: number; hunting: boolean; rich: Vec3; light: number }): void {
  const p = w.p;
  // The hunter's pass.
  if (s.sightAt >= 0 && !s.sighted && o.phaseTime >= s.sightAt && isHunter(o.encounter)) startSighting(w, s, o.index, o.encounter, o.rich);
  if (s.sightLeft > 0) s.sightLeft = Math.max(0, s.sightLeft - dt);
  for (const e of w.entities) {
    if (!e.alive || e.state !== 'pass') continue;
    e.timer -= dt;
    e.pos = add(e.pos, scale(e.vel, dt));
    e.yaw = Math.atan2(e.vel.z, e.vel.x);
    if (e.timer <= 0) e.alive = false;
  }
  // Passing schools, between encounters and never in the last seconds of a season.
  if (o.encounter !== 'pinks' && !o.hunting && s.sightLeft <= 0 && o.phaseTime >= s.nextSchool && o.phaseTime < o.duration - p.get('ocean.schoolTime') * 0.5) {
    startSchool(w, s, o.index, o.light);
    s.nextSchool = o.phaseTime + p.get('ocean.schoolEvery') * (0.75 + 0.5 * u(w, `school-next-${o.index}-${s.schools}`));
  }
  for (const x of s.crossing) {
    x.c.x += x.v.x * dt;
    x.c.z += x.v.z * dt;
    x.left -= dt;
  }
  s.crossing = s.crossing.filter((x) => x.left > 0);
  const t = w.stageTime;
  for (const m of w.live('sockeye')) stepMember(m, t, dt, s, w);
}

function stepMember(m: Entity, t: number, dt: number, s: LifeState, w: World): void {
  const x = s.crossing.find((q) => q.c === m.home);
  if (!x) {
    m.alive = false;
    return;
  }
  const c = x.c;
  const off = m.size ?? v3();
  const ph = m.id * 1.37;
  const goal = v3(c.x + off.x + Math.sin(t * 0.7 + ph) * 0.6, c.y + off.y + Math.sin(t * 0.9 + ph) * 0.3, c.z + off.z + Math.cos(t * 0.6 + ph) * 0.6);
  const k = Math.min(1, 2 * dt);
  m.vel.x += (x.v.x + (goal.x - m.pos.x) * 2 - m.vel.x) * k;
  m.vel.y += ((goal.y - m.pos.y) * 2 - m.vel.y) * k;
  m.vel.z += (x.v.z + (goal.z - m.pos.z) * 2 - m.vel.z) * k;
  m.pos = add(m.pos, scale(m.vel, dt));
  m.yaw = Math.atan2(m.vel.z, m.vel.x);
  // Far off: gone into the blue.
  if (dist(m.pos, w.body.pos) > w.p.get('ocean.schoolDistance') * 3) m.alive = false;
}
