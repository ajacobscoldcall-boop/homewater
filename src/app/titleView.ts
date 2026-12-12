/**
 * When the title backdrop shows, and what place: App calls `frame` once a frame.
 *
 * It shows on the title and the screens opened from it (setup, Settings, Lineages,
 * the journal) and whenever there is no world to draw (choosing offspring after
 * Continue). The place follows the save shown on the title (titleScene.ts); `?title=<place>`
 * fixes it for review shots. Auto graphics measures here too, so a slow machine has
 * already stepped down before the first stage. The backdrop's GPU resources are freed
 * the frame the game takes over; until that stage is drawn the canvas keeps the last
 * backdrop frame, so there is no blank frame between them.
 */
import { deviceClass, readDevice } from '../input/touchMode';
import type { Renderer } from '../render/Renderer';
import { TitleBackdrop } from '../render/title/TitleBackdrop';
import { titlePlaceFor, titlePlaceParam } from '../render/title/titleScene';
import { access } from '../ui/accessibility';
import type { App } from './App';

/** The URL option that fixes the place (a URL key, not a game parameter). */
const TITLE_URL = 'title';

export class TitleView {
  readonly backdrop: TitleBackdrop;
  /** Set when the title is first shown (the save has been read), so the first frame builds the right place. */
  ready = false;
  private readonly phone = deviceClass(readDevice()) === 'phone';
  private readonly forced = typeof location !== 'undefined' ? titlePlaceParam(new URLSearchParams(location.search).get(TITLE_URL)) : null;

  constructor(renderer: Renderer) {
    this.backdrop = new TitleBackdrop(renderer.renderer, (m) => renderer.programs.release(m));
  }

  /** One frame. Returns whether the backdrop has the screen (App then draws no world). */
  frame(app: App, now: number, dt: number): boolean {
    const title = app.atTitle || !app.world;
    // It also goes on behind a stage card while the stage is made behind it (stagePrep.ts), so the card never
    // sits over a frozen or blank picture; it is freed the frame the stage is first drawn.
    const on = this.ready && (title || (app.stagePrep.holding && this.backdrop.active));
    document.body.classList.toggle('title-backdrop', on && title);
    if (!on) {
      this.backdrop.dispose();
      return false;
    }
    const still = access().reducedMotion;
    const drew = this.backdrop.frame(dt, this.forced ?? titlePlaceFor(app.titleSave), { still, phone: this.phone });
    if (drew && !still) app.graphics.frame(now / 1000, 'title');
    return true;
  }
}
