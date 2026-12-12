/**
 * How the smolt run's split is drawn (render only; the rules are in
 * src/sim/stages/smoltChannels.ts). The main channel runs on open, its banks
 * bare gravel and earth; the side channel winds round the island under
 * overhanging roots, bank lips and fallen trees, so the two read apart at a
 * glance: open water ahead, a dark, root-hung channel to the right.
 */
export const SMOLT_CHANNEL_LOOK = {
  /** Height of the island's top and the land beyond the side channel above the surface (u). */
  islandTop: 1.1,
  farTop: 1.5,
  /** How far up the bank the slope runs before the land levels (u). */
  slope: 1.5,
  /** Hanging roots per unit of side channel bank, by detail (Low, Medium, High); both banks. */
  rootsPerUnit: [0.9, 1.6, 2.6],
  /** Root length and radius ranges (u). */
  rootLength: [0.6, 1.9],
  rootRadius: [0.025, 0.065],
  /** Overhanging bank lip slabs every this many units along each bank. */
  lipEvery: 2.4,
  /** Fallen trees (sweepers) leaning across the side channel, by detail. */
  sweepers: [2, 3, 4],
  /** Cobbles on the side channel's bed, by detail. */
  cobbles: [60, 120, 200],
  /** Boulders along the island's main-channel shore (bare: no roots there), by detail. */
  shoreRocks: [10, 18, 28],
  /** Colours: the island's earth and turf, the side channel's darker, leafy bed. */
  bed: 0x4b4637,
  earth: 0x3a3024,
  turf: 0x4a5a2c,
  root: 0x3b2e22,
} as const;
