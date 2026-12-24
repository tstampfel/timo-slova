import type { Point } from '../types';
import {
  cancel,
  drag,
  EMPTY_INK,
  finish,
  hover,
  type Ink,
  lift,
  press as pressAt,
  toUnits,
} from './ink';

const p = (x: number, y: number): Point => ({ x, y });

const LIFTED = 1000; // when liftedLine was lifted

// A press shortly after that lift, unless a time is given.
const press = (ink: Ink, id: number, pen: boolean, point: Point, now = LIFTED + 100) =>
  pressAt(ink, id, pen, point, now);

// A line from (10,10) to (10,50) whose pointer has just been lifted.
function liftedLine(pen: boolean): Ink {
  const pressed = press(EMPTY_INK, 0, pen, p(10, 10)).ink;
  return lift(drag(pressed, 0, p(10, 50)), 0, LIFTED);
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
    const ink = drag(press(EMPTY_INK, 0, false, p(1, 2)).ink, 0, p(1, 5));
    expect(press(ink, 1, false, p(50, 50))).toEqual({ ink, finished: null });
    expect(drag(ink, 1, p(50, 50))).toEqual(ink);
    expect(lift(ink, 1, LIFTED)).toEqual(ink);
  });
});

describe('a resting hand', () => {
  const HAND = 0;
  const FINGER = 1;
  const resting = drag(press(EMPTY_INK, HAND, false, p(80, 90)).ink, HAND, p(82, 90));

  test('gives the drawing to a finger, and its mark is dropped', () => {
    const { ink, finished } = press(resting, FINGER, false, p(10, 10));
    expect(finished).toBeNull();
    expect(finish(drag(ink, FINGER, p(10, 50))).finished).toEqual([p(10, 10), p(10, 50)]);
  });

  test('stays ignored across three lines, also when it moves and lifts', () => {
    let ink = resting;
    for (const x of [10, 30, 50]) {
      ink = press(ink, FINGER, false, p(x, 10)).ink;
      ink = drag(drag(ink, HAND, p(70, 60)), FINGER, p(x, 50));
      ink = drag(lift(ink, FINGER, LIFTED), HAND, p(80, 90));
      const next = finish(ink);
      expect(next.finished).toEqual([p(x, 10), p(x, 50)]);
      ink = next.ink;
    }
    expect(drag(ink, HAND, p(10, 10))).toBe(ink);
    expect(lift(ink, HAND, LIFTED)).toBe(ink);
  });

  test('that comes down in the middle of a line does not stop it', () => {
    const line = drag(press(EMPTY_INK, FINGER, false, p(10, 10)).ink, FINGER, p(10, 13));
    expect(press(line, 2, false, p(80, 90))).toEqual({ ink: line, finished: null });
  });

  test('that went 3 units and came back keeps the drawing', () => {
    const back = drag(drag(resting, HAND, p(83, 90)), HAND, p(80, 90));
    expect(press(back, FINGER, false, p(10, 10)).ink).toBe(back);
  });

  test('of two quick fingers the second one draws', () => {
    const first = press(EMPTY_INK, 0, false, p(10, 10)).ink;
    const { ink, finished } = press(first, 1, false, p(50, 10));
    expect(finished).toBeNull();
    const both = drag(drag(ink, 0, p(10, 50)), 1, p(50, 50));
    expect(both.line).toEqual([p(50, 10), p(50, 50)]);
  });

  test('leaves nothing behind when the finger only taps', () => {
    const tap = lift(press(resting, FINGER, false, p(10, 10)).ink, FINGER, LIFTED);
    expect(finish(tap)).toEqual({ ink: EMPTY_INK, finished: null });
  });

  describe('that joined a lifted line', () => {
    const joined = press(liftedLine(false), HAND, false, p(12, 54)).ink; // at LIFTED + 100

    test('hands over the lifted part when the finger starts elsewhere', () => {
      const { ink, finished } = press(joined, FINGER, false, p(60, 10));
      expect(finished).toEqual([p(10, 10), p(10, 50)]);
      expect(ink.line).toEqual([p(60, 10)]);
    });

    test('lets the finger continue the lifted part, without the mark of the hand', () => {
      const { ink, finished } = press(joined, FINGER, false, p(10, 52), LIFTED + 200);
      expect(finished).toBeNull();
      expect(ink.line).toEqual([p(10, 10), p(10, 50), p(10, 52)]);
      expect(press(ink, 2, false, p(60, 10)).finished).toEqual([p(10, 10), p(10, 50)]);
    });

    test('does not join a new line that starts there much later', () => {
      const { ink, finished } = press(joined, FINGER, false, p(10, 52), LIFTED + 2000);
      expect(finished).toEqual([p(10, 10), p(10, 50)]);
      expect(ink.line).toEqual([p(10, 52)]);
    });

    test('keeps the drawing once it has moved 3 units itself', () => {
      const moved = drag(joined, HAND, p(12, 57));
      expect(press(moved, FINGER, false, p(60, 10)).ink).toBe(moved);
    });
  });

  test('does not take the drawing from a pen that has just come down', () => {
    const pen = press(EMPTY_INK, 0, true, p(10, 10)).ink;
    expect(press(pen, 1, false, p(80, 90)).ink).toBe(pen);
  });
});

