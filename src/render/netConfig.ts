/** Gillnet look (render only; presentation tuning, not params.json). */
/** Gillnet ends at each gap (fresh look, render only): end buoys this many times a float's size, and a pale rope down the end. */
// On Low (`quality.envDetail` 0: low resolution, sparse scenery) they are drawn `lowBuoy` times larger, and every
// preset gives them a little light of their own (`glow`, more on Low) so they read through the water's haze (AI
// Documentary playtest 6: "the white buoys at the gaps are small and hard to see at this quality").
export const NET_ENDS = { buoy: 2.4, buoyColour: 0xf2f2e6, ropeColour: 0xf4f1dc, ropeOpacity: 0.85, lowBuoy: 1.7, glow: 0.25, lowGlow: 0.6 } as const;

/**
 * The gillnet's mesh and ropes (gillnet.ts; AI first-timer fixes). Colour and opacity of the strands and of the
 * faint curtain they make far off; strand half-width as a share of a cell (`MODEL_SCALE.netMesh`); how much of a
 * strand's brightness is left seen exactly edge-on; the folds the mesh hangs in (sideways amplitude and period, u;
 * how far from each span's end the folds ease in; the step of the geometry along the line and down it); the
 * mesh's foot just clear of the bed; how much the fog fades it; the head rope along the floats and the lead line on the bed.
 */
export const NET_LOOK = {
  colour: 0xdce6e1,
  /** The colour of the far curtain (a darker haze). */
  farColour: 0x1c2a2a,
  strand: 0.014,
  lineAlpha: 0.75,
  /** A strand finer than a pixel is drawn a pixel wide and dimmed, but never below this share, so mid-distance mesh still shows. */
  minLine: 0.3,
  /** Where cells are smaller than a few pixels, the strands' share of the net seen as a whole (a faint curtain). */
  farCover: 0.16,
  sheetAlpha: 0.07,
  graze: 0.25,
  /** Strands and ropes right by the lens fade out between these distances from the camera (u): a strand a hand's breadth
   *  from the lens is a wide bar across the view, not a net. */
  lens: { from: 0.35, to: 1.4 },
  /** Mesh between the camera and the fish is drawn at this share (not in first person or photo mode). */
  between: 0.3,
  /** How much of the net's opacity the water's fog takes away with distance (a fogged pale sheet otherwise showed as a
   *  light block far off, against water darkened by depth). */
  fogFade: 1,
  fold: { amp: 0.22, period: 2.2, endEase: 0.8, step: 0.35 },
  rowStep: 1.5,
  bedClear: 0.05,
  headRope: { size: 0.03, colour: 0xd8d2bc },
  leadLine: { size: 0.07, colour: 0x2b2a24 },
} as const;
