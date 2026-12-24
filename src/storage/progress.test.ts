import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Progress } from '../types';
import { freshProgress, loadProgress, saveProgress } from './progress';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const saved: Progress = {
  version: 1,
  glyphs: { I: { done: true, missesPerStroke: [4], lastSeen: '2030-01-02T10:00:00.000Z' } },
  words: ['MAMA'],
  numbers: [1, 10],
  hand: 'left',
};

async function store(value: unknown) {
  await saveProgress(saved);
  const [key] = await AsyncStorage.getAllKeys();
  await AsyncStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
}

beforeEach(() => AsyncStorage.clear());

test('saved progress is loaded again', async () => {
  await saveProgress(saved);
  expect(await loadProgress()).toEqual(saved);
});

test('starts fresh when nothing is saved', async () => {
  expect(await loadProgress()).toEqual({
    version: 1,
    glyphs: {},
    words: [],
    numbers: [],
    hand: 'right',
  });
});

test.each<[string, unknown]>([
  ['broken JSON', '{"version":1,'],
  ['null', null],
  ['a list', []],
  ['another version', { ...saved, version: 2 }],
  ['a missing field', { ...saved, words: undefined }],
  ['glyphs as a list', { ...saved, glyphs: [] }],
  ['an empty glyph', { ...saved, glyphs: { I: null } }],
  ['damaged misses', { ...saved, glyphs: { I: { ...saved.glyphs.I, missesPerStroke: ['4'] } } }],
  ['a damaged date', { ...saved, glyphs: { I: { ...saved.glyphs.I, lastSeen: 'x' } } }],
  ['a damaged done', { ...saved, glyphs: { I: { ...saved.glyphs.I, done: 'yes' } } }],
  ['damaged words', { ...saved, words: [1] }],
  ['damaged numbers', { ...saved, numbers: ['1'] }],
  ['an unknown hand', { ...saved, hand: 'both' }],
])('starts fresh with %s', async (_name, value) => {
  await store(value);
  expect(await loadProgress()).toEqual(freshProgress());
});

test('a failed read is an error, not fresh progress, and the saved data stays', async () => {
  await saveProgress(saved);
  jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('unreadable'));
  await expect(loadProgress()).rejects.toThrow('unreadable');
  expect(await loadProgress()).toEqual(saved);
});
