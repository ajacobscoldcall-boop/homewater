/**
 * "Running dry" presentation tuning (render only; the rules are in src/sim/challenges/dryRun.ts and params.json).
 * World units: the fish is about 1 u (75 cm) long. The data center and the intake house are drawn above the
 * water through Snell's window as boxes in the surface shader (above.ts), so their sizes are here.
 */
export const DRY_LOOK = {
  /** Seconds the wet band above a falling waterline takes to dry out. */
  dryTime: 40,
  /** The skyline (trees, banks, exposed bars) is rebuilt when the level has moved this far since its last build. */
  skylineStep: 0.15,
  /** Height of the land beside the creek, and of the cleared lot the data center stands on. */
  bankTop: 1.5,
  /** The data center: a long, low, plain hall set back from the +z bank, centred on the intake. */
  hall: { length: 96, depth: 30, height: 11, setback: 22 },
  /** Rows of cooling units on its roof. */
  units: { rows: 2, height: 2.4, depth: 6, gap: 3, inset: 6 },
  /** The intake house on the bank behind the screen, and the pipe from it to the hall. */
  house: { length: 9, depth: 5, height: 4.2 },
  pipe: { radius: 0.7, height: 2.2 },
  /** The vapour plume over the cooling units: radius at its base, height, and strength idle and pumping. */
  plume: { radius: 6, height: 30, idle: 0.25, pumping: 0.75 },
  /** How far round the structures the skyline keeps the land clear of trees. */
  clearing: 8,
  /** The intake screen's mesh: bars per unit, bar share, colour, and how far behind the bank line it stands (u). */
  screen: { barsPerUnit: 4, bar: 0.34, colour: 0xb4bcb8, setBack: 0.3 },
  /** Staff gauges (striped measuring posts) at the head of each pool: stripe height, radius, colours, height above full water. */
  gauge: { stripe: 0.25, radius: 0.07, light: 0xe8e4d6, dark: 0xa8382c, above: 1.0 },
  /** Concrete colour (headwalls, deck). */
  concrete: 0x8a877d,
  /** Wet and dry cobble on the bed (vertex colours). */
  cobble: 0x7a7058,
  gravel: 0x8c8064,
  /**
   * A stranded fish lies over on its side on the stones (rad), easing over in `strandEase` s and back in `strandBack` s
   * once free (Running dry bug hunt: it stood upright on the stones, as if swimming in the air).
   */
  strandRoll: 1.25,
  strandEase: 0.35,
  strandBack: 0.25,
} as const;

/** The stranded lean's next roll toward `stranded` (pure; unit tested). */
export function strandLean(roll: number, stranded: boolean, dt: number): number {
  const want = stranded ? DRY_LOOK.strandRoll : 0;
  const tc = stranded ? DRY_LOOK.strandEase : DRY_LOOK.strandBack;
  return roll + (want - roll) * (1 - Math.exp(-Math.max(0, dt) / tc));
}

/** How far its spawning colours have come on (as `returnUpstream`, 0..1) for the challenge's fish. */
export const CHALLENGE_UPSTREAM = 0.8;
