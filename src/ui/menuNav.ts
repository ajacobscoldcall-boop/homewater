/**
 * Keyboard and gamepad navigation through every menu drawn in #screen: arrow keys (or the D-pad and
 * left stick) move focus to the nearest control in that direction, Enter (or A) chooses, and Esc
 * (or B) goes back one level by pressing the screen's Back button. While the player is using keys or
 * a pad, a new screen focuses its first choice, and a screen redrawn in place (an option changed)
 * keeps focus on the same control. Mouse users see no focus ring until they press a key.
 */
import { PAD, pollPad } from '../input/gamepad';
import { MENU_NAV } from './menuNavConfig';

export type NavDir = 'up' | 'down' | 'left' | 'right';

const FOCUSABLE = 'button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';
/** Attributes that name the same control after a screen is redrawn. */
const KEY_ATTRS = ['id', 'data-opt', 'data-quality', 'data-look', 'data-settings-tab', 'data-gore', 'data-bind', 'data-preset', 'data-habitat', 'data-lineage', 'data-journal-page', 'data-journey'];

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * The index of the box nearest `from` in direction `dir`, or -1 if there is none. Up and down go to the next row
 * (keyboard-and-voice playtest: Down from the Readability tab skipped the Text size row, whose buttons sit at the
 * far right, for the full-width slider below it): of the controls in that direction, only those on the nearest row
 * count, and among them the one nearest across. Left and right keep to the row when it has a control that way;
 * distance along counts once, across twice.
 */
export function nearestInDirection(from: Box, boxes: readonly Box[], dir: NavDir): number {
  const cx = (b: Box) => (b.left + b.right) / 2;
  const cy = (b: Box) => (b.top + b.bottom) / 2;
  const gap = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, Math.max(a0, b0) - Math.min(a1, b1));
  const vertical = dir === 'down' || dir === 'up';
  const cand: { i: number; along: number; across: number; edge: number }[] = [];
  boxes.forEach((b, i) => {
    if (vertical) {
      const along = dir === 'down' ? cy(b) - cy(from) : cy(from) - cy(b);
      if (along <= MENU_NAV.minStep || (dir === 'down' ? b.top <= from.top : b.bottom >= from.bottom)) return;
      // How far the row starts beyond this control: its near edge.
      const edge = dir === 'down' ? b.top - from.bottom : from.top - b.bottom;
      cand.push({ i, along, across: gap(from.left, from.right, b.left, b.right), edge });
    } else {
      const along = dir === 'right' ? cx(b) - cx(from) : cx(from) - cx(b);
      if (along <= MENU_NAV.minStep || (dir === 'right' ? b.left <= from.left : b.right >= from.right)) return;
      cand.push({ i, along, across: gap(from.top, from.bottom, b.top, b.bottom), edge: 0 });
    }
  });
  if (!cand.length) return -1;
  let pool = cand;
  if (vertical) {
    const nearest = Math.min(...cand.map((c) => c.edge));
    pool = cand.filter((c) => c.edge <= nearest + MENU_NAV.rowBand);
  } else if (cand.some((c) => c.across === 0)) {
    // Left and right stay on the row when the row has a control that way ("Try the voice" beside the toggle, not the
    // voice picker below it).
    pool = cand.filter((c) => c.across === 0);
  }
  let best = pool[0]!;
  for (const c of pool) if (c.along + c.across * MENU_NAV.acrossWeight < best.along + best.across * MENU_NAV.acrossWeight) best = c;
  return best.i;
}

function visible(el: HTMLElement): boolean {
  return el.getClientRects().length > 0 && !el.closest('[hidden]');
}

function keyOf(el: Element): string {
  for (const a of KEY_ATTRS) {
    const v = el.getAttribute(a);
    if (v) return `${a}=${v}`;
  }
  return `text=${el.textContent ?? ''}`;
}

export class MenuNav {
  /** The last input came from keys or a pad (not the mouse). */
  private keyboard = false;
  private lastKey = '';
  private padHeld: NavDir | 'a' | 'b' | null = null;
  private padRepeatAt = 0;
  private padActive = false;

