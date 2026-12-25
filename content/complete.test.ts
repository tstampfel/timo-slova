import { LETTER_ORDER } from '../src/engine/session';
import { wordLine } from '../src/lesson/scene';
import { pictures } from '../src/reward/pictures';
import { letters } from './letters';
import { digits } from './numbers';
import { strokeOrderSources } from './stroke-order';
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

test('every checked stroke order belongs to a letter or digit', () => {
  const ids = glyphs.map(({ id }) => id);
  expect(Object.keys(strokeOrderSources).filter((id) => !ids.includes(id))).toEqual([]);
});

// Never fails: it is a list of what is left to do. An entry goes away when it is in stroke-order.ts
// or its picture is drawn.
// Jest hides it from AI agents in a full run: they run `npx jest content/complete.test.ts`.
test('lists what is still a placeholder', () => {
  const strokeOrder = [...LETTER_ORDER, ...digits.map(({ id }) => id)].filter(
    (id) => !(id in strokeOrderSources),
  );
  const picture = LETTER_ORDER.filter((id) => !(id in pictures));
  const show = (ids: string[]) => ids.join(' ') || 'nothing';
  console.log(`Still a placeholder
  stroke order: ${show(strokeOrder)}
  picture: ${show(picture)}`);
});
