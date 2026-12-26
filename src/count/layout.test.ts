import { letters } from '../../content/letters';
import { digits, numbers } from '../../content/numbers';
import { writingSquare } from '../canvas/ink';
import { TOLERANCE } from '../lesson/scene';
import { boxOf, checkFree, HOME, rightOf } from '../strokes/free';
import { inkAtLimits } from '../strokes/limits';
import { pathToPoints } from '../strokes/path';
import { besideFirst, BOARD, END_BUTTONS, leftOf, pegAt, pegCentres, sideBySide } from './layout';

/** Left and right edge of each digit after it has been moved to its place. */
function edges(value: number) {
  const ids = numbers.find((number) => number.value === value)!.glyphs;
  const glyphs = ids.map((id) => digits.find((digit) => digit.id === id)!);
  return sideBySide(glyphs).map((shift, i) => {
    const xs = glyphs[i].strokes.flatMap(({ path }) => pathToPoints(path).map(({ x }) => x));
    return [Math.min(...xs) + shift, Math.max(...xs) + shift];
  });
}

test.each(numbers.map(({ value }) => value))('%i is centred around 0', (value) => {
  const all = edges(value).flat();
  expect(Math.min(...all) + Math.max(...all)).toBeCloseTo(0);
});

test('the written 1 moves to the left of the 0, however it was written', () => {
  // The left edge of the 0 is 12.
  const [one, zero] = ['1', '0'].map((id) => digits.find((digit) => digit.id === id)!);
  const slanted = [
    { x: 60, y: 0 },
    { x: 40, y: 100 },
  ];
  const small = slanted.map(({ x, y }) => ({ x: x * 0.7 + 60, y: y * 0.7 - 20 }));
  for (const line of [slanted, small]) {
    const [[top, foot]] = leftOf(zero, one, [line]);
    expect([top.x, top.y, foot.x, foot.y].map((at) => Math.round(at * 1e6) / 1e6)).toEqual([
      -12, 0, -32, 100,
    ]);
  }
});

test('a 1 that is too wide for the left of the card gets smaller, so it is not cut off', () => {
  const [one, zero] = ['1', '0'].map((id) => digits.find((digit) => digit.id === id)!);
  // A long nose and a slant, as big as the check allows.
  const wide = [
    { x: 6.5, y: 15 },
    { x: 74, y: -19.5 },
    { x: 37, y: 119.5 },
  ];
  expect(checkFree(wide, one.strokes, 0, [HOME], TOLERANCE).result.ok).toBe(true);
  for (const ink of [[wide], ...inkAtLimits(one.strokes, TOLERANCE)]) {
    const moved = leftOf(zero, one, ink).flat();
    const xs = moved.map(({ x }) => x);
    expect(Math.max(...xs)).toBeCloseTo(-12);
    // The card ends at -41.8, and half of the line is 3.4.
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(-38.01);
  }
  const [nose, top, foot] = leftOf(zero, one, [wide])[0];
  expect((top.x - nose.x) / (foot.y - top.y)).toBeCloseTo(67.5 / 139);
});

test('the digits of 10 stand next to each other without touching', () => {
  const [one, zero] = edges(10);
  // Digit lines are 10 units wide.
  expect(zero[0] - one[1]).toBeGreaterThan(10);
});

test.each([
  [5, { width: 780, height: 152 }],
  [10, { width: 780, height: 232 }],
])('a touch around any of %i pegs finds that peg', (count, board) => {
  const centres = pegCentres(count, board);
  expect(centres).toHaveLength(count);
  centres.forEach(({ x, y }, peg) => {
    expect(pegAt({ x, y }, count, board)).toBe(peg);
    expect(pegAt({ x: x - 70, y: y + 50 }, count, board)).toBe(peg);
    expect(pegAt({ x: x + 70, y: y - 50 }, count, board)).toBe(peg);
  });
});

