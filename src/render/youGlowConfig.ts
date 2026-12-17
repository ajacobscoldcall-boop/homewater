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
  steady: { egg: 0.45, smolt: 0.3, spawn: 0.3, migrants: 0.3, fry: 0.4 },
  /** In the lake, a Dolly Varden within this many units makes the glow steady (AI first-timer round 9: no ring on the fry while a char came). */
  charNear: 14,
  /** Fellow migrants on the return within this many units make the glow steady too (AI Wild playtest 3: below the falls the player's fish could not be told from them). */
  migrantNear: 14,
  /**
   * Fresh look 2: in lit water (the gravel by day, the spawning grounds) the additive glow hardly shows, so a soft
   * ring circles the fish under it: a pale inner band with a dark outer edge, so one side or the other stands out
   * against light water and dark. Shares of the sprite's half-width (the fish itself reaches about 2 / size of it):
   * the pale band from `light[0]` to `light[1]`, the dark edge from `light[1]` to `dark`. `opacity` is its peak at full glow.
   */
  ring: { opacity: 0.6, light: [0.62, 0.7] as readonly [number, number], dark: 0.84 },
} as const;

/** Brood-mates in the egg stage are drawn a little darker than the player's own alevin (a multiply on their colours). */
export const BROOD_TINT = 0x9c9c9c;

