/**
 * One caption at a time, from a priority queue: warnings first, then lines
 * that tell the player what to do, then science. A line that would wait too
 * long goes to the journal instead of the screen (stale warnings are simply
 * dropped). Pure: time comes in as milliseconds of play, nothing touches the
 * DOM, so it is unit tested (tests/unit/captionQueue.test.ts).
 */
import { CAPTION_QUEUE, LEADS, SUPERSEDES, type CaptionQueueConfig, type CaptionTier } from './captionConfig';

export interface CaptionItem {
  /** The caption ID the sim sent (the full line). */
  id: string;
  vars: Record<string, string | number>;
  tier: CaptionTier;
  /** The text shown on screen (the short line, if the full one has one). */
  text: string;
  /** Play time it was queued, in ms. */
  at: number;
  /** Sorts as this tier's rank instead of its own: a line that must go before a newer warning (LEADS). */
  rank?: number;
  /** Already cut once by a warning and put back: a second cut sends it to the journal (AI first-timer round 2: "Other
   *  sockeye… coming home too" was shown three times in 30 s between bear warnings). */
  requeued?: boolean;
  /** When a warning cut it and it was put back (requeued): it may wait only `requeueKeepMs` from then. */
  cutAt?: number;
}

/** Lines held off the screen while something they contradict is under way (CaptionQueue.hold). */
export type HeldIds = ReadonlySet<string>;

export interface ShownCaption extends CaptionItem {
  shownAt: number;
  /** How long it would stay with nothing waiting. */
  durationMs: number;
}

export type QueueEvent =
  | { type: 'show'; item: ShownCaption }
  | { type: 'hide'; item: ShownCaption; cut: boolean }
  | { type: 'journal'; item: CaptionItem; reason: 'waited' | 'crowded' }
  | { type: 'drop'; item: CaptionItem };

const RANK: Record<CaptionTier, number> = { warning: 0, guide: 1, science: 2 };

/** How long a line stays on screen, by its length, in ms. */
export function captionShowMs(text: string, cfg: CaptionQueueConfig = CAPTION_QUEUE): number {
  return Math.min(cfg.maxMs, cfg.baseMs + text.length * cfg.perCharMs);
}

const sameLine = (a: Pick<CaptionItem, 'id' | 'vars'>, b: Pick<CaptionItem, 'id' | 'vars'>) => a.id === b.id && JSON.stringify(a.vars) === JSON.stringify(b.vars);

export class CaptionQueue {
  current: ShownCaption | null = null;
  waiting: CaptionItem[] = [];
  /** No new caption shows before this time (the gap after one fades). */
  private nextAt = 0;
  private events: QueueEvent[] = [];
  /** Lines held back now (hold): they wait, not ageing, and one on screen gives way. */
  private held: HeldIds = new Set();

  constructor(readonly cfg: CaptionQueueConfig = CAPTION_QUEUE) {}

  /**
   * Lines that `id` makes untrue go: dropped while waiting, cut on screen. Called for every line queued, and for a
   * line the Field guide's step already says (it never shows, but what it says has still happened; bug hunt 7:
   * "you will spawn with the winner" showed after the eggs were laid, because "Cover the eggs" was the guide's).
   */
  supersede(id: string, now: number, supersedes: Readonly<Record<string, readonly string[]>> = SUPERSEDES): void {
    const gone = supersedes[id];
    if (!gone?.length) return;
    this.waiting = this.waiting.filter((w) => !gone.includes(w.id));
    if (this.current && gone.includes(this.current.id)) {
      this.hide(this.current, true);
      this.nextAt = now;
    }
  }

  /**
   * A line whose moment has passed (the drift that "working you loose" warned of has eased): dropped while waiting,
   * and cut on screen once it has been up `minShownMs` (so it never just blinks). Returns true if it went.
   */
  withdraw(id: string, now: number, minShownMs: number = this.cfg.minShowMs): boolean {
    const before = this.waiting.length;
    this.waiting = this.waiting.filter((w) => w.id !== id);
    let gone = this.waiting.length !== before;
    if (this.current && this.current.id === id && now - this.current.shownAt >= minShownMs) {
      this.hide(this.current, true);
      this.nextAt = now;
      gone = true;
    }
    return gone;
  }

