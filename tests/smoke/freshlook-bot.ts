// The balance bot for the fresh-look playthrough (tests/smoke/freshlook-play.mjs), bundled to an IIFE.
import { Bot } from '../../scripts/balance/bots';
import { SKILLS, type SkillName } from '../../scripts/balance/skills';
(window as unknown as { __mkBot: unknown }).__mkBot = (skill: SkillName, seed: number) => new Bot(SKILLS[skill], seed);
