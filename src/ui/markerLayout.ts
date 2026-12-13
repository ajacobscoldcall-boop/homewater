/**
 * Where the play HUD's markers go once they are placed on their targets (AI phone playtest fixes):
 *
 * - `layoutMarkers`: on a touch screen, markers keep clear of the on-screen controls and the HUD (the stick, Rise,
 *   Dive, Burst, Act, Pass, Details and Pause, the rings, the caption, the Field guide box, the ocean map, the journal
 *   chip). A marker that would sit under one moves just outside it; a ring that had to leave its target becomes an
 *   arrow pointing back at it. On every screen (touch or not) labels no longer run into each other ("thick foodseal
 *   passing"): an edge arrow steps along its edge, a ring on its target puts its label above.
 * - `NetGapPointer`: the return's gillnets. A steady "gap" ring on the gap in the next net line (chosen with
 *   hysteresis, so it doesn't jump between gaps as the fish turns), and a hot "net" ring only when the fish is about
 *   to swim into mesh (held a moment, so it doesn't flicker). It replaces the ring that sat where the fish's way met
 *   the line and flipped between GAP and NET as it turned (the playtest read it as a status, not a place).
 *
 * Pure except for the DOM reader `touchKeepOut`, which play.ts calls a few times a second. Tuning: hudConfig.ts.
 */
import { MARKER_EDGE, MARKER_LAYOUT, NET_GAP } from './hudConfig';
import type { ThreatMarker } from './hudView';
import { clearOfCaptions, clearOfGuide } from './vitals';

/** A box on screen in shares of the window (0..1 across and down). */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** A marker as layoutMarkers sees it: a ThreatMarker, perhaps with its label put above the ring. */
export type Placed = Pick<ThreatMarker, 'x' | 'y' | 'label' | 'off' | 'angle'> & { kind?: ThreatMarker['kind']; labelUp?: boolean; left?: number };

/** Pixel rectangle. */
interface Rect {
  l: number;
  t: number;
  r: number;
  b: number;
}

const G = MARKER_LAYOUT;
/** An edge arrow's label wraps at this many characters (styles.css `.threat.off > span`, 24ch). */
const MARK_WRAP = 24;
/** How far an edge arrow's label starts outward of its centre at a side edge (styles.css `at-left`/`at-right`, 19px). */
const EDGE_INSET = 19;

/** A marker's icon and label as pixel rectangles round its centre (styles.css `.threat`: icon above its label). */
export function markerRects(m: Placed, vw: number, vh: number): Rect[] {
  const small = m.kind === 'food' || m.kind === 'sighting';
  const iw = m.off ? (small ? G.arrowSmall : G.arrow) : small ? G.ringSmall : G.ring;
  const ih = iw;
  // An edge arrow's label wraps at about 24 characters and sits inward from the arrow at a side edge (styles.css
  // `.threat.off`, `at-left`, `at-right`: AI Wild playtest 2).
  const wrapAt = m.off ? MARK_WRAP : Infinity;
  const chars = m.label ? Math.min(m.label.length, wrapAt) : 0;
  const lines = m.label ? (m.off ? Math.ceil(m.label.length / wrapAt) : 1) : 0;
  const lw = m.label ? chars * G.charWidth + G.labelPad : 0;
  const lh = m.label ? G.labelHeight * lines : 0;
  // An edge arrow with a warning clock draws its pie between the arrow and the label (styles.css `.threat.clock.off
  // .pie`; AI phone playtest 4: two gull labels were stacked because the pie's 22 px were left out of the label's place).
  const pie = m.off && m.left !== undefined ? G.pie + G.labelGap : 0;
  const total = ih + pie + (lh ? G.labelGap + lh : 0);
  const cx = m.x * vw;
  const cy = m.y * vh;
  const top = cy - total / 2;
  const iconTop = m.labelUp && lh ? top + lh + G.labelGap : top;
  const labelTop = m.labelUp ? top : top + ih + pie + G.labelGap;
  const out: Rect[] = [{ l: cx - iw / 2, t: iconTop, r: cx + iw / 2, b: iconTop + ih + (m.labelUp ? pie : 0) }];
  if (pie && !m.labelUp) out.push({ l: cx - G.pie / 2, t: iconTop + ih + G.labelGap, r: cx + G.pie / 2, b: iconTop + ih + pie });
  const side = m.off ? (m.x < 0.25 ? -1 : m.x > 0.75 ? 1 : 0) : 0;
  const ll = side < 0 ? cx - EDGE_INSET : side > 0 ? cx + EDGE_INSET - lw : cx - lw / 2;
  if (lh) out.push({ l: ll, t: labelTop, r: ll + lw, b: labelTop + lh });
  return out;
}

