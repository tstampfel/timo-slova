import { letters } from './letters';
import { voiceLines } from './voice-lines';
import { words } from './words';

test('the words are in the order the owner chose', () => {
  expect(words.map(({ id }) => id)).toEqual(['TATA', 'MAMA', 'TIMO', 'ATOM']);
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
  expect(voiceLines[word.sound]).toEqual({ text: `${word.id[0]}${name.slice(1)}! Bravo!` });
});
