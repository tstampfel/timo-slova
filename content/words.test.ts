import { LETTER_ORDER } from '../src/engine/session';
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
    ['LAV', 'V'],
    ['AVION', 'V'],
    ['KIT', 'K'],
    ['VLAK', 'K'],
  ]);
  const places = words.map(last);
  expect(places).toEqual([...places].sort((a, b) => a - b));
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
