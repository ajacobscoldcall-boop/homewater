/** "This is you" glow round the player's fish (youGlow.ts). Presentation tuning, not params.json. */
export const YOU_GLOW = {
  /** Warm white, so it reads against blue-green water and brown gravel. */
  colour: 0xfff1d6,
  /** Peak opacity (additive). */
  opacity: 0.55,
  /** Sprite width as a multiple of the fish's bounding-sphere radius. */
  size: 3.2,
  /** Stages whose start has look-alikes about (brood, char and other fry, the school, the crowd); elsewhere no pulse. */
  pulseStages: ['egg', 'fry', 'smolt', 'spawn'] as readonly string[],
  /** The pulse at a stage's start: lasts `length` s, with a slow throb at `speed` rad/s. */
  pulse: { length: 5, speed: 4 },
  /** The steady glow among look-alikes, as a share of the peak: brood-mates (egg), the school (smolt), the crowd (spawn). */
  steady: { egg: 0.45, smolt: 0.3, spawn: 0.3 },
} as const;

/** Brood-mates in the egg stage are drawn a little darker than the player's own alevin (a multiply on their colours). */
export const BROOD_TINT = 0x9c9c9c;

