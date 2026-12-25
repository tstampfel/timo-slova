import { LETTER_ORDER, nextWord } from '../src/engine/session';
import type { Word } from '../src/types';
import { letters } from './letters';
import { voiceLines } from './voice-lines';
import { words } from './words';

test('each word opens after this letter, and a word that opens earlier comes earlier', () => {
  const last = ({ glyphs }: Word) => Math.max(...glyphs.map((id) => LETTER_ORDER.indexOf(id)));
  expect(words.map((word) => [word.id, LETTER_ORDER[last(word)]])).toEqual([
    ['TATA', 'A'],
    ['MAMA', 'M'],
    ['TIMO', 'O'],
    ['ATOM', 'O'],
    ['AUTO', 'U'],
    ['MAMUT', 'U'],
    ['SAT', 'S'],
    ['LIST', 'L'],
    ['SLON', 'N'],
    ['LAV', 'V'],
    ['AVION', 'V'],
    ['KIT', 'K'],
    ['VUK', 'K'],
    ['VLAK', 'K'],
    ['JAJE', 'J'],
    ['KRAVA', 'R'],
    ['PAS', 'P'],
    ['MEDO', 'D'],
    ['RIBA', 'B'],
    ['ROBOT', 'B'],
    ['GOL', 'G'],
    ['ZEC', 'C'],
    ['OVCA', 'C'],
    ['MUHA', 'H'],
    ['FEN', 'F'],
    ['MAČAK', 'Č'],
    ['VOĆE', 'Ć'],
    ['MIŠ', 'Š'],
    ['PUŽ', 'Ž'],
    ['ANĐEO', 'Đ'],
    ['KRALJ', 'LJ'],
    ['KONJ', 'NJ'],
    ['DŽIP', 'DŽ'],
  ]);
  const places = words.map(last);
  expect(places).toEqual([...places].sort((a, b) => a - b));
});

test('every letter is in at least one word', () => {
  const used = words.filter(({ id }) => id !== 'private').flatMap(({ glyphs }) => glyphs);
  expect(LETTER_ORDER.filter((id) => !used.includes(id))).toEqual([]);
});

describe('a word is offered only when all its letters are finished', () => {
  const offered = (done: string[], from = words) => {
    const glyph = { done: true, missesPerStroke: [0], lastSeen: '2030-01-02T10:00:00.000Z' };
    const glyphs = Object.fromEntries(done.map((id) => [id, glyph]));
    return nextWord({ version: 1, glyphs, words: [], numbers: [], hand: 'right' }, from);
  };

  test.each(words)('$id, whichever letter is missing', (word) => {
    for (const missing of word.glyphs) {
      const allOthers = LETTER_ORDER.filter((id) => id !== missing);
      expect(offered(allOthers, [word])).toBeUndefined();
    }
    expect(offered([...word.glyphs].reverse(), [word])).toBe(word);
  });

  // In letter order, backwards, and jumping through the letters.
  test.each([1, 29, 7, 11, 13])('with letters finished in steps of %i', (step) => {
    const done: string[] = [];
    for (let i = 0; i < LETTER_ORDER.length; i++) {
      done.push(LETTER_ORDER[(i * step) % LETTER_ORDER.length]);
      const ready = words.filter(({ glyphs }) => glyphs.every((id) => done.includes(id)));
      expect(offered(done)).toBe(ready[0]);
    }
    expect(new Set(done).size).toBe(30);
  });
});

test('no word is too long for the screens', () => {
  const { MOST_LETTERS } = jest.requireActual<{ MOST_LETTERS: number }>('./checkPrivateWord');
  for (const { glyphs } of words) expect(glyphs.length).toBeLessThanOrEqual(MOST_LETTERS);
});

test.each(words)('$id is spelled by its letters, and each has strokes', ({ id, glyphs }) => {
  expect(glyphs.join('')).toBe(id);
  expect(glyphs.filter((glyph) => !letters.some((letter) => letter.id === glyph))).toEqual([]);
});

// The tablet voice reads capitals letter by letter.
test.each(words)('$id has a line before and after it, both spoken in lowercase', (word) => {
  const name = word.id.toLowerCase();
  expect(voiceLines[`${word.sound}-start`]).toEqual({
    text: `Napiši riječ ${word.id}!`,
    spoken: `Napiši riječ: ${name}!`,
  });
  expect(voiceLines[word.sound]).toEqual({ text: `${word.id[0]}${name.slice(1)}!` });
});

// The names of the recordings.
test.each(words)('the lines of $id have plain letters in their names', ({ sound }) => {
  expect(sound).toMatch(/^magic-[a-z]+$/);
});
