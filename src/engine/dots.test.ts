import { freshProgress } from '../storage/progress';
import type { Point } from '../types';
import {
  connectDotsOpen,
  follow,
  howManyDots,
  nextPicture,
  NO_WAY,
  pickDots,
  startsRight,
  type Way,
} from './dots';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

const withNumbers = (numbers: number[]) => ({ ...freshProgress(), numbers });

test('the game opens when 1-5 are finished', () => {
  expect(connectDotsOpen(withNumbers([]))).toBe(false);
  expect(connectDotsOpen(withNumbers([1, 2, 3, 4]))).toBe(false);
  expect(connectDotsOpen(withNumbers([5, 4, 3, 2, 1]))).toBe(true);
});

test.each([
  [[1, 2, 3, 4, 5], 5],
  [[1, 2, 3, 4, 5, 6, 7], 7],
  [[1, 2, 3, 4, 5, 6, 7, 8, 9, 0], 9],
  [[1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 10], 10],
  [[1, 2, 3, 4, 5, 7, 8], 5], // 6 is not finished, so no dot after it either
  [[0, 2, 3, 4, 5], 0],
  [[1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 10, 11], 11],
  [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15], 13],
  [Array.from({ length: 21 }, (_, i) => i), 20],
])('with %j finished a picture has %i dots', (numbers, dots) => {
  expect(howManyDots(withNumbers(numbers))).toBe(dots);
});

test('a point is only in the pictures with its number of dots', () => {
  const points = [
    { x: 1, y: 0 },
    { x: 2, y: 0, from: 7 },
    { x: 3, y: 0, to: 6 },
    { x: 4, y: 0, from: 6, to: 7 },
  ];
  const at = (count: number) => pickDots(points, count).map(({ x }) => x);
  expect([5, 6, 7, 8].map(at)).toEqual([
    [1, 3],
    [1, 3, 4],
    [1, 2, 4],
    [1, 2],
  ]);
});

test('the pictures follow each other, and after the last one comes the first', () => {
  const ids = ['house', 'fish', 'star'];
  expect(nextPicture(ids)).toBe('house');
  expect(nextPicture(ids, 'house')).toBe('fish');
  expect(nextPicture(ids, 'star')).toBe('house');
  expect(nextPicture(ids, 'no longer there')).toBe('house');
});

// A square, 200 on each side.
const DOTS: Point[] = [
  { x: 0, y: 0 },
  { x: 200, y: 0 },
  { x: 200, y: 200 },
  { x: 0, y: 200 },
];
const at = (reached: number): Way => ({
  reached,
  lines: Array.from({ length: Math.max(reached - 1, 0) }, (_, i) => [DOTS[i], DOTS[i + 1]]),
});
const line = (...points: [number, number][]) => points.map(([x, y]) => ({ x, y }));
/** What is kept of a line from one dot to the next: it is led to the centres of both. */
const kept = (dots: Point[], from: number, ...points: [number, number][]) => [
  dots[from - 1],
  ...line(...points),
  dots[from],
];
const [TOUCH, STEP] = [40, 13];
const run = (way: Way, ...points: [number, number][]) =>
  follow(DOTS, way, line(...points), TOUCH, STEP);

test('a line starts at the first dot, and then at the dot reached last', () => {
  const starts = (way: Way, x: number, y: number) => startsRight(DOTS, way, { x, y }, TOUCH);
  expect(starts(NO_WAY, 40, 0)).toBe(true);
  expect(starts(NO_WAY, 41, 0)).toBe(false);
  expect(starts(NO_WAY, 200, 0)).toBe(false);
  expect(starts(at(2), 200, 25)).toBe(true);
  expect(starts(at(2), 0, 0)).toBe(false); // it has a line already
  expect(starts(at(2), 200, 200)).toBe(false); // the next one
  expect(starts(at(2), 100, 0)).toBe(false);
});

test('nothing starts any more when all dots are reached', () => {
  expect(startsRight(DOTS, at(4), DOTS[3], TOUCH)).toBe(false);
});

test('a line at the first dot reaches it', () => {
  const { way, rest } = run(NO_WAY, [5, 5], [40, 0]);
  expect(way).toEqual({ reached: 1, lines: [] });
  expect(rest).toEqual(line([5, 5], [40, 0]));
});