  /** `root` is #screen. Navigation runs only while `active()` says a menu is up (not in play or photo mode). */
  constructor(
    private readonly root: HTMLElement,
    private readonly active: () => boolean,
  ) {
    window.addEventListener('keydown', (e) => this.onKey(e));
    const mouse = () => (this.keyboard = false);
    window.addEventListener('pointerdown', mouse, true);
    window.addEventListener('pointermove', (e) => (e.movementX || e.movementY) && mouse(), true);
    root.addEventListener('focusin', (e) => {
      if (e.target instanceof Element) this.lastKey = keyOf(e.target);
    });
    new MutationObserver(() => this.afterRedraw()).observe(root, { childList: true, subtree: true });
    const poll = () => {
      this.pollPad(performance.now());
      requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
  }

  /** Every control a player can reach on the current screen, in page order. */
  controls(): HTMLElement[] {
    return [...this.root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible);
  }

  /** Press the screen's Back button (Esc / B). Returns false if the screen has none. */
  back(): boolean {
    const vis = (sel: string) => [...this.root.querySelectorAll<HTMLButtonElement>(sel)].filter((b) => visible(b) && !b.disabled);
    // A panel opened in place (an ancestor's journey) closes before the screen goes back.
    const btn = vis('[data-close]').at(-1) ?? vis('[data-back]').at(-1) ?? vis('button[id$="-back"]').at(-1) ?? vis('button').filter((b) => b.textContent?.trim() === 'Back').at(-1);
    if (!btn) return false;
    btn.click();
    return true;
  }

  /** Move focus one step in a direction (focusing the screen's first choice if nothing is focused yet). */
  move(dir: NavDir): void {
    this.keyboard = true;
    const all = this.controls();
    const cur = document.activeElement as HTMLElement | null;
    const i = cur ? all.indexOf(cur) : -1;
    // Focus on something in the screen that is not a control (a long page's heading, a panel just opened): move from it.
    const inside = !!cur && cur !== this.root && this.root.contains(cur);
    if (i < 0 && !inside) return this.focusDefault();
    // Left and right keep to a row of tabs, wrapping round at its ends, and never drop into the panel or climb into the
    // tabs from it (keyboard-and-voice playtest 5: Right from the last Settings tab went down into the panel, and a
    // further press landed on High contrast's On, which was then pressed by mistake).
    if (dir === 'left' || dir === 'right') {
      const list = cur!.getAttribute('role') === 'tab' ? cur!.closest('[role="tablist"]') : null;
      if (list) {
        const tabs = all.filter((el) => el.getAttribute('role') === 'tab' && list.contains(el));
        const j = tabs.indexOf(cur!);
        const to = tabs[(j + (dir === 'right' ? 1 : -1) + tabs.length) % tabs.length];
        to?.focus();
        return;
      }
    }
    const sideways = dir === 'left' || dir === 'right';
    const pool = sideways ? all.filter((el, j) => j === i || el.getAttribute('role') !== 'tab') : all;
    const at = pool.indexOf(cur!);
    const others = at < 0 ? pool : pool.filter((_, j) => j !== at);
    const k = nearestInDirection(cur!.getBoundingClientRect(), others.map((o) => o.getBoundingClientRect()), dir);
    const next = k >= 0 ? others[k] : at >= 0 ? pool[at + (dir === 'down' || dir === 'right' ? 1 : -1)] : undefined;
    // A long page (How to play, Lineages): Up and Down read through it a screenful at a time rather than jumping
    // past text to a control far off screen.
    if ((dir === 'up' || dir === 'down') && this.scrollInstead(cur!, next ?? null, dir)) return;
    // Up from a panel into its row of tabs lands on the open tab (the playtest's Up from "Sound on" went to Gameplay).
    const tabList = !sideways && next?.getAttribute('role') === 'tab' && !cur!.closest('[role="tablist"]') ? next.closest('[role="tablist"]') : null;
    const open = tabList ? all.find((el) => el.getAttribute('role') === 'tab' && tabList.contains(el) && el.getAttribute('aria-selected') === 'true') : undefined;
    (open ?? next)?.focus();
  }

  /** The element that scrolls the page `el` is on: a panel with its own scroll (How to play), else #screen. */
  private scroller(el: Element): HTMLElement {
    for (let e: Element | null = el; e && e !== this.root; e = e.parentElement) {
      if (!(e instanceof HTMLElement) || e.scrollHeight <= e.clientHeight + 1) continue;
      const oy = getComputedStyle(e).overflowY;
      if (oy === 'auto' || oy === 'scroll') return e;
    }
    return this.root;
  }

  /** Scrolls the page a step toward `next` if it lies well beyond the visible part; true if it did. */
  private scrollInstead(from: Element, next: HTMLElement | null, dir: NavDir): boolean {
    const box = this.scroller(from);
    const view = box.getBoundingClientRect();
    const can = dir === 'down' ? box.scrollTop + box.clientHeight < box.scrollHeight - 1 : box.scrollTop > 0;
    if (!can) return false;
    const step = box.clientHeight * MENU_NAV.scrollShare;
    if (next) {
      const r = next.getBoundingClientRect();
      const beyond = dir === 'down' ? r.bottom - view.bottom : view.top - r.top;
      if (beyond < step) return false;
    }
    box.scrollBy({ top: dir === 'down' ? step : -step });
    return true;
  }

  private focusDefault(): void {
    const all = this.controls();
    const pick = all.find((e) => e.hasAttribute('autofocus')) ?? all.find((e) => e.getAttribute('aria-selected') === 'true') ?? all.find((e) => e.classList.contains('primary')) ?? all[0];
    // A page to read from its top (How to play and Lineages mark their heading `data-focus-start`), or one whose first
    // choice lies below the fold: start at its heading, at the top (keyboard-and-voice playtest).
    const view = this.root.getBoundingClientRect();
    const start = this.root.querySelector<HTMLElement>('[data-focus-start]');
    if (start || (pick && pick.getBoundingClientRect().top > view.bottom - MENU_NAV.foldMargin)) {
      const head = start ?? this.root.querySelector<HTMLElement>('h1, h2');
      if (head) {
        if (!head.hasAttribute('tabindex')) head.setAttribute('tabindex', '-1');
        head.focus({ preventScroll: true });
        this.root.scrollTop = 0;
        this.scroller(head).scrollTop = 0;
        return;
      }
    }
    pick?.focus();
  }

  private onKey(e: KeyboardEvent): void {
    if (!this.active()) return;
    const dirs: Record<string, NavDir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    const dir = dirs[e.key];
    if (!dir) {
      if (e.key === 'Enter' || e.key === 'Tab') this.keyboard = true;
      return;
    }
    const t = e.target as HTMLElement | null;
    const type = t instanceof HTMLInputElement ? t.type : '';
    // Sliders, text fields and drop-downs (the voice picker) keep left and right for themselves;
    // up and down still move between rows. Enter or Space opens a drop-down's list.
    const keepsSides = type === 'range' || type === 'text' || t instanceof HTMLSelectElement;
    if (keepsSides && (dir === 'left' || dir === 'right')) return;
    e.preventDefault();
    this.move(dir);
  }

  /** A screen was drawn or redrawn: keep (or give) keyboard focus. */
  private afterRedraw(): void {
    if (!this.keyboard || !this.active()) return;
    const cur = document.activeElement;
    if (cur && cur !== document.body && this.root.contains(cur)) return;
    const same = this.controls().find((el) => keyOf(el) === this.lastKey);
    if (same) same.focus();
    else this.focusDefault();
  }

  private pollPad(now: number): void {
    const p = this.active() && !document.body.classList.contains('photo-mode') ? pollPad() : null;
    if (!p) {
      this.padActive = false;
      return;
    }
    const b = (i: number) => !!p.snap.buttons[i]?.pressed;
    const [x = 0, y = 0] = p.snap.axes;
    const s = MENU_NAV.stick;
    const held: NavDir | 'a' | 'b' | null =
      b(PAD.up) || y < -s ? 'up' : b(PAD.down) || y > s ? 'down' : b(PAD.left) || x < -s ? 'left' : b(PAD.right) || x > s ? 'right' : b(PAD.a) ? 'a' : b(PAD.b) ? 'b' : null;
    // A button still held from play when a menu opens (a burst as the fish died) is not a menu press.
    if (!this.padActive) {
      this.padActive = true;
      this.padHeld = held;
      return;
    }
    const fresh = held !== this.padHeld;
    const repeat = !fresh && held && held !== 'a' && held !== 'b' && now >= this.padRepeatAt;
    this.padHeld = held;
    if (!held || (!fresh && !repeat)) return;
    this.padRepeatAt = now + (fresh ? MENU_NAV.repeatDelay : MENU_NAV.repeatEvery);
    this.keyboard = true;
    if (held === 'a') {
      const cur = document.activeElement as HTMLElement | null;
      if (cur && this.root.contains(cur) && cur !== this.root) cur.click();
      else this.focusDefault();
    } else if (held === 'b') this.onBack();
    else this.move(held);
  }

  /** Called for the pad's B button; App sets it to the same handler as Esc. */
  onBack: () => void = () => void this.back();
}
