/**
 * The smolt run's choice of channel (owner decision 11 Dec, toward a first
 * life of 20-30 minutes with real decisions): partway down the river, before
 * the mouth, the river splits round an island and rejoins.
 *
 * - The main channel keeps the river's course, runs faster through the split
 *   (`smolt.channel.mainCurrent`) and is open: no bank cover, and diving birds
 *   come more often (`smolt.channel.mainBirdScale`). Quick, exposed.
 * - The side channel loops out on the right bank (+z, the fish's right going
 *   downstream): slow water (`smolt.channel.sideCurrent`) under overhanging
 *   roots, where birds can't strike and mergansers don't come, and a longer way
 *   round; char lie in wait under the roots (`smolt.channel.sideChars`). Slower,
 *   and the danger comes from below.
 *
 * The notes support schools swamping predators, char at outlets and stream
 * mouths and birds more toward the sea; the trade-off itself is a game device,
 * and the captions say "in the game" for what the notes leave open.
 *
 * Pure geometry and small rules over the World; smolt.ts hooks them into the
 * arena (floor, current, size), the school, the birds, the mergansers and the
 * char, and smoltView() reads them out. `smolt.channelChoice.enabled` 0 gives
 * today's straight river exactly (no geometry, no extra dice).
 */
import type { Params } from '../params';
import type { Vec3 } from '../types';
import type { World } from '../world';

/** Half-width of the smolt river's main channel (u); the arena is this wide with the choice off. */
export const SMOLT_HALF_WIDTH = 8;
/** The river's bed at the banks (the arena floor's top, below the surface). */
const BANK_FLOOR = -1.4;

export type Channel = 'main' | 'side';

export interface ChannelGeometry {
  /** Where the split begins and ends (x, u). */
  x0: number;
  x1: number;
  /** How far the side channel's middle swings out past the main channel's bank (u). */
  bulge: number;
  /** Half-width of the side channel (u). */
  hw: number;
  /** Its depth below the bank floor at its middle (u). */
  depth: number;
  /** The side channel's centre where it leaves and rejoins the river (z). */
  edgeZ: number;
  /** Height of the island and the land beyond the side channel (above the surface). */
  land: number;
  /** The island begins where the land between the channels is at least this wide: a blunt nose, no thin sliver. */
  nose: number;
  /** How far the arena reaches on the side channel's side (z). */
  maxZ: number;
}

export function channelChoiceOn(p: Params): boolean {
  return p.get('smolt.channelChoice.enabled') > 0;
}

