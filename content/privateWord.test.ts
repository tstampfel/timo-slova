import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

// The repo is public. A boolean, so that a failure does not print what is in the file.
test('the example file, which is in git, still holds the invented word', () => {
  const text = readFileSync(`${__dirname}/private-word.example.json`, 'utf8');
  expect(text === '["T", "R", "O", "NJ"]\n').toBe(true);
});

describe('git', () => {
  const git = (...args: string[]) =>
    spawnSync('git', args, { cwd: join(__dirname, '..'), encoding: 'utf8' });
  // Only by the rules of this repo: not by those of this laptop, and also for files already in git.
  // 0 is ignored, 1 is not ignored.
  const checkIgnore = (path: string) =>
    git('-c', 'core.excludesFile=/dev/null', 'check-ignore', '-q', '--no-index', path).status;

  test.each([
    'content/private-word.json',
    'content/private-word copy.json',
    'content/private-word 2.json',
    'content/private-word.json.bak',
    'content/private-word.json~',
    'content/.private-word.json.swp',
    'content/#private-word.json#',
    'content/private-word.json.txt',
    'content/private-word.txt',
    'content/private-word.local.json',
    'content/private-word.example copy.json',
    'content/private_word.json',
    'content/private word.json',
    'content/Private-Word.json',
    'private-word.json',
    'private-word.example.json',
    'src/word/private-word.json',
  ])('ignores %s', (path) => {
    expect(checkIgnore(path)).toBe(0);
  });

  test.each([
    'content/private-word.example.json',
    'content/privateGlyphs.ts',
    'content/privateWord.test.ts',
    'content/checkPrivateWord.js',
  ])('keeps %s', (path) => {
    expect(checkIgnore(path)).toBe(1);
    expect(git('ls-files', path).stdout.trim()).toBe(path);
  });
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
  expect(words.map(({ id }) => id)).not.toContain('private');
  expect(Object.keys(voiceLines).filter((id) => id.includes('private'))).toEqual([]);
});

test('with the file the word comes after ATOM, and its IDs do not tell what it is', () => {
  const { words, voiceLines } = load(PRIVATE);
  const ids = load().words.map(({ id }) => id);
  expect(words.map(({ id }) => id)).toEqual([...ids.slice(0, 4), 'private', ...ids.slice(4)]);
  expect(words[3].id).toBe('ATOM');
  expect(words[4]).toEqual({ id: 'private', glyphs: PRIVATE, sound: 'magic-private' });
  expect(voiceLines['magic-private-start']).toEqual({
    text: 'Napiši riječ TRONJ!',
    spoken: 'Napiši riječ: tronj!',
  });
  expect(voiceLines['magic-private']).toEqual({ text: 'Tronj!' });
});