describe('a pen in use', () => {
  const penLifted = 1000;
  const afterPen = finish(liftedLine(true)).ink; // lifted at 1000
  const seconds = (n: number) => penLifted + n * 1000;
  const palm = (ink: Ink, now: number) => press(ink, 0, false, p(70, 90), now).ink;

  test('ignores a touch while its line waits to be joined', () => {
    const ink = liftedLine(true);
    expect(press(ink, 0, false, p(10, 51))).toEqual({ ink, finished: null });
  });

  test.each([1, 9])('ignores a palm %i s after the pen', (n) => {
    expect(palm(afterPen, seconds(n))).toBe(afterPen);
  });

  test('lets a finger draw 11 s after the pen', () => {
    expect(palm(afterPen, seconds(11)).line).toEqual([p(70, 90)]);
  });

  test('ignores a palm that came down at 9 s until it lifts', () => {
    const ink = drag(palm(afterPen, seconds(9)), 0, p(70, 40));
    expect(lift(ink, 0, seconds(11))).toBe(afterPen);
  });

  test('starts the time again with every pen contact', () => {
    const second = lift(press(afterPen, 0, true, p(5, 5), seconds(8)).ink, 0, seconds(9));
    expect(palm(finish(second).ink, seconds(18)).line).toEqual([]);
  });

  test('starts the time when the pen hovers', () => {
    expect(palm(hover(EMPTY_INK, seconds(0)), seconds(9)).line).toEqual([]);
  });

  test('starts the time when Android cancels the pen', () => {
    const cancelled = cancel(press(EMPTY_INK, 0, true, p(1, 2)).ink, seconds(0));
    expect(palm(cancelled, seconds(1)).line).toEqual([]);
  });

  test('takes over from a touch that is drawing, which is never handed over', () => {
    const touch = drag(press(EMPTY_INK, 0, false, p(1, 2)).ink, 0, p(1, 60));
    const { ink, finished } = press(touch, 1, true, p(50, 0));
    expect(finished).toBeNull();
    expect(finish(drag(ink, 1, p(50, 90))).finished).toEqual([p(50, 0), p(50, 90)]);
  });

  test('takes over from a joined touch that Android cancelled', () => {
    const joined = press(liftedLine(false), 3, false, p(12, 54)).ink;
    const { ink, finished } = press(cancel(joined, seconds(0.2)), 0, true, p(10, 51));
    expect(finished).toBeNull();
    expect(ink.line).toEqual([p(10, 51)]);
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
});

describe('finish', () => {
  const draw = (...points: Point[]) =>
    points
      .slice(1)
      .reduce((ink, point) => drag(ink, 0, point), press(EMPTY_INK, 0, false, points[0]).ink);

  test('hands over the waiting line and leaves no line behind', () => {
    const { ink, finished } = finish(liftedLine(false));
    expect(finished).toEqual([p(10, 10), p(10, 50)]);
    expect(ink).toEqual(EMPTY_INK);
  });

  test('drops an accidental tap', () => {
    expect(finish(draw(p(10, 10)))).toEqual({ ink: EMPTY_INK, finished: null });
    expect(finish(draw(p(10, 10), p(11, 10))).finished).toBeNull();
  });

  test('drops a tap that trembles in place', () => {
    expect(finish(draw(p(10, 10), p(12, 10), p(10, 10), p(12, 10))).finished).toBeNull();
  });

  test('keeps a line of 3 units', () => {
    expect(finish(draw(p(10, 10), p(13, 10))).finished).toHaveLength(2);
  });

  test('joins before it judges the length', () => {
    const first = lift(draw(p(10, 10), p(12, 10)), 0, LIFTED);
    const joined = drag(press(first, 0, false, p(12, 10)).ink, 0, p(14, 10));
    expect(finish(joined).finished).toHaveLength(4);
  });

  test('drops a tap that is followed by a press elsewhere', () => {
    const tap = lift(draw(p(10, 10)), 0, LIFTED);
    expect(press(tap, 0, false, p(60, 10)).finished).toBeNull();
  });
});

describe('cancel', () => {
  test('drops the line being drawn, such as a palm before the pen lands', () => {
    expect(cancel(press(EMPTY_INK, 0, false, p(1, 2)).ink, LIFTED)).toEqual(EMPTY_INK);
  });

  test('keeps a lifted line that waits to be joined', () => {
    const ink = liftedLine(true);
    expect(cancel(ink, LIFTED)).toEqual(ink);
  });

  test('of a joined press keeps the part that was already lifted', () => {
    const joined = drag(press(liftedLine(false), 3, false, p(12, 54)).ink, 3, p(12, 90));
    const ink = cancel(joined, LIFTED + 200);
    expect(ink.pointer).toBeNull();
    expect(finish(ink).finished).toEqual([p(10, 10), p(10, 50)]);
  });

  test('of a new line after a joined one drops all of it', () => {
    const joined = press(liftedLine(false), 3, false, p(12, 54)).ink;
    const { ink } = press(lift(joined, 3, LIFTED + 200), 0, false, p(60, 10));
    expect(cancel(ink, LIFTED + 300).line).toEqual([]);
  });
});
