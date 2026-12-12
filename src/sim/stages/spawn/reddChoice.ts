/**
 * Spawning grounds, female role: a choice of redd site (owner decision 11 Dec).
 *
 * Two of the grounds' gravel patches become marked sites, so where to dig is
 * a visible decision with trade-offs that come from rules the stage already has:
 * - **Busy:** the best gravel on the grounds (medium cobble, `eggSurvival`'s
 *   quality 1), with other females' redds all round its rim. Good gravel is
 *   contested (`patchContest`, a game device), so rival females come to the
 *   player's redd often, and char hang below the crowd's fresh redds
 *   (eggThieves.ts), so they reach loose eggs sooner.
 * - **Quiet:** finer gravel (advisor: too fine and the eggs get less oxygen;
 *   quality 0.6 on the stage's curve), toward the downstream end on the other
 *   side of the bed, with no other redd near it. Rival
 *   females come `spawn.reddChoice.quietContest` times as often (the same game
 *   device: nobody else digging nearby), and the char are further off.
 * A good guard keeps more eggs on the busy site; a poor guard, who lets rivals
 * dig over her redd, keeps more on the quiet one. The other patches are made
 * no better than `spawn.reddChoice.otherMaxQuality`, so the marked two are the choice.
 *
 * Pure and deterministic: it moves patches the stage has already drawn and
 * draws no random numbers. With `spawn.reddChoice.enabled` at 0 nothing here
 * runs and the grounds are exactly as before.
 */
import type { Entity } from '../../types';
import { distXZ } from '../../vec';
import type { World } from '../../world';
import { st } from './shared';

export type ReddSite = 'busy' | 'quiet' | 'other';

/** The two marked sites, by gravelPatch entity id. */
export interface ReddSites {
  busy: number;
  quiet: number;
}

/** Cobble size at which gravel is best (the stage's quality curve, spawn.ts init). */
const IDEAL = 0.2;
/** The stage's quality curve: 1 at medium cobble, falling either side (spawn.ts init). */
export const cobbleQuality = (cobble: number): number => Math.max(0.25, 1 - Math.abs(cobble - IDEAL) / 0.22);

export const reddChoiceOn = (w: World): boolean => w.p.get('spawn.reddChoice.enabled') >= 0.5 && st(w).role === 'female';

/** The marked sites, or null when the choice is off (or not this role). */
export function reddSites(w: World): ReddSites | null {
  return (st(w) as { sites?: ReddSites }).sites ?? null;
}

const patchById = (w: World, id: number): Entity | undefined => w.entities.find((e) => e.id === id && e.alive);

/**
 * Turn two of the six patches just drawn into the marked sites: the first
 * becomes the busy site, the second the quiet one. The rest keep their places
 * but are made no better than `otherMaxQuality` and moved clear of both sites.
 */
export function layReddSites(w: World): void {
  if (!reddChoiceOn(w)) return;
  const p = w.p;
  const patches = w.live('gravelPatch');
  const [busy, quiet, ...others] = patches;
  if (!busy || !quiet) return;
  const place = (e: Entity, x: number, z: number, cobble: number) => {
    e.pos = { x, y: w.arena.floor(x, z), z };
    e.size = { x: cobble, y: 0, z: 0 };
    e.value = cobbleQuality(cobble);
  };
  const bx = p.get('spawn.reddChoice.busyX');
  const bz = p.get('spawn.reddChoice.busyZ');
  const qx = p.get('spawn.reddChoice.quietX');
  const qz = p.get('spawn.reddChoice.quietZ');
  place(busy, bx, bz, p.get('spawn.reddChoice.busyCobble'));
  place(quiet, qx, qz, p.get('spawn.reddChoice.quietCobble'));
  const clearQuiet = p.get('spawn.reddChoice.quietClear') + busy.radius;
  const maxQ = p.get('spawn.reddChoice.otherMaxQuality');
  // The other patches: on the busy site's side of the quiet site's clear water, off the busy site, and no better than maxQ.
  const below = qx < bx;
  const xMin = below ? qx + clearQuiet : 6;
  const xMax = below ? 34 : qx - clearQuiet;
  for (const g of others) {
    // The patches were drawn over x 8-34 (spawn.ts init): spread them over what is left below the quiet site's water.
    let x = xMin + ((g.pos.x - 8) * (xMax - xMin)) / 26;
    const gap = busy.radius + g.radius + 0.3;
    if (Math.hypot(x - bx, g.pos.z - bz) < gap) {
      const dz = g.pos.z - bz;
      const dx = Math.sqrt(Math.max(0, gap * gap - dz * dz)) + 0.01;
      // Slide along the bed away from the busy site: downstream if there is room, else upstream.
      x = bx - dx >= xMin ? bx - dx : Math.min(xMax, bx + dx);
    }
    const cobble = g.size?.x ?? IDEAL;
    const q = cobbleQuality(cobble);
    // Keep its side of medium (coarse stays coarse, fine stays fine), just further from it.
    const c = q > maxQ ? IDEAL + Math.sign(cobble - IDEAL || 1) * 0.22 * (1 - maxQ) : cobble;
    place(g, x, g.pos.z, c);
  }
  (st(w) as { sites?: ReddSites }).sites = { busy: busy.id, quiet: quiet.id };
}

