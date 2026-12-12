/**
 * Touch and tablets: the on-screen stick and buttons to the same actions and
 * Intent values the keyboard and gamepad make, multi-touch, touch names in
 * captions, the touch setting, the device class Auto graphics starts from,
 * and photo mode's pinch.
 */
import { describe, expect, it } from 'vitest';
import { defaultBindings, fillKeys, TOUCH_NAMES } from '../../src/input/bindings';
import { stickCurve } from '../../src/input/feel';
import { TOUCH } from '../../src/input/touchConfig';
import { autoStartLevel, deviceClass, touchOn, type DeviceInfo } from '../../src/input/touchMode';
import { BUTTON_ACTION, readStick, TOUCH_BUTTONS, TouchPad } from '../../src/input/touchPad';
import { defaultAccess, parseAccess } from '../../src/ui/accessibility';
import { pinchStep } from '../../src/ui/photoTouch';

const R = TOUCH.stickRadius;

describe('virtual stick', () => {
  it('rests at zero inside the dead zone', () => {
    const s = readStick(R * TOUCH.deadzone * 0.9, 0);
    expect(s.forward).toBe(0);
    expect(s.turn).toBe(0);
    expect(s.easeOff).toBe(false);
    expect(readStick(0, 0)).toMatchObject({ forward: 0, turn: 0, x: 0, y: 0 });
  });

  it('pushing up swims forward at full deflection, straight', () => {
    const s = readStick(0, -R);
    expect(s.forward).toBeCloseTo(1);
    expect(s.turn).toBeCloseTo(0);
    expect(s.y).toBeCloseTo(-1);
  });

  it('is clamped beyond the radius', () => {
    const s = readStick(0, -R * 3);
    expect(s.forward).toBeCloseTo(1);
    expect(Math.hypot(s.x, s.y)).toBeCloseTo(1);
  });

  it('forward grows with deflection (analog, like the trigger)', () => {
    const half = readStick(0, -R * 0.5).forward;
    expect(half).toBeGreaterThan(0.2);
    expect(half).toBeLessThan(0.8);
  });

  it('the angle steers: right is positive, left negative, through the stick curve', () => {
    const right = readStick(R, 0);
    const left = readStick(-R, 0);
    expect(right.turn).toBeCloseTo(1);
    expect(left.turn).toBeCloseTo(-1);
    // Up and to the right: swims and turns, the turn curved like the gamepad's stick (feel.ts).
    const diag = readStick(R * Math.SQRT1_2, -R * Math.SQRT1_2);
    expect(diag.forward).toBeCloseTo(1);
    expect(diag.turn).toBeCloseTo(stickCurve(Math.SQRT1_2), 5);
    expect(diag.turn).toBeLessThan(Math.SQRT1_2);
  });

  it('pushed hard to one side still swims (within the forward arc)', () => {
    expect(readStick(R, 0).forward).toBeGreaterThan(0.9);
  });

  it('pulling straight back eases off and neither swims nor turns', () => {
    const s = readStick(0, R);
    expect(s.easeOff).toBe(true);
    expect(s.forward).toBe(0);
    expect(s.turn).toBe(0);
    expect(readStick(0, R * 0.4).easeOff).toBe(false); // a light pull does nothing
  });
});

