import { freshProgress } from '../storage/progress';
import type { Glyph } from '../types';
import { listenWriteOpen, pickLettersToWrite } from './listenWrite';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

const letters = ['I', 'T', 'A', 'M', 'O', 'E', 'U'].map((id): Glyph => {
  return { id, kind: 'letter', sound: `sound-${id}`, strokes: [], words: [] };
});
const VOWELS = ['I', 'A', 'O', 'E', 'U'];
const vowelsOnly = (sound: string) => VOWELS.some((id) => sound === `sound-${id}`);
const everything = (_sound: string) => true;

function progress(done: string[], hard: string[] = [], started: string[] = []) {
  const saved = freshProgress();
  for (const id of [...done, ...started]) {
    saved.glyphs[id] = {
      done: done.includes(id),
      missesPerStroke: [hard.includes(id) ? 4 : 0],
      lastSeen: '2030-01-02T10:00:00.000Z',
    };
  }
  return saved;
}

/** Every letter that comes up in many games. */
function played(saved: ReturnType<typeof progress>, canSay = everything) {
  const games = Array.from({ length: 300 }, () => pickLettersToWrite(saved, letters, canSay));
  return [...new Set(games.flat().map(({ id }) => id))].sort();
}

test('the game opens when 5 letters are finished', () => {
  expect(listenWriteOpen(progress(['I', 'T', 'A', 'M', 'O']), letters, vowelsOnly)).toBe(true);
  expect(listenWriteOpen(progress(['I', 'A', 'O', 'E']), letters, everything)).toBe(false);
});

test('a letter that is only started, or a digit, does not count', () => {
  const four = ['I', 'T', 'A', 'M'];
  expect(listenWriteOpen(progress(four, [], ['O']), letters, everything)).toBe(false);
  expect(listenWriteOpen(progress([...four, '3']), letters, everything)).toBe(false);
});

test('it stays closed while fewer than three finished letters can be said', () => {
  const twoVowels = progress(['I', 'T', 'A', 'M', 'X']);
  const withX = [...letters, { ...letters[1], id: 'X', sound: 'sound-X' }];
  expect(listenWriteOpen(twoVowels, withX, vowelsOnly)).toBe(false);
  expect(listenWriteOpen(twoVowels, withX, everything)).toBe(true);
});

test('three different letters are played', () => {
  const saved = progress(['I', 'T', 'A', 'M', 'O']);
  for (const roll of [0, 0.3, 0.7, 0.999]) {
    const ids = pickLettersToWrite(saved, letters, everything, () => roll).map(({ id }) => id);
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
  }
});

test('only finished letters come up, and all of them do', () => {
  expect(played(progress(['I', 'T', 'A', 'M', 'O'], [], ['E']))).toEqual(['A', 'I', 'M', 'O', 'T']);
});

test('a letter that cannot be said never comes up', () => {
  expect(played(progress(['I', 'T', 'A', 'M', 'O', 'E']), vowelsOnly)).toEqual([
    'A',
    'E',
    'I',
    'O',
  ]);
});

test('hard letters come first', () => {
  const saved = progress(['I', 'T', 'A', 'M', 'O'], ['M', 'O']);
  for (let game = 0; game < 50; game++) {
    const ids = pickLettersToWrite(saved, letters, everything).map(({ id }) => id);
    expect(ids.slice(0, 2).sort()).toEqual(['M', 'O']);
  }
});
