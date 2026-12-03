/**
 * Settings, Audio: "Read captions aloud" (the browser's own speech, src/ui/speech.ts), a voice picker
 * from the browser's voices and the speed. Kept per browser in localStorage (`homewater.speech`).
 * Speech plays at the narration level (sound volume × narration volume; silent when muted).
 */
import { h } from '../../ui/dom';
import { speech, type VoiceLike } from '../../ui/speech';
import { SPEECH } from '../../ui/speechConfig';
import { narrationText } from '../../ui/text';

/** The line "Try the voice" reads: the egg stage's short opening caption. */
const SAMPLE_ID = 'egg.intro.short';

const voiceLabel = (v: VoiceLike) => `${v.name} (${v.lang}, ${v.localService ? 'on this device' : 'online'})`;
const toggleLabel = (on: boolean) => (on ? 'Read captions aloud: on' : 'Read captions aloud: off');

export function speechControls(): HTMLElement {
  if (!speech.available) {
    return h('div', { class: 'speech', id: 'speech-controls' }, h('p', { class: 'muted small', id: 'speech-note' }, 'This browser has no speech voices, so captions cannot be read aloud here.'));
  }
  const toggle = h('button', { id: 'speech-toggle', 'aria-label': 'Read captions aloud', 'aria-pressed': String(speech.prefs.on) }, toggleLabel(speech.prefs.on));
  const select = h('select', { id: 'speech-voice' });
  const rate = h('input', {
    type: 'range',
    id: 'speech-rate',
    min: String(SPEECH.rate.min),
    max: String(SPEECH.rate.max),
    step: String(SPEECH.rate.step),
    value: String(speech.prefs.rate),
    'aria-valuetext': `${speech.prefs.rate.toFixed(2)} times`,
  });
  const tryIt = h('button', { id: 'speech-try' }, 'Try the voice');
  const fill = () => {
    const voices = speech.voices();
    const auto = speech.prefs.voice ? null : speech.voice();
    const opts = [h('option', { value: '' }, auto ? `Automatic (${auto.name})` : 'Automatic'), ...voices.map((v) => h('option', { value: v.voiceURI }, voiceLabel(v)))];
    select.replaceChildren(...opts);
    select.value = speech.prefs.voice && voices.some((v) => v.voiceURI === speech.prefs.voice) ? speech.prefs.voice : '';
  };
  fill();
  const off = speech.onVoices(() => (select.isConnected ? fill() : off()));
  const sync = () => {
    const on = speech.prefs.on;
    toggle.setAttribute('aria-pressed', String(on));
    toggle.textContent = toggleLabel(on);
    select.disabled = !on;
    rate.disabled = !on;
  };
  sync();
  toggle.addEventListener('click', () => {
    speech.setPrefs({ on: !speech.prefs.on });
    sync();
  });
  select.addEventListener('change', () => {
    speech.setPrefs({ voice: select.value || null });
    fill();
  });
  rate.addEventListener('input', () => {
    const r = Number(rate.value);
    speech.setPrefs({ rate: r });
    rate.setAttribute('aria-valuetext', `${r.toFixed(2)} times`);
  });
  tryIt.addEventListener('click', () => speech.preview(narrationText(SAMPLE_ID) ?? 'Homewater.'));
  return h(
    'div',
    { class: 'speech', id: 'speech-controls' },
    h('div', { class: 'row' }, toggle, tryIt),
    h('div', { class: 'row sound' }, h('label', { class: 'volume', for: 'speech-voice' }, 'Voice', select), h('label', { class: 'volume' }, 'Speed', rate)),
    h(
      'p',
      { class: 'muted small', id: 'speech-note' },
      'Until narration is recorded, your browser’s own voices can read each caption as it shows, at the narration volume. A recorded line always plays instead. Voices marked “on this device” are listed first; some browsers send the text of “online” voices to their speech service.',
    ),
  );
}
