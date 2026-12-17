/**
 * The view key (V, the pad's Y; camera round 8b, AI Wild playtest 8 T240-276: V cycled chase, high, first person, so
 * two presses to get back from the high view put a player in first person without seeing their fish).
 *
 * Now a tap switches between the two views that show the fish (chase and high), and from first person back to the one
 * it came from; holding the key `VIEW_HOLD_MS` goes to first person. The tap acts when the key comes up, so a hold
 * never flashes through the other view first. Pure: App feeds it presses and whether the key is held each frame.
 */

/** How long a press must be held to go to first person (ms). Presentation tuning. */
export const VIEW_HOLD_MS = 450;

export type ViewKeyAct = 'toggle' | 'first' | null;

export class ViewKey {
  private downAt: number | null = null;
  private fired = false;

  /** The key went down (not a key repeat). */
  press(now: number): void {
    this.downAt = now;
    this.fired = false;
  }

  /** Once a frame: what to do now, given whether the key (any of its bindings, the pad) is still held. */
  step(now: number, held: boolean): ViewKeyAct {
    if (this.downAt === null) return null;
    if (held) {
      if (!this.fired && now - this.downAt >= VIEW_HOLD_MS) {
        this.fired = true;
        return 'first';
      }
      return null;
    }
    const act: ViewKeyAct = this.fired ? null : 'toggle';
    this.downAt = null;
    return act;
  }
}
