import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Progress } from '../types';
import type * as CurrentProgress from './currentProgress';
import { freshProgress, loadProgress, saveProgress } from './progress';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const saved: Progress = {
  ...freshProgress(),
  glyphs: { I: { done: true, missesPerStroke: [4], lastSeen: '2030-01-02T10:00:00.000Z' } },
  words: ['MAMA'],
};
const later = new Date('2030-01-03T08:30:00.000Z');
const unreadable = () => Promise.reject(new Error('unreadable'));

/** The module as it is after the app has started again. */
function startApp(): typeof CurrentProgress {
  let app!: typeof CurrentProgress;
  jest.isolateModules(() => {
    // The same storage for every start, as on the tablet.
    jest.doMock('@react-native-async-storage/async-storage', () => AsyncStorage);
    app = jest.requireActual('./currentProgress');
  });
  return app;
}

beforeEach(() => AsyncStorage.clear());

test('a finished letter is saved with its misses and the time in UTC', async () => {
  await startApp().finishGlyph('T', [0, 2], later);
  expect((await loadProgress()).glyphs).toEqual({
    T: { done: true, missesPerStroke: [0, 2], lastSeen: '2030-01-03T08:30:00.000Z' },
  });
});

test('a review replaces the misses, stays done and leaves the rest alone', async () => {
  await saveProgress(saved);
  await startApp().finishGlyph('I', [1], later);
  expect(await loadProgress()).toEqual({
    ...saved,
    glyphs: { I: { done: true, missesPerStroke: [1], lastSeen: later.toISOString() } },
  });
});

test('letters finished in one run and in the next are all kept', async () => {
  const first = startApp();
  await Promise.all([first.finishGlyph('I', [0], later), first.finishGlyph('T', [0, 0], later)]);
  await startApp().finishGlyph('O', [0], later);
  expect(Object.keys((await loadProgress()).glyphs)).toEqual(['I', 'T', 'O']);
});

test('one failed read is tried again', async () => {
  await saveProgress(saved);
  jest.mocked(AsyncStorage.getItem).mockImplementationOnce(unreadable);
  await startApp().finishGlyph('T', [0, 0], later);
  expect(Object.keys((await loadProgress()).glyphs)).toEqual(['I', 'T']);
});

test('after two failed reads nothing is saved in that run, but it is remembered', async () => {
  await saveProgress(saved);
  jest
    .mocked(AsyncStorage.getItem)
    .mockImplementationOnce(unreadable)
    .mockImplementationOnce(unreadable);
  const app = startApp();
  await app.finishGlyph('T', [0, 0], later);
  await app.finishGlyph('O', [3], later);
  expect(Object.keys((await app.currentProgress()).glyphs)).toEqual(['T', 'O']);
  expect(await loadProgress()).toEqual(saved);
});

test('a failed save does not reject, and the next one saves everything', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const app = startApp();
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('full'));
  await app.finishGlyph('I', [0], later);
  await app.finishGlyph('T', [0, 0], later);
  expect(Object.keys((await loadProgress()).glyphs)).toEqual(['I', 'T']);
  warn.mockRestore();
});

test('a counted number is saved once and leaves the rest alone', async () => {
  await saveProgress(saved);
  await startApp().finishNumber(3);
  await startApp().finishNumber(3);
  expect(await loadProgress()).toEqual({ ...saved, numbers: [3] });
});

test('from 11 on a counted number also gets the date of its last time', async () => {
  await saveProgress(saved);
  const app = startApp();
  await app.finishNumber(13, new Date('2030-01-03T10:00:00.000Z'));
  await app.finishNumber(12, new Date('2030-01-04T10:00:00.000Z'));
  await app.finishNumber(13, new Date('2030-01-05T10:00:00.000Z'));
  expect(await loadProgress()).toEqual({
    ...saved,
    numbers: [13, 12],
    numberSeen: { 12: '2030-01-04T10:00:00.000Z', 13: '2030-01-05T10:00:00.000Z' },
  });
});

test('a finished word is saved and leaves the rest alone', async () => {
  await saveProgress(saved);
  await startApp().finishWord('TATA');
  expect(await loadProgress()).toEqual({ ...saved, words: ['MAMA', 'TATA'] });
});

test('a word finished again moves to the end, so the next one is known', async () => {
  await saveProgress({ ...saved, words: ['TATA', 'MAMA'] });
  await startApp().finishWord('TATA');
  expect((await loadProgress()).words).toEqual(['MAMA', 'TATA']);
});

test('a played game is saved once, and changes nothing else', async () => {
  await saveProgress(saved);
  await startApp().finishGame('how-many');
  await startApp().finishGame('how-many');
  expect(await loadProgress()).toEqual({ ...saved, games: ['how-many'] });
});

test('a finished picture of dots is the last one, and its game counts as played', async () => {
  await saveProgress(saved);
  await startApp().finishDots('house');
  await startApp().finishDots('fish');
  const games = ['connect-dots'];
  expect(await loadProgress()).toEqual({ ...saved, games, lastDots: 'fish' });
});

test('a robot part is saved once, and changes nothing else', async () => {
  await saveProgress(saved);
  await startApp().addRobotPart('I');
  await startApp().addRobotPart('I');
  expect(await loadProgress()).toEqual({ ...saved, robotParts: ['I'] });
});

test('a robot that woke up is saved once, and changes nothing else', async () => {
  await saveProgress(saved);
  await startApp().wakeRobot('Raketa');
  await startApp().wakeRobot('Raketa');
  expect(await loadProgress()).toEqual({ ...saved, robotsAwake: ['Raketa'] });
});

test('every finished puzzle is counted, and the last one of a game also means it was played', async () => {
  await saveProgress(saved);
  await startApp().finishJigsaw(false);
  expect(await loadProgress()).toEqual({ ...saved, jigsawsDone: 1 });
  await startApp().finishJigsaw(true);
  expect(await loadProgress()).toEqual({ ...saved, jigsawsDone: 2, games: ['jigsaw'] });
});

test('what the games and the robots save stays together', async () => {
  await saveProgress(saved);
  const app = startApp();
  await app.finishDots('star');
  await app.finishSum({ first: 2, second: 3 });
  await app.finishTaking({ all: 5, eaten: 2 });
  await app.finishFeedRound();
  await app.addRobotPart('I');
  await app.wakeRobot('Raketa');
  await app.gameOffered('numbers', { at: 5, game: 'adding' });
  await app.finishGame('adding');
  const all = {
    ...saved,
    games: ['connect-dots', 'adding'],
    lastDots: 'star',
    addingRight: 1,
    takingRight: 1,
    feedingRight: 1,
    robotParts: ['I'],
    robotsAwake: ['Raketa'],
    lastOffer: { numbers: { at: 5, game: 'adding' } },
  };
  expect(await loadProgress()).toEqual(all);
  expect(await startApp().currentProgress()).toEqual(all);
});
