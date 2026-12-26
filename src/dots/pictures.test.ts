import { voiceLines } from '../../content/voice-lines';
import { follow, NEAR, NO_WAY, pickDots, startsRight } from '../engine/dots';
import { TOUCH } from './DotsCanvas';
import { PICTURES } from './pictures';

// Only TOUCH is used of the canvas.
jest.mock('@shopify/react-native-skia', () => ({}));
jest.mock('react-native-reanimated', () => ({}));
jest.mock('react-native-gesture-handler', () => ({}));
jest.mock('react-native-worklets', () => ({}));

const COUNTS = [5, 6, 7, 8, 9, 10];
const ALL = PICTURES.flatMap(({ id, points }) =>
  COUNTS.map((count) => ({ id, count, dots: pickDots(points, count) })),
);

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
      expect(Math.hypot(x - other.x, y - other.y)).toBeGreaterThan(2 * NEAR + 10);
    }
  }
});

test.each(ALL)('$id with $count dots: one line through all of them is right', ({ dots }) => {
  expect(startsRight(dots, NO_WAY, dots[0], NEAR)).toBe(true);
  const { way } = follow(dots, NO_WAY, dots, NEAR, TOUCH);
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
    // Where a line may start, up to the edge of that place.
    const way = { reached: i + 1, lines: [] };
    expect(follow(dots, way, [dot, towards(NEAR)], NEAR, TOUCH).way).toBe(way);
    // The point that reaches this dot, wherever it is, does not reach the next one too.
    for (let part = 0; part < TOUCH; part += 0.5) {
      const { way: after } = follow(
        dots,
        { reached: i, lines: [] },
        [towards(part), towards(part)],
        NEAR,
        TOUCH,
      );
      expect(after.reached).toBe(i + 1);
    }
  }
});

test('Timo can name every picture', () => {
  for (const { id } of PICTURES) expect(voiceLines).toHaveProperty(`dots-${id}`);
});
