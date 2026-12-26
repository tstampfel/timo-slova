import { restOf } from '../engine/tens';
import { BOXES, COG_SCALE, cogsIn, restCogAt, TENS, TENS_CARD } from './tensLayout';

const VALUES = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const RADIUS = (83 / 2) * COG_SCALE;

test.each(VALUES)('%i: all cogs are inside their box and do not touch', (value) => {
  for (const [box, count] of [
    [BOXES.ten, 10],
    [BOXES.rest, restOf(value)],
  ] as const) {
    const cogs = cogsIn(box, count);
    expect(cogs).toHaveLength(count);
    cogs.forEach(({ x, y }, i) => {
      expect(x - RADIUS).toBeGreaterThan(box.x);
      expect(x + RADIUS).toBeLessThan(box.x + box.width);
      expect(y - RADIUS).toBeGreaterThan(box.y);
      expect(y + RADIUS).toBeLessThan(box.y + box.height);
      for (const other of cogs.slice(i + 1)) {
        expect(Math.hypot(x - other.x, y - other.y)).toBeGreaterThan(2 * RADIUS);
      }
    });
  }
});

test.each(VALUES)('%i: a finger on or near a cog finds that cog', (value) => {
  cogsIn(BOXES.rest, restOf(value)).forEach(({ x, y }, cog) => {
    for (const [dx, dy] of [
      [0, 0],
      [34, 34],
      [-34, -34],
    ]) {
      expect(restCogAt({ x: x + dx, y: y + dy }, value)).toBe(cog);
    }
  });
});

test('the full box and the empty space take no tap, but all of the second box does', () => {
  const [inTen] = cogsIn(BOXES.ten, 10);
  const corner = { x: BOXES.rest.x + 3, y: 3 };
  expect(restCogAt(inTen, 13)).toBeUndefined();
  expect(restCogAt(inTen, 20)).toBeUndefined();
  expect(restCogAt(corner, 13)).toBeUndefined();
  expect(restCogAt(corner, 20)).toBe(0);
});

test('there is room for the plus, and everything ends above 732', () => {
  expect(BOXES.rest.x - BOXES.ten.width).toBeGreaterThanOrEqual(60);
  expect(TENS.left + TENS.width).toBeLessThanOrEqual(1280);
  expect(TENS_CARD.top + TENS_CARD.height).toBeLessThanOrEqual(732);
});