/** The whole marker's pixel bounds. */
function bounds(rs: Rect[]): Rect {
  return { l: Math.min(...rs.map((r) => r.l)), t: Math.min(...rs.map((r) => r.t)), r: Math.max(...rs.map((r) => r.r)), b: Math.max(...rs.map((r) => r.b)) };
}

const hits = (a: Rect, b: Rect, pad = 0) => a.l < b.r + pad && b.l < a.r + pad && a.t < b.b + pad && b.t < a.b + pad;
const anyHit = (as: Rect[], bs: Rect[], pad = 0) => as.some((a) => bs.some((b) => hits(a, b, pad)));
const toPx = (b: Box, vw: number, vh: number): Rect => ({ l: b.x0 * vw, t: b.y0 * vh, r: b.x1 * vw, b: b.y1 * vh });

/**
 * Lay markers out (in place; returns the same list). `keepOut`: boxes markers must stay off (empty off touch). The
 * order of the list is the order of importance: earlier markers keep their places, later ones move.
 */
export function layoutMarkers<T extends Placed>(ms: T[], keepOut: readonly Box[], vw: number, vh: number, prev?: ReadonlyMap<string, { x: number; y: number }>): T[] {
  if (vw <= 0 || vh <= 0) return ms;
  const keys = markerKeys(ms);
  const boxes = keepOut.map((b) => toPx(b, vw, vh));
  const pad = G.pad;
  // Each marker placed so far and its rectangles (a ring's label may still be flipped above it).
  const done: { m: T; rs: Rect[] }[] = [];
  const placedRects = () => done.map((d) => d.rs);
  const margin = G.screenMargin;
  const inScreen = (rs: Rect[]) => {
    const b = bounds(rs);
    return b.l >= margin && b.t >= margin && b.r <= vw - margin && b.b <= vh - margin;
  };
  // Rings on their targets first, then edge arrows (AI first-timer round 5: a bear's edge arrow, laid out first as a
  // threat, sat on the "best gravel · busy" ring near the same edge, whose label could then go neither up nor down; an
  // arrow can step along its edge, a ring can't leave its target without losing what it points at).
  const order = [...ms.keys()].sort((a, b) => Number(!!ms[a]!.off) - Number(!!ms[b]!.off));
  for (const mi of order) {
    const m = ms[mi]!;
    const last = prev?.get(keys[mi]!);
    const target = { x: m.x, y: m.y, off: m.off, angle: m.angle };
    // 1. Off every control and HUD element (touch).
    for (let tries = 0; tries < G.tries; tries++) {
      const rs = markerRects(m, vw, vh);
      const box = boxes.find((b) => rs.some((r) => hits(r, b, pad)));
      if (!box) break;
      const b = bounds(rs);
      const halfW = (b.r - b.l) / 2;
      const halfH = (b.b - b.t) / 2;
      const cx = m.x * vw;
      const cy = m.y * vh;
      // Where the marker's centre would be just outside this box, on each side. An edge arrow pinned to a side of the
      // screen would rather slide up or down that side, one on the top or bottom along it.
      const sideEdge = m.off && Math.abs(m.x - 0.5) >= MARKER_EDGE.side - 1e-6;
      const flatEdge = m.off && !sideEdge;
      const off = cy - (b.t + b.b) / 2; // the marker's point against the middle of its bounds (label below or above)
      const cands: [number, number, number][] = [
        [cx, box.t - pad - halfH + off, flatEdge ? G.offEdgePenalty : 0],
        [cx, box.b + pad + halfH + off, flatEdge ? G.offEdgePenalty : 0],
        [box.l - pad - halfW, cy, sideEdge ? G.offEdgePenalty : 0],
        [box.r + pad + halfW, cy, sideEdge ? G.offEdgePenalty : 0],
      ];
      let best: [number, number] | null = null;
      let bestScore = Infinity;
      for (const [x, y, cost] of cands) {
        const moved = { ...m, x: x / vw, y: y / vh };
        const mr = markerRects(moved, vw, vh);
        if (!inScreen(mr)) continue;
        // Prefer a spot clear of every box and every marker already placed; any spot in the screen will do. Running
        // into a marker costs less than into a box: step 2 below moves it clear of markers, and a spot that brushed
        // another marker's label one frame and missed it the next had sent it across the screen and back.
        const onBox = anyHit(mr, boxes, pad);
        const onMarker = placedRects().some((p) => anyHit(mr, p));
        const score = Math.hypot(x - cx, y - cy) + cost + (onBox ? G.blockedPenalty : onMarker ? G.markerPenalty : 0);
        if (score < bestScore) {
          bestScore = score;
          best = [x, y];
        }
      }
      if (!best) break;
      if (!m.off) {
        // A ring that had to leave its target points back at it.
        m.angle = Math.atan2(cy - best[1], cx - best[0]);
        m.off = true;
      }
      m.x = best[0] / vw;
      m.y = best[1] / vh;
    }
    // Moved off a box and about to jump: where it was drawn last frame is kept while that spot is still clear and not
    // clearly farther from its target than the new one (bug hunt 8: as the target crept, the moves from box to box led to two places
    // about as good in turn, and the marker swapped between them every frame or two, across the screen).
    if (last && (m.x !== target.x || m.y !== target.y)) {
      const tx = target.x * vw;
      const ty = target.y * vh;
      const kept = { ...m, x: last.x, y: last.y, off: true };
      const kr = markerRects(kept, vw, vh);
      const near = Math.hypot(last.x * vw - tx, last.y * vh - ty) <= Math.hypot(m.x * vw - tx, m.y * vh - ty) + G.stickBonus;
      // Only a jump is held back: a marker following its target a little each frame moves as placed.
      const jump = Math.hypot(m.x * vw - last.x * vw, m.y * vh - last.y * vh) > G.stickPx;
      if (near && jump && inScreen(kr) && !anyHit(kr, boxes, pad) && !placedRects().some((p) => anyHit(kr, p))) {
        if (!target.off) m.angle = Math.atan2(ty - last.y * vh, tx - last.x * vw);
        m.off = true;
        m.x = last.x;
        m.y = last.y;
      }
    }
    // 2. Clear of the markers already placed.
    const clashes = (rs: Rect[]) => placedRects().some((p) => anyHit(rs, p));
    let rs = markerRects(m, vw, vh);
    if (clashes(rs)) {
      if (m.off) {
        const sideEdge = Math.abs(m.x - 0.5) >= MARKER_EDGE.side - 1e-6;
        const b = bounds(rs);
        const step = sideEdge ? b.b - b.t + G.gap : b.r - b.l + G.gap;
        const [x0, y0] = [m.x, m.y];
        // Along its edge first; where that is full (the top edge between the Field guide's box and the objective's:
        // AI Wild playtest 3, "thick food" written over "seal passing"), inward from the edge.
        const inward = sideEdge ? b.r - b.l + G.gap : b.b - b.t + G.gap;
        const inX = sideEdge ? (m.x < 0.5 ? 1 : -1) : 0;
        const inY = sideEdge ? 0 : m.y < 0.5 ? 1 : -1;
        const trials: [number, number][] = [1, -1, 2, -2, 3, -3].map((k) => (sideEdge ? [x0, y0 + (k * step) / vh] : [x0 + (k * step) / vw, y0]));
        for (const k of [1, 2]) trials.push([x0 + (inX * k * inward) / vw, y0 + (inY * k * inward) / vh]);
        for (const [x, y] of trials) {
          const trial = markerRects({ ...m, x, y }, vw, vh);
          if (inScreen(trial) && !clashes(trial) && !anyHit(trial, boxes, pad)) {
            m.x = x;
            m.y = y;
            break;
          }
        }
      } else if (m.label) {
        // A ring stays on its target. Its label goes above it; or the label of a ring already placed that it runs
        // into goes above that one; or both; else, if only the label is in the way, it is left out.
        const others = done.filter((d) => !d.m.off && d.m.label && anyHit(rs, d.rs));
        const flip = (up: boolean) => {
          for (const d of others) {
            d.m.labelUp = up;
            d.rs = markerRects(d.m, vw, vh);
          }
        };
        const free = () => !clashes(markerRects(m, vw, vh)) && others.every((d) => !done.some((e) => e !== d && anyHit(d.rs, e.rs)));
        let ok = false;
        for (const [mine, theirs] of [[true, false], [false, true], [true, true]] as const) {
          m.labelUp = mine;
          flip(theirs);
          if (free()) {
            ok = true;
            break;
          }
        }
        if (!ok) {
          m.labelUp = false;
          flip(false);
          // Rather than lose its words (AI first-timer round 5: the estuary's "to the open sea" ring beside two bird
          // marks was drawn with no label), the ring steps off its target to the nearest clear spot, as an arrow
          // pointing back at it; only where there is none is the label left out.
          const b = bounds(rs);
          const w0 = b.r - b.l + G.gap;
          const h0 = b.b - b.t + G.gap;
          const cx = m.x * vw;
          const cy = m.y * vh;
          let best: [number, number] | null = null;
          let bestD = Infinity;
          for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, -2], [0, 2]] as const) {
            const x = cx + dx * w0;
            const y = cy + dy * h0;
            const trial = markerRects({ ...m, x: x / vw, y: y / vh, off: true }, vw, vh);
            if (!inScreen(trial) || clashes(trial) || anyHit(trial, boxes, pad)) continue;
            const d = Math.hypot(x - cx, y - cy);
            if (d < bestD) ((bestD = d), (best = [x, y]));
          }
          if (best) {
            m.angle = Math.atan2(cy - best[1], cx - best[0]);
            m.off = true;
            m.x = best[0] / vw;
            m.y = best[1] / vh;
          } else if (!clashes(markerRects({ ...m, label: '' }, vw, vh))) m.label = '';
        }
      }
      rs = markerRects(m, vw, vh);
    }
    done.push({ m, rs });
  }
  return ms;
}

