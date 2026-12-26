import { nextBridge } from './bridge';
import { pickRounds } from './howMany';
import { pickRows } from './whichMissing';
import { allTapped, hasFullBox, restOf, tapCog } from './tens';

test('only 11 to 20 begin with a full box', () => {
  const all = Array.from({ length: 21 }, (_, value) => value);
  expect(all.filter(hasFullBox)).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
});

test('the rest is what the box leaves', () => {
  expect([11, 13, 19, 20].map(restOf)).toEqual([1, 3, 9, 10]);
});

test('13 has three cogs to tap, each once and in any order', () => {
  const one = tapCog([], 2, 13);
  expect(one).toEqual([2]);
  expect(tapCog(one, 2, 13)).toBe(one);
  const all = tapCog(tapCog(one, 0, 13), 1, 13);
  expect(all).toEqual([2, 0, 1]);
  expect([one, all].map((cogs) => allTapped(cogs, 13))).toEqual([false, true]);
  expect(tapCog(all, 3, 13)).toBe(all);
});

test('one tap fills the whole second box of 20, and the next one does nothing', () => {
  const full = tapCog([], 4, 20);
  expect(full).toHaveLength(10);
  expect(allTapped(full, 20)).toBe(true);
  expect(tapCog(full, 4, 20)).toBe(full);
});

test('the older games ask only for one digit, also when all numbers are finished', () => {
  const numbers = Array.from({ length: 21 }, (_, value) => value);
  for (let i = 0; i < 50; i++) {
    for (const value of pickRounds(numbers)) expect(value).toBeLessThan(10);
    for (const row of pickRows()) expect(Math.max(...row.row)).toBeLessThan(10);
    const { glyphs } = nextBridge('numbers', {
      ...{ version: 1, glyphs: {}, words: [], hand: 'right' },
      numbers,
    });
    for (const id of glyphs) expect(id).toMatch(/^\d$/);
  }
});
