import { digits } from '../../content/numbers';
import { letters } from '../../content/letters';
import type { Point, Stroke } from '../types';
import { bringHome, wayHome } from './home';
import { inkAtLimits } from './limits';
import { pathToPoints } from './path';

const strokesOf = (id: string) => letters.find((letter) => letter.id === id)!.strokes;
const model = (strokes: Stroke[]) => strokes.map(({ path }) => pathToPoints(path));
const change = (ink: Point[][], by: (at: Point) => Point) => ink.map((line) => line.map(by));

function box(ink: Point[][]) {
  const [xs, ys] = [ink.flat().map(({ x }) => x), ink.flat().map(({ y }) => y)];
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  return {
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    side: Math.max(right - left, bottom - top),
  };
}

function expectSame(ink: Point[][], other: Point[][]) {
  expect(ink.map((line) => line.length)).toEqual(other.map((line) => line.length));
  const gaps = ink.flatMap((line, i) =>
    line.map(({ x, y }, k) => Math.hypot(x - other[i][k].x, y - other[i][k].y)),
  );
  expect(Math.max(...gaps)).toBeLessThan(1e-6);
}

test.each<[string, string, (at: Point) => Point]>([
  ['A', '40 units to the right', ({ x, y }) => ({ x: x + 40, y })],
  ['A', 'at 60 % in a corner', ({ x, y }) => ({ x: x * 0.6 - 40, y: y * 0.6 - 25 })],
  ['O', 'at 130 %', ({ x, y }) => ({ x: x * 1.3 - 15, y: y * 1.3 - 15 })],
])('an %s %s comes home', (id, _, by) => {
  const letter = model(strokesOf(id));
  expectSame(bringHome(change(letter, by), strokesOf(id)), letter);
});

test('a letter at the normal place stays there', () => {
  for (const { strokes } of [...letters, ...digits]) {
    expectSame(bringHome(model(strokes), strokes), model(strokes));
  }
});

test('a thin or slanted I is not blown up, and stays slanted', () => {
  const slanted = [
    [
      { x: 90, y: 10 },
      { x: 70, y: 90 },
    ],
  ];
  expect(wayHome(slanted, strokesOf('I')).scale).toBeCloseTo(1.25);
  expectSame(bringHome(slanted, strokesOf('I')), [
    [
      { x: 62.5, y: 0 },
      { x: 37.5, y: 100 },
    ],
  ]);
});

test('all lines move together, also when some strokes have no line of their own', () => {
  const [stem, bowl] = model(strokesOf('D'));
  const inOneGo = [[...stem].reverse().concat(bowl), []];
  const aside = change(inOneGo, ({ x, y }) => ({ x: x * 0.7 + 50, y: y * 0.7 }));
  expectSame(bringHome(aside, strokesOf('D')), inOneGo);
});

test('from wherever the check allows it, the ink has the middle and the size of the letter', () => {
  for (const { strokes } of [...letters, ...digits]) {
    const home = box(model(strokes));
    for (const ink of inkAtLimits(strokes, 20)) {
      const { x, y, side } = box(bringHome(ink, strokes));
      expect(x).toBeCloseTo(home.x);
      expect(y).toBeCloseTo(home.y);
      expect(side).toBeCloseTo(home.side);
    }
  }
});

// The ink is compared with the usual strokes, whichever way the child used.
test('a letter written in another way comes home just the same', () => {
  const others = letters.flatMap(({ strokes, otherWays = [] }) =>
    otherWays.map((way) => ({ strokes, way })),
  );
  expect(others.length).toBeGreaterThanOrEqual(3); // of U
  for (const { strokes, way } of others) {
    const aside = change(model(way), ({ x, y }) => ({ x: x * 0.7 + 60, y: y * 0.7 - 20 }));
    expectSame(bringHome(aside, strokes), model(way));
    for (const ink of inkAtLimits(way, 20)) {
      const { x, y, side } = box(bringHome(ink, strokes));
      expect([x, y, side].map((at) => Math.round(at * 1e6) / 1e6)).toEqual([50, 50, 100]);
    }
  }
});
