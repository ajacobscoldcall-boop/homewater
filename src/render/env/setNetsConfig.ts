/**
 * Set nets along the shore by the home river's mouth on the return (render only; presentation tuning, not
 * params.json). They are scenery: the simulation has no net there, so they must never sit across the
 * gillnet lines, the boats at their ends or the magnetic track (env/setNets.ts places them).
 */
export const SET_NETS = {
  /** How many nets by detail level (Low, Medium, High). */
  count: [2, 3, 4] as const,
  /** Length of a net from the bank out to sea (world units; an adult sockeye is about 1). */
  length: [8, 12] as const,
  /** A net shorter than this where room is tight is left out (world units). */
  minLength: 5,
  /** Gap between the net's inshore end and the coastline, where the bank starts to rise (world units). */
  shoreGap: 0.7,
  /** How far its mesh hangs below the float line (world units), and the clearance it keeps above the bed. */
  hang: 2.2,
  bedClear: 0.3,
  /** Deepest bed a set net stands over: they are in the shallows by the shore (world units below the surface). */
  maxDepth: 7,
  /** Nets lie within this distance (z) of the home mouth's middle, nearest first (world units). */
  reach: 26,
  /** Space kept from a river mouth's edge, from the arena's side edge, and between two nets (world units). */
  mouthClear: 2.5,
  edgeClear: 2.5,
  spacing: 6,
  /** Space kept from the magnetic track (z, at every point along the net and a little past its end) and how far past. */
  trackClear: 5,
  trackPast: 4,
  /** Space kept seaward of the outermost gillnet line (x), so a set net never meets it or the skiff at its end. */
  lineClear: 5,
  /** Space kept from any gillnet skiff (world units, in the plane). */
  skiffClear: 6,
  /** Float spacing along the cork line (world units). */
  floatGap: 1.1,
  /** Float, outer buoy and stake colours (sRGB): weathered white and yellow floats, a red buoy, grey driftwood stakes. */
  floatColours: [0xe9e2c8, 0xd8c060] as const,
  buoyColour: 0xc8442e,
  /** Outer buoy size, as a multiple of a float's (MODEL_SCALE.netFloat). */
  buoy: 3,
  stakeColour: 0x6e665a,
  anchorColour: 0x4a4840,
  /** Mesh twine and rope colours (sRGB), drawn as lines, and their opacity: darker and finer than the commercial gillnets. */
  twine: 0x55625c,
  rope: 0x6a6656,
  lineOpacity: 0.4,
  /** How far the float line sags between floats, and how much the lead line swells and dips along the net (world units). */
  sag: 0.05,
  leadWander: 0.18,
  /** The anchor line from the outer buoy runs this far seaward to its anchor on the bed (world units). */
  anchorRun: 2.6,
} as const;
