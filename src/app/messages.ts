/**
 * Every message the game puts on screen during play goes out through here:
 * science captions (and their narration), the edge flash, field journal
 * entries and the Field guide's step prompts.
 *
 * Text diet: one caption at a time from a priority queue (src/app/captionQueue.ts:
 * warnings, then lines that say what to do, then science). A line the Field
 * guide already says stays off screen; a line that would wait too long goes to
 * the journal's "This life" page instead. Long lines show a short version
 * with "more". A recorded line plays only for the caption actually shown.
 * New journal entries are batched into one small chip.
 *
 * Read captions aloud (src/ui/speech.ts): the caption shown is also spoken by
 * the browser's speech when the player turned it on, unless a recording plays
 * for it. While speech is on the caption box is not an aria-live region, so a
 * screen reader and the speech don't read the same line over each other.
 */
import type { JournalEntry } from '../ui/journal';
import { $, h } from '../ui/dom';
import { narrate } from '../ui/narration';
import { speech } from '../ui/speech';
import { caption, docId, narrationText } from '../ui/text';
import { Guide, type GuidePrompt } from '../ui/tutorial';
import { SPEECH } from '../ui/speechConfig';
import { k } from '../input/bindings';
import type { SimEvent, StageId } from '../sim/types';
import type { World } from '../sim/world';
import { captionTier, LEADS, QUIET_AFTER, REDUNDANT, SHORT_CAPTIONS } from './captionConfig';
import { CaptionQueue, captionShowMs, type CaptionItem, type QueueEvent, type ShownCaption } from './captionQueue';
import { DirectionVoice, whereId, type DirCue } from './directionVoice';
import { GuideVoice, type CoveredLine } from './guideVoice';

/** How long a caption stays before fading, by its length, in ms. */
export { captionShowMs as captionDuration } from './captionQueue';

export type FlashKind = 'on' | 'opening' | 'hit';

/** How long each edge flash lasts, in ms. */
export function flashDuration(kind: FlashKind): number {
  return kind === 'opening' ? 900 : kind === 'hit' ? 280 : 650;
}

/** The ID shown on screen for a caption: its short version if it has one (and the short text exists). */
export function screenId(id: string): string {
  // Documentary view's line (text.ts docId) is short already: shown whole, with no "more".
  if (docId(id) !== id) return id;
  const short = SHORT_CAPTIONS[id];
  return short && caption(short) ? short : id;
}

/** One caption line of this life, for the journal's "This life" page. */
export interface LifeLine {
  id: string;
  stage: StageId | null;
  /** The full line. */
  text: string;
  /** shown: on screen; guide: the Field guide said it; missed: it waited too long. */
  how: 'shown' | 'guide' | 'missed';
}

/** At most this many lines are kept for the "This life" page. */
const LOG_MAX = 120;
/** The journal chip stays this long after the last new entry (ms). */
const CHIP_MS = 6500;
const MOUSE_NOTE_KEY = 'homewater.mouseLockSeen';

export class Messages {
  /** The Field guide's step-by-step prompts (src/ui/tutorial.ts). */
  readonly guide = new Guide();
  readonly queue = new CaptionQueue();
  /** Caption lines of the current life, oldest first. */
  log: LifeLine[] = [];
  /** Journal entries unlocked since the journal was last opened (the chip counts them). */
  readonly fresh = new Set<string>();
  /** True while the guide is showing in this life (App sets it). */
  guided: () => boolean = () => false;
  /** Read captions aloud in a guided life: the steps, and the covered captions they did not say (guideVoice.ts). */
  readonly guideVoice = new GuideVoice();
  /** Read captions aloud: directions the screen shows by place (directionVoice.ts). */
  readonly directionVoice = new DirectionVoice();

  constructor() {
    this.guide.onShow = (key, p) => this.stepShown(key, p);
  }
  private stage: StageId | null = null;
  /** Milliseconds of play: the caption clock stops while paused or in menus. */
  private clock = 0;
  private flashTimer = 0;
  private chipTimer = 0;
  private chipCount = 0;
  private wasPlaying = false;
  /** When each line was last said (caption clock), shown or not: for QUIET_AFTER. */
  private saidAt = new Map<string, number>();

