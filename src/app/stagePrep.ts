/**
 * The stage card shows at once; the stage is made behind it (docs/performance.md, "Load").
 *
 * When a card comes up for a stage the renderer has not built (a new life, Continue, the next stage, a sibling at
 * another place), the first frame draws nothing new, so the card is painted straight away. The next frame builds
 * the stage without drawing it (`Renderer.prepare`), and the frames after that compile its shaders a few at a time
 * (shaderWarm.ts) while the card can be read and clicked. Only then is the stage drawn. Until then the canvas keeps
 * what it showed: the title's backdrop goes on moving behind the card (titleView.ts), or the last stage's last frame
 * stays. Pressing the card's button before it is ready draws at once, as before (whatever is left compiles then).
 *
 * Render timing only: nothing in the simulation or the save changes.
 */
import type { World } from '../sim/world';
import { warmScene, type WarmJob } from '../render/shaderWarm';
import { loadLookExtras, lookExtrasFailed, lookExtrasPending } from '../render/look/look';
import type { App } from './App';

/** How long a stage card waits for the photographic look's extras (ms). Timed, not counted in frames: under slow
 *  software GL 180 frames had been about 15 s (review 19). */
const EXTRAS_WAIT_MS = 3000;

export class StagePrep {
  private job: WarmJob | null = null;
  private waited = false;
  /** The stage is being made behind its card: the world is not drawn yet. */
  holding = false;
  /** When this card began waiting for the extras (performance.now()), or null. */
  private extrasSince: number | null = null;

  /** Once a frame while there is a world: whether App draws it this frame. */
  frame(app: App, w: World): boolean {
    const r = app.renderer;
    if (app.mode === 'playing') {
      // In play the world is always drawn (any shaders still compiling are finished in that frame).
      this.job = null;
      this.waited = false;
      return this.done();
    }
    if (r.needsBuild(w)) {
      this.holding = true;
      // The photographic look's extras (look/extras.ts) arrive first, so the stage is built once, with them; a fetch
      // that fails or takes over EXTRAS_WAIT_MS builds without them.
      if (lookExtrasPending() && !lookExtrasFailed()) {
        this.extrasSince ??= performance.now();
        if (performance.now() - this.extrasSince < EXTRAS_WAIT_MS) {
          void loadLookExtras();
          return false;
        }
      }
      this.extrasSince = null;
      // One frame with nothing new to draw: the card that has just been put up is painted first.
      if (!this.waited) {
        this.waited = true;
        return false;
      }
      this.waited = false;
      r.prepare(w);
      // First draws too while the title's backdrop is drawn over the canvas each frame; between stages only the
      // programs, so the last stage's picture stays behind the card (shaderWarm.ts).
      this.job = warmScene(r.renderer, r.scene, r.camera, { draw: app.titleView.backdrop.active });
      return false;
    }
    if (this.job && !this.job.done) {
      this.job.step();
      if (!this.job.done) return false;
    }
    this.job = null;
    return this.done();
  }

  private done(): boolean {
    this.holding = false;
    return true;
  }
}
