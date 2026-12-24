import type { Point } from '../types';
import { cancel, drag, EMPTY_INK, type Ink, lift, press, toUnits } from './ink';

const p = (x: number, y: number): Point => ({ x, y });

// A line from (10,10) to (10,50) whose pointer has just been lifted.
function liftedLine(pen: boolean): Ink {
  const pressed = press(EMPTY_INK, 0, pen, p(10, 10)).ink;
  return lift(drag(pressed, 0, p(10, 50)), 0);
}

describe('toUnits', () => {
  const card = { width: 808, height: 648 }; // the card in docs/design/Main.dc.html

  test('0-100 is the square between the writing lines', () => {
    expect(toUnits(p(184, 104), card)).toEqual(p(0, 0));
    expect(toUnits(p(624, 544), card)).toEqual(p(100, 100));
  });

  test.each([
    { width: 404, height: 324 },
    { width: 1600, height: 648 },
    { width: 808, height: 1200 },
  ])('the square stays centred with one scale in a $width x $height card', (size) => {
    const centre = p(size.width / 2, size.height / 2);
    const side = 440 * Math.min(size.width / 808, size.height / 648);
    const corner = toUnits(p(centre.x + side / 2, centre.y + side / 2), size);
    expect(toUnits(centre, size)).toEqual(p(50, 50));
    expect(corner.x).toBeCloseTo(100);
    expect(corner.y).toBeCloseTo(100);
  });

  test('points outside the square go below 0 and above 100', () => {
    const outside = toUnits(p(140, 588), card);
    expect(outside.x).toBeCloseTo(-10);
    expect(outside.y).toBeCloseTo(110);
  });
});

describe('one pointer draws', () => {
  test('the first pointer collects points', () => {
    const { ink, finished } = press(EMPTY_INK, 0, false, p(1, 2));
    expect(finished).toBeNull();
    expect(drag(ink, 0, p(3, 4)).line).toEqual([p(1, 2), p(3, 4)]);
  });

  test('a second pointer cannot press, draw or lift', () => {
    const { ink } = press(EMPTY_INK, 0, false, p(1, 2));
    expect(press(ink, 1, false, p(50, 50))).toEqual({ ink, finished: null });
    expect(drag(ink, 1, p(50, 50))).toEqual(ink);
    expect(lift(ink, 1)).toEqual(ink);
  });

  test('a touch is ignored while a pen line waits to be joined', () => {
    const ink = liftedLine(true);
    expect(press(ink, 0, false, p(10, 51))).toEqual({ ink, finished: null });
  });
});

describe('joining a short lift', () => {
  test('a press near the end of the line continues it', () => {
    const { ink, finished } = press(liftedLine(false), 3, false, p(12, 54));
    expect(finished).toBeNull();
    expect(drag(ink, 3, p(12, 90)).line).toEqual([p(10, 10), p(10, 50), p(12, 54), p(12, 90)]);
  });

  test('a press far from the end finishes the line and starts a new one', () => {
    const { ink, finished } = press(liftedLine(false), 0, false, p(60, 10));
    expect(finished).toEqual([p(10, 10), p(10, 50)]);
    expect(ink.line).toEqual([p(60, 10)]);
  });

  test('a pen does not continue a line made by touch', () => {
    const { ink, finished } = press(liftedLine(false), 0, true, p(10, 51));
    expect(finished).toEqual([p(10, 10), p(10, 50)]);
    expect(ink.line).toEqual([p(10, 51)]);
  });
});

describe('cancel', () => {
  test('drops the line being drawn, such as a palm before the pen lands', () => {
    expect(cancel(press(EMPTY_INK, 0, false, p(1, 2)).ink)).toEqual(EMPTY_INK);
  });

  test('keeps a lifted line that waits to be joined', () => {
    const ink = liftedLine(true);
    expect(cancel(ink)).toEqual(ink);
  });
});
