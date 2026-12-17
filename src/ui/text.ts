/** Player-facing wording for traits, stages and results. */
import captionsFile from '../data/captions.json';
import spokenFile from '../data/spoken.json';
import { describeZ, yearFavours } from '../sim/genetics';
import { withKeys } from '../input/bindings';
import type { DeathCause, FishIdentity, Habitat, StageId, TraitValues, YearConditions } from '../sim/types';

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;
const SPOKEN_SWAPS = (spokenFile as unknown as { replace: [string, string][] }).replace;

/**
 * Documentary view's words (AI Documentary playtest 6): a line that points at a mark this view does not draw ("follow
 * the HOME mark", "(marked)") has a `<id>.doc` caption naming the view's own cue instead (src/ui/docCues.ts: a soft
 * light). App sets this from the setting each frame; `caption` and `narrationText` read the doc line while it is on.
 */
let docWords = false;
export function useDocWords(on: boolean): void {
  docWords = on;
}
export function docWordsOn(): boolean {
  return docWords;
}
/** The caption ID read for `id`: its Documentary view line while the view is on and the line exists. */
export function docId(id: string): string {
  if (!docWords) return id;
  const d = `${id}.doc`;
  return CAPTIONS[d] ? d : id;
}

export function caption(id: string, vars: Record<string, string | number> = {}): string | null {
  const text = CAPTIONS[docId(id)];
  if (!text) return null;
  // Key placeholders ({key:burst}) show the player's own keys; see src/input/bindings.ts.
  return withKeys(text).replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
}

/**
 * The words narration says for a caption: key placeholders ({key:burst},
 * {hold:act}) left out, as scripts/recording-script.mjs does for the
 * recording script, so a spoken line never names a key.
 */
export function narrationText(id: string, vars: Record<string, string | number> = {}): string | null {
  const text = CAPTIONS[docId(id)];
  if (!text) return null;
  return spokenWords(text).replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
}

/** Any text with key placeholders ({key:burst}, {hold:act}) left out, as narration says it (a guide step, an objective). */
export function spokenWords(text: string): string {
  let out = text.replace(/\s*\{(key|hold):\w+\}/g, '');
  // Words that point at a mark on screen (keyboard-and-voice playtest 5: "(marked)" was read aloud); the mark's place
  // is said as a spoken direction instead. The recording script makes the same swaps (src/data/spoken.json).
  for (const [from, to] of SPOKEN_SWAPS) out = out.split(from).join(to);
  return out;
}

/** A stage's objective as read aloud (keyboard-and-voice playtest: stage cards read it): no key names. */
export function objectiveSaid(stage: StageId, marker = 0): string {
  return spokenWords(objectiveText(stage, marker));
}

export const STAGE_TITLES: Record<StageId, string> = {
  egg: 'Egg and alevin',
  fry: 'Fry in the lake',
  smolt: 'The smolt run',
  ocean: 'Ocean years',
  return: 'The return',
  spawn: 'Spawning',
};

/**
 * `stray`: a stray adult that founded the line (World.strayAdult), in from the sea to a river it was not born in:
 * its return starts nearing the coast, not with the pull of home, and its grounds are not where it hatched.
 */
export function stageCardLine(stage: StageId, oceanYears: number | null, habitat?: Habitat, marker = 0, stray = false): string {
  // A sibling (or a reloaded save) resuming at a mid-stage checkpoint starts there, not at the stage's start (bug hunt 4).
  if (marker > 0) {
    const resumed = resumeCardLine(stage, oceanYears, marker);
    if (resumed) return resumed;
  }
  switch (stage) {
    case 'egg':
      return 'Autumn. An egg in the gravel.';
    case 'fry':
      return 'Spring. Out of the gravel and into the lake.';
    case 'smolt':
      return 'Spring. Out of the lake by night, to the estuary at first light.';
    case 'ocean':
      return 'Summer. Past the estuary and out along the coast, then the open sea: one to three years of seasons.';
    case 'return':
      if (stray) return `${oceanYears ?? 2} year${oceanYears === 1 ? '' : 's'} at sea. Summer, nearing the coast.`;
      return `${oceanYears ?? 2} year${oceanYears === 1 ? '' : 's'} at sea. Summer, and the pull of home.`;
    case 'spawn':
      if (stray) return habitat === 'beach' ? 'Late summer. Across the lake, to the spawning beach.' : habitat === 'river' ? 'Late summer. Across the lake and up the river, to the spawning gravel.' : 'Late summer. Across the lake and up the creek, to the spawning gravel.';
      return habitat === 'beach' ? 'Late summer. Across the lake, the beach where it hatched.' : habitat === 'river' ? 'Late summer. Across the lake and up the river where it hatched.' : 'Late summer. Across the lake and up the creek where it hatched.';
  }
}