  /**
   * Queue a caption by its stable ID. Returns the text that would be shown
   * (the short version if there is one), or null if the ID has no text.
   */
  caption(id: string, vars: Record<string, string | number> = {}): string | null {
    const full = caption(id, vars);
    if (!full) return null;
    const tier = captionTier(id);
    // Kept off the screen for a while after certain lines (QUIET_AFTER): to the "This life" page instead.
    const quiet = QUIET_AFTER[id];
    const now = this.clock;
    this.saidAt.set(id, now);
    if (quiet?.after.some((a) => now - (this.saidAt.get(a) ?? -Infinity) < quiet.ms)) {
      this.addLog(id, full, 'missed');
      return null;
    }
    if (this.guided() && this.guide.covers(id, tier === 'warning')) {
      this.addLog(id, full, 'guide');
      // Not shown, but it still happened: lines it makes untrue go (bug hunt 7).
      this.queue.supersede(id, this.clock);
      this.apply(this.queue.tick(this.clock));
      // Read aloud, it is still heard: through the step, or on its own if the step on screen was read earlier.
      if (speech.on) this.guideVoice.covered({ id, vars, tier, at: this.clock }, this.guide.coversNow(id));
      return null;
    }
    // Saying again what an earlier line of this life said (REDUNDANT): to the "This life" page instead.
    const same = REDUNDANT[id];
    if (same?.some((r) => this.queue.current?.id === r || this.queue.waiting.some((w) => w.id === r) || this.log.some((l) => l.id === r && l.how === 'shown'))) {
      this.addLog(id, full, 'missed');
      return null;
    }
    const text = caption(screenId(id), vars) ?? full;
    this.queue.push({ id, vars, tier, text, at: this.clock }, this.clock);
    this.apply(this.queue.tick(this.clock));
    return text;
  }

  /** Lines held back this frame (captionConfig.ts heldNow; CaptionQueue.hold). */
  hold(ids: ReadonlySet<string>): void {
    this.queue.hold(ids, this.clock);
    this.apply(this.queue.tick(this.clock));
  }

  /** A line whose moment has passed leaves the screen and the queue (CaptionQueue.withdraw). */
  withdraw(id: string, minShownMs?: number): void {
    if (this.queue.withdraw(id, this.clock, minShownMs)) this.apply(this.queue.tick(this.clock));
  }

  /** The stage the captions belong to (for the log), from App's world. */
  setStage(stage: StageId | null): void {
    // A stage that has ended takes its lines with it (bug hunt 8: a world moved on without its stage card, as the
    // review-shot scripts do, showed "An egg in the gravel…" in the lake). The card clears them in play; this is the
    // guard for any other way in. Lines still waiting go to the journal as the card's clear sends them.
    if (stage !== this.stage && this.stage !== null && stage !== null) this.clearCaptions();
    this.stage = stage;
  }

  /** Call every frame. The caption clock runs only while `playing`. */
  frame(dtMs: number, playing: boolean): void {
    if (playing) this.clock += dtMs;
    // Pause, the journal, a card or a death: caption speech stops and does not replay on resume.
    if (this.wasPlaying && !playing) speech.stopCaptions();
    speech.frame();
    this.wasPlaying = playing;
    if (playing && speech.on) for (const line of this.guideVoice.due(this.clock)) this.voiceCovered(line);
    // Captions wait (hidden) under the pause menu and the journal, and carry on when play resumes.
    const box = document.getElementById('hud-captions');
    if (box && box.hidden === playing) box.hidden = !playing;
    const live = speech.on ? 'off' : 'polite';
    if (box && box.getAttribute('aria-live') !== live) box.setAttribute('aria-live', live);
    this.apply(this.queue.tick(this.clock));
  }

  /** Narration only, for lines shown on a screen rather than as a caption (death screen, end sequence). */
  narrate(id: string, vars: Record<string, string | number> = {}): void {
    narrate(id, vars);
    speech.screen(id, null, vars);
  }

  /** Read a screen's own line aloud (the stage card's place and season), if the player turned speech on. */
  speakLine(key: string, text: string): void {
    speech.screen(key, text);
  }

  /** True when this caption was read aloud to its end this life (a stage card then does not read it again). */
  heardAloud(id: string, vars: Record<string, string | number> = {}): boolean {
    return speech.heard(id, vars);
  }

  /** Stop all speech at once: the tab was hidden (frames, which would stop caption speech, don't run there), or the stage card was left for play. */
  stopSpeech(): void {
    speech.stop();
  }

