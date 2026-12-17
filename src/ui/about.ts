/**
 * The "How to play" and "About" panels, reached from the title screen's menu.
 * Plain UI text, not science captions: the science itself lives in captions.json.
 */
import { k } from '../input/bindings';
import { touchActive } from '../input/touchMode';
import { h } from './dom';

/** The touch table (src/ui/touchControls.ts), shown instead of the keys on a touch screen. */
function touches(): [string, string][] {
  return [
    ['Stick (lower left)', 'Put a thumb anywhere in the lower left. Push up to swim, left or right to steer, pull straight back to ease off and hold against the current'],
    ['Rise / Dive', 'Rise / dive (in the egg stage, Rise wriggles)'],
    ['Burst', 'Burst: fast, but burns energy fast (and fat on the return): keep bursts short. Steer and burst at the same time'],
    ['Act', 'On the return and the spawning grounds: pull free of a hook, dig or cover the redd, charge, or dart in as a jack'],
    ['Pass', 'Shown beside Act once a female has covered her eggs and guarded a while: let the rest of the season pass'],
    ['i (top right)', 'Show details: energy, fat, growth and depth, and on the return the water temperature, oxygen and heat stress'],
    ['❚❚ (top right)', 'Pause: settings, the field journal and photo mode'],
    ['Tap', 'Choose in menus; scroll long pages with a finger'],
  ];
}

/** The key table, built when shown so it names the player's own bindings. */
function keys(): [string, string][] {
  return [
    ['Click the game', `Capture the mouse for steering (${k('pause')} releases it and pauses)`],
    [`Mouse or ${k('steer')}`, 'Steer'],
    [k('forward'), 'Swim forward'],
    [k('easeOff'), 'Ease off and hold position against the current'],
    [`${k('rise')} / ${k('dive')}`, `Rise / dive (in the egg stage: up and down in the gravel, and ${k('forward')} crawls)`],
    [k('burst'), 'Burst: fast, but burns energy fast (and fat on the return): keep bursts short'],
    [k('act'), 'Act: dig or cover the redd, or dart in as a jack'],
    [k('pass'), 'Let the season pass: a female who has covered her eggs and guarded a while can end the season there'],
    [k('view'), 'Camera: tap to switch the low chase and high views, hold for first-person'],
    [k('details'), 'Show details: energy, fat, growth and depth, and on the return the water temperature, oxygen and heat stress'],
    [k('sound'), 'Sound on or off'],
    [k('journal'), 'Field journal'],
    [k('photo'), 'Photo mode: hold the scene still and take a picture'],
    [k('pause'), 'Pause'],
    [k('guide'), 'Skip the step-by-step guide on a first life'],
    ['Arrow keys, Enter, Esc', 'Move through menus, choose, and go back (a gamepad’s D-pad, A and B do the same)'],
  ];
}

const STAGES: [string, string][] = [
  ['Egg and alevin', 'Hatch in the gravel, face the current, crawl out of still water and silt, keep still when a sculpin probes, then swim up out of the gravel.'],
  ['Fry in the lake', 'Lake days: hide in the weeds, keep deep by day and feed at dusk and dawn, wait out the winter, then leave or stay another year.'],
  ['The smolt run', 'Leave the lake at night with your school, past char, birds and a seal. Where the river splits, take the fast open channel or the slow one under the roots. Then wait in the estuary until you are ready for salt water.'],
  ['Ocean years', 'Season by season, feed in the rich patch or the safer thin one, and swim across the path of a charging orca, seal or salmon shark.'],
  ['The return', 'Follow the magnetic track home, thread the nets, smell your river, slip past bears and anglers, leap the falls, and wait in the lake until your colours come on.'],
  ['Spawning', 'Choose where to dig a redd (the best gravel among other redds, or a quieter patch), cover your eggs and guard them, fight for a mate, or sneak in as a jack.'],
];

export function howToPlayPanel(back: () => void): HTMLElement {
  return h(
    'div',
    { class: 'panel info-panel', id: 'panel-howto' },
    h('p', { class: 'label' }, 'How to play'),
    h('h2', { 'data-focus-start': true }, 'One life, egg to spawning'),
    h(
      'p',
      {},
      'You are one sockeye salmon. Each stage asks one thing of you: hide, feed, flee, find your way, or win a mate. If you die, a sibling carries on. If you spawn, choose one of your offspring and play the next generation. On Wild, a line whose whole brood dies ends; a stray adult, in from the sea, can then start a new line in the same river.',
    ),
    h(
      'table',
      { class: 'keys' },
      h('thead', {}, h('tr', {}, h('th', {}, touchActive() ? 'Touch' : 'Key'), h('th', {}, 'Action'))),
      h('tbody', {}, ...(touchActive() ? touches() : keys()).map(([key, a]) => h('tr', {}, h('td', {}, h('kbd', {}, key)), h('td', {}, a)))),
    ),
    h('p', { class: 'label' }, 'The six stages'),
    h('ol', { class: 'stage-list' }, ...STAGES.map(([t, d]) => h('li', {}, h('b', {}, t), ' ', d))),
    h('p', { class: 'muted' }, touchActive()
        ? 'A first life takes about 20 minutes; later lives are shorter. On a phone, hold it sideways. Touch controls can be turned off in Settings, Controls, if you use a keyboard or gamepad.'
        : 'A first life takes about 20 minutes; later lives are shorter. Best on a desktop or laptop with a keyboard, in a recent Chrome, Edge, Firefox or Safari. Tablets and phones held sideways get touch controls.'),
    h('div', { class: 'row' }, h('button', { class: 'primary', id: 'btn-info-back', onclick: back }, 'Back')),
  );
}

export function aboutPanel(back: () => void): HTMLElement {
  return h(
    'div',
    { class: 'panel info-panel', id: 'panel-about' },
    h('p', { class: 'label' }, 'About'),
    h('h2', {}, 'Homewater'),
    h(
      'p',
      {},
      'Homewater is a free, original game about the life of a sockeye salmon: from an egg in the gravel, through a year in a lake and years at sea, back to the stream where it hatched. Your fish carries genes, and its offspring inherit them, so a bloodline changes over the generations.',
    ),
    h(
      'p',
      { class: 'warning-box' },
      'Content warning: this game shows predation, deaths from fishing, and decay. The Gore setting (Settings, Content) can cut away before the worst of it.',
    ),
    h('p', { class: 'label' }, 'The science'),
    h(
      'p',
      {},
      'The biology follows published research on sockeye salmon: how they grow, migrate, find their home stream and spawn, and why some males return early as small "jacks". Some numbers are simplified or tuned so the game plays well. The field journal collects what you learn along the way.',
    ),
    h('p', { class: 'label' }, 'Credits'),
    h(
      'ul',
      { class: 'credits' },
      h('li', {}, 'Built with ', h('a', { href: 'https://threejs.org/', target: '_blank', rel: 'noopener' }, 'three.js'), ' (MIT licence), TypeScript and Vite.'),
      h('li', {}, 'Type: Bricolage Grotesque, Instrument Sans and IBM Plex Mono, from Google Fonts (SIL Open Font License).'),
      h('li', {}, 'Every fish and animal is built in code; sound and music are generated live in the browser.'),
      h('li', {}, 'Science from published research on sockeye salmon.'),
    ),
    h('p', { class: 'muted' }, 'A passion project, made for fun and free to play. Saves stay in this browser.'),
    h('div', { class: 'row' }, h('button', { class: 'primary', id: 'btn-info-back', onclick: back }, 'Back')),
  );
}
