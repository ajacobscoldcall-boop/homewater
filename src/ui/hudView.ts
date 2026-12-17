/**
 * Per-frame HUD writes without needless DOM work: elements are looked up once,
 * and text, styles and children are written only when they change. Threat
 * markers are kept in a pool and updated in place instead of being rebuilt each
 * frame (which also lets their CSS pulse run, instead of restarting every frame).
 *
 * The markup is the same as App built before: `.threat[.hot][.opening]` with
 * either an `.arrow` or a `.ring`, then a `span` label; `.bar[.low]` rows with
 * `i > b` meters.
 */
import { $, h } from './dom';
import { VITALS } from './hudConfig';

/** One ring of the always-visible minimal HUD (vitals.ts). */
export interface VitalRing {
  name: string;
  value: number;
  /** 'ready': full and good to go (the leap gauge at the falls). */
  level: 'ok' | 'low' | 'critical' | 'ready';
}

const SVG = 'http://www.w3.org/2000/svg';

/**
 * The edge arrow's shape, pointing up in a 16 x 24 box: a head with a shaft behind it, outlined dark (AI playtests 8:
 * the plain narrow triangle of round 7, at 10 to 14 px across and without an outline, read backwards: its wide base was
 * taken for the head, so four arrows that pointed the way their words said were reported as pointing the other way).
 * A shaft says which end is the tail at any size; the outline keeps it on bright gravel.
 */
export const ARROW_PATH = 'M8 0.8 L15.2 11.2 L10.6 11.2 L10.6 23.2 L5.4 23.2 L5.4 11.2 L0.8 11.2 Z';

/** An edge arrow's element: `.arrow` holding the SVG shape (rotated by `threats` to point at its target). */
function arrowGlyph(): HTMLElement {
  const el = h('div', { class: 'arrow' });
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 16 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', ARROW_PATH);
  svg.append(path);
  el.append(svg);
  return el;
}

export interface ThreatMarker {
  x: number;
  y: number;
  label: string;
  hot: boolean;
  opening?: boolean;
  /** Not a threat (foodMarks.ts): food to swim to, or a hunter passing at the edge of sight; or the return's next
   *  net gap, shown faintly behind the one being crossed (`next`). */
  kind?: 'food' | 'sighting' | 'next' | 'drift';
  /** The magnetic track's pull on the return (soft blue, no pulse): not a threat. */
  pull?: boolean;
  off: boolean;
  angle: number;
  /** The label sits above the ring (markerLayout.ts: it would run into another marker's below). */
  labelUp?: boolean;
  /**
   * Warning left (threats.ts `left`): a pie in the ring that empties as the strike nears; on an edge arrow, a small pie
   * beside the arrow (AI Wild playtest 2: the estuary's seals were mostly edge arrows, and an arrow had no clock).
   */
  left?: number;
  /** Behind the camera (vitals.ts placeOnScreen): pinned to an edge, its label says "behind" (behindLabels). */
  behind?: boolean;
  /** How far to one side it lies before being pinned to an edge (vitals.ts placeOnScreen; MarkWords' behind hold). */
  lateral?: number;
  /** How far above (+) or below (-) the fish the marked thing is, in world units, where known (vitals.ts MarkWords). */
  dy?: number;
  /**
   * The marked place in the world, where known (screens/play.ts gives every projection its point, and placeOnScreen
   * keeps it): MarkWords measures turn words from the fish's heading with it (AI playtests 8).
   */
  at?: { x: number; y: number; z: number };
  /** What MarkWords remembers this mark by across frames, where its label may change (the fry's "food" / "deep food"). */
  memo?: string;
  /**
   * The fish is there and should keep still (the sea's food mark saying "stop and wait": foodMarks.ts seaMeeting): MarkWords
   * adds no turn, rise or dive words (AI playtests 9: "wait here · rise" was read as a reason to climb, and the fish
   * swam up past the bite it was waiting for).
   */
  still?: boolean;
  /** What its words say (vitals.ts MarkWords): a side, rise (1) or dive (-1), straight ahead; agreeDrawn draws to it. */
  says?: { side: number; v: number; ahead: boolean };
}

