/**
 * Is each cue heard over its place? Reads the clips `npm run audio:render` wrote to docs/audio-samples/ and, for each
 * of the new moments' cues (12 Dec), compares the cue alone with the ambience of the place it plays in, band by band:
 * the cue's loudest moment in each third of an octave against the ambience's average there (a signal-to-masker ratio,
 * the usual rough test of whether a sound is heard through another). Only the cue's own main bands count (within
 * `MAIN_DB` of its strongest), so a faint edge of a cue in a band where the place is silent doesn't pass for it; the
 * ratio in its strongest band is listed too. It also lists each cue's peak against the
 * warning figures': each must peak under the median warning figure, so no new cue is louder than the warnings it
 * sits among.
 *
 *   node scripts/audio-levels.mjs [--dir=docs/audio-samples]
 *
 * A cue counts as heard when it stands at least 6 dB over the ambience in some band (`HEARD_DB`).
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dir = resolve(process.argv.slice(2).find((a) => a.startsWith('--dir='))?.split('=')[1] ?? 'docs/audio-samples');
const HEARD_DB = 6;
const MAIN_DB = 12;

/** The new cues and the places they play in (ambience clips). */
const PAIRS = [
  ['splitAhead', ['smolt-river-night']],
  ['channelMain', ['smolt-river-night']],
  ['channelSide', ['smolt-side-channel']],
  ['clockTick', ['smolt-river-night', 'fry-lake-day', 'ocean-open', 'smolt-estuary']],
  ['netsAhead', ['return-nets']],
  ['netBrush', ['return-nets']],
  ['netFree', ['return-nets']],
  ['gapThrough', ['return-nets']],
  ['wayOut', ['fry-lake-day', 'fry-lake-night']],
  ['foodMark', ['ocean-open']],
  ['sitesMark', ['spawn-small-run', 'spawn-big-run']],
  ['passOffer', ['spawn-big-run']],
  ['passTaken', ['spawn-big-run']],
  ['flowSwing', ['egg-flood']],
];
const WARNINGS = ['warnChar', 'warnBird', 'warnGull', 'warnMerganser', 'warnSeal', 'warnOrca', 'warnShark', 'warnBear', 'warnHook', 'warnRival', 'surge'];

function wav(path) {
  const b = readFileSync(path);
  const sr = b.readUInt32LE(24);
  const n = (b.length - 44) / 2;
  const x = new Float64Array(n);
  for (let i = 0; i < n; i++) x[i] = b.readInt16LE(44 + i * 2) / 32768;
  return { sr, x };
}

const N = 1024;
const HOP = 256;
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len)
      for (let j = 0; j < len / 2; j++) {
        const wr = Math.cos(ang * j);
        const wi = Math.sin(ang * j);
        const a = i + j;
        const b = a + len / 2;
        const xr = re[b] * wr - im[b] * wi;
        const xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr;
        im[b] = im[a] - xi;
        re[a] += xr;
        im[a] += xi;
      }
  }
}

/** Third-octave bands from 50 Hz to 7 kHz: [lo, hi] in Hz. */
const BANDS = [];
for (let f = 50; f < 7000; f *= Math.pow(2, 1 / 3)) BANDS.push([f, f * Math.pow(2, 1 / 3)]);

/** Power per band for each frame. */
function bandFrames({ sr, x }) {
  const frames = [];
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  for (let s = 0; s + N <= x.length; s += HOP) {
    for (let i = 0; i < N; i++) {
      re[i] = x[s + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));
      im[i] = 0;
    }
    fft(re, im);
    const p = BANDS.map(([lo, hi]) => {
      let sum = 0;
      for (let k = Math.ceil((lo / sr) * N); k <= Math.min(N / 2, Math.floor((hi / sr) * N)); k++) sum += re[k] * re[k] + im[k] * im[k];
      return sum;
    });
    frames.push(p);
  }
  return frames;
}

const db = (v) => 10 * Math.log10(v + 1e-20);
const peakDb = (x) => 20 * Math.log10(Math.max(...x.map(Math.abs)) + 1e-12);

const ambCache = new Map();
function ambience(name) {
  if (!ambCache.has(name)) {
    const frames = bandFrames(wav(join(dir, 'ambience', `ambience-${name}.wav`)));
    ambCache.set(name, BANDS.map((_, b) => frames.reduce((a, f) => a + f[b], 0) / frames.length));
  }
  return ambCache.get(name);
}

const warnPeaks = WARNINGS.map((w) => peakDb(Array.from(wav(join(dir, 'cue', `cue-${w}.wav`)).x)));
const sorted = [...warnPeaks].sort((a, b) => a - b);
const medianWarning = sorted[Math.floor(sorted.length / 2)];
console.log(`Warning figures' peaks: ${sorted[0].toFixed(1)} to ${sorted[sorted.length - 1].toFixed(1)} dBFS, median ${medianWarning.toFixed(1)} dBFS\n`);
console.log('| Cue | Peak | Place | Strongest band | Over the place there | Clearest main band | Over the place there | Heard |');
console.log('|---|---|---|---|---|---|---|---|');
let bad = 0;
for (const [cue, places] of PAIRS) {
  const c = wav(join(dir, 'cue', `cue-${cue}.wav`));
  const frames = bandFrames(c);
  const loud = BANDS.map((_, b) => Math.max(...frames.map((f) => f[b])));
  const pk = peakDb(Array.from(c.x));
  for (const place of places) {
    const a = ambience(place);
    let best = -Infinity;
    let bestBand = 0;
    for (let b = 0; b < BANDS.length; b++) {
      const r = db(loud[b]) - db(a[b]);
      // Only the cue's main bands (within MAIN_DB of its own strongest band).
      if (db(loud[b]) < Math.max(...loud.map(db)) - MAIN_DB) continue;
      if (r > best) {
        best = r;
        bestBand = b;
      }
    }
    const heard = best >= HEARD_DB;
    if (!heard) bad++;
    const top = loud.map(db).indexOf(Math.max(...loud.map(db)));
    const topR = db(loud[top]) - db(a[top]);
    const hz = (b) => Math.round(Math.sqrt(BANDS[b][0] * BANDS[b][1]));
    const sgn = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)} dB`;
    console.log(`| ${cue} | ${pk.toFixed(1)} dBFS | ${place} | ${hz(top)} Hz | ${sgn(topR)} | ${hz(bestBand)} Hz | ${sgn(best)} | ${heard ? 'yes' : 'NO'} |`);
  }
  if (pk > medianWarning) {
    bad++;
    console.log(`  ${cue} peaks over the median warning figure`);
  }
}
if (bad) {
  console.error(`\n${bad} problem(s): a cue not heard over its place, or louder than the warnings.`);
  process.exit(1);
}
