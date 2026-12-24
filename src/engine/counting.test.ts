import { countedAll, pegCount, placeCog } from './counting';

test.each([
  [0, 5],
  [1, 5],
  [5, 5],
  [6, 10],
  [10, 10],
])('the board for %i has %i pegs', (value, pegs) => {
  expect(pegCount(value)).toBe(pegs);
});

test('a cog goes on the tapped peg, in any order', () => {
  expect(placeCog([], 3, 3)).toEqual([3]);
  expect(placeCog([3], 0, 3)).toEqual([3, 0]);
});

test('tapping a placed cog changes nothing', () => {
  const cogs = [3, 0];
  expect(placeCog(cogs, 3, 3)).toBe(cogs);
});

test('extra taps change nothing once the amount is right', () => {
  const cogs = [0, 1, 2];
  expect(placeCog(cogs, 4, 3)).toBe(cogs);
});

test('for 0 the board stays empty', () => {
  const cogs: number[] = [];
  expect(placeCog(cogs, 0, 0)).toBe(cogs);
});

test.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])(
  'counting to %i ends with the last cog, not before',
  (value) => {
    let cogs: number[] = [];
    for (let peg = 0; peg < value; peg++) {
      expect(countedAll(cogs, value)).toBe(false);
      cogs = placeCog(cogs, peg, value);
    }
    expect(cogs).toHaveLength(value);
    expect(countedAll(cogs, value)).toBe(true);
  },
);

test('0 is counted from the start', () => {
  expect(countedAll([], 0)).toBe(true);
});