/** A key per marker for `layoutMarkers`' memory of last frame: its label, numbered when several share one. */
export function markerKeys(ms: readonly { label: string }[]): string[] {
  const seen = new Map<string, number>();
  return ms.map((m) => {
    const n = seen.get(m.label) ?? 0;
    seen.set(m.label, n + 1);
    return `${m.label}#${n}`;
  });
}

/** Where each marker ended up, by `markerKeys`: what the next frame's layout favours. */
export function placedMemory(ms: readonly { label: string; x: number; y: number }[]): Map<string, { x: number; y: number }> {
  const keys = markerKeys(ms);
  return new Map(ms.map((m, i) => [keys[i]!, { x: m.x, y: m.y }]));
}

/** A box on screen as the HUD reads an element's rectangle (shares of the window). */
export interface EdgeBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const asBox = (b: EdgeBox): Box => ({ x0: b.left, y0: b.top, x1: b.right, y1: b.bottom });

/**
 * Off a touch screen: markers on the Field guide's box move past it and markers under the caption box move above it
 * (vitals.ts `clearOfGuide`, `clearOfCaptions`), then `layoutMarkers` keeps labels apart with both boxes as places to
 * keep off (review 9: with no boxes it could step an edge arrow, or flip a ring's label, back onto the guide's words,
 * which the two moves had just cleared). The boxes are passed in already measured (screens/play.ts measures them a few
 * times a second, as on touch). Pure.
 */