/** The card line for a stage resumed at checkpoint `marker` (> 0), or null to use the stage's own line. */
function resumeCardLine(stage: StageId, oceanYears: number | null, marker: number): string | null {
  const years = `${oceanYears ?? 2} year${oceanYears === 1 ? '' : 's'} at sea.`;
  switch (stage) {
    case 'fry':
      return marker === 1 ? 'Winter. Ice over the lake, and little to eat.' : 'Spring again. A second summer in the lake.';
    case 'smolt':
      return 'First light. The estuary, where the river meets the sea.';
    case 'ocean':
      // Marker 2 is the first winter after the maturation reveal; later markers are each later spring.
      return marker === 2 ? 'Winter, far out in the open sea.' : 'Spring, far out in the open sea.';
    case 'return':
      return marker === 1 ? `${years} The mouth of the home river.` : marker === 2 ? `${years} Above the falls, on up the home river.` : `${years} Out of the river and into the lake, close to home.`;
    default:
      return null;
  }
}

/** Objectives with key placeholders ({key:dive}); read through OBJECTIVES, which fills in the player's keys. */
const OBJECTIVE_TEXT: Record<StageId, string> = {
  egg: 'Face into the current {key:steer}. Stay low {key:dive} in surges, and deep through the flood. Crawl {key:forward} to moving water; for a sculpin, crawl to a big stone and keep still low against it. When the yolk is nearly used, swim up {key:rise}.',
  fry: 'Live the lake days: deep by day, up at dusk and dawn to feed. Dart into the weeds when a Dolly Varden chases, or out in the deep swim away into the dark; from a merganser, go to the deep water mark and dive. Rest through the winter. In spring, follow the current out or stay another year.',
  smolt: 'Ride the current to the sea with the school. Each hunter\'s mark says what to do: go deep for birds; a short burst on downstream past a merganser, to one side of it; for a seal, turn side-on and hold still, then burst as it lunges. Let go of burst once it is past. In the estuary, hold in the brackish water until you are ready for salt.',
  ocean: 'Each season, feed where the food is thick (hunters come there) or thin (safer). Swim across a charging hunter’s path; a seal, as at the river mouth, you burst as it lunges: here keep away from its bubbles and turn hard as you burst.',
  return: 'Follow the faint magnetic track to the coast. Slip through the nets, find the right river mouth, then swim upstream and follow the scent across the lake. Wait there until the spawning colours come on.',
  spawn: 'Spawn before your strength runs out. It will not come back. Female: dig on medium gravel {hold:act}, wait for a male, cover the eggs {hold:act}. Male: stay beside her and face rivals with a burst {key:burst}. Jack: hide, and dart in {key:act} when the big males fight.',
};

/**
 * Documentary view's objectives where the plain one names marks the view does not draw (review 19: the lake's said
 * "go to the deep water mark", the smolt run's "each hunter's mark says what to do"): the view's own cues instead.
 */
const OBJECTIVE_DOC_TEXT: Partial<Record<StageId, string>> = {
  fry: 'Live the lake days: deep by day, up at dusk and dawn to feed. Dart into the weeds when a Dolly Varden chases (its shadow is on the bed), or out in the deep swim away into the dark; from a merganser, swim out over deep water, toward the soft green light, and dive. Rest through the winter. In spring, follow the current out or stay another year.',
  smolt: 'Ride the current to the sea with the school. Go deep from the shadows of birds; a short burst on downstream past a merganser, to one side of it; for a seal, turn side-on and hold still, then burst as it lunges (a pale flash at the edge). Let go of burst once it is past. In the estuary, hold in the brackish water until you are ready for salt.',
};

/**
 * The return's objective from a checkpoint up it (AI first-timer round 8: a sibling resumed at the river mouth was
 * told "Follow the faint magnetic track to the coast. Slip through the nets…", all of it behind her). Marker 1 the
 * river mouth, 2 above the falls, 3 the lake (return.ts checkpoints).
 */
const RETURN_FROM: Readonly<Record<number, string>> = {
  1: 'Swim on up the home river, past its bears and anglers, and leap the falls. Take the home branch at the fork and follow the scent across the lake. Wait there until the spawning colours come on.',
  2: 'Swim on up the home river, take the home branch at the fork, and follow the scent across the lake. Wait there until the spawning colours come on.',
  3: 'Wait in the lake until the spawning colours come on, then follow the scent of home across it.',
};

/** A stage's objective text with its placeholders: Documentary view's where it has one and the view is on. */
function objectiveText(stage: StageId, marker = 0): string {
  if (stage === 'return' && marker > 0 && RETURN_FROM[marker]) return RETURN_FROM[marker]!;
  return (docWords ? OBJECTIVE_DOC_TEXT[stage] : undefined) ?? OBJECTIVE_TEXT[stage];
}

