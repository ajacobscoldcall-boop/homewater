/**
 * On-screen touch controls: labels and which stages show the act button.
 * Layout and look are in touch.css; stick feel in src/input/touchConfig.ts.
 */
import type { StageId } from '../sim/types';
import type { TouchButton } from '../input/touchPad';

/** Button labels, as drawn on the buttons and named in captions and How to play. */
export const TOUCH_LABELS: Record<TouchButton | 'stick', string> = {
  stick: 'stick',
  rise: 'Rise',
  dive: 'Dive',
  burst: 'Burst',
  act: 'Act',
  pass: 'Pass',
  pause: 'Pause',
  details: 'Details',
};

/** Stages where the act button does something (pull free of a hook on the return; dig, cover, charge, dart in on the grounds). */
export const ACT_STAGES: readonly StageId[] = ['return', 'spawn'];

/**
 * The Pass button's small note (review 17: it came and went with the bear, unexplained): what it does, the first time
 * it shows to a fish, for `firstSeconds`; and why it is held while a bear stalks or swipes at her.
 */
export const PASS_NOTE = { first: 'let the season pass', bear: 'bear near: wait', firstSeconds: 8 } as const;
