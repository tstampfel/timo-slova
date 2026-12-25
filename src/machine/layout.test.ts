import { pieces } from '../confetti/pieces';
import { pegCentres } from '../count/layout';
import { isOnPegs, loosePlace, MACHINE, PEGS, placeUnder, STARS_AROUND } from './layout';

const centres = pegCentres(10, PEGS).map(({ x, y }) => ({ x: x + PEGS.x, y: y + PEGS.y }));
const places = Array.from({ length: 10 }, (_, place) => loosePlace(place));

test('the pegs of the counting code are the pegs of the drawing', () => {
  const drawn = [120, 250].flatMap((y) => [110, 245, 380, 515, 650].map((x) => ({ x, y })));
  expect(centres).toEqual(drawn.map(({ x, y }) => ({ x: x + MACHINE.x, y: y + MACHINE.y })));
  expect(centres.every(isOnPegs)).toBe(true);
  expect(centres.map(placeUnder)).toEqual(centres.map(() => undefined));
});

test('the loose cogs lie between the machine and the navigation bar', () => {
  for (const place of places) {
    expect(place.y - 36).toBeGreaterThan(663);
    expect(place.y + 36).toBeLessThanOrEqual(740);
    expect(isOnPegs(place)).toBe(false);
  }
});

test('a touch in the row finds the place under it, and one beside or well below it finds none', () => {
  expect(places.map(placeUnder)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const { x, y } = places[2];
  expect(placeUnder({ x, y: y + 60 })).toBeUndefined();
  expect(placeUnder({ x, y: y - 60 })).toBeUndefined();
  expect(placeUnder({ x: places[0].x - 60, y })).toBeUndefined();
  expect(placeUnder({ x: places[9].x + 60, y })).toBeUndefined();
});

test('with reduced motion a few still stars are seen beside the machine and the rocket', () => {
  const covers = [
    { left: 110, right: 350, top: 276, bottom: 760 }, // the rocket
    { left: 467, right: 1233, top: 135, bottom: 665 }, // the machine with its gears and chimney
  ];
  const reach = 22; // from the middle of a star to its points
  const free = pieces('still', STARS_AROUND).filter(({ from: { x, y } }) =>
    covers.every(
      ({ left, right, top, bottom }) =>
        x + reach < left || x - reach > right || y + reach < top || y - reach > bottom,
    ),
  );
  expect(free.length).toBeGreaterThanOrEqual(4);
});