interface MarkerEl {
  el: HTMLElement;
  icon: HTMLElement;
  /** The warning clock beside an edge arrow (hidden unless the marker is off screen with a clock). */
  pie: HTMLElement;
  label: HTMLElement;
  cls: string;
  left: string;
  top: string;
  off: boolean | null;
  rot: string;
  text: string;
  clock: string;
}

export class HudView {
  private els = new Map<string, HTMLElement>();
  private last = new Map<string, string>();
  private markers: MarkerEl[] = [];
  private shown = 0;
  private barKey = '';
  private barEls: { row: HTMLElement; fill: HTMLElement; label: Text; text: string; cls: string; width: string }[] = [];
  private ringKey = '';
  private ringEls: { row: HTMLElement; arc: SVGCircleElement; cls: string; dash: string }[] = [];

  /** The element with this id, looked up once. */
  el(id: string): HTMLElement {
    let el = this.els.get(id);
    if (!el || !el.isConnected) {
      el = $(id);
      this.els.set(id, el);
    }
    return el;
  }

  /** True when `value` differs from what was last written under `key` (and remembers it). */
  private changed(key: string, value: string): boolean {
    if (this.last.get(key) === value) return false;
    this.last.set(key, value);
    return true;
  }

  text(id: string, value: string): void {
    if (this.changed(`text:${id}`, value)) this.el(id).textContent = value;
  }

  style(id: string, prop: 'opacity', value: string): void {
    if (!this.changed(`style:${id}:${prop}`, value)) return;
    const el = this.el(id);
    el.style[prop] = value;
    // Fully faded layers are hidden after their fade (styles.css, `.shown`): a transparent full-screen layer is still repainted under moving HUD elements.
    el.classList.toggle('shown', Number(value) > 0);
  }

  /** Turn a class on or off (written only when it changes). */
  toggle(id: string, name: string, on: boolean): void {
    if (!this.changed(`class:${id}:${name}`, on ? '1' : '0')) return;
    this.el(id).classList.toggle(name, on);
  }

  hidden(id: string, hidden: boolean): void {
    if (this.changed(`hidden:${id}`, String(hidden))) this.el(id).hidden = hidden;
  }

  /** Replace an element's children only when `key` (what they show) changes. */
  children(id: string, key: string, build: () => (Node | string)[]): void {
    if (this.changed(`children:${id}`, key)) this.el(id).replaceChildren(...build());
  }

  /** Meter rows: rebuilt when the set of rows changes, otherwise only widths and the low flag. */
  /** Rows are keyed by `name`; `label` (default: the name) is the shown text and may change without a rebuild. */
  bars(id: string, rows: { name: string; label?: string; value: number; low: boolean }[]): void {
    const key = rows.map((r) => r.name).join('|');
    if (key !== this.barKey || this.barEls.length !== rows.length) {
      this.barKey = key;
      this.barEls = rows.map((r) => {
        const fill = h('b', { style: 'width:0%' });
        const label = document.createTextNode(r.label ?? r.name);
        const row = h('div', { class: 'bar' }, label, h('i', {}, fill));
        return { row, fill, label, text: r.label ?? r.name, cls: 'bar', width: '0%' };
      });
      this.el(id).replaceChildren(...this.barEls.map((b) => b.row));
    }
    rows.forEach((r, i) => {
      const b = this.barEls[i]!;
      const cls = `bar${r.low ? ' low' : ''}`;
      if (cls !== b.cls) b.row.className = b.cls = cls;
      const width = `${Math.round(Math.max(0, Math.min(1, r.value)) * 100)}%`;
      if (width !== b.width) b.fill.style.width = b.width = width;
      const text = r.label ?? r.name;
      if (text !== b.text) b.label.data = b.text = text;
    });
  }

