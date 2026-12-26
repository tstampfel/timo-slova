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

test('the offers are optional, so progress from before them stays valid', async () => {
  expect(saved).not.toHaveProperty('lastOffer');
  const lastOffer = { letters: { at: 5, game: 'listen-write' } };
  await saveProgress({ ...saved, lastOffer });
  expect(await loadProgress()).toEqual({ ...saved, lastOffer });
});

test.each([[7], [null], ['x'], [{ letters: 5 }], [{ letters: { at: '5', game: 'a' } }]])(
  'the broken offer %j counts as none and costs no other progress',
  async (lastOffer) => {
    await store({ ...saved, lastOffer });
    const { lastOffer: loaded, ...rest } = await loadProgress();
    expect(rest).toEqual(saved);
    expect(loaded?.letters).toBeUndefined();
  },
);

test('a broken offer on one map leaves the one on the other', async () => {
  const numbers = { at: 5, game: 'how-many' };
  await store({ ...saved, lastOffer: { letters: 5, numbers } });
  expect((await loadProgress()).lastOffer).toEqual({ numbers });
});

test('the right sums are optional, so progress from before them stays valid', async () => {
  expect(saved).not.toHaveProperty('addingRight');
  await saveProgress({ ...saved, addingRight: 7 });
  expect(await loadProgress()).toEqual({ ...saved, addingRight: 7 });
});

test.each([['7'], [null], [-1], [1.5], [{}]])(
  'the broken count of right sums %j counts as none and costs no other progress',
  async (addingRight) => {
    await store({ ...saved, addingRight });
    expect(await loadProgress()).toEqual(saved);
  },
);

test('the dates of the numbers are optional, so progress from before them stays valid', async () => {
  expect(saved).not.toHaveProperty('numberSeen');
  const numberSeen = { '11': '2030-01-02T10:00:00.000Z' };
  await saveProgress({ ...saved, numberSeen });
  expect(await loadProgress()).toEqual({ ...saved, numberSeen });
});

test.each([[7], [null], ['x'], [[]], [{ 11: 5 }], [{ 11: 'yesterday' }], [{ 11: null }]])(
  'the broken dates %j count as none and cost no other progress',
  async (numberSeen) => {
    await store({ ...saved, numberSeen });
    const { numberSeen: loaded, ...rest } = await loadProgress();
    expect(rest).toEqual(saved);
    expect(loaded?.[11]).toBeUndefined();
  },
);

test('a broken date of one number leaves the others', async () => {
  const good = '2030-01-02T10:00:00.000Z';
  await store({ ...saved, numberSeen: { 11: 'x', 12: good } });
  expect((await loadProgress()).numberSeen).toEqual({ 12: good });
});

test('the right answers of "Miš i sir" are optional too', async () => {
  expect(saved).not.toHaveProperty('takingRight');
  await saveProgress({ ...saved, addingRight: 7, takingRight: 3 });
  expect(await loadProgress()).toEqual({ ...saved, addingRight: 7, takingRight: 3 });
});

test.each([['7'], [null], [-1], [1.5], [{}]])(
  'their broken count %j counts as none and costs no other progress',
  async (takingRight) => {
    await store({ ...saved, addingRight: 7, takingRight });
    expect(await loadProgress()).toEqual({ ...saved, addingRight: 7 });
  },
);

test('the right rounds of "Nahrani Timu" are optional too', async () => {
  expect(saved).not.toHaveProperty('feedingRight');
  await saveProgress({ ...saved, feedingRight: 2 });
  expect(await loadProgress()).toEqual({ ...saved, feedingRight: 2 });
});

test.each([['2'], [null], [-1], [1.5], [{}]])(
  'their broken count %j counts as none and costs no other progress',
  async (feedingRight) => {
    await store({ ...saved, addingRight: 7, feedingRight });
    expect(await loadProgress()).toEqual({ ...saved, addingRight: 7 });
  },
);

test('the played games are optional, so progress from before them stays valid', async () => {
  expect(saved).not.toHaveProperty('games');
  await saveProgress({ ...saved, games: ['how-many'] });
  expect(await loadProgress()).toEqual({ ...saved, games: ['how-many'] });
});

test('the last picture of dots is optional, so progress from before it stays valid', async () => {
  expect(saved).not.toHaveProperty('lastDots');
  await saveProgress({ ...saved, lastDots: 'fish' });
  expect(await loadProgress()).toEqual({ ...saved, lastDots: 'fish' });
});

test.each([[7], [null], [['fish']], [{}]])(
  'the broken last picture %j counts as none and costs no other progress',
  async (lastDots) => {
    await store({ ...saved, lastDots });
    expect(await loadProgress()).toEqual(saved);
  },
);

