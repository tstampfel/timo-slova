import type { Progress } from '../types';
import { confettiFor } from './confetti';

function before({ letters = '', numbers = [] as number[] } = {}): Progress {
  const lastSeen = '2030-01-01T10:00:00.000Z';
  const glyphs = [...letters].map((id) => [id, { done: true, missesPerStroke: [0], lastSeen }]);
  return { version: 1, glyphs: Object.fromEntries(glyphs), words: [], numbers, hand: 'right' };
}
const letter = (id: string) => ({ kind: 'letter', id }) as const;
const number = (value: number) => ({ kind: 'number', value }) as const;

test('a letter gets the small one', () => {
  expect(confettiFor(letter('I'), before())).toBe('small');
  expect(confettiFor(letter('M'), before({ letters: 'ITA' }))).toBe('small');
});

test('the last letter of a world gets the big one instead', () => {
  expect(confettiFor(letter('O'), before({ letters: 'ITAM' }))).toBe('big');
  expect(confettiFor(letter('L'), before({ letters: 'ITAMOEUS' }))).toBe('big');
});

test('a letter that was done before gets the small one, also the last of its world', () => {
  expect(confettiFor(letter('O'), before({ letters: 'ITAMO' }))).toBe('small');
  expect(confettiFor(letter('I'), before({ letters: 'ITAMO' }))).toBe('small');
});

test('a glyph that was started but not done does not count as done', () => {
  const progress = before({ letters: 'ITAMO' });
  progress.glyphs.O.done = false;
  expect(confettiFor(letter('O'), progress)).toBe('big');
  progress.glyphs.I.done = false;
  expect(confettiFor(letter('O'), progress)).toBe('small');
});

test('a written digit gets none: the number is finished when it is counted', () => {
  expect(confettiFor({ kind: 'digit', id: '5' }, before({ numbers: [1, 2, 3, 4] }))).toBeNull();
});

test('a counted number gets the small one', () => {
  expect(confettiFor(number(1), before())).toBe('small');
  expect(confettiFor(number(9), before({ numbers: [1, 2, 3, 4, 5, 6, 7, 8] }))).toBe('small');
});

test('the last number of a stage gets the big one, but only the first time', () => {
  expect(confettiFor(number(5), before({ numbers: [1, 2, 3, 4] }))).toBe('big');
  expect(confettiFor(number(0), before({ numbers: [1, 2, 3, 4, 5, 6, 7, 8, 9] }))).toBe('big');
  expect(confettiFor(number(10), before({ numbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 0] }))).toBe('big');
  expect(confettiFor(number(5), before({ numbers: [1, 2, 3, 4, 5] }))).toBe('small');
  expect(confettiFor(number(10), before({ numbers: [10] }))).toBe('small');
});

test('a magic word always gets the big one', () => {
  expect(confettiFor({ kind: 'word' }, before())).toBe('big');
});