  /** Queue a line. A warning cuts short a lower line on screen. What happened comes out of the next tick. */
  push(item: CaptionItem, now: number, supersedes: Readonly<Record<string, readonly string[]>> = SUPERSEDES, leads: Readonly<Record<string, readonly string[]>> = LEADS): void {
    if ((this.current && sameLine(this.current, item)) || this.waiting.some((w) => sameLine(w, item))) return;
    this.supersede(item.id, now, supersedes);
    const cur = this.current;
    const lead = leads[item.id] ?? [];
    // Lines that must come first (LEADS): one waiting goes up ahead of this line, one on screen is not cut by it. The
    // line then waits for them, so it is not dropped as stale while it does.
    let ahead = 0;
    for (const w of this.waiting) {
      if (!lead.includes(w.id)) continue;
      w.rank = Math.min(w.rank ?? RANK[w.tier], RANK[item.tier]);
      ahead++;
    }
    if (cur && lead.includes(cur.id)) {
      cur.durationMs = Math.min(cur.durationMs, Math.max(this.cfg.minShowMs, now - cur.shownAt));
      item = { ...item, at: Math.max(item.at, cur.shownAt + this.cfg.minShowMs + this.cfg.gapMs) };
    }
    if (ahead) item = { ...item, at: item.at + ahead * (this.cfg.minShowMs + this.cfg.gapMs) };
    // And the other way round: a line that must come before one already waiting (both came in the same moment, the
    // later-said one first) goes up ahead of it.
    for (const w of this.waiting) {
      if (!(leads[w.id] ?? []).includes(item.id)) continue;
      item = { ...item, rank: Math.min(item.rank ?? RANK[item.tier], w.rank ?? RANK[w.tier]), at: Math.min(item.at, w.at - 1) };
    }
    if (cur && lead.includes(cur.id)) {
      // kept on screen (above), shortened to its least
    } else if (cur && item.tier === 'warning' && cur.tier !== 'warning') {
      // Cut the line on screen; it comes back first if it had barely been seen.
      this.hide(cur, true);
      if (now - cur.shownAt < this.cfg.requeueUnderMs && !cur.requeued) this.waiting.unshift({ id: cur.id, vars: cur.vars, tier: cur.tier, text: cur.text, at: now, requeued: true, cutAt: now });
      this.nextAt = now; // a warning goes straight up
    }
    this.waiting.push(item);
    this.order();
    while (this.waiting.length > this.cfg.maxWaiting) {
      const out = this.waiting.pop() as CaptionItem; // lowest tier, newest of it last
      this.out(out, 'crowded');
    }
  }

  /**
   * Hold these lines back while something they contradict is under way (AI first-timer round 8: "Ready for the sea:
   * swim on out" came up while gulls were over the fish and the guide said dive): one waiting stays in its place
   * without ageing, one on screen is cut and put back, and each shows once it is no longer held.
   */
  hold(ids: HeldIds, now: number): void {
    this.held = ids;
    for (const w of this.waiting) if (ids.has(w.id)) w.at = Math.max(w.at, now - 1);
    const cur = this.current;
    if (cur && ids.has(cur.id)) {
      this.hide(cur, true);
      this.waiting.unshift({ id: cur.id, vars: cur.vars, tier: cur.tier, text: cur.text, at: now, requeued: cur.requeued });
      this.order();
      this.nextAt = now;
    }
  }

  /** Advance to `now` (ms of play). Returns what changed since the last tick. */
  tick(now: number): QueueEvent[] {
    // Lines that waited too long leave the queue; a line put back after a warning cut it is out of date sooner (AI
    // first-timer round 8: "Free. The hook tore loose…" came back 7 s later, after a bear's warning and its "go now").
    this.waiting = this.waiting.filter((w) => {
      const limit = w.requeued && w.cutAt !== undefined ? Math.min(this.cfg.maxWaitMs[w.tier], this.cfg.requeueKeepMs) : this.cfg.maxWaitMs[w.tier];
      if (now - w.at <= limit) return true;
      this.out(w, 'waited');
      return false;
    });
    const cur = this.current;
    if (cur && now >= cur.shownAt + this.stayMs(cur)) {
      this.hide(cur, false);
      this.nextAt = now + this.cfg.gapMs;
    }
    const nextUp = this.waiting.findIndex((w) => !this.held.has(w.id));
    if (!this.current && nextUp >= 0 && now >= this.nextAt) {
      const next = this.waiting.splice(nextUp, 1)[0] as CaptionItem;
      const shown: ShownCaption = { ...next, shownAt: now, durationMs: captionShowMs(next.text, this.cfg) };
      this.current = shown;
      this.events.push({ type: 'show', item: shown });
    }
    const out = this.events;
    this.events = [];
    return out;
  }

  /** Keep the line on screen longer (the player asked for "more"). */
  extend(ms: number): void {
    if (this.current) this.current.durationMs += ms;
  }

  /** Clear everything (a new stage or a menu). Nothing goes to the journal. */
  clear(): void {
    this.held = new Set();
    this.current = null;
    this.waiting = [];
    this.events = [];
    this.nextAt = 0;
  }

  /** How long the line on screen stays, given what is waiting behind it. */
  stayMs(c: ShownCaption): number {
    if (!this.waiting.length) return c.durationMs;
    const floor = c.tier === 'warning' ? this.cfg.warningMinMs : this.cfg.minShowMs;
    return Math.min(c.durationMs, Math.max(floor, c.durationMs * this.cfg.busyShare));
  }

  private hide(c: ShownCaption, cut: boolean): void {
    this.current = null;
    this.events.push({ type: 'hide', item: c, cut });
  }

  private out(item: CaptionItem, reason: 'waited' | 'crowded'): void {
    this.events.push(item.tier === 'warning' ? { type: 'drop', item } : { type: 'journal', item, reason });
  }

  /** Highest tier first; within a tier, oldest first. */
  private order(): void {
    this.waiting.sort((a, b) => (a.rank ?? RANK[a.tier]) - (b.rank ?? RANK[b.tier]) || a.at - b.at);
  }
}
