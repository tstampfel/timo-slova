import { freshProgress } from '../storage/progress';
import { bridgeOpen, pickPlanks } from './bridge';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

/** Finished, the first one seen longest ago. */
function progress(done: string[], hard: string[] = [], numbers: number[] = []) {
  const saved = { ...freshProgress(), numbers };
  done.forEach((id, day) => {
    saved.glyphs[id] = {
      done: true,
      missesPerStroke: [hard.includes(id) ? 4 : 3],
      lastSeen: new Date(Date.UTC(2030, 0, 1 + day)).toISOString(),
    };
  });
  return saved;
}
const digits = (values: number[], hard: string[] = []) =>
  progress(values.filter((value) => value < 10).map(String), hard, values);

test('it opens with 5 finished letters, and digits do not count for them', () => {
  expect(bridgeOpen('letters', progress(['I', 'T', 'A', 'M', 'O']))).toBe(true);
  expect(bridgeOpen('letters', progress(['I', 'T', 'A', 'M', '1', '2'], [], [1, 2]))).toBe(false);
});

test('a letter that is only started does not count and is not asked', () => {
  const saved = progress(['I', 'T', 'A', 'M', 'O']);
  saved.glyphs.I.done = false;
  expect(bridgeOpen('letters', saved)).toBe(false);
  expect(pickPlanks('letters', saved)).toEqual(['T', 'A', 'M', 'O']);
});

test('it opens with 5 counted numbers, and a digit that is only written does not count', () => {
  expect(bridgeOpen('numbers', digits([1, 2, 3, 4, 5]))).toBe(true);
  const saved = progress(['1', '2', '3', '4', '5'], [], [1, 2, 3, 4]);
  expect(bridgeOpen('numbers', saved)).toBe(false);
  expect(pickPlanks('numbers', saved)).toEqual(['1', '2', '3', '4']);
});

test('five different ones, those not seen for the longest time first', () => {
  const saved = progress(['O', 'M', 'E', 'I', 'T', 'A', 'U']);
  expect(pickPlanks('letters', saved)).toEqual(['O', 'M', 'E', 'I', 'T']);
});

test('hard ones come before all others, also longest ago first', () => {
  const saved = progress(['O', 'M', 'E', 'I', 'T', 'A', 'U'], ['U', 'T']);
  expect(pickPlanks('letters', saved)).toEqual(['T', 'U', 'O', 'M', 'E']);
  expect(pickPlanks('numbers', digits([1, 2, 3, 4, 5, 6], ['6']))).toEqual([
    ...['6', '1', '2', '3', '4'],
  ]);
});

test('10 is never asked', () => {
  const saved = digits([10, 9, 8, 7, 6, 0], ['9']);
  expect(pickPlanks('numbers', saved)).toEqual(['9', '8', '7', '6', '0']);
});

test('picking changes nothing in the progress', () => {
  const saved = progress(['O', 'M', 'E', 'I', 'T', 'A'], ['A']);
  const before = JSON.stringify(saved);
  pickPlanks('letters', saved);
  expect(JSON.stringify(saved)).toBe(before);
});