test('starts fresh when nothing is saved', async () => {
  expect(await loadProgress()).toEqual({
    version: 1,
    glyphs: {},
    words: [],
    numbers: [],
    hand: 'right',
  });
});

test('progress saved before there were words still loads', async () => {
  const { words, ...old } = saved;
  await store(old);
  expect(await loadProgress()).toEqual({ ...saved, words: [] });
  expect(await AsyncStorage.getItem('progress-damaged')).toBeNull();
});

test('a letter that had more lines when it was saved stays finished', async () => {
  const U = { done: true, missesPerStroke: [0, 3], lastSeen: '2030-01-02T10:00:00.000Z' }; // now 1
  await store({ ...saved, glyphs: { U } });
  expect((await loadProgress()).glyphs.U).toEqual(U);
  expect(await AsyncStorage.getItem('progress-damaged')).toBeNull();
});

test.each<[string, unknown]>([
  ['broken JSON', '{"version":1,'],
  ['null', null],
  ['a list', []],
  ['another version', { ...saved, version: 2 }],
  ['a missing field', { ...saved, numbers: undefined }],
  ['glyphs as a list', { ...saved, glyphs: [] }],
  ['an empty glyph', { ...saved, glyphs: { I: null } }],
  ['damaged misses', { ...saved, glyphs: { I: { ...saved.glyphs.I, missesPerStroke: ['4'] } } }],
  ['a damaged date', { ...saved, glyphs: { I: { ...saved.glyphs.I, lastSeen: 'x' } } }],
  ['a damaged done', { ...saved, glyphs: { I: { ...saved.glyphs.I, done: 'yes' } } }],
  ['damaged words', { ...saved, words: [1] }],
  ['damaged numbers', { ...saved, numbers: ['1'] }],
  ['damaged games', { ...saved, games: [1] }],
  ['damaged robot parts', { ...saved, robotParts: [1] }],
  ['damaged awake robots', { ...saved, robotsAwake: 'Raketa' }],
  ['an unknown hand', { ...saved, hand: 'both' }],
])('starts fresh with %s', async (_name, value) => {
  await store(value);
  expect(await loadProgress()).toEqual(freshProgress());
});

test('damaged data is copied before starting fresh, and saving works again', async () => {
  await store('{"version":1,');
  await loadProgress();
  expect(await AsyncStorage.getItem('progress-damaged')).toBe('{"version":1,');

  await saveProgress(saved);
  expect(await loadProgress()).toEqual(saved);
  expect(await AsyncStorage.getItem('progress-damaged')).toBe('{"version":1,');
});

test('starts fresh even when the damaged data cannot be copied', async () => {
  await store('{"version":1,');
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('full'));
  expect(await loadProgress()).toEqual(freshProgress());
  expect(await AsyncStorage.getItem('progress-damaged')).toBeNull();
});

test('nothing is copied when nothing is saved', async () => {
  await loadProgress();
  expect(await AsyncStorage.getAllKeys()).toEqual([]);
});

test('a failed read is an error, not fresh progress, and the saved data stays', async () => {
  await saveProgress(saved);
  jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('unreadable'));
  await expect(loadProgress()).rejects.toThrow('unreadable');
  expect(await loadProgress()).toEqual(saved);
});

test('progress from before the robots loads unchanged, and with robots it keeps them', async () => {
  await store(saved);
  expect(await loadProgress()).toEqual(saved);
  const withRobots = { ...saved, robotParts: ['I'], robotsAwake: ['Raketa'] };
  await saveProgress(withRobots);
  expect(await loadProgress()).toEqual(withRobots);
});

test('the finished puzzles are optional, so progress from before them stays valid', async () => {
  expect(saved).not.toHaveProperty('jigsawsDone');
  await saveProgress({ ...saved, takingRight: 3, jigsawsDone: 7 });
  expect(await loadProgress()).toEqual({ ...saved, takingRight: 3, jigsawsDone: 7 });
});

test.each([['7'], [null], [-1], [1.5], [{}]])(
  'the broken count of finished puzzles %j counts as none and costs no other progress',
  async (jigsawsDone) => {
    await store({ ...saved, takingRight: 3, jigsawsDone });
    expect(await loadProgress()).toEqual({ ...saved, takingRight: 3 });
  },
);

test('all fields together come back as they were saved', async () => {
  const everything = {
    ...saved,
    numbers: [10, 11],
    numberSeen: { '11': '2030-01-02T10:00:00.000Z' },
    games: ['taking'],
    lastOffer: { numbers: { at: 11, game: 'taking' } },
    lastDots: 'fish',
    robotParts: ['I'],
    robotsAwake: ['Raketa'],
    addingRight: 12,
    takingRight: 3,
    feedingRight: 2,
    jigsawsDone: 13,
  };
  await saveProgress(everything);
  expect(await loadProgress()).toEqual(everything);
});