export function layoutOffTouch<T extends Placed>(ms: T[], guide: EdgeBox | null, captions: EdgeBox | null, vw: number, vh: number, prev?: ReadonlyMap<string, { x: number; y: number }>, objective: EdgeBox | null = null, others: readonly (EdgeBox | null)[] = []): T[] {
  // The objective's box at the top too (AI Wild playtest 2: a seal's label was drawn across its words), and others
  // (AI Wild playtest 3: the H panel's rows, under a lure's edge label).
  const boxes = [guide, captions, objective, ...others].filter((b): b is EdgeBox => !!b).map(asBox);
  return layoutMarkers(clearOfCaptions(clearOfGuide(ms, guide), captions), boxes, vw, vh, prev);
}

/** Selectors of the touch HUD that markers keep off (each counted only while it is shown and has a size). */
export const KEEP_OUT_SELECTORS = [
  '#touch .t-btn',
  '#touch .t-stick',
  '#hud-who',
  '#hud-vitals-wrap',
  '#hud-captions .caption',
  '#hud-objective',
  '#hud-bars',
  '#hud-oceanmap',
  '#journal-chip.show',
  '#guide',
] as const;

/** The touch HUD's boxes on screen (shares of the window), for `layoutMarkers`. */
export function touchKeepOut(doc: Document = document): Box[] {
  const W = Math.max(1, window.innerWidth);
  const H = Math.max(1, window.innerHeight);
  const out: Box[] = [];
  // The name line's row, the whole width (AI phone playtest 4: marks pinned to the top edge sat under the name line,
  // one at y 7 above the rings): nothing is drawn above its foot.
  const who = doc.getElementById('hud-who');
  if (who && !who.closest('[hidden]') && getComputedStyle(who).visibility !== 'hidden') {
    const r = who.getBoundingClientRect();
    if (r.height >= 1) out.push({ x0: 0, y0: 0, x1: 1, y1: r.bottom / H });
  }
  for (const sel of KEEP_OUT_SELECTORS) {
    for (const el of doc.querySelectorAll<HTMLElement>(sel)) {
      if (el.closest('[hidden]') || el.hidden) continue;
      if (getComputedStyle(el).visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      out.push({ x0: r.left / W, y0: r.top / H, x1: r.right / W, y1: r.bottom / H });
    }
  }
  return out;
}

// ---------- The return's nets ----------

export interface NetLines {
  /** The fish (world units). */
  fish: { x: number; y: number; z: number };
  /** The x of each net line (netLine entities). */
  lines: readonly number[];
  /** Each gap's centre and half-width (netGap entities). */
  gaps: readonly { x: number; z: number; radius: number }[];
  /** Where the fish's way meets the next line, and whether there is mesh or a gap there (return.ts netAhead). */
  ahead: { at: { x: number; y: number; z: number }; dist: number; gap: boolean } | null;
  /** return.netWarnDistance: how far ahead a line is pointed out. */
  range: number;
  /** The fish's way across the water (horizontal, unit), as `netAhead` reads it; used for the faint next gap. */
  way?: { x: number; z: number };
  /** Where the fish faces (rad, the sim's yaw). With it, "on course" also needs the fish to face through the gap. */
  yaw?: number;
}

export interface NetPointers {
  /** The gap to swim for: the middle of it, at the fish's depth; or, while `gapVia`, the open-water spot out from it. */
  gap: { x: number; y: number; z: number } | null;
  /** The gap in the next line, shown faintly while that line stands close behind the one being crossed. */
  next?: { x: number; y: number; z: number } | null;
  /** The gap is reached by way of open water first (`routeToGap`): the ring points at the spot out from it. */
  gapVia?: boolean;
  /** Mesh right ahead: where the fish would meet it. */
  mesh: { x: number; y: number; z: number } | null;
  /** The fish's way already meets the line inside this gap: keep straight (AI Wild playtest 5). */
  onCourse?: boolean;
}

/**
 * The gap to point at and whether to warn of mesh. Keeps its choice of gap until another in the same line is clearly
 * nearer the fish's way (`NET_GAP.switchShare` and `switchMin`), and keeps a mesh warning up for `NET_GAP.meshHold` s.
 */
/** The nets' pointer tuning: NET_GAP's shape with any values. */
export type NetGapTune = { readonly [K in keyof typeof NET_GAP]: number };

export class NetGapPointer {
  /** Tuning (hudConfig.ts NET_GAP); a test may pass the old values to compare. */
  constructor(private readonly tune: NetGapTune = NET_GAP) {}

  private chosen: { x: number; z: number } | null = null;
  /** The line the fish is crossing (keeps it until the fish is `NET_GAP.through` past it). */
  private line: number | null = null;
  /** The next line's gap, shown faintly; becomes `chosen` when the ring moves on to that line. */
  private nextChosen: { x: number; z: number } | null = null;
  private meshFor = 0;
  /** How long the fish's way has pointed clearly nearer another gap of the line (and of the next line): NET_GAP.switchHold. */
  private switchFor = 0;
  private switchFor2 = 0;
  private meshAt: { x: number; y: number; z: number } | null = null;
  /** Whether the gap ring and the track's pull are going by way of open water now (routeToGap's hysteresis). */
  private via = { gap: false, track: false };

  reset(): void {
    this.chosen = null;
    this.line = null;
    this.nextChosen = null;
    this.meshFor = 0;
    this.switchFor = 0;
    this.switchFor2 = 0;
    this.meshAt = null;
    this.via = { gap: false, track: false };
  }

  /**
   * The magnetic track's pull (return.ts trackView), sent the same way as the gap ring when it leads to a gap in a
   * net line: never across mesh. Call after `step` with the same lines.
   */
  routeTrack<T extends { pull: { x: number; y: number; z: number } }>(track: T | null, n: NetLines | null): T | null {
    if (!track || !n) {
      this.via.track = false;
      return track;
    }
    const r = routeToGap(n, track.pull, this.via.track, this.tune);
    this.via.track = r.via;
    return r.via ? { ...track, pull: r.at } : track;
  }

  step(n: NetLines | null, dt: number): NetPointers {
    if (!n) {
      this.reset();
      return { gap: null, mesh: null };
    }
    const { fish } = n;
    // The line the fish is crossing (the way home is +x): the one it is on keeps the ring until the fish is clear
    // through it; a line ahead takes it only once the fish is past the last, and a line behind only once the fish has
    // drifted back across it (crowded nets: the ring had jumped ahead while the fish was still in the gap).
    const sorted = [...n.lines].sort((a, b) => a - b);
    const kept = this.line;
    const crossing = sorted.find((x) => (kept !== null && Math.abs(x - kept) < 0.5 ? x > fish.x - this.tune.through : x > fish.x + this.tune.behind));
    const line = crossing !== undefined && crossing - fish.x <= n.range ? crossing : undefined;
    if (line !== undefined && (kept === null || Math.abs(line - kept) >= 0.5)) {
      // Moving on to the line whose gap was shown faintly: keep that gap, so the ring stays where the player saw it.
      if (this.nextChosen && Math.abs(this.nextChosen.x - line) < 0.5) this.chosen = this.nextChosen;
    }
    this.line = line ?? null;
    let gap: NetPointers['gap'] = null;
    let next: NetPointers['next'] = null;
    let onCourse = false;
    if (line === undefined) {
      this.chosen = null;
      this.nextChosen = null;
    } else {
      const gaps = n.gaps.filter((g) => Math.abs(g.x - line) < 0.5);
      // Measured from where the fish would cross the line: its way if it is heading there, else straight across.
      const crossZ = n.ahead && Math.abs(n.ahead.at.x - line) < 0.5 ? n.ahead.at.z : fish.z;
      const far = (g: { z: number }) => Math.abs(g.z - crossZ);
      const near = [...gaps].sort((a, b) => far(a) - far(b))[0];
      const kept = this.chosen && Math.abs(this.chosen.x - line) < 0.5 ? gaps.find((g) => Math.abs(g.z - this.chosen!.z) < 0.01) : undefined;
      let pick = kept ?? near;
      // Another gap clearly nearer the fish's way takes the ring only once the way has pointed there for `switchHold`
      // s (AI Wild playtest 5: a quarter-second tap of A or D swung the way across the line and the ring jumped to the
      // other gap and back): a tap leaves the ring where it is, a real change of heading still moves it.
      const better = !!kept && !!near && near !== kept && far(near) < far(kept) * this.tune.switchShare && far(kept) - far(near) > this.tune.switchMin;
      this.switchFor = better ? this.switchFor + dt : 0;
      if (better && this.switchFor >= this.tune.switchHold) {
        pick = near;
        this.switchFor = 0;
      }
      this.chosen = pick ? { x: pick.x, z: pick.z } : null;
      if (pick) gap = { x: line, y: fish.y, z: pick.z };
      // Already on course for this gap: the fish's way meets the line inside it, well in from its edge (the sim's
      // promise, netAhead's gap). The ring says so, so a player stops correcting (AI Wild playtest 5: taps aimed to put
      // the ring dead centre overshot it, back and forth, though the fish had been heading through the gap).
      if (pick && n.ahead?.gap && Math.abs(n.ahead.at.x - line) < 0.5 && Math.abs(n.ahead.at.z - pick.z) < pick.radius && facesThrough(n, line, pick)) onCourse = true;
      // The next line close behind this one: its gap nearest where the fish will come through this one, faint.
      const after = sorted.find((x) => x > line + 0.5);
      if (pick && after !== undefined && after - line <= this.tune.nextWithin) {
        const gaps2 = n.gaps.filter((g) => Math.abs(g.x - after) < 0.5);
        // Where the fish's way through this gap meets the next line (its slope across the lines kept to 45 degrees): the
        // gap ring picks by the same rule once it moves on, so it moves to the ring the player already saw.
        const slope = n.way && n.way.x > 0.15 ? Math.max(-1, Math.min(1, n.way.z / n.way.x)) : 0;
        const at = pick.z + slope * (after - line);
        const from = (g: { z: number }) => Math.abs(g.z - at);
        const near2 = [...gaps2].sort((a, b) => from(a) - from(b))[0];
        const kept2 = this.nextChosen && Math.abs(this.nextChosen.x - after) < 0.5 ? gaps2.find((g) => Math.abs(g.z - this.nextChosen!.z) < 0.01) : undefined;
        let pick2 = kept2 ?? near2;
        const better2 = !!kept2 && !!near2 && near2 !== kept2 && from(near2) < from(kept2) * this.tune.switchShare && from(kept2) - from(near2) > this.tune.switchMin;
        this.switchFor2 = better2 ? this.switchFor2 + dt : 0;
        if (better2 && this.switchFor2 >= this.tune.switchHold) {
          pick2 = near2;
          this.switchFor2 = 0;
        }
        this.nextChosen = pick2 ? { x: pick2.x, z: pick2.z } : null;
        if (pick2) next = { x: after, y: fish.y, z: pick2.z };
      } else this.nextChosen = null;
    }
    let gapVia = false;
    if (gap) {
      const r = routeToGap(n, gap, this.via.gap, this.tune);
      this.via.gap = gapVia = r.via;
      gap = r.at;
    } else this.via.gap = false;
    // Mesh right ahead: on the way to the line, close, not in a gap.
    const meshNow = !!n.ahead && !n.ahead.gap && n.ahead.dist < this.tune.meshAhead;
    if (meshNow) {
      this.meshFor = this.tune.meshHold;
      this.meshAt = n.ahead!.at;
    } else this.meshFor = Math.max(0, this.meshFor - dt);
    const mesh = this.meshFor > 0 ? this.meshAt : null;
    if (!mesh) this.meshAt = null;
    return { gap, mesh, ...(gapVia ? { gapVia } : {}), ...(next ? { next } : {}), ...(onCourse && gap && !gapVia && !mesh ? { onCourse } : {}) };
  }
}

/** The fish faces through the gap (its nose's line meets the net line inside it, well in from the edge), or no yaw given. */
function facesThrough(n: NetLines, line: number, g: { z: number; radius: number }): boolean {
  if (n.yaw === undefined) return true;
  const c = Math.cos(n.yaw);
  if (c < 0.15) return false;
  const z = n.fish.z + (Math.sin(n.yaw) / c) * (line - n.fish.x);
  return Math.abs(z - g.z) < g.radius * NET_GAP.onCourse;
}

/**
 * A point to steer for that leads to a gap in a net line only through open water (NET_GAP.slope and on). A target on
 * a line the fish has not yet reached, too far to the side for the fish's distance from the line, is replaced by the
 * spot straight out from it, back from the line by `slope` × the sideways distance (at most `backMax`): turning
 * toward that never runs the fish along or into the mesh, and once it is there the gap is straight ahead. `wasVia`
 * keeps a detour going until the fish is far enough back (hysteresis). Pure.
 */
export function routeToGap(n: NetLines, target: { x: number; y: number; z: number }, wasVia: boolean, tune: NetGapTune = NET_GAP): { at: { x: number; y: number; z: number }; via: boolean } {
  const { fish } = n;
  const line = n.lines.find((x) => Math.abs(x - target.x) < 0.5);
  if (line === undefined || fish.x >= line) return { at: target, via: false };
  const gap = n.gaps.find((g) => Math.abs(g.x - line) < 0.5 && Math.abs(g.z - target.z) < 0.01);
  const inner = (gap?.radius ?? 0) * tune.inner;
  const side = Math.abs(target.z - fish.z) - inner;
  if (side <= 0) return { at: target, via: false };
  // Between two lines: never back past the line just crossed (crowded nets).
  const prev = n.lines.filter((x) => x < line - 0.5 && x < fish.x).sort((a, b) => b - a)[0];
  const room = prev === undefined ? Infinity : line - prev - tune.prevClear;
  const back = Math.max(0, Math.min(tune.backMax, side * tune.slope, room));
  if (back <= 0) return { at: target, via: false };
  const short = line - fish.x;
  // A detour starts only right by the mesh (after a glance, say), never on the way in: a ring that jumped back from the
  // gap to a spot behind the fish as it came in sent a fish reading the screen straight on into the mesh while it
  // took the move in (crowded nets).
  const via = wasVia ? short < back : short < back * tune.enter && short <= tune.routeWithin;
  return via ? { at: { x: line - back, y: target.y, z: target.z }, via } : { at: target, via };
}
