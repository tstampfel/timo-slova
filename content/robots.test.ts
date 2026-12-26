import { WORLDS } from '../src/map/lettersMap';
import { letters } from './letters';
import { robots } from './robots';
import { voiceLines } from './voice-lines';
import { words } from './words';

test('every world has one robot, in the order of the worlds', () => {
  expect(robots.map(({ world, name }) => [world, name.id])).toEqual([
    ['Raketa', 'MIMI'],
    ['Garaža', 'LULU'],
    ['Šuma', 'KIKO'],
    ['Farma', 'ROBI'],
    ['Zmajevo brdo', 'ZIGI'],
    ['Selo kapa', 'ŽUĆO'],
    ['Blizanci', 'NJONJO'],
  ]);
  expect(robots.map(({ world }) => world)).toEqual(WORLDS.map(({ name }) => name));
});

test.each(robots)('$name.id uses only letters of its own and earlier worlds', ({ world, name }) => {
  const own = WORLDS.findIndex((one) => one.name === world);
  const known = WORLDS.slice(0, own + 1).flatMap((one) => one.letters);
  expect(name.glyphs.filter((id) => !known.includes(id))).toEqual([]);
});

test.each(robots)('$name.id is spelled by its letters, and each has strokes', ({ name }) => {
  expect(name.glyphs.join('')).toBe(name.id);
  expect(name.glyphs.filter((id) => !letters.some((letter) => letter.id === id))).toEqual([]);
});

test('NJ in NJONJO is one card', () => {
  expect(robots[6].name.glyphs).toEqual(['NJ', 'O', 'NJ', 'O']);
});

// The word screen knows a name by its ID.
test('no robot has the name of a magic word', () => {
  const names = robots.map(({ name }) => name.id);
  expect(words.filter(({ id }) => names.includes(id))).toEqual([]);
});

// The tablet voice reads capitals letter by letter.
test.each(robots)('$name.id says hello and its name, both spoken in lowercase', ({ name }) => {
  const spoken = `${name.id[0]}${name.id.slice(1).toLowerCase()}`;
  expect(voiceLines[`${name.sound}-start`]).toEqual({
    text: `Bok, ja sam ${name.id}! Napiši mi ime!`,
    spoken: `Bok, ja sam ${spoken}! Napiši mi ime!`,
  });
  expect(voiceLines[name.sound]).toEqual({ text: `${spoken}!` });
  expect(name.sound).toMatch(/^name-[a-z]+$/); // the name of its recordings
});