test('a line reaches the next dot when it touches it, and not before', () => {
  const before = at(1);
  const short = run(before, [0, 0], [159, 0]);
  expect(short.way).toBe(before);
  expect(short.rest).toEqual(line([0, 0], [159, 0]));
  expect(run(before, [0, 0], [160, 0])).toEqual({
    way: { reached: 2, lines: [kept(DOTS, 1, [0, 0], [160, 0])] },
    rest: line([160, 0], [160, 0]),
  });
});

test('one point between two close dots reaches only the first of them', () => {
  const close = [0, 200, 275].map((x) => ({ x, y: 0 }));
  const past = (...points: [number, number][]) =>
    follow(close, at(1), line(...points), TOUCH, STEP).way.reached;
  expect(past([0, 0], [237, 100], [237, 10])).toBe(2);
  expect(past([0, 0], [237, 100], [237, 10], [240, 0])).toBe(2);
  expect(past([0, 0], [237, 100], [237, 10], [255, 0])).toBe(3);
  expect(past([0, 0], [236, 0])).toBe(3); // drawn on from the one before until it touches
});

test('a start between two close dots belongs to the one before', () => {
  const close = [0, 200, 275].map((x) => ({ x, y: 0 }));
  const from = (...points: [number, number][]) =>
    follow(close, at(2), line(...points), TOUCH, STEP).way.reached;
  expect(startsRight(close, at(2), { x: 240, y: 0 }, TOUCH)).toBe(true); // 35 from the next one
  expect(from([240, 0], [240, 15], [225, 0], [250, 0])).toBe(2);
  expect(from([240, 0], [253, 0])).toBe(3);
});

test('a crooked line is right and stays as it was drawn', () => {
  const crooked: [number, number][] = [
    [0, 0],
    [60, 90],
    [90, -80],
    [20, 150],
    [195, 5],
  ];
  expect(run(at(1), ...crooked).way.lines).toEqual([kept(DOTS, 1, ...crooked)]);
});

test('one line goes on through several dots, and is cut at each of them', () => {
  const { way, rest } = run(NO_WAY, [0, 0], [200, 0], [200, 200], [100, 200]);
  expect(way.reached).toBe(3);
  expect(way.lines).toEqual([
    kept(DOTS, 1, [0, 0], [200, 0]),
    kept(DOTS, 2, [200, 0], [200, 0], [200, 200]),
  ]);
  expect(rest).toEqual(line([200, 200], [200, 200], [100, 200]));
});

test('a quick line reaches the dots between two of its points', () => {
  const row = [0, 100, 200, 300].map((x) => ({ x, y: 0 }));
  const { way } = follow(row, NO_WAY, line([0, 10], [250, 10]), TOUCH, STEP);
  expect(way.reached).toBe(3);
  expect(way.lines).toEqual([kept(row, 1, [0, 10], [100, 10]), kept(row, 2, [100, 10], [200, 10])]);
});

test('each kept line goes from centre to centre, also at the last dot', () => {
  const beside: [number, number][] = [
    [20, 10],
    [100, 15],
    [180, 20],
    [185, 100],
    [190, 180],
    [100, 185],
    [15, 185],
  ];
  const { way } = run(NO_WAY, ...beside);
  expect(way.reached).toBe(4);
  expect(way.lines.map((drawn) => [drawn[0], drawn.at(-1)])).toEqual([
    [DOTS[0], DOTS[1]],
    [DOTS[1], DOTS[2]],
    [DOTS[2], DOTS[3]],
  ]);
});

test('the dots count only in their order', () => {
  const { way } = run(at(1), [0, 0], [0, 200], [200, 200]);
  expect(way.reached).toBe(1);
  expect(run(at(1), [0, 0], [0, 200], [200, 200], [200, 0]).way.reached).toBe(2);
});

test('the last dot ends the picture, and a line that goes on changes nothing', () => {
  const { way } = run(at(3), [200, 200], [0, 200], [0, 0], [200, 0]);
  expect(way.reached).toBe(4);
  expect(way.lines).toHaveLength(3);
});

test('the dots reached before keep their lines', () => {
  const { way } = run(at(2), [200, 0], [200, 200]);
  expect(way.lines).toEqual([...at(2).lines, kept(DOTS, 2, [200, 0], [200, 200])]);
});
