import { digits, numbers } from '../../content/numbers';
import { pathToPoints } from '../strokes/path';
import { sideBySide } from './layout';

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

test('the digits of 10 stand next to each other without touching', () => {
  const [one, zero] = edges(10);
  // Digit lines are 10 units wide.
  expect(zero[0] - one[1]).toBeGreaterThan(10);
});
