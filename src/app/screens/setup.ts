/**
 * Starting a lineage: preset, sex, custom traits, home spawning ground and difficulty. Before the very
 * first life (first-run setup) it also shows the content warning and the gore choice, once; after that
 * they live in Settings, Content.
 */
import type { Difficulty } from '../../sim/params';
import type { StartPreset } from '../../sim/lineage';
import type { RiverMode } from '../../sim/riverChange';
import { TRAIT_IDS, type Habitat, type Sex, type TraitValues } from '../../sim/types';
import { readSave } from '../../save/save';
import { h } from '../../ui/dom';
import { caption, sexSymbol, siblingWords } from '../../ui/text';
import type { App } from '../App';
import { showNaming } from './naming';
import { showScreen } from './screen';
import { showTitle } from './title';
import { saveSettings } from '../settings';
import { CONTENT_WARNING, goreChoice } from './content';
import { loadSetup, saveSetup } from '../setupMemory';

const TRAIT_LABELS: Record<string, [string, string, string]> = {
  size: ['Size', 'small', 'large'],
  jack: ['Jack tendency', 'large male', 'jack'],
  runTiming: ['Run timing', 'early', 'late'],
  oceanAge: ['Sea years', 'fewer', 'more'],
  homing: ['Homing', 'wanders', 'faithful'],
  bodyDepth: ['Body', 'streamlined', 'deep'],
  eggTradeoff: ['Eggs', 'many, small', 'few, large'],
};