/** The objective for this stage from the checkpoint the fish has reached in it (`marker`; 0 the stage's start). */
export function objectiveFor(stage: StageId, marker = 0): string {
  return withKeys(objectiveText(stage, marker));
}

/** Under the objective on a guided life's stage card (stageCard.ts). */
export const GUIDED_CARD_NOTE = 'The Field guide box will take you through it one step at a time.';

export const OBJECTIVES: Readonly<Record<StageId, string>> = Object.defineProperties(
  {} as Record<StageId, string>,
  Object.fromEntries((Object.keys(OBJECTIVE_TEXT) as StageId[]).map((s) => [s, { enumerable: true, get: () => withKeys(objectiveText(s)) }])),
);

export const DEATH_TITLES: Record<DeathCause, string> = {
  silt: 'Smothered',
  scour: 'Washed out',
  yolk: 'Out of yolk',
  exposed: 'Seen and eaten',
  char: 'Taken by a char',
  merganser: 'Taken by a merganser',
  seal: 'Taken by a seal',
  sea: 'Lost at sea',
  shark: 'Taken by a salmon shark',
  angler: 'Landed by an angler',
  trout: 'Taken by a Dolly Varden',
  bird: 'Taken by a bird',
  orca: 'Taken by an orca',
  gillnet: 'Caught in a net',
  bear: 'Taken by a bear',
  exhaustion: 'Exhausted',
  noSpawn: 'No spawn',
  heat: 'Heat stress',
  gull: 'Taken by a gull',
  prespawn: 'Died before spawning',
  sculpin: 'Taken by a sculpin',
  stranded: 'Stranded',
  intake: 'Pinned at the intake',
};

export function traitLines(fish: FishIdentity, z: TraitValues = fish.z): string[] {
  const home = fish.habitat === 'beach' ? 'lake beach' : fish.habitat;
  const lines = [
    `Home: ${home}`,
    `Size: ${describeZ(z.size, 'small', 'average', 'large')}`,
    `Body: ${describeZ(z.bodyDepth, 'streamlined', 'average depth', 'deep-bodied')}`,
    `Run timing: ${describeZ(z.runTiming, 'early', 'mid-season', 'late')}`,
    `Homing: ${describeZ(z.homing, 'prone to wander', 'steady', 'very faithful')}`,
  ];
  if (fish.sex === 'M') {
    lines.unshift(fish.lockedJack ? 'Strategy: jack (locked)' : `Strategy: ${describeZ(z.jack, 'likely large male', 'could go either way', 'jack-leaning')}`);
    lines.push(`Sea years: ${describeZ(z.oceanAge, 'tends to fewer', 'average', 'tends to more')}`);
  } else {
    lines.push(`Eggs: ${describeZ(z.eggTradeoff, 'many and small', 'balanced', 'fewer and larger')}`);
    lines.push(`Sea years: ${describeZ(z.oceanAge, 'tends to fewer', 'average', 'tends to more')}`);
  }
  return lines;
}

export function yearLine(c: YearConditions): string {
  return yearFavours(c)
    .map((id) => caption(id) ?? '')
    .filter(Boolean)
    .join(' ');
}

export const sexSymbol = (s: 'F' | 'M') => (s === 'F' ? '♀ female' : '♂ male');

/**
 * The death line for a cause in a stage: `death.<cause>.<stage>` when the stage has its own (a merganser over the fry's
 * lake, which the notes leave open), else `death.<cause>`.
 */
export function deathLineId(cause: string, stage: string): string {
  const own = `death.${cause}.${stage}`;
  return caption(own) ? own : `death.${cause}`;
}

/**
 * The death screen's line when a sibling carries on (fresh look 2). `left` counts the sibling about to take over, so
 * "2 siblings left" (as it read) was one more than the HUD showed a moment later; this says what is left after it.
 */
export function siblingCarriesOn(left: number, wild: boolean): string {
  const after = left - 1;
  if (after <= 0) return `A sibling carries on from the last checkpoint: the last of the brood.${wild ? ' If it dies too, the line ends here.' : ''}`;
  return `A sibling carries on from the last checkpoint. After this one, ${siblingWords(after).toLowerCase()} left.`;
}

/** "Five siblings", "Two siblings": the counts come from params.json, so the setup page can't drift from the game. */
export function siblingWords(n: number): string {
  const words = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
  const word = words[n] ?? String(n);
  return `${word} sibling${n === 1 ? '' : 's'}`;
}

/**
 * The death screen's line under its heading, without the heading said again (AI first-timer round 9, T412: "Taken by an
 * orca" over "Taken by an orca."). A line that opens with the cause keeps only what follows it; one that is nothing but
 * the cause shows nothing. Pure.
 */
export function deathBody(title: string, science: string): string {
  if (!science.startsWith(title)) return science;
  return science.slice(title.length).replace(/^[.!?:;,]*\s*/, '');
}
