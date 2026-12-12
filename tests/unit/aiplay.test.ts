// The AI play harness's pure parts (tests/aiplay/README.md): key names and the text it prints.
import { describe, expect, it } from 'vitest';
import { formatScreen, keyName, parseKeys, parsePoint } from '../aiplay/screenText.mjs';

describe('aiplay harness', () => {
  it('turns key names into Playwright keys', () => {
    expect(keyName('w')).toBe('KeyW');
    expect(keyName('D')).toBe('KeyD');
    expect(keyName('space')).toBe('Space');
    expect(keyName('esc')).toBe('Escape');
    expect(keyName('ShiftLeft')).toBe('ShiftLeft');
    expect(keyName('3')).toBe('Digit3');
    expect(parseKeys('W,D')).toEqual(['KeyW', 'KeyD']);
    expect(parseKeys('W+shift')).toEqual(['KeyW', 'Shift']);
    expect(parseKeys(undefined)).toEqual([]);
    expect(parsePoint('10,20')).toEqual([10, 20]);
    expect(() => parsePoint('10')).toThrow();
  });

  it('prints regions in a player-first order with rings and buttons', () => {
    const out = formatScreen(
      'turn 1',
      {
        title: 'Homewater',
        text: [
          { id: 'guide', parts: ['Field guide · step 1 of 8', 'Face into the flow'] },
          { id: 'screen', parts: ['Spring', 'The creek'] },
          { id: 'hud-vitals-wrap', parts: ['yolk'] },
        ],
        rings: ['yolk 80%', 'energy 40% (low)'],
        controls: [{ region: 'screen', name: 'Play', flags: ['focused'] }],
      },
      'card',
    );
    const lines = out.split('\n');
    expect(lines[0]).toBe('turn 1');
    expect(lines[1]).toBe('mode: card');
    expect(lines[2]).toBe('SCREEN: Spring / The creek');
    expect(lines[3]).toBe('GUIDE: Field guide · step 1 of 8 / Face into the flow');
    expect(out).toContain('RINGS: yolk 80% | energy 40% (low)');
    expect(out).toContain('BUTTONS SCREEN: [Play ·focused]');
    expect(out).not.toContain('yolk\n');
  });
});
