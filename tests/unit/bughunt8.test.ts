/**
 * Bug hunt 8 (docs/bughunt8.md): each finding fixed here has a case that failed on the code before it.
 */
import { describe, expect, it } from 'vitest';
import { CaptionQueue } from '../../src/app/captionQueue';
import { layoutMarkers, placedMemory, type Box, type Placed } from '../../src/ui/markerLayout';
import flipFrames from './fixtures/bughunt8-marker-flip.json';
import { captionTier } from '../../src/app/captionConfig';
import { defaultBindings, fillKeys, NO_KEY_HINT, parse } from '../../src/input/bindings';
import captions from '../../src/data/captions.json';
import { deathLead } from '../../src/ui/lineageView';
import { caption, DEATH_TITLES } from '../../src/ui/text';
import { intent, newWorld } from './helpers';
import { directionCues } from '../../src/app/screens/play';
import { narrationText } from '../../src/ui/text';
import { behindLabels, placeOnScreen, threatMarkers } from '../../src/ui/vitals';
import type { ActiveThreat } from '../../src/render/threats';

describe('bug hunt 8', () => {
  it('a player whose own R took the pass key is told where to set one, not "(—)" (review 8, open item 11)', () => {
    // Their R is bound to burst; stored bindings replayed over the defaults leave `pass` with no key.
    const b = parse({ v: 1, keys: { burst: ['KeyR'] } });
    expect(b.pass).toEqual([]);
    const raw = 'Eggs covered. Guard on, or let the season pass {key:pass}: the rest plays out.';
    const text = fillKeys(raw, b);
    expect(text).not.toContain('—');
    expect(text).toContain(NO_KEY_HINT);
    // The real offer, too.
    const offer = (captions as unknown as { captions: Record<string, string> }).captions['spawn.seasonPass'];
    expect(offer).toContain('{key:pass}');
    expect(fillKeys(offer!, b)).not.toContain('(—)');
    // With the default keys the offer names R as before.
    expect(fillKeys(raw, defaultBindings())).toContain('(R)');
  });

  it("the extinction screen's cause line never opens its plain text with a stray full stop (coordinator's lead)", () => {
    // "Taken by a seal / . Seals gather…": the bold cause, then the science line's remainder starting with ".".
    const seal = deathLead(DEATH_TITLES.seal, caption('death.seal')!);
    expect(seal.bold).toBe('Taken by a seal.');
    expect(seal.rest.startsWith(' Seals gather')).toBe(true);
    // Every cause: the plain part never starts with punctuation, and bold + rest is the whole line.
    for (const [cause, title] of Object.entries(DEATH_TITLES)) {
      const line = caption(`death.${cause}`) ?? '';
      const d = deathLead(title, line);
      expect(d.rest, cause).not.toMatch(/^[.,;:!?]/);
      expect((d.bold + d.rest).replace(/^ /, ''), cause).toBe(line.startsWith(title) ? line : `${title} ${line}`.trim());
    }
  });

  it('a marker for something behind the camera says "behind", not only an arrow pinned at the bottom (coordinator\'s lead)', () => {
    // A seal straight behind the camera, a little below its height: projected, it lands mirrored near the middle.
    const p = placeOnScreen({ x: 0.52, y: 0.42, behind: true });
    expect(p.off).toBe(true);
    expect(p.y).toBeGreaterThan(0.75); // pinned at the bottom edge, its arrow pointing down
    const project = () => ({ x: 0.52, y: 0.42, behind: true });
    const t = { id: 1, kind: 'seal', marker: { x: 0, y: 0, z: 0 }, at: { x: 0, y: 0, z: 0 }, label: 'seal', hot: true } as unknown as ActiveThreat;
    const ms = behindLabels(threatMarkers([t], project));
    expect(ms[0]!.label).toBe('seal · behind');
    // In front, nothing changes; and a label is never marked twice.
    const front = behindLabels(threatMarkers([t], () => ({ x: 0.5, y: 0.98, behind: false })));
    expect(front[0]!.label).toBe('seal');
    expect(behindLabels(ms)[0]!.label).toBe('seal · behind');
    expect(behindLabels([{ label: '', behind: true }])[0]!.label).toBe('behind');
  });

  it('in a warm year the lake is named before its cool deep water (the queue had ranked the do-line first)', () => {
    const q = new CaptionQueue();
    const item = (id: string, at: number) => ({ id, vars: {}, tier: captionTier(id), text: id, at });
    // A bear's warning on screen; the lake's line comes, then the refuge line a moment later.
    q.push(item('return.bearAgain', 0), 0);
    q.tick(0);
    q.push(item('return.lake.enter', 500), 500);
    q.push(item('return.lake.coolDeep', 900), 900);
    const shown: string[] = [];
    for (let t = 0; t < 40_000; t += 100) for (const ev of q.tick(t)) if (ev.type === 'show') shown.push(ev.item.id);
    expect(shown.indexOf('return.lake.enter')).toBeGreaterThanOrEqual(0);
    expect(shown.indexOf('return.lake.enter')).toBeLessThan(shown.indexOf('return.lake.coolDeep'));
  });

  it('on a touch screen a marker moved off a HUD box does not swap between two places every frame', () => {
    // Recorded in the built game (Pixel 7 sideways, the redd sites as the female swims along the bank, the old
    // layout): three frames in a row, the "fine gravel · quiet" ring went right of the Field guide box, then above
    // it, then right again, 200 px each way.
    const run = (memory: boolean) => {
      let prev = new Map<string, { x: number; y: number }>();
      const ys: number[] = [];
      for (const f of flipFrames as { ms: Placed[]; keep: Box[]; vw: number; vh: number }[]) {
        const ms = layoutMarkers(f.ms.map((m) => ({ ...m })), f.keep, f.vw, f.vh, memory ? prev : undefined);
        prev = placedMemory(ms);
        ys.push(ms.find((m) => m.label === 'fine gravel · quiet')!.y);
      }
      return ys;
    };
    const swaps = (ys: number[]) => ys.filter((y, i) => i > 0 && Math.abs(y - ys[i - 1]!) > 0.1).length;
    expect(swaps(run(false))).toBe(2); // there and back
    expect(swaps(run(true))).toBeLessThanOrEqual(1); // one move, then it stays
  });

  it('a sibling resumed above the falls is not hooked or taken in its first seconds while the player gets going', () => {
    // The resume harness: an idle sibling there drifted back 4 u into the next pool's lure in 4 s (landed at 6.6 s,
    // Wild seed 6) or down to the lip bear (Field guide seed 5, 7.9 s).
    for (const difficulty of ['wild', 'fieldGuide'] as const) {
      for (let seed = 1; seed <= 8; seed++) {
        const { w } = newWorld({ seed, difficulty });
        w.debugJumpTo(4);
        w.checkpoint = { stageIndex: 4, marker: 2, progress: { ...w.progress } };
        w.die('exhaustion');
        w.continueWithSibling('Sib');
        const x0 = w.body.pos.x;
        const hold = w.p.get('return.resumeHold');
        let hooked = false;
        for (let i = 0; i < 60 * (hold - 0.5) && w.status === 'playing'; i++) {
          w.step(intent());
          hooked ||= w.live('lure').some((l) => l.state === 'hooked');
        }
        expect(w.status, `${difficulty} seed ${seed}: ${w.deathCause}`).toBe('playing');
        expect(hooked, `${difficulty} seed ${seed}`).toBe(false);
        // It held its place; the first stroke lets it go.
        expect(Math.abs(w.body.pos.x - x0)).toBeLessThan(0.5);
        for (let i = 0; i < 60; i++) w.step(intent({ forward: 1 }));
        expect(w.body.pos.x, `${difficulty} seed ${seed}`).toBeGreaterThan(x0 + 1);
      }
    }
  });

  it('read aloud, a hunter\'s direction names the hunter, not its marker\'s "· dive" (smolt run, Wild phone life)', () => {
    // Heard in the built game: "Bird · dive ahead.", "Seal · burst across to your left." The marker's label gained what
    // to do (the lake and smolt-run predator fixes); the spoken direction took the whole label.
    const { w } = newWorld({ seed: 3 });
    w.debugJumpTo(2);
    const t = { id: 7, kind: 'birdShadow', marker: { ...w.body.pos }, at: { ...w.body.pos }, label: 'bird · dive', hot: true } as unknown as ActiveThreat;
    const cues = directionCues(w, [t], [], null, '', () => ({ x: 0.5, y: 0.5, behind: false }));
    const cue = cues.find((c) => c.id === 'hud.cue.threat')!;
    expect(cue.what).toBe('Bird');
    const said = narrationText(cue.id, { what: cue.what ?? '', where: 'ahead' }) ?? '';
    expect(said).not.toContain('·');
  });
});
