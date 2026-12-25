import { readFileSync } from 'node:fs';

import { LETTER_ORDER } from '../src/engine/session';
import { wordLine } from '../src/lesson/scene';
import { pictures } from '../src/reward/pictures';
import { letters } from './letters';
import { digits } from './numbers';
import { voiceLines } from './voice-lines';

// Whether everything is there, over all letters and digits together. Strokes, sounds and the
// spelling of line IDs are checked in letters.test.ts, numbers.test.ts and recordings.test.ts.

const glyphs = [...letters, ...digits];

test('every letter of the teaching order has data, and no other letter does', () => {
  expect(letters.map(({ id }) => id).sort()).toEqual([...LETTER_ORDER].sort());
});

test('no two letters or digits share an ID, a sound line or a word line', () => {
  const ids = glyphs.map(({ id }) => id);
  const lines = glyphs.flatMap(({ sound, words }) => [sound, ...words.map(wordLine)]);
  for (const all of [ids, lines]) {
    expect(all.filter((one, i) => all.indexOf(one) !== i)).toEqual([]);
  }
});

test.each(letters)('the word line of $id is about its own word', ({ id, words }) => {
  expect(voiceLines[wordLine(words[0])]?.text).toBe(`${id} kao ${words[0]}!`);
});

// Where a stroke order comes from is only written in the notes, so they are read from the files.
const source = (file: string) => readFileSync(`${__dirname}/${file}`, 'utf8');
const notes = new Map(
  source('letters.ts')
    .split(/^ {4}id: '/m)
    .slice(1)
    .map((entry) => [entry.split("'")[0], entry]),
);

test('every letter has a note about its stroke order', () => {
  const without = letters.filter(({ id }) => !/order and direction/i.test(notes.get(id) ?? ''));
  expect(without.map(({ id }) => id)).toEqual([]);
});

// Never fails: it is a list of what is left to do. An entry goes away when its note names a source
// or its picture is drawn. The digits share one note, at the top of numbers.ts.
// Jest hides it from AI agents in a full run: they run `npx jest content/complete.test.ts`.
test('lists what is still a placeholder', () => {
  const inOrder = LETTER_ORDER.filter((id) => notes.has(id));
  const strokeOrder = [
    ...inOrder.filter((id) => /placeholder/i.test(notes.get(id)!)),
    ...(/placeholder/i.test(source('numbers.ts')) ? digits.map(({ id }) => id) : []),
  ];
  const picture = inOrder.filter((id) => !(id in pictures));
  const show = (ids: string[]) => ids.join(' ') || 'nothing';
  console.log(`Still a placeholder
  stroke order: ${show(strokeOrder)}
  picture: ${show(picture)}`);
});