  /** The minimal HUD's rings: rebuilt when the set of rings changes, otherwise only the arc and the level class. */
  rings(id: string, rows: readonly VitalRing[]): void {
    const { r, stroke } = VITALS.ring;
    const c = 2 * Math.PI * r;
    const key = rows.map((x) => x.name).join('|');
    if (key !== this.ringKey || this.ringEls.length !== rows.length) {
      this.ringKey = key;
      this.ringEls = rows.map((x) => {
        const svg = document.createElementNS(SVG, 'svg');
        const size = 2 * (r + stroke);
        svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
        svg.setAttribute('aria-hidden', 'true');
        const track = document.createElementNS(SVG, 'circle');
        const arc = document.createElementNS(SVG, 'circle');
        for (const el of [track, arc]) {
          el.setAttribute('cx', String(size / 2));
          el.setAttribute('cy', String(size / 2));
          el.setAttribute('r', String(r));
          el.setAttribute('stroke-width', String(stroke));
        }
        track.setAttribute('class', 'track');
        arc.setAttribute('class', 'arc');
        arc.setAttribute('stroke-dasharray', `${c.toFixed(2)} ${c.toFixed(2)}`);
        arc.setAttribute('transform', `rotate(-90 ${size / 2} ${size / 2})`);
        svg.append(track, arc);
        const row = h('div', { class: 'vital', 'data-vital': x.name }, svg, h('span', {}, x.name));
        return { row, arc, cls: 'vital', dash: '' };
      });
      this.el(id).replaceChildren(...this.ringEls.map((x) => x.row));
    }
    rows.forEach((x, i) => {
      const e = this.ringEls[i]!;
      const cls = `vital${x.level === 'ok' ? '' : ` ${x.level}`}`;
      if (cls !== e.cls) e.row.className = e.cls = cls;
      const v = Math.round(Math.max(0, Math.min(1, x.value)) * 100) / 100;
      const dash = (c * (1 - v)).toFixed(2);
      if (dash !== e.dash) {
        e.arc.setAttribute('stroke-dashoffset', dash);
        e.dash = dash;
        e.row.setAttribute('aria-label', `${x.name} ${Math.round(v * 100)}%`);
      }
    });
  }

  /** Documentary view: a soft shadow at the screen edge toward an off-screen threat, or none. */
  edgeShadow(id: string, cue: { angle: number; strength: number } | null): void {
    const value = cue ? `${cue.angle.toFixed(2)}|${cue.strength.toFixed(2)}` : '';
    if (!this.changed(`edge:${id}`, value)) return;
    const el = this.el(id);
    if (!cue) {
      el.style.opacity = '0';
      el.classList.remove('shown');
      return;
    }
    el.classList.add('shown');
    // Centre of the shadow on the edge, in the threat's direction from the middle of the screen.
    const dx = Math.cos(cue.angle);
    const dy = Math.sin(cue.angle);
    const k = 0.5 / Math.max(Math.abs(dx), Math.abs(dy), 1e-3);
    el.style.setProperty('--ex', `${((0.5 + dx * k) * 100).toFixed(1)}%`);
    el.style.setProperty('--ey', `${((0.5 + dy * k) * 100).toFixed(1)}%`);
    el.style.opacity = cue.strength.toFixed(2);
  }

  /** An element's `data-kind` (Documentary view's edge lights and glow take their colour from it). */
  dataKind(id: string, kind: string): void {
    if (!this.changed(`kind:${id}`, kind)) return;
    this.el(id).dataset.kind = kind;
  }

  /**
   * Documentary view's soft glow over a place on screen (docCues.ts): a coloured light with no ring or words, or none.
   * Moved by a transform, so a move is not a repaint.
   */
  wayGlow(id: string, g: { x: number; y: number; kind: string; strength: number } | null): void {
    const value = g ? `${g.x.toFixed(3)}|${g.y.toFixed(3)}|${g.kind}|${g.strength.toFixed(2)}` : '';
    if (!this.changed(`glow:${id}`, value)) return;
    const el = this.el(id);
    if (!g) {
      el.classList.remove('shown');
      return;
    }
    el.classList.add('shown');
    el.dataset.kind = g.kind;
    el.style.transform = `translate(${(g.x * window.innerWidth).toFixed(1)}px, ${(g.y * window.innerHeight).toFixed(1)}px) translate(-50%, -50%)`;
    el.style.opacity = g.strength.toFixed(2);
  }

