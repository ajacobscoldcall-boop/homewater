/**
 * The sound of the weather: one hook, called every frame from App with the
 * renderer's weather (src/render/weather.ts: overcast, rain, wind, ice, season).
 *
 * Rain on the surface goes to the audio engine's rain layer (AudioEngine.setRain;
 * it fades with depth there). Under ice no rain is heard. Wind has no layer yet.
 * Bug hunt 4: each side had left this for the other, so rain was never heard.
 */
import type { AudioEngine } from '../audio/engine';
import type { Weather } from '../render/weather';

export function weatherSound(audio: AudioEngine, wx: Weather): void {
  audio.setRain(rainHeard(wx));
}

/** The rain level the sound should play: the surface's rain, none under ice. */
export function rainHeard(wx: Weather): number {
  return wx.ice > 0 ? 0 : wx.rain;
}