describe('TouchPad', () => {
  it('buttons press their own actions', () => {
    expect(BUTTON_ACTION).toEqual({ rise: 'rise', dive: 'dive', burst: 'burst', act: 'act', pass: 'pass', pause: 'pause', details: 'details' });
    for (const b of TOUCH_BUTTONS) {
      const p = new TouchPad();
      expect(p.down(1, b, 0, 0)).toBe(BUTTON_ACTION[b]);
      expect(p.held().has(BUTTON_ACTION[b])).toBe(true);
      p.up(1);
      expect(p.held().size).toBe(0);
    }
  });

  it('the stick floats: its centre is where the finger lands', () => {
    const p = new TouchPad();
    expect(p.down(7, 'stick', 100, 300)).toBeNull();
    expect(p.stickCentre()).toEqual({ x: 100, y: 300 });
    expect(p.stick().forward).toBe(0);
    p.move(7, 100, 300 - R);
    expect(p.stick().forward).toBeCloseTo(1);
    expect(p.held().has('forward')).toBe(true);
    p.up(7);
    expect(p.stickCentre()).toBeNull();
    expect(p.stick().forward).toBe(0);
  });

  it('multi-touch: steer and burst at once, and lifting one keeps the other', () => {
    const p = new TouchPad();
    p.down(1, 'stick', 100, 300);
    p.move(1, 100 + R, 300 - R);
    expect(p.down(2, 'burst', 700, 330)).toBe('burst');
    const held = p.held();
    expect(held.has('burst')).toBe(true);
    expect(held.has('forward')).toBe(true);
    expect(p.stick().turn).toBeGreaterThan(0.5);
    p.up(2);
    expect(p.held().has('burst')).toBe(false);
    expect(p.stick().turn).toBeGreaterThan(0.5);
    p.down(3, 'dive', 640, 360);
    p.down(4, 'act', 760, 220);
    expect([...p.held()].sort()).toEqual(['act', 'dive', 'forward']);
    expect(p.count).toBe(3);
  });

  it('a second finger on the stick is ignored, and two fingers on one button press it once', () => {
    const p = new TouchPad();
    p.down(1, 'stick', 100, 300);
    p.down(2, 'stick', 50, 200);
    expect(p.stickCentre()).toEqual({ x: 100, y: 300 });
    p.move(2, 50, 0); // the ignored finger moves nothing
    expect(p.stick().forward).toBe(0);
    expect(p.down(3, 'burst', 0, 0)).toBe('burst');
    expect(p.down(4, 'burst', 0, 0)).toBeNull();
    p.up(3);
    expect(p.buttonHeld('burst')).toBe(true);
  });

  it('pulling back reports ease off once, for the toggle latches', () => {
    const p = new TouchPad();
    p.down(1, 'stick', 0, 0);
    expect(p.move(1, 0, R)).toBe('easeOff');
    expect(p.move(1, 0, R * 1.1)).toBeNull();
    expect(p.held().has('easeOff')).toBe(true);
    p.move(1, 0, 0);
    expect(p.move(1, 0, R)).toBe('easeOff');
  });

  it('clear lets go of every finger', () => {
    const p = new TouchPad();
    p.down(1, 'stick', 0, 0);
    p.move(1, R, 0);
    p.down(2, 'burst', 0, 0);
    p.clear();
    expect(p.count).toBe(0);
    expect(p.held().size).toBe(0);
    expect(p.stick().turn).toBe(0);
    p.move(1, 0, -R); // a finger that was cleared does nothing until it lands again
    expect(p.stick().forward).toBe(0);
  });
});

describe('captions name the touch controls', () => {
  const b = defaultBindings();
  it('fills placeholders with the on-screen controls on a touch screen', () => {
    expect(fillKeys('Burst {key:burst} now', b, true)).toBe('Burst now');
    expect(fillKeys('Dig {hold:act}', b, true)).toBe('Dig (hold Act)');
    expect(fillKeys('Turn {key:steer}', b, true)).toBe('Turn (the stick)');
    expect(fillKeys('Swim {key:forward}', b, true)).toBe('Swim (push the stick up)');
    expect(fillKeys('Hold {hold:easeOff}', b, true)).toBe('Hold (pull the stick back)');
    expect(fillKeys('Up {hold:rise}', b, true)).toBe('Up (hold Rise)');
  });

  it('keeps the keys on a desktop', () => {
    expect(fillKeys('Burst {key:burst} now', b)).toBe('Burst (Shift) now');
    expect(fillKeys('Turn {key:steer}', b, false)).toBe('Turn (A/D or the mouse)');
  });

  it('every action a caption names has a touch name', () => {
    for (const a of ['steer', 'forward', 'easeOff', 'rise', 'dive', 'burst', 'act', 'pause'] as const) expect(TOUCH_NAMES[a]).toBeTruthy();
  });

  it('an action with no touch control drops out of the text', () => {
    expect(fillKeys('Look around {key:view}.', b, true)).toBe('Look around.');
  });
});

