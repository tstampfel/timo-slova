import { freshProgress } from '../storage/progress';
import { afterRightTaking, leftOver, pickTakings, type Taking, takingOpen } from './taking';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

const from1 = (last: number) => Array.from({ length: last }, (_, i) => i + 1);
const FIVE = from1(5);
const TEN = [...from1(10), 0];
const TWENTY = [...from1(20), 0]; // 11 to 20 do not exist yet

const games = (done: number[], right: number) =>
  Array.from({ length: 200 }, () => pickTakings(done, right));
const seen = (done: number[], right: number) => games(done, right).flat();
const amounts = (done: number[], right: number) =>
  [...new Set(seen(done, right).map(({ all }) => all))].sort((a, b) => a - b);

test('the game opens after six right sums in "Stroj za zbrajanje"', () => {
  const open = (addingRight?: number, numbers = FIVE) =>
    takingOpen({ ...freshProgress(), numbers, addingRight });
  expect(open()).toBe(false);
  expect(open(5)).toBe(false);
  expect(open(6)).toBe(true);
  expect(open(18)).toBe(true);
  expect(open(6, [1, 2])).toBe(false); // broken progress: there would be nothing to ask
});

test.each([
  ['5 numbers', FIVE, 0],
  ['5 numbers and a later step', FIVE, 6],
  ['6 numbers', from1(6), 6],
  ['10 numbers', TEN, 6],
  ['10 numbers and the last step', TEN, 12],
  ['11 numbers', from1(11), 12],
  ['20 numbers', TWENTY, 12],
])(
  '%s: four different ones, only with finished numbers, and never below 0',
  (_name, done, right) => {
    for (const game of games(done, right)) {
      expect(game).toHaveLength(4);
      expect(new Set(game.map(({ all, eaten }) => `${all}-${eaten}`)).size).toBe(4);
      for (const one of game) {
        expect(one.eaten).toBeGreaterThan(0);
        expect(leftOver(one)).toBeGreaterThanOrEqual(0);
        for (const value of [one.all, one.eaten, leftOver(one)]) expect(done).toContain(value);
      }
    }
  },
);

test('0 is left only when 0 is finished', () => {
  const nothingLeft = (done: number[]) => seen(done, 0).some((one) => leftOver(one) === 0);
  expect(nothingLeft(FIVE)).toBe(false);
  expect(nothingLeft([...FIVE, 0])).toBe(true);
});

test('there are up to 5 pieces, then up to 10, then up to 20', () => {
  expect(amounts(TWENTY, 0)).toEqual([1, 2, 3, 4, 5]);
  expect(amounts(TWENTY, 5)).toEqual([1, 2, 3, 4, 5]);
  expect(amounts(TWENTY, 6)).toEqual(from1(10));
  expect(amounts(TWENTY, 12)).toEqual(from1(20).slice(5)); // the easy one is from the step before
  expect(amounts(TEN, 12)).toEqual([6, 7, 8, 9, 10]);
});

test('the first one is easier, and only the other three count; in the first step all four do', () => {
  const counting = (right: number) =>
    games(TWENTY, right).map((game) => game.map((one) => afterRightTaking(right, one) - right));
  for (const game of counting(0)) expect(game).toEqual([1, 1, 1, 1]);
  for (const game of counting(6)) expect(game).toEqual([0, 1, 1, 1]);
  // The last step has no next one.
  expect(new Set(counting(12).flat())).toEqual(new Set([0]));
  for (const [easy, ...others] of games(TWENTY, 12)) {
    expect(easy.all).toBeLessThanOrEqual(10);
    for (const { all } of others) expect(all).toBeGreaterThan(10);
  }
});

test('six right ones of a step open the next one', () => {
  const six = (right: number, one: Taking) =>
    Array.from({ length: 6 }).reduce<number>((now) => afterRightTaking(now, one), right);
  expect(six(0, { all: 5, eaten: 2 })).toBe(6);
  expect(six(6, { all: 5, eaten: 2 })).toBe(6);
  expect(six(6, { all: 9, eaten: 2 })).toBe(12);
  expect(six(12, { all: 17, eaten: 2 })).toBe(12);
});
