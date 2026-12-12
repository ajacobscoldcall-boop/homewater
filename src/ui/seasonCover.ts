/**
 * "Let the season pass" works out the rest of the season in one step (src/sim/stages/spawn/seasonPass.ts): about
 * 90 s of the grounds, 5,000-6,000 sim steps. In the built game that frame took 0.1 s on a desktop and, under 4×
 * CPU throttling (a slow phone), 0.4 s in a typical run and 1.3-1.5 s in a big one, with the view frozen and no word
 * (bug hunt 8; review 8, open item 9). The press now shows the post-spawn sequence's first card ("The season
 * passes…") over the view for one painted frame before the pass runs, so the wait reads as the weeks going by; the
 * sequence itself then takes over and the cover fades out under it.
 */
import { h } from './dom';
import { caption } from './text';
import './endSequence.css';

const ID = 'season-cover';

/** Show the cover now (its card in at once: no fade-in that a frozen frame could not run). */
export function showSeasonCover(host: HTMLElement): void {
  if (document.getElementById(ID)) return;
  const card = h('div', { class: 'end-card in' }, h('p', { class: 'fade-line', 'data-caption-id': 'spawn.seasonPassed' }, caption('spawn.seasonPassed') ?? ''));
  host.append(h('div', { id: ID, class: 'season-cover', 'aria-hidden': 'true' }, card));
}

/** Take the cover away: at once (the pass did not happen), or fading over `fadeMs` (the sequence is up). */
export function endSeasonCover(fadeMs = 0): void {
  const el = document.getElementById(ID);
  if (!el) return;
  if (fadeMs <= 0) return void el.remove();
  el.style.transition = `opacity ${fadeMs}ms ease`;
  el.style.opacity = '0';
  window.setTimeout(() => el.remove(), fadeMs);
}

export const seasonCoverShown = (): boolean => !!document.getElementById(ID);

/**
 * Whether the cover goes this frame (App.frame): once it has been painted, and only when the press no longer waits for
 * a sim step. A frame with no step in it (a 120-144 Hz display, or the slow game speeds, step the 60 Hz sim on only
 * some frames) leaves the press waiting; ending the cover then put it back up the next frame, so it blinked on and off
 * until a step came (review 10). Pure.
 */
export function seasonCoverGoes(shown: boolean, putUpThisFrame: boolean, stillPending: boolean): boolean {
  return shown && !putUpThisFrame && !stillPending;
}
