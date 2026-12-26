import { voiceLines } from '../../content/voice-lines';
import { follow, NEAR, NO_WAY, pickDots, startsRight } from '../engine/dots';
import { PICTURES } from './pictures';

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
  const { way } = follow(dots, NO_WAY, dots, NEAR);
  expect(way.reached).toBe(dots.length);
  expect(way.lines).toHaveLength(dots.length - 1);
});

test('Timo can name every picture', () => {
  for (const { id } of PICTURES) expect(voiceLines).toHaveProperty(`dots-${id}`);
});
