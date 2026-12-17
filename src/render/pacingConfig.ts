/**
 * Pacing stream: presentation tuning for the long stretches (render only).
 * The sim's rules for the ocean's sightings and passing schools and the lake's
 * faster wait are in params.json (`ocean.sight*`, `ocean.school*`, `return.lake.rest*`).
 */
export const PACING = {
  /** Seabirds resting on the sea's surface, seen from below (oceanLife.ts). */
  birds: {
    /** How many by scenery detail (0 sparse, 1 some, 2 full); fewer in winter far out. */
    count: [2, 4, 6] as readonly number[],
    winterShare: 0.5,
    /** Kept between these horizontal distances from the camera (u); one that falls behind comes back ahead. */
    near: 5,
    far: 24,
    /** Respawned this far ahead of the camera (u). */
    ahead: [12, 20] as readonly [number, number],
    /** Paddling speed (u/s) and how fast each turns. */
    speed: 0.5,
    turn: 0.25,
    /** Sits this far into the water (u), so its breast and feet show from below. */
    sink: 0.05,
    bob: 0.03,
  },
  /** The far schools (env/ocean.ts): how near they sit and how they wander (rad/s round the camera; u of rise and fall). */
  farSchools: { near: 15, far: 27, wander: 0.025, rise: 2.5 },
  /** The lake wait (lakeWait.ts): the weeks pass as days. */
  lakeWait: {
    /** Lake days shown while the colours come on fully. */
    days: 3,
    /** Light at the lowest point of each evening (0..1 of daylight), never full night, so the wait stays watchable. */
    evening: 0.55,
    /** Time-lapse at full rest: the water's own clock (caustics, ripples, drifting specks) runs this many times faster. */
    lapse: 3,
    /** Fellow migrants' colours (instance tint) when their colours have fully come on, as a multiplier on the blush look. */
    migrantRipe: 0xff7a6a,
  },
  /** The fry's lake nights (fryNight.ts). */
  fryNight: {
    /** Share of the smolt run's moonlit rim, fill light and glow on the player's fry at full night. */
    rim: 0.7,
    fill: 0.45,
    glow: 0.8,
    /** Zooplankton specks drifting up into the shallows at night, catching the moonlight. */
    specks: [220, 420, 700] as readonly number[],
    radius: 13,
    /** Each speck's spread about the plankton's depth (u). */
    spread: 2.2,
    color: 0xcfe0ff,
    /** Brightness at full night, and how fast they twinkle. */
    bright: 0.55,
    twinkle: 1.7,
    /**
     * AI first-timer round 8: lake nights read near black. At full night this share of daylight is added to the light
     * the scene is drawn with (the sim's 0.14 stays for the fish and its hunters), and the water's colour is drawn this
     * far toward `moonFog`, a dim moonlit blue.
     */
    moonLight: 0.3,
    moonTint: 0.55,
    moonFog: 0x15324a,
  },
} as const;
