/**
 * The new-lineage choices and the stray's sex, remembered per browser in localStorage (`homewater.setup`), never in
 * the save (owner decision 13 Dec: the setup page had gone back to Field guide every time). Pure parsing (unit
 * tested); every read and write is wrapped, so a blocked store just means the defaults: a first visit is Field
 * guide, quick start, female, small creek, healthy river, and a female stray.
 */
import type { Difficulty } from '../sim/params';
import type { StartPreset } from '../sim/lineage';
import type { RiverMode } from '../sim/riverChange';
import { TRAIT_IDS, type Habitat, type Sex, type TraitValues } from '../sim/types';

export const SETUP_KEY = 'homewater.setup';

export interface SetupChoices {
  difficulty: Difficulty;
  preset: StartPreset;
  sex: Sex;
  habitat: Habitat;
  riverMode: RiverMode;
  /** The sex last chosen for a stray founding a new line after one died out. */
  straySex: Sex;
  /**
   * The Custom start's sliders (review 18: "Custom" was remembered but its sliders came back at average). Each trait
   * from -2 to 2 in quarter steps, as the sliders set them; a missing or bad value is average (0).
   */
  custom: TraitValues;
}

const AVERAGE = (): TraitValues => Object.fromEntries(TRAIT_IDS.map((t) => [t, 0])) as TraitValues;

export const SETUP_DEFAULTS: Readonly<SetupChoices> = { difficulty: 'fieldGuide', preset: 'quick', sex: 'F', habitat: 'creek', riverMode: 'healthy', straySex: 'F', custom: AVERAGE() };

/** A stored slider value as the slider can set it (-2..2 in quarter steps), or average. */
function sliderValue(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
  const q = Math.round(Math.max(-2, Math.min(2, v)) * 4) / 4;
  return q === 0 ? 0 : q;
}

const ALLOWED: { [K in Exclude<keyof SetupChoices, 'custom'>]: readonly SetupChoices[K][] } = {
  difficulty: ['fieldGuide', 'wild'],
  preset: ['quick', 'custom', 'jack'],
  sex: ['F', 'M'],
  habitat: ['creek', 'river', 'beach'],
  riverMode: ['healthy', 'changing'],
  straySex: ['F', 'M'],
};

/** Read stored choices from text; anything missing or not one of the known values takes its default. */
export function parseSetup(text: string | null): SetupChoices {
  const out: SetupChoices = { ...SETUP_DEFAULTS, custom: AVERAGE() };
  if (!text) return out;
  try {
    const raw = JSON.parse(text) as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') return out;
    for (const k of Object.keys(ALLOWED) as (keyof typeof ALLOWED)[]) {
      const v = raw[k];
      if ((ALLOWED[k] as readonly unknown[]).includes(v)) (out as unknown as Record<string, unknown>)[k] = v;
    }
    const c = raw.custom;
    if (c && typeof c === 'object') for (const t of TRAIT_IDS) out.custom[t] = sliderValue((c as Record<string, unknown>)[t]);
  } catch {
    /* malformed: defaults */
  }
  return out;
}

export function loadSetup(): SetupChoices {
  try {
    return parseSetup(localStorage.getItem(SETUP_KEY));
  } catch {
    return { ...SETUP_DEFAULTS, custom: AVERAGE() };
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
