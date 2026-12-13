/** Naming a fish: a suggested name with accept, reroll, or type your own. */
import { HAZARD_NAMES, NAMES } from '../../sim/lineage';
import { h } from '../../ui/dom';
import { showScreen } from './screen';

/** Names that are also words the game uses for a danger (sim/lineage.ts): not suggested here either. */
export { HAZARD_NAMES };
const NAME_POOL: readonly string[] = NAMES.filter((n) => !HAZARD_NAMES.has(n));

/** Suggested names in a fixed order for a seed, skipping names already used. */
export function nameSuggester(seed: number, used: readonly string[]): () => string {
  let n = seed;
  return () => {
    n = (n * 1103515245 + 12345) >>> 0;
    const pool = NAME_POOL.filter((x) => !used.includes(x));
    return pool[n % pool.length] ?? 'Alder';
  };
}

/**
 * Show the naming screen; `context` is drawn above it (a death notice, the chosen offspring). `keep` is a name the
 * fish already has (a chosen offspring's, from its card): it is the first suggestion, so Accept keeps it (AI
 * first-timer round 2: a daughter chosen as "Riffle" was offered as "Shale").
 */
export function showNaming(seed: number, used: string[], done: (name: string) => void, context?: Node, keep?: string): void {
  const next = nameSuggester(seed, keep ? [...used, keep] : used);
  let suggestion = keep || next();
  const own = h('input', { type: 'text', id: 'own-name', placeholder: 'Or type a name', maxlength: '24' });
  const nameEl = h('h2', { id: 'suggested-name' }, suggestion);
  showScreen(
    h(
      'div',
      { class: 'panel' },
      context ?? null,
      h('p', { class: 'label' }, 'Name this fish'),
      nameEl,
      // Last and sticky, so Accept stays on screen when a death notice above makes the panel taller than a phone (bug
      // hunt 5). The name field is in the same row: pinned over the content, the row had hidden it (AI phone playtest).
      h(
        'div',
        { class: 'row sticky-actions naming-actions' },
        h('button', { class: 'primary', id: 'btn-accept-name', onclick: () => done((own.value.trim() || suggestion).slice(0, 24)) }, 'Accept'),
        h('button', { id: 'btn-reroll', onclick: () => ((suggestion = next()), (nameEl.textContent = suggestion)) }, 'Another name'),
        own,
      ),
    ),
  );
  own.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') done((own.value.trim() || suggestion).slice(0, 24));
  });
}
