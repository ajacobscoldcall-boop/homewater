/**
 * The redd-site choice's marks on the bed (src/render/reddSites.ts): presentation tuning, not simulation.
 * The sites themselves are the sim's (src/sim/stages/spawn/reddChoice.ts).
 */
export const REDD_SITES = {
  /**
   * The ring sits this far outside the patch's edge (negative: inside it), this wide, this far above the bed. Inside
   * the edge (AI first-timer round 5): a female holding E on the ring, outside the gravel, could not dig; now
   * everywhere inside the ring is diggable.
   */
  outside: -0.35,
  width: 0.08,
  lift: 0.1,
  segments: 56,
  /** Colours: warm for the busy site, cool for the quiet one (linear-ish hex, MeshBasicMaterial). */
  busy: 0xe2b25a,
  quiet: 0x9cc8e6,
  /** Opacity: a slow pulse between these, and a faint mark in Documentary view. */
  opacity: [0.3, 0.6] as readonly [number, number],
  docOpacity: 0.12,
  pulseSeconds: 2.4,
  /** Once a redd is begun the rings fade out over this many seconds. */
  fadeSeconds: 1.5,
  /**
   * Her own redd once she begins it (AI Wild playtest 2: after charging a rival nothing showed where her redd was):
   * a pale ring at the radius she must be inside to spawn (the sim's spawn.overRadius), stronger while she is away
   * from it; faint in Documentary view.
   */
  own: 0xf4e3b8,
  ownOpacity: { over: 0.22, away: 0.6, doc: 0.1 },
} as const;
