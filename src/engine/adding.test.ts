import { freshProgress } from '../storage/progress';
import { addingOpen, afterRightSum, pickSums, resultOf, type Sum } from './adding';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

const upTo = (last: number) => Array.from({ length: last + 1 }, (_, value) => value);
const FIVE = [1, 2, 3, 4, 5];
const TEN = upTo(10);
const TWENTY = upTo(20); // 11 to 20 do not exist yet

const sum = (first: number, second: number): Sum => ({ first, second });
const pair = ({ first, second }: Sum) => [first, second].sort((a, b) => a - b).join('+');
const games = (done: number[], right: number) =>
  Array.from({ length: 200 }, () => pickSums(done, right));
const results = (done: number[], right: number) =>
  [...new Set(games(done, right).flat().map(resultOf))].sort((a, b) => a - b);

test('the game opens when 1-5 are all done, in any order', () => {
  const open = (numbers: number[]) => addingOpen({ ...freshProgress(), numbers });
  expect(open([5, 3, 1, 2, 4])).toBe(true);
  expect(open([1, 2, 3, 4])).toBe(false);
  expect(open([1, 2, 3, 4, 6])).toBe(false);
});

test.each([
  ['5 numbers', FIVE, 0],
  ['5 numbers and a later step', FIVE, 6],
  ['6 numbers', [...FIVE, 6], 6],
  ['10 numbers', TEN, 6],
  ['10 numbers and the last step', TEN, 18],
  ['11 numbers', upTo(11), 12],
  ['20 numbers', TWENTY, 12],
  ['20 numbers and the last step', TWENTY, 18],
])('%s: four sums, never the same one, also not the other way round', (_name, done, right) => {
  for (const game of games(done, right)) {
    expect(game).toHaveLength(4);
    expect(new Set(game.map(pair)).size).toBe(4);
    for (const { first, second } of game) {
      expect(Math.min(first, second)).toBeGreaterThan(0);
      for (const value of [first, second, first + second]) expect(done).toContain(value);
    }
  }
});

test('the results go up to 5, then to 10, then to 20', () => {
  expect(results(TWENTY, 0)).toEqual([2, 3, 4, 5]);
  expect(results(TWENTY, 5)).toEqual([2, 3, 4, 5]);
  expect(results(TWENTY, 6)).toEqual(TWENTY.slice(2, 11));
  expect(results(TWENTY, 11)).toEqual(TWENTY.slice(2, 11));
  expect(results(TWENTY, 12)).toEqual(TWENTY.slice(6)); // the easy one is from the step before
});

test('the results never go above the finished numbers, whatever step is open', () => {
  for (const right of [0, 6, 12, 18, 1000]) {
    expect(Math.max(...results(FIVE, right))).toBe(5);
    expect(Math.max(...results([...FIVE, 6, 7], right))).toBeLessThanOrEqual(7);
    expect(Math.max(...results(TEN, right))).toBeLessThanOrEqual(10);
    expect(Math.max(...results(upTo(13), right))).toBeLessThanOrEqual(13);
  }
});

test('the first sum is an easier one, and the other three belong to the step', () => {
  for (const [easy, ...others] of games(TWENTY, 6)) {
    expect(resultOf(easy)).toBeLessThanOrEqual(5);
    for (const other of others) expect(resultOf(other)).toBeGreaterThan(5);
  }
});

test('the easier sums are from the step before, and fill up when there are too few new ones', () => {
  for (const right of [12, 18]) {
    for (const [easy, ...others] of games(TWENTY, right)) {
      expect(resultOf(easy)).toBeGreaterThan(5);
      expect(resultOf(easy)).toBeLessThanOrEqual(10);
      for (const other of others) expect(resultOf(other)).toBeGreaterThan(10);
    }
  }
  // Only 10 + 1 is new with 11 numbers, and nothing is new with 10.
  for (const game of games(upTo(11), 12)) {
    expect(game.map(resultOf).filter((result) => result > 10)).toEqual([11]);
    expect(Math.min(...game.map(resultOf))).toBeGreaterThan(5);
  }
  for (const game of games(TEN, 12)) {
    expect(Math.min(...game.map(resultOf))).toBeGreaterThan(5);
    expect(game.map((one) => afterRightSum(12, one))).toEqual([12, 12, 12, 12]);
  }
  // With 6 numbers the step before has only three different sums, so an even easier one helps.
  for (const game of games([...FIVE, 6], 12)) {
    expect(game.map(resultOf).filter((result) => result === 6)).toHaveLength(3);
  }
});

test('in the first step all four sums count, later only the three new ones', () => {
  const counting = (right: number) =>
    games(TWENTY, right).map((game) => game.map((one) => afterRightSum(right, one) - right));
  for (const game of counting(0)) expect(game).toEqual([1, 1, 1, 1]);
  for (const game of [...counting(6), ...counting(12)]) expect(game).toEqual([0, 1, 1, 1]);
});

test.each([
  [0, 2, 3],
  [6, 3, 4],
  [18, 10, 3],
])('after %i right ones both orders of %i and %i come over time', (right, a, b) => {
  const seen = Array.from({ length: 2000 }, () => pickSums(TWENTY, right))
    .flat()
    .filter((one) => pair(one) === pair(sum(a, b)))
    .map(({ first }) => first);
  expect(new Set(seen)).toEqual(new Set([a, b]));
});

test('above 10 it is 10 + something at first, then all kinds', () => {
  const above = (right: number) =>
    games(TWENTY, right)
      .flat()
      .filter((one) => resultOf(one) > 10);
  expect(new Set(above(12).map(({ first }) => first))).toEqual(new Set([10]));
  expect(new Set(above(12).map(({ second }) => second)).size).toBe(10);
  expect(above(18).some(({ first, second }) => first !== 10 && second !== 10)).toBe(true);
});

test('six right ones of a step open the next one', () => {
  let right = 0;
  for (let i = 0; i < 6; i++) right = afterRightSum(right, sum(2, 3));
  expect(right).toBe(6);
  for (let i = 0; i < 6; i++) right = afterRightSum(right, sum(4, 5));
  expect(right).toBe(12);
  for (let i = 0; i < 6; i++) right = afterRightSum(right, sum(10, 3));
  expect(right).toBe(18);
});

test('an easier sum does not count for the step, and after the last one nothing counts', () => {
  expect(afterRightSum(6, sum(2, 3))).toBe(6);
  expect(afterRightSum(12, sum(4, 5))).toBe(12);
  expect(afterRightSum(18, sum(8, 7))).toBe(18);
});