  /** Take every caption off screen (a stage card or a menu). Lines still waiting go to the journal. */
  clearCaptions(): void {
    for (const w of this.queue.waiting) this.toJournal(w);
    this.queue.clear();
    // Covered lines waiting to be read go too: they belong to the stage that ended (bug hunt 8).
    this.guideVoice.pending = [];
    speech.stopCaptions();
    const box = document.getElementById('hud-captions');
    box?.replaceChildren();
  }

  /** A sibling carries on: its stage card and death screen are read aloud again (review 4). */
  newFish(): void {
    speech.newFish();
  }

  /** A new life: the "This life" page starts empty. */
  newLife(): void {
    this.clearCaptions();
    this.log = [];
    speech.newLife();
    this.guideVoice.reset();
    this.directionVoice.reset();
  }

  /** Read a further line of the screen on show after its first (a death screen's sibling or brood line). */
  speakAfter(key: string, text: string | null, vars: Record<string, string | number> = {}): void {
    speech.screenAfter(key, text, vars);
  }

  /**
   * Spoken directions (read aloud only): this frame's cues from the HUD (screens/play.ts). Each is said when it
   * starts, when its side changes and again while it holds (directionVoice.ts).
   */
  directions(cues: readonly DirCue[]): void {
    if (!speech.on) return;
    for (const d of this.directionVoice.update(cues, this.clock)) {
      const where = d.where ? (narrationText(whereId(d.where)) ?? '') : '';
      const text = narrationText(d.id, { what: d.what ?? '', where });
      if (!text) continue;
      speech.say(`dir.${d.key}`, text, 'guide', { rank: d.rank, cutAfterMs: d.cutAfterMs, leadInMs: d.leadInMs, now: d.now, skipIfSaying: d.skipIfSaying, stillShown: () => this.directionVoice.holds(d.key, d.where, this.clock, d.id) });
    }
  }

  /** A Field guide step appeared: read it aloud (urgent ones cut in), unless a caption just said what it says. */
  private stepShown(key: string, p: GuidePrompt): void {
    // Not sayable when it shows (its moment passed, e.g. the estuary's ring already full): not taken as read either, so
    // the captions it covers are still read on their own (review 15: guideVoice took them as carried by it).
    if (!speech.on || !this.guide.sayable(key) || !this.guideVoice.step(key, p.covers, this.clock)) return;
    const waitFor = p.covers.flatMap((id) => LEADS[id] ?? []);
    // Rank 0.9: ahead of a guide-tier caption waiting beside it (which would otherwise take its place in the wait).
    speech.say(`guide.${key}`, p.said, p.urgent ? 'warning' : 'guide', { rank: p.urgent ? 0 : SPEECH.guide.stepRank, stillShown: () => this.guide.sayable(key), waitFor });
  }

  /** A caption the guide covers, read aloud on its own (it is not shown: the step on screen says it). */
  private voiceCovered(line: CoveredLine): void {
    const shownId = screenId(line.id);
    const until = line.at + captionShowMs(caption(shownId, line.vars) ?? '') + (line.tier === 'warning' ? SPEECH.warningHoldMs : 0);
    if (speech.caption(shownId, line.vars, line.tier, () => this.clock < until, { waitFor: LEADS[line.id] })) this.guideVoice.voicedCaption(line.id, this.clock);
  }

