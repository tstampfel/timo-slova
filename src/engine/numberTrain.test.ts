import { freshProgress } from '../storage/progress';
import { numberTrainOpen, pickTrains } from './numberTrain';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

const upTo = (last: number) => Array.from({ length: last }, (_, i) => i + 1);
const open = (numbers: number[]) => numberTrainOpen({ ...freshProgress(), numbers });

test('it opens when 1 to 10 are finished, in any order', () => {
  expect(open(upTo(10))).toBe(true);
  expect(open([...upTo(10).reverse(), 0])).toBe(true);
  expect(open([])).toBe(false);
});

test.each(upTo(10))('without %i it stays closed', (missing) => {
  expect(open([0, ...upTo(12)].filter((value) => value !== missing))).toBe(false);
});

const gapOf = ({ row, missing }: { row: number[]; missing: number }) => row.indexOf(missing);

describe.each([10, 11, 15, 20])('with 1 to %i finished', (last) => {
  const games = Array.from({ length: 2000 }, () => pickTrains([0, ...upTo(last)]));

  test('a game has four trains of six numbers in a row, and only the last one runs backwards', () => {
    for (const game of games) {
      expect(game).toHaveLength(4);
      for (const [i, { row, missing }] of game.entries()) {
        const step = i === 3 ? -1 : 1;
        expect(row).toEqual([0, 1, 2, 3, 4, 5].map((place) => row[0] + place * step));
        expect(Math.min(...row)).toBeGreaterThanOrEqual(1);
        expect(Math.max(...row)).toBeLessThanOrEqual(last);
        expect(row).toContain(missing);
      }
    }
  });

  test('never the same number twice in a game', () => {
    for (const game of games) expect(new Set(game.map(({ missing }) => missing)).size).toBe(4);
  });

  test('the gap is near the end in the first two trains, and later anywhere', () => {
    const gaps = [0, 1, 2, 3].map((i) => [...new Set(games.map((game) => gapOf(game[i])))].sort());
    expect(gaps).toEqual([
      [4, 5],
      [4, 5],
      [0, 1, 2, 3, 4, 5],
      [0, 1, 2, 3, 4, 5],
    ]);
  });

  test('every finished number is asked, up to the last one', () => {
    const asked = new Set(games.flat().map(({ missing }) => missing));
    expect([...asked].sort((a, b) => a - b)).toEqual(upTo(last));
  });
});

test('a finished number after a gap waits until the ones before it are finished', () => {
  const numbers = [...upTo(12), 14, 15];
  for (let i = 0; i < 500; i++) {
    for (const { row } of pickTrains(numbers)) expect(Math.max(...row)).toBeLessThanOrEqual(12);
  }
});

test.each([0, 0.5, 0.999])('a roll that is always %f still gives a whole game', (roll) => {
  const game = pickTrains(upTo(10), () => roll);
  expect(new Set(game.map(({ missing }) => missing)).size).toBe(4);
});