test('ten pegs are two rows of five', () => {
  const centres = pegCentres(10, { width: 500, height: 200 });
  expect(centres[0]).toEqual({ x: 50, y: 50 });
  expect(centres[4]).toEqual({ x: 450, y: 50 });
  expect(centres[5]).toEqual({ x: 50, y: 150 });
});

test('a touch on the very edge still finds a peg of the board', () => {
  const board = { width: 500, height: 200 };
  expect(pegAt({ x: 500, y: 200 }, 10, board)).toBe(9);
  expect(pegAt({ x: -1, y: -1 }, 10, board)).toBe(0);
});

describe.each(numbers.filter(({ value }) => value >= 10))('the two digits of $value', (number) => {
  const [first, second] = number.glyphs.map((id) => digits.find((digit) => digit.id === id)!);
  const beside = besideFirst(first, second);
  const model = (glyph: typeof first) => glyph.strokes.map(({ path }) => pathToPoints(path));
  const before = leftOf(beside, first, model(first));

  test('the second one stays at its normal place, but for the 0 of 20', () => {
    expect(beside === second).toBe(number.value !== 20);
  });

  test('both have their full size, beside each other on the card', () => {
    const [left, right] = [before, model(beside)].map((ink) => boxOf(ink.flat()));
    for (const { top, bottom } of [left, right]) {
      expect(top).toBeCloseTo(0);
      expect(bottom).toBeCloseTo(100);
    }
    expect(right.left - left.right).toBeCloseTo(24);
    expect(left.left).toBeGreaterThanOrEqual(-38.01);
    expect(right.right).toBeLessThanOrEqual(138); // the card ends at 141.8
  });

  test('the second one can be written there alone, line by line', () => {
    beside.strokes.forEach(({ path }, stroke) => {
      const card = rightOf(before);
      const line = pathToPoints(path);
      const check = checkFree(line, beside.strokes, stroke, [HOME], TOLERANCE, card);
      expect([check.result.ok, check.ignored]).toEqual([true, undefined]);
    });
  });
});

// The card of a game, from the top below its board to 72 above the bottom of the 800 screen.
test.each([
  ['Slušaj i napiši', 108, letters],
  ['Koji nedostaje? and up to 5 cogs', 224, digits],
  ['more than 5 cogs', 304, digits],
])('%s: the round arrow lies on the card, but on no line and no glyph', (_, top, glyphs) => {
  const NEXT_HEIGHT = 80;
  const radius = 96 / 2;
  const right = 1280 - END_BUTTONS.right;
  const bottom = 800 - END_BUTTONS.bottom - NEXT_HEIGHT - END_BUTTONS.gap;
  const middle = { x: right - radius, y: bottom - radius };
  expect(right).toBeLessThan(BOARD.left + BOARD.width);
  expect(bottom - 2 * radius).toBeGreaterThan(top);

  const square = writingSquare({ width: BOARD.width, height: 728 - top });
  const onScreen = ({ x, y }: { x: number; y: number }) => ({
    x: BOARD.left + square.left + (x / 100) * square.side,
    y: top + square.top + (y / 100) * square.side,
  });
  const lineEnd = BOARD.left + BOARD.width / 2 + (356 / 440) * square.side; // see WritingLines
  for (const line of [0, 50, 100]) {
    const { y } = onScreen({ x: 0, y: line });
    const away = Math.hypot(Math.max(middle.x - lineEnd, 0), middle.y - y);
    expect(away).toBeGreaterThan(radius + 10);
  }
  // As they are drawn at their normal place, with half of the line's width.
  const ink = (15 / 440) * square.side;
  for (const { strokes } of glyphs) {
    for (const point of strokes.flatMap(({ path }) => pathToPoints(path)).map(onScreen)) {
      expect(Math.hypot(middle.x - point.x, middle.y - point.y)).toBeGreaterThan(radius + ink);
    }
  }
});
