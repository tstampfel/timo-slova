import { digits } from '../../content/numbers';
import { cardBox } from '../canvas/ink';
import { leftOf } from '../count/layout';
import { CARD_UNITS } from '../count/result';
import { boxOf } from '../strokes/free';
import { pathToPoints } from '../strokes/path';
import type { Point } from '../types';
import {
  BUBBLE,
  ENGINE,
  onPlate,
  PLATE,
  plateCentre,
  SPEAKER,
  TRAIN,
  WAGON,
  wagonLeft,
  WRITING,
} from './layout';

test('nothing overlaps, and what the child needs ends above 732', () => {
  expect(WRITING.top + WRITING.height).toBeLessThan(732);
  expect(SPEAKER.top + SPEAKER.side).toBeLessThan(732);
  expect(TRAIN.top + TRAIN.height).toBeLessThan(WRITING.top);
  expect(BUBBLE.top).toBeGreaterThan(96); // the house
  expect(BUBBLE.top + BUBBLE.height).toBeLessThan(WAGON.top);
  expect(BUBBLE.left + BUBBLE.width).toBeLessThan(ENGINE.left);
  expect(WRITING.left + WRITING.width).toBeLessThan(SPEAKER.left);
  expect(wagonLeft(5) + WAGON.width).toBeLessThan(ENGINE.left);
  const { left, right } = cardBox(WRITING);
  expect(left).toBeLessThan(-70);
  expect(right).toBeGreaterThan(170);
});

const inkOf = (id: string, dx = 0, size = 1): Point[][] =>
  digits
    .find((digit) => digit.id === id)!
    .strokes.map(({ path }) =>
      pathToPoints(path).map(({ x, y }) => ({ x: x * size + dx, y: y * size })),
    );

test.each(Array.from({ length: 20 }, (_, i) => String(i + 1)))(
  'a written %s fits on the plate, big and in the middle, wherever it was written',
  (number) => {
    const last = digits.find(({ id }) => id === number.at(-1))!;
    const first = digits.find(({ id }) => id === number[0])!;
    const before =
      number.length > 1 ? leftOf(last, first, inkOf(first.id), CARD_UNITS.left + 4) : [];
    for (const [dx, size] of [
      [0, 1],
      [40, 0.7],
      [-20, 1.3],
    ]) {
      const lines = inkOf(last.id, dx, size);
      const to = onPlate(2, last, before, lines);
      const put = (ink: Point[][], { left, top, side }: typeof to.last) =>
        ink.flat().map(({ x, y }) => ({ x: left + (x / 100) * side, y: top + (y / 100) * side }));
      const digitsThere = [put(before, to.before), put(lines, to.last)];
      const box = boxOf(digitsThere.flat());
      const { x, y } = plateCentre(2);
      expect((box.left + box.right) / 2).toBeCloseTo(x);
      expect((box.top + box.bottom) / 2).toBeCloseTo(y);
      expect(box.right - box.left).toBeLessThan(PLATE.width - 9);
      expect(box.bottom - box.top).toBeLessThan(PLATE.height - 9);
      expect(box.bottom - box.top).toBeGreaterThan(35); // as high as the printed ones
      if (before.length > 0) {
        const [left, right] = digitsThere.map(boxOf);
        expect(right.left - left.right).toBeGreaterThan(9); // the width of a line
        // The 2 of 20 is a little smaller, so that it fits beside the 0 on the card: see leftOf.
        const sizes = (left.bottom - left.top) / (right.bottom - right.top);
        expect(sizes).toBeGreaterThan(0.9);
        expect(sizes).toBeLessThan(1.01);
      }
    }
  },
);
