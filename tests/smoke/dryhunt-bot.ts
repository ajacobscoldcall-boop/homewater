// The "Running dry" balance bot for the challenge bug hunt playthrough (tests/smoke/dryhunt-play.mjs), bundled to an
// IIFE, plus three careless players that find the deaths the bots avoid: `charge` swims straight up and never waits,
// `idle` lets go of every key, `screen` makes for the intake's screen and presses against it.
import { DRY_SKILLS, DryBot } from '../../scripts/balance/dryBot';
import type { SkillName } from '../../scripts/balance/skills';
import { DRY_HALF, INTAKE_X0, INTAKE_X1 } from '../../src/sim/challenges/dryRun';
import { NO_INTENT, type Intent } from '../../src/sim/types';
import { wrapAngle } from '../../src/sim/vec';
import type { World } from '../../src/sim/world';

const steer = (w: World, tx: number, tz: number): Intent => {
  const b = w.body;
  const diff = wrapAngle(Math.atan2(tz - b.pos.z, tx - b.pos.x) - b.yaw);
  return { ...NO_INTENT, turn: Math.max(-1, Math.min(1, diff * 2.5)), forward: 1 };
};
const careless = (mode: string, seed: number) => {
  // `screen` plays like the skilled bot up to the intake pool, then waits for the pumps and presses on the screen.
  const guide = new DryBot(DRY_SKILLS.skilled, seed);
  return {
    act(w: World): Intent {
      const b = w.body;
      if (mode === 'idle') return { ...NO_INTENT };
      if (mode === 'screen') {
        const cx = (INTAKE_X0 + INTAKE_X1) / 2;
        if (b.pos.x < INTAKE_X0 - 6) return guide.act(w);
        return steer(w, cx, DRY_HALF);
      }
      return steer(w, b.pos.x + 8, 0);
    },
  };
};
(window as unknown as { __mkDryBot: unknown }).__mkDryBot = (skill: SkillName | 'charge' | 'idle' | 'screen', seed: number) =>
  skill === 'charge' || skill === 'idle' || skill === 'screen' ? careless(skill, seed) : new DryBot(DRY_SKILLS[skill], seed);
