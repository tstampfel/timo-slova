import { freshProgress } from '../storage/progress';
import { howManyOpen, pickRounds } from './howMany';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

const open = (numbers: number[]) => howManyOpen({ ...freshProgress(), numbers });

test('the game opens when 1-5 are all done, in any order', () => {
  expect(open([5, 3, 1, 2, 4])).toBe(true);
  expect(open([1, 2, 3, 4, 5, 6])).toBe(true);
});

test.each([[[]], [[1, 2, 3, 4]], [[1, 2, 3, 4, 6]]])('%j do not open it', (numbers) => {
  expect(open(numbers)).toBe(false);
});

test('three different numbers are played', () => {
  for (const roll of [0, 0.3, 0.7, 0.999]) {
    const rounds = pickRounds([1, 2, 3, 4, 5], () => roll);
    expect(rounds).toHaveLength(3);
    expect(new Set(rounds).size).toBe(3);
  }
});

/** Every number that comes up in many games. */
function played(done: number[]) {
  const all = Array.from({ length: 300 }, () => pickRounds(done)).flat();
  return [...new Set(all)].sort((a, b) => a - b);
}

test('all of 1-5 come up, and 6-9 join when they are done', () => {
  expect(played([1, 2, 3, 4, 5])).toEqual([1, 2, 3, 4, 5]);
  expect(played([1, 2, 3, 4, 5, 6, 7])).toEqual([1, 2, 3, 4, 5, 6, 7]);
});

test('0 and 10 never come up', () => {
  expect(played([1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 10])).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
});
