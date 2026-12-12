/**
 * Gradual body change on the return (presentation only, so it lives here and
 * not in src/data/params.json). The sim supplies how far up the home river
 * the fish has come (returnUpstream), how far its colours have come on while
 * it waits in the lake (lakeView().ripe), its fat and its role; this sets how
 * the body and colours follow. Advisor: a blush on the freshwater return, full
 * spawning colours only on the grounds, so the end of the lake stops short of
 * full dress.
 */
export const BODY_CHANGE = {
  /** Dress (and hump and jaw) change in this many steps up the river and across the lake; each step rebuilds the player's mesh once. */
  steps: 10,
  /** Share of the change made up the river; the rest comes on while the fish waits in the lake. */
  riverShare: 0.6,
  /** Ease of the change up the river (>1: slow at first, faster near the grounds). */
  curve: 1.25,
  /** Body depth lost between full and empty fat reserves, as a fraction of depth. */
  fatThin: 0.22,
  /** Depth is rounded to this, so thinning rebuilds the mesh only now and then. */
  depthStep: 0.02,
  /** By role: dress at the end of the lake (0 = first blush, 1 = full spawning colours), hump and hooked jaw at the river mouth and at the top, and extra body depth at the top. */
  male: { dressTop: 0.82, hump: [0.3, 0.82], kype: [0.3, 0.8], depthGain: 0.11 },
  /** Females darken less and grow no hump to speak of. */
  female: { dressTop: 0.6, hump: [0.02, 0.1], kype: [0, 0], depthGain: 0.03 },
  /** Jacks stay small (sim scale) and change more subtly. */
  jack: { dressTop: 0.65, hump: [0.05, 0.24], kype: [0.08, 0.32], depthGain: 0.0 },
} as const;

/** Scent specks on the return and in the lake's home-water plume are drawn this much larger than other drifting specks, so how clear the smell is reads at a glance. */
export const SCENT_SCALE = 1.8;
/** Even the faintest scent speck keeps this share of full size, so a poorly imprinted fish's scent is faint and patchy, not invisible. */
export const SCENT_FLOOR = 0.45;
/**
 * Scent specks in the return's lake (states 'lake' and 'lakeStray') are drawn this much larger (AI first-timer round
 * 2: in the lake's green haze the river-sized specks were pin-pricks, and a player saw none for 100 s).
 */
export const SCENT_LAKE_SCALE = 2.3;

/**
 * Scent specks' look (fresh look): soft camera-facing glows, `size` world units across at scale 1 (the old
 * spheres were 0.18 across with no halo), additive at `opacity`. Within `nearFade` units of the camera a speck
 * shrinks away, so one drifting past the lens never fills the screen.
 */
export const SCENT_LOOK = { size: 0.34, opacity: 0.6, colour: 0xbfeedd, nearFade: [0.35, 1.8] } as const;

/** Scale factor for a speck `d` units from the camera (0 at the lens, 1 from `nearFade[1]`). */
export function scentNearFade(d: number): number {
  const [a, b] = SCENT_LOOK.nearFade;
  const t = Math.max(0, Math.min(1, (d - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