/** Which marked site a point is on ('other' off both; null when the choice is off). */
export function siteAt(w: World, at: { x: number; z: number }): ReddSite | null {
  const sites = reddSites(w);
  if (!sites) return null;
  const r = w.p.get('spawn.reddChoice.siteRadius');
  const busy = patchById(w, sites.busy);
  const quiet = patchById(w, sites.quiet);
  if (busy && distXZ(busy.pos, { x: at.x, y: 0, z: at.z }) < r) return 'busy';
  if (quiet && distXZ(quiet.pos, { x: at.x, y: 0, z: at.z }) < r) return 'quiet';
  return 'other';
}

/** How much more often rival females come to the player's redd for where it is (1 off the choice, or not on the quiet site). */
export function siteContest(w: World): number {
  return (st(w) as { site?: ReddSite }).site === 'quiet' ? w.p.get('spawn.reddChoice.quietContest') : 1;
}

/** The crowd's redd sites: how many round a patch's rim, and whether a point is in the quiet site's clear water. */
export function crowdSiteRules(w: World): { rim: (patch: Entity) => number; rimOut: (patch: Entity) => number; keepClear: (x: number, z: number) => boolean } | null {
  const sites = reddSites(w);
  if (!sites) return null;
  const p = w.p;
  const quiet = patchById(w, sites.quiet);
  const clear = p.get('spawn.reddChoice.quietClear');
  return {
    rim: (g) => (g.id === sites.busy ? Math.round(p.get('spawn.reddChoice.busyRimRedds')) : g.id === sites.quiet ? 0 : Math.round(p.get('spawn.crowd.patchMaxRedds'))),
    // Round the busy site the redds sit a little further out, so the whole of its gravel stays the player's to dig.
    rimOut: (g) => (g.id === sites.busy ? p.get('spawn.reddChoice.busyRimOut') : 0.45),
    keepClear: (x, z) => !!quiet && Math.hypot(quiet.pos.x - x, quiet.pos.z - z) < clear,
  };
}

/** For the renderer and the HUD: the two sites and which (if any) the player has dug on. */
export interface ReddSitesView {
  busy: { x: number; y: number; z: number; radius: number; quality: number };
  quiet: { x: number; y: number; z: number; radius: number; quality: number };
  /** Where the player's redd was begun, or null before. */
  chosen: ReddSite | null;
}

export function reddSitesView(w: World): ReddSitesView | null {
  if (w.stageId !== 'spawn') return null;
  const sites = reddSites(w);
  if (!sites) return null;
  const b = patchById(w, sites.busy);
  const q = patchById(w, sites.quiet);
  if (!b || !q) return null;
  const v = (e: Entity) => ({ x: e.pos.x, y: e.pos.y, z: e.pos.z, radius: e.radius, quality: e.value ?? 0 });
  return { busy: v(b), quiet: v(q), chosen: (st(w) as { site?: ReddSite }).site ?? null };
}