export function showSetup(app: App): void {
  // The last choices made on this browser (setupMemory.ts, owner decision 13 Dec: difficulty had gone back to Field
  // guide every time); a first visit gets Field guide, quick start, female, small creek and a healthy river.
  const kept = loadSetup();
  let preset: StartPreset = kept.preset;
  let sex: Sex = kept.sex;
  let difficulty: Difficulty = kept.difficulty;
  let habitat: Habitat = kept.habitat;
  // The changing river is optional and off by default (owner decision); the main game is a healthy river.
  let riverMode: RiverMode = kept.riverMode;
  // The Custom sliders as last set on this browser (review 18: "Custom" was remembered, its sliders were not).
  const custom: TraitValues = { ...kept.custom };
  // First run: the content warning and gore choice come first, once (kept with the settings, not the save).
  const firstRun = !app.settings.contentSeen;
  const render = () => {
    saveSetup({ preset, sex, difficulty, habitat, riverMode });
    const choice = (value: StartPreset, title: string, desc: string) =>
      h('button', { class: 'choice', 'aria-pressed': String(preset === value), 'data-preset': value, onclick: () => ((preset = value), render()) }, title, h('span', {}, desc));
    const sexBtn = (s: Sex) => h('button', { class: 'choice', 'aria-pressed': String(sex === s), disabled: preset === 'jack', onclick: () => ((sex = s), render()) }, sexSymbol(s));
    const habBtn = (hb: Habitat, title: string, desc: string) =>
      h('button', { class: 'choice', 'aria-pressed': String(habitat === hb), 'data-habitat': hb, onclick: () => ((habitat = hb), render()) }, title, h('span', {}, desc));
    const riverBtn = (m: RiverMode, title: string, desc: string) =>
      h('button', { class: 'choice', 'aria-pressed': String(riverMode === m), 'data-river': m, id: `btn-river-${m}`, onclick: () => ((riverMode = m), render()) }, title, h('span', {}, desc));
    const diffBtn = (d: Difficulty, title: string, desc: string) =>
      h('button', { class: 'choice', 'aria-pressed': String(difficulty === d), onclick: () => ((difficulty = d), render()) }, title, h('span', {}, desc));
    const sliders =
      preset === 'custom'
        ? h(
            'div',
            { class: 'sliders' },
            ...TRAIT_IDS.map((t) => {
              const [name, lo, hi] = TRAIT_LABELS[t] ?? [t, 'low', 'high'];
              const out = h('output', {}, custom[t] === 0 ? 'average' : custom[t] < 0 ? lo : hi);
              const input = h('input', { type: 'range', min: '-2', max: '2', step: '0.25', value: String(custom[t]), 'aria-label': name });
              input.addEventListener('input', () => {
                custom[t] = Number(input.value);
                out.textContent = custom[t] === 0 ? 'average' : custom[t] < 0 ? lo : hi;
                saveSetup({ custom: { ...custom } });
              });
              return h('label', { class: 'slider' }, name, input, out);
            }),
          )
        : null;
    showScreen(
      h(
        'div',
        { class: 'panel setup' },
        h('h2', {}, 'Start a lineage'),
        firstRun
          ? h(
              'section',
              { class: 'first-run', id: 'first-run-content' },
              h('p', { class: 'label' }, 'Before you start'),
              h('p', { class: 'warning-box' }, `Content warning: ${CONTENT_WARNING}`),
              goreChoice(app, render),
              h('p', { class: 'muted small' }, 'You can change this at any time in Settings, under Content.'),
            )
          : null,
        // AI first-timer playtest: at 1280x720 Difficulty and River sat below the fold behind the pinned buttons.
        // Difficulty, the choice that matters most to a newcomer, comes first; the pinned row repeats every choice.
        h('p', { class: 'label', id: 'setup-difficulty' }, 'Difficulty'),
        h('div', { class: 'grid3', role: 'group', 'aria-labelledby': 'setup-difficulty' }, diffBtn('fieldGuide', 'Field guide', `Forgiving. ${siblingWords(app.params.get('lineage.siblings.fieldGuide'))} per life. Recommended.`), diffBtn('wild', 'Wild', `Harsher, closer to real odds. ${siblingWords(app.params.get('lineage.siblings.wild'))}.`)),
        h('div', { class: 'grid3', role: 'group', 'aria-label': 'How to start' }, choice('quick', 'Quick start', 'A typical young sockeye.'), choice('custom', 'Custom', 'Set the starting traits yourself.'), choice('jack', 'Start as a jack', 'A male locked into early maturation: small, quick, a sneaker.')),
        h('p', { class: 'label', id: 'setup-sex' }, 'Sex'),
        h('div', { class: 'grid3', role: 'group', 'aria-labelledby': 'setup-sex' }, sexBtn('F'), sexBtn('M')),
        sliders,
        h('p', { class: 'label', id: 'setup-home' }, 'Home spawning ground'),
        h(
          'div',
          { class: 'grid3', role: 'group', 'aria-labelledby': 'setup-home' },
          habBtn('creek', 'Small creek', 'Shallow, with bank cover. Jacks are commonest here, and bears catch fish most easily.'),
          habBtn('river', 'River', 'Deeper and faster. Larger, deeper-bodied fish, and bears catch fewer.'),
          habBtn('beach', 'Lake beach', 'Still water on a lake shore. The largest fish; little cover.'),
        ),
        h('p', { class: 'label', id: 'setup-river' }, 'River'),
        h(
          'div',
          { class: 'grid3', role: 'group', 'aria-labelledby': 'setup-river', 'aria-describedby': 'river-note' },
          riverBtn('healthy', 'Healthy river', 'A healthy Bristol Bay-type river. Recommended.'),
          riverBtn('changing', 'Changing river', 'Optional. The river changes as your line goes on.'),
        ),
        h('p', { class: 'muted small', id: 'river-note' }, caption('change.mode') ?? ''),
        h(
          'div',
          { class: 'row sticky-actions' },
          h('button', { id: 'btn-setup-back', 'data-back': true, onclick: () => void readSave().then((s) => showTitle(app, s)) }, 'Back'),
          h('p', { class: 'setup-summary muted small', id: 'setup-summary', 'aria-live': 'polite' }, setupSummary({ preset, sex: preset === 'jack' ? 'M' : sex, habitat, riverMode, difficulty })),
          // AI first-timer round 8: the pinned row covered the cards below it, which showed faintly through, and nothing
          // said more choices lay below; it says so while they do (setupMore).
          h('p', { class: 'setup-more muted small', id: 'setup-more', 'aria-hidden': 'true', hidden: true }, 'More choices below'),
          h(
            'button',
            {
              class: 'primary',
              id: 'btn-setup-next',
              onclick: () => {
                if (firstRun) {
                  app.settings.contentSeen = true;
                  saveSettings(app.settings);
                }
                const seed = Math.floor(Math.random() * 2 ** 31);
                showNaming(seed, [], (name) => {
                  app.foundLineage({ preset, sex: preset === 'jack' ? ('M' as Sex) : sex, name, difficulty, seed, habitat, riverMode, ...(preset === 'custom' ? { custom } : {}) });
                });
              },
            },
            'Next',
          ),
        ),
      ),
    );
    setupMore();
  };
  render();
}

/** Show "More choices below" in the pinned row while the setup page scrolls on past it (AI first-timer round 8). */
function setupMore(): void {
  const screen = document.getElementById('screen');
  const more = document.getElementById('setup-more');
  if (!screen || !more) return;
  const update = () => {
    if (!more.isConnected) {
      screen.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      return;
    }
    more.hidden = screen.scrollHeight - screen.scrollTop - screen.clientHeight <= SETUP_MORE_SLACK;
  };
  screen.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
  requestAnimationFrame(update);
}

/** Pixels of the setup page that may lie below the fold before "More choices below" shows. */
const SETUP_MORE_SLACK = 24;

const PRESET_WORDS: Record<StartPreset, string> = { quick: 'quick start', custom: 'custom', jack: 'a jack' };
const HOME_WORDS: Record<Habitat, string> = { creek: 'small creek', river: 'river', beach: 'lake beach' };

/** The choices in one line beside Next, so the ones below the fold are seen before starting (pure). */
export function setupSummary(c: { preset: StartPreset; sex: Sex; habitat: Habitat; riverMode: RiverMode; difficulty: Difficulty }): string {
  return [c.difficulty === 'wild' ? 'Wild' : 'Field guide', PRESET_WORDS[c.preset], c.sex === 'F' ? 'female' : 'male', HOME_WORDS[c.habitat], c.riverMode === 'changing' ? 'changing river' : 'healthy river'].join(' · ');
}