/** The split's geometry, or null with the choice off. */
export function channelGeometry(p: Params): ChannelGeometry | null {
  if (!channelChoiceOn(p)) return null;
  const hw = p.get('smolt.channel.halfWidth');
  const bulge = p.get('smolt.channel.bulge');
  // At its ends the side channel lies just inside the main channel's bank, so the bank has no notch where it leaves.
  const edgeZ = SMOLT_HALF_WIDTH - hw;
  return {
    x0: p.get('smolt.channel.start'),
    x1: p.get('smolt.channel.end'),
    bulge,
    hw,
    depth: p.get('smolt.channel.depth'),
    edgeZ,
    land: p.get('smolt.channel.landHeight'),
    nose: p.get('smolt.channel.islandNose'),
    maxZ: edgeZ + bulge + hw + 1,
  };
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 0..1 how far the side channel has swung out at x: 0 outside the split, 1 along its middle. */
export function channelBulge(g: ChannelGeometry, x: number): number {
  if (x <= g.x0 || x >= g.x1) return 0;
  const u = (x - g.x0) / (g.x1 - g.x0);
  return smooth(0, 0.35, u) * (1 - smooth(0.65, 1, u));
}

/** The side channel's centre line (z) at x. */
export function sideCentre(g: ChannelGeometry, x: number): number {
  return g.edgeZ + g.bulge * channelBulge(g, x);
}

/** Slope of the centre line, dz/dx. */
function sideSlope(g: ChannelGeometry, x: number): number {
  const h = 0.25;
  return (sideCentre(g, x + h) - sideCentre(g, x - h)) / (2 * h);
}

export const inSplit = (g: ChannelGeometry, x: number): boolean => x > g.x0 && x < g.x1;

/** Width of the land between the main channel's bank and the side channel's inner edge at x (0 or less: open water). */
export function islandWidth(g: ChannelGeometry, x: number): number {
  return inSplit(g, x) ? sideCentre(g, x) - g.hw - SMOLT_HALF_WIDTH : 0;
}

/** Where the island stands between the channels: at least `nose` wide (narrower, the two waters run together). */
export function islandAt(g: ChannelGeometry, x: number): boolean {
  return islandWidth(g, x) >= g.nose;
}

/** Which channel's water a point is in: the side channel beyond the main channel's bank, else the main channel. */
export function waterAt(g: ChannelGeometry | null, x: number, z: number): Channel {
  return g && inSplit(g, x) && z > SMOLT_HALF_WIDTH ? 'side' : 'main';
}

/** The z-span of water in a channel at x (for school-mates, char and the like), with a margin. */
export function channelSpan(g: ChannelGeometry | null, ch: Channel, x: number, margin: number): [number, number] {
  if (!g || ch === 'main' || !inSplit(g, x)) return [-SMOLT_HALF_WIDTH + margin, SMOLT_HALF_WIDTH - margin];
  const c = sideCentre(g, x);
  return [Math.max(-SMOLT_HALF_WIDTH + margin, c - g.hw + margin), c + g.hw - margin];
}

/**
 * Where a school-mate at (x, z) goes across the river this step, wanting `zNext` (review 8). The school keeps to the
 * player's channel (`mine`), but never by jumping: clamping each mate straight into the player's channel had moved
 * some 5-6 u in one step, through the island or across open water. Now:
 * - where the island stands, a mate keeps to the channel whose water it is in (it can't cross the island);
 * - where the two waters run together (before the island's nose, after its tail), it may be in either, and one out
 *   of the player's channel closes in on it by at most `maxStep`.
 * Outside the split, the main channel as before.
 */
export function mateZ(g: ChannelGeometry, x: number, z: number, zNext: number, mine: Channel, margin: number, maxStep: number): number {
  const into = (v: number, [lo, hi]: [number, number]) => Math.max(lo, Math.min(hi, v));
  if (!inSplit(g, x)) return into(zNext, channelSpan(g, 'main', x, margin));
  const inner = sideCentre(g, x) - g.hw;
  if (islandAt(g, x)) {
    // The water it is in; on the island's edge as the nose begins beside it, the nearer of the two.
    const own: Channel = z <= SMOLT_HALF_WIDTH ? 'main' : z >= inner ? 'side' : z - SMOLT_HALF_WIDTH < inner - z ? 'main' : 'side';
    return into(zNext, channelSpan(g, own, x, margin));
  }
  const t = into(zNext, [-SMOLT_HALF_WIDTH + margin, sideCentre(g, x) + g.hw - margin]);
  const [lo, hi] = channelSpan(g, mine, x, margin);
  if (t < lo) return Math.min(lo, t + maxStep);
  if (t > hi) return Math.max(hi, t - maxStep);
  return t;
}

/** The river's bed with the split: the main channel as before, land between and beyond, the side channel's bed. */
export function splitFloor(g: ChannelGeometry, x: number, z: number, main: (x: number, z: number) => number): number {
  const base = Math.abs(z) <= SMOLT_HALF_WIDTH ? main(x, z) : g.land;
  if (!inSplit(g, x)) return base;
  // Before the island is `nose` wide, the main channel and the side channel's water run together: no thin spit of
  // land for a fish to wedge against.
  if (z > SMOLT_HALF_WIDTH && z < sideCentre(g, x) - g.hw && !islandAt(g, x)) return BANK_FLOOR;
  const d = Math.abs(z - sideCentre(g, x));
  if (d >= g.hw) return base;
  const side = BANK_FLOOR - g.depth * (1 - (d / g.hw) ** 2);
  return Math.min(base, side);
}

/** The current with the split: faster in the main channel through it, slow along the side channel's course. */
export function splitCurrent(p: Params, g: ChannelGeometry, pos: Vec3, main: (pos: Vec3) => Vec3): Vec3 {
  if (waterAt(g, pos.x, pos.z) === 'side') {
    const d = Math.min(1, Math.abs(pos.z - sideCentre(g, pos.x)) / g.hw);
    const speed = p.get('smolt.channel.sideCurrent') * (0.45 + 0.55 * (1 - d * d));
    const s = sideSlope(g, pos.x);
    const n = Math.hypot(1, s);
    return { x: (speed / n) * 1, y: 0, z: (speed / n) * s };
  }
  const c = main(pos);
  const k = 1 + (p.get('smolt.channel.mainCurrent') - 1) * channelBulge(g, pos.x);
  return { x: c.x * k, y: c.y * k, z: c.z * k };
}

/** The split's state in the smolt stage's scratch. */
export interface ChannelState {
  /** The channel the fish committed to (where the island stands), or null before. */
  chosen: Channel | null;
  /** The split has come into view (its caption was said). */
  seen: boolean;
  /** Char lying in wait under the side channel's roots (entity ids). */
  sideChars: number[];
  /** Seconds spent in each channel through the split. */
  time: Record<Channel, number>;
  /** School-mates taken while the fish was in each channel. */
  lost: Record<Channel, number>;
}

export const newChannelState = (): ChannelState => ({ chosen: null, seen: false, sideChars: [], time: { main: 0, side: 0 }, lost: { main: 0, side: 0 } });

/** Lay the side channel's char under the roots along its outer bank. Draws no numbers from the world's stream. */
export function laySideChars(w: World, g: ChannelGeometry, s: ChannelState): void {
  const n = Math.round(w.p.get('smolt.channel.sideChars'));
  for (let i = 0; i < n; i++) {
    const x = g.x0 + (g.x1 - g.x0) * (0.33 + (0.38 * i) / Math.max(1, n - 1));
    const z = sideCentre(g, x) + g.hw * 0.5;
    const floor = w.arena.floor(x, z);
    const c = w.spawn('trout', { x, y: floor + 0.5, z }, { radius: 0.8, state: 'lurk' });
    s.sideChars.push(c.id);
  }
}

/**
 * One step of the split for the player: the caption as it comes into view (once no predator warns: `warning`), the commitment to a channel where the
 * island stands (with its caption, once per channel), and the time spent in each.
 */
export function stepChannels(w: World, g: ChannelGeometry, s: ChannelState, dt: number, warning = false): void {
  const fish = w.body.pos;
  // While a predator warns, the line waits (a choice said mid-attack was never made: AI playtest, 11 Dec), but it is
  // always said `smolt.channel.lastSay` before the island at the latest.
  const late = fish.x > g.x0 - w.p.get('smolt.channel.lastSay');
  if (!s.seen && fish.x > g.x0 - w.p.get('smolt.channel.seeAhead') && fish.x < g.x0 + 4 && (!warning || late)) {
    s.seen = true;
    w.emit('caption', 'smolt.split');
  }
  if (!inSplit(g, fish.x)) return;
  const ch = waterAt(g, fish.x, fish.z);
  s.time[ch] += dt;
  if (islandAt(g, fish.x) && s.chosen !== ch) {
    s.chosen = ch;
    w.emitOnce('caption', ch === 'side' ? 'smolt.sideChannel' : 'smolt.mainChannel');
  }
}
