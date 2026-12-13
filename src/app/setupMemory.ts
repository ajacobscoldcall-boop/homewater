/**
 * The new-lineage choices and the stray's sex, remembered per browser in localStorage (`homewater.setup`), never in
 * the save (owner decision 13 Dec: the setup page had gone back to Field guide every time). Pure parsing (unit
 * tested); every read and write is wrapped, so a blocked store just means the defaults: a first visit is Field
 * guide, quick start, female, small creek, healthy river, and a female stray.
 */
import type { Difficulty } from '../sim/params';
import type { StartPreset } from '../sim/lineage';
import type { RiverMode } from '../sim/riverChange';
import type { Habitat, Sex } from '../sim/types';

export const SETUP_KEY = 'homewater.setup';

export interface SetupChoices {
  difficulty: Difficulty;
  preset: StartPreset;
  sex: Sex;
  habitat: Habitat;
  riverMode: RiverMode;
  /** The sex last chosen for a stray founding a new line after one died out. */
  straySex: Sex;
}

export const SETUP_DEFAULTS: Readonly<SetupChoices> = { difficulty: 'fieldGuide', preset: 'quick', sex: 'F', habitat: 'creek', riverMode: 'healthy', straySex: 'F' };

const ALLOWED: { [K in keyof SetupChoices]: readonly SetupChoices[K][] } = {
  difficulty: ['fieldGuide', 'wild'],
  preset: ['quick', 'custom', 'jack'],
  sex: ['F', 'M'],
  habitat: ['creek', 'river', 'beach'],
  riverMode: ['healthy', 'changing'],
  straySex: ['F', 'M'],
};

/** Read stored choices from text; anything missing or not one of the known values takes its default. */
export function parseSetup(text: string | null): SetupChoices {
  const out: SetupChoices = { ...SETUP_DEFAULTS };
  if (!text) return out;
  try {
    const raw = JSON.parse(text) as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') return out;
    for (const k of Object.keys(ALLOWED) as (keyof SetupChoices)[]) {
      const v = raw[k];
      if ((ALLOWED[k] as readonly unknown[]).includes(v)) (out as unknown as Record<string, unknown>)[k] = v;
    }
  } catch {
    /* malformed: defaults */
  }
  return out;
}

export function loadSetup(): SetupChoices {
  try {
    return parseSetup(localStorage.getItem(SETUP_KEY));
  } catch {
    return { ...SETUP_DEFAULTS };
  }
}

/** Keep some choices, merged into what is stored. */
export function saveSetup(part: Partial<SetupChoices>): void {
  try {
    const next = { ...loadSetup(), ...part };
    localStorage.setItem(SETUP_KEY, JSON.stringify(next));
  } catch {
    /* a blocked store keeps nothing */
  }
}
