import { voiceLines } from '../../content/voice-lines';
import { MIN_REACH } from '../canvas/ink';
import { follow, nextPicture, NO_WAY, pickDots, startsRight } from '../engine/dots';
import { NEXT_EDGE } from './Dot';
import { INK_UNIT, TOUCH } from './DotsCanvas';
import {
  ALL_PICTURES,
  BIG_PICTURES,
  type DotsPicture,
  PICTURE_IDS,
  pictureIds,
  PICTURES,
} from './pictures';

// Only the sizes are used of the canvas.
jest.mock('@shopify/react-native-skia', () => ({}));
jest.mock('react-native-reanimated', () => ({}));
jest.mock('react-native-gesture-handler', () => ({}));
jest.mock('react-native-worklets', () => ({}));

const STEP = MIN_REACH * INK_UNIT;
const COUNTS = [5, 6, 7, 8, 9, 10];
const BIG_COUNTS = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const withDots = (pictures: DotsPicture[], counts: number[]) =>
  pictures.flatMap(({ id, points }) =>
    counts.map((count) => ({ id, count, dots: pickDots(points, count) })),
  );
const BIG = withDots(BIG_PICTURES, BIG_COUNTS);
const ALL = [...withDots(PICTURES, COUNTS), ...BIG];

test('five pictures, each with 5 to 10 dots', () => {
  expect(new Set(PICTURES.map(({ id }) => id)).size).toBe(5);
  for (const { count, dots } of ALL) expect(dots).toHaveLength(count);
});

test('the house with ten dots is that of the mock', () => {
  const dots = pickDots(PICTURES[0].points, 10).map(({ x, y }) => [x, y]);
  expect(dots).toEqual([
    [700, 210],
    [880, 350],
    [880, 430],
    [880, 620],
    [760, 620],
    [760, 500],
    [640, 500],
    [640, 620],
    [520, 620],
    [520, 350],
  ]);
});

test.each(ALL)('$id with $count dots: they are on the paper and never touch', ({ dots }) => {
  for (const [i, { x, y }] of dots.entries()) {
    expect(x).toBeGreaterThanOrEqual(430 + 35);
    expect(x).toBeLessThanOrEqual(990 - 35);
    expect(y).toBeGreaterThanOrEqual(130 + 35);
    expect(y).toBeLessThanOrEqual(710 - 35);
    for (const other of dots.slice(i + 1)) {
      expect(Math.hypot(x - other.x, y - other.y)).toBeGreaterThanOrEqual(75);
    }
  }
});

test.each(ALL)('$id with $count dots: one line through all of them is right', ({ dots }) => {
  expect(startsRight(dots, NO_WAY, dots[0], TOUCH)).toBe(true);
  const { way } = follow(dots, NO_WAY, dots, TOUCH, STEP);
  expect(way.reached).toBe(dots.length);
  expect(way.lines).toHaveLength(dots.length - 1);
});

test.each(ALL)('$id with $count dots: at one dot a line never reaches the next', ({ dots }) => {
  for (let i = 1; i < dots.length - 1; i++) {
    const [dot, next] = [dots[i], dots[i + 1]];
    const length = Math.hypot(next.x - dot.x, next.y - dot.y);
    const towards = (part: number) => ({
      x: dot.x + ((next.x - dot.x) * part) / length,
      y: dot.y + ((next.y - dot.y) * part) / length,
    });
    const fromAside = (part: number) => ({
      x: towards(part).x - ((next.y - dot.y) * 200) / length,
      y: towards(part).y + ((next.x - dot.x) * 200) / length,
    });
    // A line that starts anywhere at this dot, up to the edge, must first be drawn on.
    const way = { reached: i + 1, lines: [] };
    for (let part = 0; part < TOUCH; part += 0.5) {
      const start = towards(part);
      expect(startsRight(dots, way, start, TOUCH)).toBe(true);
      expect(startsRight(dots, { ...way, reached: i + 2 }, start, TOUCH)).toBe(
        i + 2 < dots.length && length - part <= TOUCH, // the next one, once it is reached
      );
      const stays = follow(dots, way, [start, towards(part - 20), towards(part + 5)], TOUCH, STEP);
      expect(stays.way).toBe(way);
      const goesOn = follow(dots, way, [start, towards(length - 20)], TOUCH, STEP);
      expect(goesOn.way.reached).toBe(i + 2);
    }
    // The point that reaches this dot, wherever it is, does not reach the next one too.
    for (let part = 0; part < TOUCH; part += 0.5) {
      const { way: after } = follow(
        dots,
        { reached: i, lines: [] },
        [fromAside(part), towards(part)],
        TOUCH,
        STEP,
      );
      expect(after.reached).toBe(i + 1);
    }
  }
});

test.each(BIG)('$id with $count dots: no point touches two of them', ({ dots }) => {
  for (const [i, { x, y }] of dots.entries()) {
    for (const other of dots.slice(i + 1)) {
      expect(Math.hypot(x - other.x, y - other.y)).toBeGreaterThan(2 * TOUCH);
    }
  }
});

test.each(BIG)('$id with $count dots: no line runs under the number of another dot', ({ dots }) => {
  for (const [i, from] of dots.entries()) {
    const to = dots[(i + 1) % dots.length];
    const [x, y] = [to.x - from.x, to.y - from.y];
    for (const dot of dots) {
      if (dot === from || dot === to) continue;
      const along = ((dot.x - from.x) * x + (dot.y - from.y) * y) / (x * x + y * y);
      const part = Math.min(Math.max(along, 0), 1);
      const away = Math.hypot(from.x + part * x - dot.x, from.y + part * y - dot.y);
      expect(away).toBeGreaterThan(NEXT_EDGE);
    }
  }
});

test('the first five pictures keep their ten dots when more numbers are finished', () => {
  for (const { points } of PICTURES) {
    for (const count of BIG_COUNTS) expect(pickDots(points, count)).toEqual(pickDots(points, 10));
  }
});

test('up to 10 dots the order is as it was', () => {
  for (const count of COUNTS) expect(pictureIds(count)).toEqual(PICTURE_IDS);
});

test('from 11 dots on the old and the new pictures take turns, after any saved one', () => {
  const ids = pictureIds(11);
  expect(new Set(ids).size).toBe(ALL_PICTURES.length);
  const isBig = (id: string) => BIG_PICTURES.some((one) => one.id === id);
  for (const id of ids) expect(isBig(nextPicture(ids, id))).toBe(!isBig(id));
});

test('Timo can name every picture', () => {
  for (const { id } of ALL_PICTURES) expect(voiceLines).toHaveProperty(`dots-${id}`);
});
