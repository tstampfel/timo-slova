import { freshProgress } from '../storage/progress';
import { pickRows, whichMissingOpen } from './whichMissing';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

const TO_ZERO = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
const open = (numbers: number[]) => whichMissingOpen({ ...freshProgress(), numbers });

test('the game opens when 0-9 are all done, in any order, and 10 is not needed', () => {
  expect(open(TO_ZERO)).toBe(true);
  expect(open([...TO_ZERO].reverse())).toBe(true);
  expect(open([...TO_ZERO, 10])).toBe(true);
});

test.each(TO_ZERO)('without %i it stays closed', (missing) => {
  expect(open([...TO_ZERO, 10].filter((value) => value !== missing))).toBe(false);
});

const GAMES = Array.from({ length: 2000 }, () => pickRows());

test('every row is five numbers in order from 0 to 9, with one of the middle three missing', () => {
  for (const { row, missing } of GAMES.flat()) {
    expect(row).toEqual([0, 1, 2, 3, 4].map((i) => row[0] + i));
    expect(row[0]).toBeGreaterThanOrEqual(0);
    expect(row[4]).toBeLessThanOrEqual(9);
    expect(row.slice(1, 4)).toContain(missing);
  }
});

test('a game has three rounds, with three different numbers missing in three different places', () => {
  for (const game of GAMES) {
    expect(game).toHaveLength(3);
    expect(new Set(game.map(({ missing }) => missing)).size).toBe(3);
    expect(game.map(({ row, missing }) => row.indexOf(missing)).sort()).toEqual([1, 2, 3]);
  }
});

test('all 18 pairs of a row and a gap come up, also in the first round', () => {
  const pairs = [0, 1, 2, 3, 4, 5].flatMap((first) => [1, 2, 3].map((gap) => `${first}+${gap}`));
  const seen = GAMES.map(([{ row, missing }]) => `${row[0]}+${row.indexOf(missing)}`);
  expect([...new Set(seen)].sort()).toEqual(pairs);
});

test.each([0, 0.5, 0.999])('a roll that is always %f still gives a whole game', (roll) => {
  const game = pickRows(() => roll);
  expect(new Set(game.map(({ missing }) => missing)).size).toBe(3);
});
