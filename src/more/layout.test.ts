import { ROBOT } from '../robot/drawings';
import {
  AGAIN,
  BALL,
  ballsAt,
  BORDER,
  GROUP,
  LEFTS,
  NUMBER,
  ROBOTS,
  SAME,
  SPEAKER,
} from './layout';

const GLOW = 12; // the ring around a group and around "Isto"
const BUBBLE = 324; // its right edge
const BOTTOM = 732; // the navigation bar is below
const AMOUNTS = Array.from({ length: 10 }, (_, i) => i + 1);

test.each(AMOUNTS)('%i balls are all in the group and do not touch', (count) => {
  const balls = ballsAt(count);
  expect(balls).toHaveLength(count);
  for (const [i, { x, y }] of balls.entries()) {
    expect(Math.min(x, y)).toBeGreaterThan(0);
    expect(x + BALL).toBeLessThan(GROUP.width - 2 * BORDER);
    expect(y + BALL).toBeLessThan(GROUP.height - 2 * BORDER);
    for (const other of balls.slice(0, i)) {
      expect(Math.hypot(x - other.x, y - other.y)).toBeGreaterThan(BALL + 4);
    }
  }
});

test('the balls lie equally close in every group, so a smaller one is never wider or higher', () => {
  const closest = (count: number) => {
    const [first, ...others] = ballsAt(count);
    return Math.min(...others.map(({ x, y }) => Math.hypot(x - first.x, y - first.y)));
  };
  expect(new Set(AMOUNTS.slice(1, 3).concat(5, 8, 10).map(closest)).size).toBe(1);
  const size = (count: number, side: 'x' | 'y') => {
    const places = ballsAt(count).map((ball) => ball[side]);
    return Math.max(...places) - Math.min(...places);
  };
  for (const count of AMOUNTS.slice(1)) {
    for (const side of ['x', 'y'] as const) {
      expect(size(count - 1, side)).toBeLessThanOrEqual(size(count, side));
    }
  }
});

test('nothing on the screen touches, and all ends above the navigation bar', () => {
  expect(LEFTS.left - GLOW).toBeGreaterThanOrEqual(BUBBLE);
  expect(LEFTS.left + GROUP.width + GLOW).toBeLessThan(LEFTS.right - GLOW);
  expect(LEFTS.right + GROUP.width + GLOW).toBeLessThan(1280);
  expect(SPEAKER.top + SPEAKER.size).toBeLessThan(GROUP.top - GLOW);

  const { y, scale, xs } = ROBOTS;
  const bottomOfGroup = GROUP.top + GROUP.height;
  expect(y + ROBOT.y * scale).toBeGreaterThan(bottomOfGroup);
  expect(y + (ROBOT.y + ROBOT.height) * scale).toBeLessThan(BOTTOM);
  const row = [
    [xs.left + ROBOT.x * scale, xs.left + (ROBOT.x + ROBOT.width) * scale],
    [NUMBER.lefts.left, NUMBER.lefts.left + NUMBER.size],
    [SAME.left - GLOW, SAME.left + SAME.width + GLOW],
    [NUMBER.lefts.right, NUMBER.lefts.right + NUMBER.size],
    [xs.right + ROBOT.x * scale, xs.right + (ROBOT.x + ROBOT.width) * scale],
  ];
  row.slice(1).forEach(([left], i) => expect(left).toBeGreaterThan(row[i][1]));
  expect(row[4][1]).toBeLessThan(1280);
  for (const top of [NUMBER.top, SAME.top, AGAIN.top]) {
    expect(top).toBeGreaterThan(bottomOfGroup + GLOW);
    expect(top + 96 + GLOW).toBeLessThan(BOTTOM);
  }
  expect(AGAIN.left + 96 / 2).toBe(SAME.left + SAME.width / 2);
});
