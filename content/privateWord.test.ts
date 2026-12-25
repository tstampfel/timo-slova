import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { letters } from './letters';
import type * as VoiceLines from './voice-lines';
import type * as Words from './words';

const { checkPrivateWord, LETTERS, MOST_LETTERS } = jest.requireActual<{
  checkPrivateWord: (root: string) => void;
  LETTERS: string[];
  MOST_LETTERS: number;
}>('./checkPrivateWord');

// All words here are invented.
const PRIVATE = ['T', 'R', 'O', 'NJ'];

describe('the check before every build', () => {
  let root: string;
  const file = () => join(root, 'content/private-word.json');
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'timo-'));
    mkdirSync(join(root, 'content'));
  });
  afterEach(() => rmSync(root, { recursive: true }));

  test('passes without the file', () => {
    expect(() => checkPrivateWord(root)).not.toThrow();
  });

  test('passes with the example file', () => {
    copyFileSync(`${__dirname}/private-word.example.json`, file());
    expect(() => checkPrivateWord(root)).not.toThrow();
  });

  test('knows the same letters as the app', () => {
    expect([...LETTERS].sort()).toEqual(letters.map(({ id }) => id).sort());
  });

  test('passes with the longest word, with letters of two characters', () => {
    writeFileSync(file(), JSON.stringify(['LJ', 'NJ', 'DŽ', 'Č', 'Đ', 'A'].slice(0, MOST_LETTERS)));
    expect(() => checkPrivateWord(root)).not.toThrow();
  });

  test.each([
    ['an empty file', '', 'not a list of letters'],
    ['broken JSON', '["Z", "U", "B"', 'not a list of letters'],
    ['a word that is not a list', '"ZUB"', 'not a list of letters'],
    ['something else than text in the list', '["Z", 7]', 'letter 2'],
    ['an empty list', '[]', 'no letters'],
    ['a letter that the app does not have', '["Z", "U", "W"]', 'letter 3'],
    ['small letters', '["z", "u", "b"]', 'letter 1'],
    ['a word that is too long', '["Z","U","B","Z","U","B","Z"]', 'at most 6'],
  ])('stops the build with %s, without printing it', (_name, text, reason) => {
    writeFileSync(file(), text);
    let error: Error | undefined;
    try {
      checkPrivateWord(root);
    } catch (caught) {
      error = caught as Error;
    }
    expect(error?.message).toContain('content/private-word.json');
    expect(error?.message).toContain(reason);
    expect(error?.cause).toBeUndefined();
    expect(error?.message).not.toMatch(/[ZUBW]{2}|"[ZUBWzub]"|\["/);
  });
});

test('git ignores the file, but not the example', () => {
  const ignored = (name: string) => {
    try {
      execFileSync('git', ['check-ignore', '-q', `content/${name}`], { cwd: `${__dirname}/..` });
      return true;
    } catch {
      return false;
    }
  };
  expect(ignored('private-word.json')).toBe(true);
  expect(ignored('private-word.example.json')).toBe(false);
});

function load(privateGlyphs?: string[]) {
  let words!: typeof Words;
  let lines!: typeof VoiceLines;
  jest.isolateModules(() => {
    jest.doMock('./privateGlyphs', () => ({ privateGlyphs }));
    words = jest.requireActual('./words');
    lines = jest.requireActual('./voice-lines');
  });
  return { words: words.words, voiceLines: lines.voiceLines };
}

test('without the file there are only the words and lines of the repo', () => {
  const { words, voiceLines } = load();
  expect(words.map(({ id }) => id)).toEqual(['TATA', 'MAMA', 'TIMO', 'ATOM']);
  expect(Object.keys(voiceLines).filter((id) => id.includes('private'))).toEqual([]);
});

test('with the file the word is the last one, and its IDs do not tell what it is', () => {
  const { words, voiceLines } = load(PRIVATE);
  expect(words).toHaveLength(5);
  expect(words.at(-1)).toEqual({ id: 'private', glyphs: PRIVATE, sound: 'magic-private' });
  expect(voiceLines['magic-private-start']).toEqual({
    text: 'Napiši riječ TRONJ!',
    spoken: 'Napiši riječ: tronj!',
  });
  expect(voiceLines['magic-private']).toEqual({ text: 'Tronj!' });
});
