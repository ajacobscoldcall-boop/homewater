import { describe, expect, it } from 'vitest';
import { layoutMarkers, markerRects, NetGapPointer, type Box, type NetLines, type Placed } from '../../src/ui/markerLayout';
import { NET_GAP } from '../../src/ui/hudConfig';
import { moreBelow, screenKey } from '../../src/app/screens/screen';

/**
 * AI phone playtest fixes (docs/aiplay/fixes-phone.md): markers keep off the touch controls and the HUD and their
 * labels off each other; the nets' gap ring stays on a gap; a new screen starts at its top and a short one says
 * when more lies below.
 */

const VW = 863;
const VH = 360;
type R = { l: number; t: number; r: number; b: number };
const overlap = (a: R, b: R) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const px = (b: Box): R => ({ l: b.x0 * VW, t: b.y0 * VH, r: b.x1 * VW, b: b.y1 * VH });
const mk = (x: number, y: number, label: string, off = false, kind?: Placed['kind']): Placed => ({ x, y, label, off, angle: 0, kind });

// The phone's touch HUD as it was measured in the playtest's build (CSS pixels on a Pixel 7 held sideways).
const box = (l: number, t: number, r: number, b: number): Box => ({ x0: l / VW, y0: t / VH, x1: r / VW, y1: b / VH });
const PHONE: Box[] = [
  box(667, 204, 731, 268), // Rise
  box(667, 278, 731, 342), // Dive
  box(745, 238, 841, 334), // Burst
  box(751, 8, 799, 56), // Details
  box(807, 10, 855, 58), // Pause
  box(30, 210, 154, 334), // the stick
  box(16, 8, 390, 42), // name line
  box(16, 46, 52, 96), // rings
  box(212, 282, 652, 346), // caption
  box(16, 96, 344, 193), // Field guide
];

describe('markers on a phone keep off the controls and the HUD', () => {
  it('a ring under Burst moves out beside it and points back at its target', () => {
    const m = mk(793 / VW, 286 / VH, 'char');
    layoutMarkers([m], PHONE, VW, VH);
    for (const r of markerRects(m, VW, VH)) for (const b of PHONE) expect(overlap(r, px(b)), JSON.stringify(r)).toBe(false);
    expect(m.off).toBe(true);
    // The arrow points from where it now is toward where the char is.
    const dx = 793 - m.x * VW;
    const dy = 286 - m.y * VH;
    expect(Math.cos(m.angle) * dx + Math.sin(m.angle) * dy).toBeGreaterThan(0);
  });

  it('every marker from the playtest lands clear of every box (food on the caption, an arrow on the stick, one on the rings)', () => {
    const ms = [mk(0.5, 300 / VH, 'bird', true), mk(0.06, 0.62, 'track', true), mk(0.06, 0.2, 'char', true), mk(260 / VW, 320 / VH, 'thin food', false, 'food'), mk(700 / VW, 230 / VH, 'gap')];
    layoutMarkers(ms, PHONE, VW, VH);
    for (const m of ms) {
      for (const r of markerRects(m, VW, VH)) {
        for (const b of PHONE) expect(overlap(r, px(b)), `${m.label} ${JSON.stringify(r)}`).toBe(false);
        expect(r.l).toBeGreaterThanOrEqual(0);
        expect(r.t).toBeGreaterThanOrEqual(0);
        expect(r.r).toBeLessThanOrEqual(VW);
        expect(r.b).toBeLessThanOrEqual(VH);
      }
    }
  });

  it('a ring clear of every box stays on its target', () => {
    const m = mk(0.5, 0.5, 'seal');
    layoutMarkers([m], PHONE, VW, VH);
    expect(m).toMatchObject({ x: 0.5, y: 0.5, off: false });
  });

  it('with no boxes (a desktop) nothing moves unless labels clash', () => {
    const ms = [mk(0.3, 0.5, 'char'), mk(0.7, 0.3, 'merganser', true)];
    layoutMarkers(ms, [], 1280, 720);
    expect(ms[0]).toMatchObject({ x: 0.3, y: 0.5, off: false });
    expect(ms[1]).toMatchObject({ x: 0.7, y: 0.3, off: true });
  });
});

describe('labels never run into each other', () => {
  const clash = (ms: Placed[], vw: number, vh: number) => {
    for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) for (const a of markerRects(ms[i]!, vw, vh)) for (const b of markerRects(ms[j]!, vw, vh)) if (overlap(a, b)) return true;
    return false;
  };

  it('"thick food" and "seal passing" at the top edge step apart ("thick foodseal passing")', () => {
    const ms = [mk(0.56, 0.14, 'thick food', true, 'food'), mk(0.62, 0.14, 'seal passing', true, 'sighting')];
    expect(clash(ms, VW, VH)).toBe(true);
    layoutMarkers(ms, [], VW, VH);
    expect(clash(ms, VW, VH)).toBe(false);
    // Both still on the top edge.
    expect(ms.map((m) => m.y)).toEqual([0.14, 0.14]);
  });

  it('two rings side by side keep their places; the later one puts its label above', () => {
    const ms = [mk(0.5, 0.5, 'merganser'), mk(0.5 + 75 / 1280, 0.5, 'salmon shark')];
    expect(clash(ms, 1280, 720)).toBe(true);
    layoutMarkers(ms, [], 1280, 720);
    expect(ms[0]).toMatchObject({ x: 0.5, y: 0.5, off: false, label: 'merganser' });
    expect(ms[1]).toMatchObject({ x: 0.5 + 75 / 1280, y: 0.5, off: false, labelUp: true, label: 'salmon shark' });
    expect(clash(ms, 1280, 720)).toBe(false);
  });
});