describe('touch setting and device class', () => {
  it('Auto follows the device; On and Off are fixed', () => {
    expect(touchOn('auto', false, false)).toBe(false);
    expect(touchOn('auto', true, false)).toBe(true);
    expect(touchOn('auto', false, true)).toBe(true);
    expect(touchOn('on', false, false)).toBe(true);
    expect(touchOn('off', true, true)).toBe(false);
  });

  it('is kept with the other access options, Auto by default', () => {
    expect(defaultAccess().touchControls).toBe('auto');
    expect(parseAccess({ touchControls: 'on' }).touchControls).toBe('on');
    expect(parseAccess({ touchControls: 'off' }).touchControls).toBe('off');
    expect(parseAccess({ touchControls: 'sometimes' }).touchControls).toBe('auto');
    expect(parseAccess({}).touchControls).toBe('auto');
  });

  const dev = (p: Partial<DeviceInfo>): DeviceInfo => ({ coarse: true, touchPoints: 5, width: 1024, height: 768, cores: 8, memory: 8, ...p });

  it('phones, tablets and desktops', () => {
    expect(deviceClass(dev({ coarse: false, touchPoints: 0, width: 1920, height: 1080 }))).toBe('desktop');
    expect(deviceClass(dev({ coarse: false, touchPoints: 10 }))).toBe('desktop'); // a touch laptop with a mouse
    expect(deviceClass(dev({}))).toBe('tablet');
    expect(deviceClass(dev({ width: 844, height: 390 }))).toBe('phone');
    expect(deviceClass(dev({ cores: 4 }))).toBe('phone');
    expect(deviceClass(dev({ memory: 2 }))).toBe('phone');
    expect(deviceClass(dev({ cores: 0, memory: 0 }))).toBe('tablet'); // unknown is not low
  });

  it('Auto starts at Low on a phone or under software GL, Medium on a tablet, High on a desktop', () => {
    expect(autoStartLevel(dev({ width: 390, height: 844 }), false)).toBe('low');
    expect(autoStartLevel(dev({}), false)).toBe('medium');
    expect(autoStartLevel(dev({ coarse: false, touchPoints: 0 }), false)).toBe('high');
    expect(autoStartLevel(dev({ coarse: false, touchPoints: 0 }), true)).toBe('low');
  });
});

describe('photo mode by touch', () => {
  it('one finger orbits', () => {
    expect(pinchStep([{ id: 1, x: 10, y: 10 }], [{ id: 1, x: 30, y: 5 }])).toEqual({ dx: 20, dy: -5, spread: 0 });
  });

  it('two fingers pinch: apart zooms in, together zooms out', () => {
    const before = [
      { id: 1, x: 100, y: 200 },
      { id: 2, x: 200, y: 200 },
    ];
    const apart = pinchStep(before, [before[0]!, { id: 2, x: 240, y: 200 }])!;
    expect(apart.spread).toBeCloseTo(40);
    expect(apart.dx).toBeCloseTo(20); // the midpoint moved too
    const together = pinchStep(before, [before[0]!, { id: 2, x: 150, y: 200 }])!;
    expect(together.spread).toBeCloseTo(-50);
  });

  it('a finger landing or lifting is not a move', () => {
    expect(pinchStep([], [{ id: 1, x: 0, y: 0 }])).toBeNull();
    expect(pinchStep([{ id: 1, x: 0, y: 0 }], [{ id: 2, x: 5, y: 0 }])).toBeNull();
    expect(pinchStep([{ id: 1, x: 0, y: 0 }, { id: 2, x: 1, y: 1 }, { id: 3, x: 2, y: 2 }], [{ id: 1, x: 0, y: 0 }, { id: 2, x: 1, y: 1 }, { id: 3, x: 3, y: 2 }])).toBeNull();
  });
});
