import { digits, numbers } from '../../content/numbers';
import { pathToPoints } from '../strokes/path';
import { leftOf, pegAt, pegCentres, sideBySide } from './layout';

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
  const zero = digits.find(({ id }) => id === '0')!; // its left edge is 12
  const slanted = [
    { x: 70, y: 0 },
    { x: 40, y: 100 },
  ];
  expect(leftOf(zero, [slanted])).toEqual([
    [
      { x: -12, y: 0 },
      { x: -42, y: 100 },
    ],
  ]);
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