  /** A short flash at the screen's edges: a warning, a jack's opening, or a hit. */
  flash(kind: FlashKind): void {
    const el = $('flash');
    // The kind picks the shadow and stays while the flash fades out; `lit` fades it in and its removal fades it out
    // (styles.css: only opacity changes, so the blurred shadow is painted once, not every frame of the fade).
    el.dataset.kind = kind;
    el.classList.add('lit');
    window.clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => el.classList.remove('lit'), flashDuration(kind));
  }

  /** New journal entries: one small chip, "3 new journal entries", J to open. */
  toast(entries: readonly JournalEntry[]): void {
    if (!entries.length || typeof document === 'undefined') return;
    for (const e of entries) this.fresh.add(e.id);
    this.chipCount += entries.length;
    const root = document.getElementById('app');
    if (!root) return;
    let chip = document.getElementById('journal-chip');
    if (!chip) {
      chip = h('div', { id: 'journal-chip', 'aria-live': 'polite' });
      root.append(chip);
    }
    const n = this.chipCount;
    chip.replaceChildren(h('b', {}, n === 1 ? `New journal entry: ${entries[0]?.title ?? ''}` : `${n} new journal entries`), h('span', { class: 'chip-key' }, k('journal')));
    chip.className = 'show';
    window.clearTimeout(this.chipTimer);
    this.chipTimer = window.setTimeout(() => this.hideChip(), CHIP_MS);
  }

  /** The journal was opened: the chip goes and its count starts again. */
  journalOpened(): void {
    this.hideChip();
  }

  /** After the journal has shown the new entries. */
  journalSeen(): void {
    this.fresh.clear();
  }

  private hideChip(): void {
    this.chipCount = 0;
    window.clearTimeout(this.chipTimer);
    const chip = document.getElementById('journal-chip');
    if (chip) chip.className = '';
  }

  /** The first time the mouse takes over steering, say what happened and how to get the pointer back. Once per browser. */
  pointerLocked(): void {
    try {
      if (localStorage.getItem(MOUSE_NOTE_KEY)) return;
      localStorage.setItem(MOUSE_NOTE_KEY, '1');
    } catch {
      // Without storage the note shows once per page load.
      if (this.mouseNoteShown) return;
    }
    this.mouseNoteShown = true;
    this.caption('help.mouseLock');
  }
  private mouseNoteShown = false;

  guideEvents(w: World, events: readonly SimEvent[]): void {
    this.guide.events(w, events);
  }

  /** Call every frame; `active` is false outside a guided life or when not playing. */
  guideFrame(w: World, dt: number, active: boolean, onSkip: () => void): void {
    this.guide.frame(w, dt, active, onSkip);
  }

  // ---------- On screen ----------

  private apply(events: QueueEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'show') this.show(ev.item);
      else if (ev.type === 'hide') this.hide(ev.item);
      else if (ev.type === 'journal') this.toJournal(ev.item);
      else this.addLog(ev.item.id, caption(ev.item.id, ev.item.vars) ?? ev.item.text, 'missed');
    }
  }

  private show(c: ShownCaption): void {
    const shownId = screenId(c.id);
    narrate(shownId, c.vars);
    // A warning that waited for a line it must not cut (LEADS) is still read once that line ends.
    // Any other line that had to wait for the one speaking is still read a while after it left the screen
    // (keyboard-and-voice playtest 5: "This fry grew slowly this year…" showed while spring's step was read, and went
    // unheard). Lines wait one of each rank, so this can't pile up.
    const shownUntil = () => this.queue.current === c || this.clock - c.shownAt < (c.tier === 'warning' ? SPEECH.warningHoldMs : SPEECH.heldGraceMs);
    if (speech.caption(shownId, c.vars, c.tier, shownUntil, { waitFor: LEADS[c.id] })) this.guideVoice.voicedCaption(c.id, this.clock);
    const full = caption(c.id, c.vars) ?? c.text;
    this.addLog(c.id, full, 'shown');
    const box = document.getElementById('hud-captions');
    if (!box) return;
    const text = h('span', { class: 'caption-text' }, c.text);
    const el = h('div', { class: `caption ${c.tier}${c.tier === 'warning' ? ' warn' : ''}`, 'data-caption-id': c.id, 'data-shown-id': shownId }, text);
    if (shownId !== c.id) {
      const more = h('button', { class: 'caption-more', type: 'button', title: 'Show the whole line' }, 'more');
      more.addEventListener('click', () => {
        text.textContent = full;
        more.remove();
        el.classList.add('expanded');
        this.queue.extend(Math.max(0, (full.length - c.text.length) * this.queue.cfg.perCharMs) + 2000);
        speech.more(c.id, c.vars, () => this.queue.current === c);
      });
      el.append(more);
    }
    box.replaceChildren(el);
  }

  private hide(c: ShownCaption): void {
    const box = document.getElementById('hud-captions');
    const el = box?.querySelector<HTMLElement>(`.caption[data-caption-id="${CSS.escape(c.id)}"]`);
    if (!el) return;
    el.classList.add('fade');
    window.setTimeout(() => el.remove(), this.queue.cfg.fadeMs);
  }

  private toJournal(item: CaptionItem): void {
    this.addLog(item.id, caption(item.id, item.vars) ?? item.text, 'missed');
  }

  private addLog(id: string, text: string, how: LifeLine['how']): void {
    const last = this.log.at(-1);
    if (last && last.id === id && last.text === text) {
      if (how === 'shown') last.how = 'shown';
      return;
    }
    this.log.push({ id, stage: this.stage, text, how });
    if (this.log.length > LOG_MAX) this.log.splice(0, this.log.length - LOG_MAX);
  }
}
