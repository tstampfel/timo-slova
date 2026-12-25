import { pegCentres } from '../count/layout';
import { isInRow, isOnPegs, loosePlace, MACHINE, nearestPlace, PEGS } from './layout';

const centres = pegCentres(10, PEGS).map(({ x, y }) => ({ x: x + PEGS.x, y: y + PEGS.y }));
const places = Array.from({ length: 10 }, (_, place) => loosePlace(place));

test('the pegs of the counting code are the pegs of the drawing', () => {
  const drawn = [120, 250].flatMap((y) => [110, 245, 380, 515, 650].map((x) => ({ x, y })));
  expect(centres).toEqual(drawn.map(({ x, y }) => ({ x: x + MACHINE.x, y: y + MACHINE.y })));
  expect(centres.every(isOnPegs)).toBe(true);
  expect(centres.some(isInRow)).toBe(false);
});

test('the loose cogs lie between the machine and the navigation bar', () => {
  for (const place of places) {
    expect(place.y - 36).toBeGreaterThan(663);
    expect(place.y + 36).toBeLessThanOrEqual(740);
    expect(isInRow(place)).toBe(true);
    expect(isOnPegs(place)).toBe(false);
  }
});

test('a touch in the row takes the nearest cog that is still there', () => {
  expect(nearestPlace(places[3], [0, 1, 2, 3, 4])).toBe(3);
  expect(nearestPlace(places[9], [0, 1, 2])).toBe(2);
  expect(nearestPlace(places[9], [])).toBeUndefined();
});