describe('the nets: a steady gap ring (NetGapPointer)', () => {
  const gaps = [
    { x: 40, z: -12, radius: 1.8 },
    { x: 40, z: 4, radius: 1.8 },
    { x: 40, z: 18, radius: 1.8 },
    { x: 60, z: -2, radius: 1.8 },
  ];
  const lines = (fishX: number, fishZ: number, ahead: NetLines['ahead'] = null): NetLines => ({ fish: { x: fishX, y: -3, z: fishZ }, lines: [40, 60], gaps, ahead, range: 20 });
  const aheadAt = (z: number, dist: number, gap: boolean) => ({ at: { x: 40, y: -3, z }, dist, gap });

  it('points at the gap in the next line nearest the fish\'s way, at the line', () => {
    const p = new NetGapPointer();
    const r = p.step(lines(25, 2, aheadAt(3, 15, true)), 1 / 60);
    expect(r.gap).toMatchObject({ x: 40, z: 4 });
    expect(r.mesh).toBeNull();
  });

  it('keeps its gap as the fish turns about, and moves on only when another is clearly nearer', () => {
    const p = new NetGapPointer();
    p.step(lines(25, 2, aheadAt(3, 15, true)), 1 / 60);
    // Turning toward the middle between two gaps: it stays.
    for (const z of [6, 9, 11, 7]) expect(p.step(lines(25, 2, aheadAt(z, 15, false)), 1 / 60).gap!.z).toBe(4);
    // Heading well toward the next gap: it moves once the way has pointed there for NET_GAP.switchHold (AI Wild
    // playtest 5: not on a quick tap).
    expect(p.step(lines(25, 2, aheadAt(17, 15, false)), 1 / 60).gap!.z).toBe(4);
    for (let t = 0; t < NET_GAP.switchHold; t += 1 / 60) p.step(lines(25, 2, aheadAt(17, 15, false)), 1 / 60);
    expect(p.step(lines(25, 2, aheadAt(17, 15, false)), 1 / 60).gap!.z).toBe(18);
  });

  it('with no way ahead it points straight across; past the line it points at the next line\'s gap; out of range nothing', () => {
    const p = new NetGapPointer();
    expect(p.step(lines(25, -10), 1 / 60).gap).toMatchObject({ x: 40, z: -12 });
    expect(p.step(lines(41, -1), 1 / 60).gap).toMatchObject({ x: 60, z: -2 });
    expect(new NetGapPointer().step(lines(10, 0), 1 / 60).gap).toBeNull();
    expect(new NetGapPointer().step(null, 1 / 60)).toEqual({ gap: null, mesh: null });
  });

  it('warns of mesh only close ahead, and holds the warning a moment so it does not flicker', () => {
    const p = new NetGapPointer();
    expect(p.step(lines(30, 0, aheadAt(0, 10, false)), 1 / 60).mesh).toBeNull();
    expect(p.step(lines(36, 0, aheadAt(0, 4, false)), 1 / 60).mesh).toMatchObject({ x: 40, z: 0 });
    // Turned toward a gap: still held for a moment, then gone.
    expect(p.step(lines(36, 0, aheadAt(3, 4, true)), 0.1).mesh).not.toBeNull();
    expect(p.step(lines(36, 0, aheadAt(3, 4, true)), NET_GAP.meshHold).mesh).toBeNull();
  });
});

describe('screens on a short window', () => {
  const el = (id: string, cls: string) => ({ nodeType: 1, id, getAttribute: (n: string) => (n === 'class' ? cls : null) }) as unknown as Node;

  it('a screen is known by its first element, so a redraw keeps its scroll and a new screen starts at the top', () => {
    expect(screenKey([el('pause', 'panel pause')])).toBe('pause|panel pause');
    expect(screenKey([el('settings', 'panel wide settings')])).not.toBe(screenKey([el('pause', 'panel pause')]));
    expect(screenKey([{ nodeType: 3 } as unknown as Node, el('journal', 'panel wide journal')])).toBe('journal|panel wide journal');
    expect(screenKey([])).toBe('');
  });

  it('"More below" shows while a menu scrolls on, and not where its buttons are pinned', () => {
    expect(moreBelow({ scrollHeight: 700, scrollTop: 0, clientHeight: 390 }, false)).toBe(true);
    expect(moreBelow({ scrollHeight: 700, scrollTop: 300, clientHeight: 390 }, false)).toBe(false);
    expect(moreBelow({ scrollHeight: 400, scrollTop: 0, clientHeight: 390 }, false)).toBe(false);
    expect(moreBelow({ scrollHeight: 700, scrollTop: 0, clientHeight: 390 }, true)).toBe(false);
  });
});
