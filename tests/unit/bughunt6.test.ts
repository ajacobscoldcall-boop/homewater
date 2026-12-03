import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { OceanLife } from '../../src/render/oceanLife';
import { parseSpeechPrefs, Speaker, type SpeechEnv, type UtteranceLike } from '../../src/ui/speech';
import { intent, newWorld } from './helpers';

// Bug hunt 6 (docs/bughunt6.md). Each test would have caught its finding.

describe('bug hunt 6', () => {
  it('seabirds hold still in photo mode: turning the camera with the scene frozen never moves them (finding 2)', () => {
    const { w } = newWorld({ startStage: 3 });
    const life = new OceanLife();
    const cam = new THREE.PerspectiveCamera();
    cam.position.set(0, -12, -8);
    cam.lookAt(10, -12, -8);
    cam.updateMatrixWorld(true);
    life.update(w, 1 / 60, cam);
    const mesh = life.group.children[0] as THREE.InstancedMesh;
    expect(mesh.count).toBeGreaterThan(0);
    const before = Array.from(mesh.instanceMatrix.array);
    // Photo mode: dt 0, the camera swung round to look the other way and back.
    for (const x of [-10, 0, 10]) {
      cam.lookAt(x, -12, x === 0 ? 2 : -8);
      cam.updateMatrixWorld(true);
      life.update(w, 0, cam);
    }
    expect(Array.from(mesh.instanceMatrix.array)).toEqual(before);
  });

  it('a sibling resumed above the falls or at the lake is not told "This is the river" (finding 3)', () => {
    const said = (marker: number) => {
      const { w } = newWorld({ startStage: 4, seed: 7 });
      w.step(intent());
      w.checkpoint = { stageIndex: 4, marker, progress: { ...w.progress } };
      w.die('exhaustion');
      w.drainEvents();
      w.continueWithSibling('B');
      const keys: string[] = [];
      // A few seconds idle, then a few swimming upstream (the river line came as soon as it moved).
      for (let i = 0; i < 600 && w.status === 'playing'; i++) {
        w.step(intent(i > 120 ? { forward: 1 } : {}));
        for (const e of w.drainEvents()) if (e.key) keys.push(e.key);
      }
      return keys;
    };
    expect(said(1)).toContain('return.rightRiver');
    expect(said(2)).not.toContain('return.rightRiver');
    expect(said(3)).not.toContain('return.rightRiver');
  });

  it('the speaker knows which lines were read to their end, so a stage card does not read one again (finding 5)', () => {
    let speaking: UtteranceLike[] = [];
    const env: SpeechEnv = {
      synth: {
        speak: (u: UtteranceLike) => void speaking.push(u),
        cancel: () => {
          const q = speaking;
          speaking = [];
          for (const u of q) u.onerror?.({ error: 'interrupted' });
        },
        getVoices: () => [],
      } as unknown as SpeechEnv['synth'],
      utter: (text) => ({ text, voice: null, rate: 1, volume: 1, lang: '', onend: null, onerror: null }),
      setTimer: () => 0,
      clearTimer: () => undefined,
      now: () => 0,
    };
    const s = new Speaker(env, { level: () => 1, active: () => undefined, recorded: () => false, load: () => ({ ...parseSpeechPrefs(null), on: true }), save: () => undefined });
    // Read to its end: heard.
    s.caption('ocean.homePull', {}, 'science');
    speaking.shift()?.onend?.();
    expect(s.heard('ocean.homePull')).toBe(true);
    // Cut off by a screen line (the next stage card): not heard, so the card reads it.
    s.caption('fry.leave', {}, 'science');
    s.screen('card.place.smolt.0', 'Spring.');
    expect(s.heard('fry.leave')).toBe(false);
    s.newLife();
    expect(s.heard('ocean.homePull')).toBe(false);
  });
});
