import { freshProgress } from '../storage/progress';
import { afterStop, busOpen, pickRide, type Stop } from './bus';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

const from1 = (last: number) => Array.from({ length: last }, (_, i) => i + 1);
const FIVE = from1(5);
const TWENTY = [...from1(20), 0];
const rides = (done: number[]) => Array.from({ length: 500 }, () => pickRide(done));

test('it opens when the first step of both other games is done', () => {
  const open = (addingRight?: number, takingRight?: number, numbers = FIVE) =>
    busOpen({ ...freshProgress(), numbers, addingRight, takingRight });
  expect(open()).toBe(false);
  expect(open(6, 5)).toBe(false);
  expect(open(5, 6)).toBe(false);
  expect(open(6)).toBe(false);
  expect(open(6, 6)).toBe(true);
  expect(open(18, 12)).toBe(true);
  expect(open(6, 6, [1, 2])).toBe(false); // broken progress: there would be nothing to ask
});

test.each([
  ['5 numbers', FIVE],
  ['6 numbers', from1(6)],
  ['10 numbers', from1(10)],
  ['20 numbers', TWENTY],
  ['a gap', [1, 2, 3, 4, 5, 7, 8]],
])('%s: four stops, and each number follows from the stop before', (_name, done) => {
  for (const ride of rides(done)) {
    expect(ride).toHaveLength(4);
    ride.slice(1).forEach((stop, i) => expect(stop.before).toBe(afterStop(ride[i])));
    for (const stop of ride) {
      for (const inside of [stop.before, afterStop(stop)]) {
        expect(inside).toBeGreaterThanOrEqual(1);
        expect(inside).toBeLessThanOrEqual(10);
        expect(done).toContain(inside);
      }
      expect([1, 2, 3]).toContain(Math.abs(stop.change));
    }
  }
});

test('every ride has a plus and a minus, and never the same sum twice', () => {
  for (const ride of [...rides(FIVE), ...rides(TWENTY)]) {
    expect(ride.some(({ change }) => change > 0)).toBe(true);
    expect(ride.some(({ change }) => change < 0)).toBe(true);
    expect(new Set(ride.map(({ before, change }) => `${before} ${change}`)).size).toBe(4);
  }
});

test('over time everything from 1 to 10 comes, with 1 to 3 in and out', () => {
  const stops = rides(TWENTY).flat();
  const seen = (what: (stop: Stop) => number) =>
    [...new Set(stops.map(what))].sort((a, b) => a - b);
  expect(seen(afterStop)).toEqual(from1(10));
  expect(seen(({ change }) => change)).toEqual([-3, -2, -1, 1, 2, 3]);
});

test.each([0, 0.5, 0.999])('it finds a ride with any luck: %d', (luck) => {
  for (const done of [FIVE, TWENTY]) expect(pickRide(done, () => luck)).toHaveLength(4);
});