  /**
   * The egg's flow arrow (vitals.ts flowArrow): an arrowhead beside the alevin pointing upstream on screen, amber
   * while the alevin should turn, pale while it already faces into the shifting flow; hidden when null.
   */
  flowArrow(id: string, a: { x: number; y: number; angle: number; turn: boolean; label?: string; lx?: number; ly?: number } | null): void {
    const value = a ? `${a.x.toFixed(3)}|${a.y.toFixed(3)}|${a.angle.toFixed(2)}|${a.turn}|${a.label ?? ''}` : '';
    if (!this.changed(`arrow:${id}`, value)) return;
    const el = this.el(id);
    el.hidden = !a;
    // Its word ("upstream"), upright, just below it (AI phone playtest 6: the arrow pointing up the screen beside
    // a chip saying "turn left" read as an order to swim up).
    const tag = document.getElementById(`${id}-label`);
    if (tag) tag.hidden = !a || !a.label;
    if (!a) return;
    el.classList.toggle('turn', a.turn);
    el.style.left = `${(a.x * 100).toFixed(2)}%`;
    el.style.top = `${(a.y * 100).toFixed(2)}%`;
    el.style.transform = `translate(-50%, -50%) rotate(${a.angle.toFixed(2)}rad)`;
    if (tag && a.label) {
      if (tag.textContent !== a.label) tag.textContent = a.label;
      tag.classList.toggle('turn', a.turn);
      tag.style.left = `${((a.lx ?? a.x) * 100).toFixed(2)}%`;
      tag.style.top = `${((a.ly ?? a.y) * 100).toFixed(2)}%`;
    }
  }

  /** Threat markers, updated in place. */
  threats(id: string, items: readonly ThreatMarker[]): void {
    const layer = this.el(id);
    while (this.markers.length < items.length) {
      const icon = h('div', { class: 'ring' });
      const pie = h('i', { class: 'pie', 'aria-hidden': 'true' });
      const label = h('span', {});
      const el = h('div', { class: 'threat' }, icon, pie, label);
      this.markers.push({ el, icon, pie, label, cls: 'threat', left: '', top: '', off: false, rot: '', text: '', clock: '' });
    }
    items.forEach((t, i) => {
      const m = this.markers[i]!;
      const cls = `threat${t.hot ? ' hot' : ''}${t.opening ? ' opening' : ''}${t.kind ? ` ${t.kind}` : ''}${t.pull ? ' pull' : ''}${t.labelUp ? ' up' : ''}${t.left !== undefined ? ' clock' : ''}${t.off ? ' off' : ''}${t.off && t.x < 0.25 ? ' at-left' : t.off && t.x > 0.75 ? ' at-right' : ''}`;
      if (cls !== m.cls) m.el.className = m.cls = cls;
      const left = `${(t.x * 100).toFixed(1)}%`;
      const top = `${(t.y * 100).toFixed(1)}%`;
      if (left !== m.left) m.el.style.left = m.left = left;
      if (top !== m.top) m.el.style.top = m.top = top;
      if (t.off !== m.off) {
        const icon = t.off ? arrowGlyph() : h('div', { class: 'ring' });
        m.icon.replaceWith(icon);
        m.icon = icon;
        m.off = t.off;
        m.rot = '';
      }
      // The warning's clock, in whole hundredths so it is written only when it moves: on the marker, read by the
      // ring's pie and by the pie beside an edge arrow alike.
      const clock = t.left !== undefined ? t.left.toFixed(2) : '';
      if (clock !== m.clock) {
        m.clock = clock;
        if (clock) m.el.style.setProperty('--left', clock);
        else m.el.style.removeProperty('--left');
      }
      if (t.off) {
        const rot = `rotate(${(t.angle + Math.PI / 2).toFixed(2)}rad)`;
        if (rot !== m.rot) m.icon.style.transform = m.rot = rot;
      }
      if (t.label !== m.text) m.label.textContent = m.text = t.label;
      if (i >= this.shown || m.el.parentNode !== layer) layer.append(m.el);
    });
    for (let i = items.length; i < this.shown; i++) this.markers[i]?.el.remove();
    this.shown = items.length;
  }
}
