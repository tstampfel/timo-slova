import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, type ComponentProps } from 'react';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import LessonRoute from '../app/lesson/[glyph]';
import LetterGamesRoute from '../app/letter-games';
import LettersScreen from '../app/letters';
import WordRoute from '../app/word/[id]';
import WordsScreen from '../app/words';
import { words as allWords } from '../content/words';
import type { LessonCanvas } from '../src/canvas/LessonCanvas';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';
import { pathToPoints } from '../src/strokes/path';
import { say, sayAll } from '../src/voice';
import type { WordScene } from '../src/word/WordScene';
import type { Point } from '../src/types';

// The real map, word screen, router and storage. Only the drawings, the voice and the writing hand
// are replaced.
let mockCanvas: ComponentProps<typeof LessonCanvas>;
jest.mock('../src/canvas/LessonCanvas', () => ({
  LessonCanvas: (props: typeof mockCanvas) => {
    mockCanvas = props;
    return null;
  },
}));
let mockScene: ComponentProps<typeof WordScene>;
jest.mock('../src/word/WordScene', () => ({
  WordScene: (props: typeof mockScene) => {
    mockScene = props;
    return null;
  },
}));
jest.mock('../src/confetti/Confetti', () => ({ Confetti: () => null }));
jest.mock('../src/timo/Timo', () => ({ Timo: () => null }));
jest.mock('../src/reward/RewardDrawings', () => ({
  Backdrop: () => null,
  inkPath: () => 'ink',
}));
const mockSayAll = async (ids: string[], onLine?: (id: string) => void) =>
  ids.forEach((id) => onLine?.(id));
jest.mock('../src/voice', () => ({
  say: jest.fn(async () => {}),
  sayAll: jest.fn((...args: Parameters<typeof mockSayAll>) => mockSayAll(...args)),
  stop: jest.fn(),
  isSpeaking: async () => true,
}));
jest.mock('../src/voice/recordings', () => ({ recordings: new Map() }));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: () => null,
  Group: () => null,
  Path: () => null,
}));
jest.mock('react-native-worklets', () => ({ scheduleOnRN: jest.fn() }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: ({ children }: { children: React.ReactNode }) => children },
  cancelAnimation: jest.fn(),
  Easing: { in: jest.fn(), out: jest.fn(), inOut: jest.fn(), quad: jest.fn() },
  useAnimatedReaction: jest.fn(),
  useAnimatedStyle: jest.fn(),
  useDerivedValue: jest.fn(),
  useFrameCallback: () => ({ setActive: jest.fn() }),
  useReducedMotion: () => false,
  useSharedValue: () => ({ get: jest.fn(), set: jest.fn() }),
  withDelay: jest.fn(),
  withRepeat: jest.fn(),
  withSequence: jest.fn(),
  withTiming: jest.fn(),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// An invented private word. Its letters are not done in the other tests.
jest.mock('../content/privateGlyphs', () => ({ privateGlyphs: ['T', 'R', 'O', 'NJ'] }));
// The progress of a run is kept in memory, so every test starts the app again.
let mockRun: typeof CurrentProgress;
jest.mock('../src/storage/currentProgress', () => ({
  currentProgress: () => mockRun.currentProgress(),
  finishWord: (id: string) => mockRun.finishWord(id),
  finishGame: (id: string) => mockRun.finishGame(id),
  gameOffered: jest.fn(),
}));

const routes: Record<string, { default: () => React.ReactNode }> = {
  // Like app/_layout.tsx: the map stays open below a word.
  './_layout.tsx': { default: () => <Stack screenOptions={{ headerShown: false }} /> },
  './letters.tsx': { default: LettersScreen },
  './letter-games.tsx': { default: LetterGamesRoute },
  './lesson/[glyph].tsx': { default: LessonRoute },
  './word/[id].tsx': { default: WordRoute },
  './words.tsx': { default: WordsScreen },
};
const context = Object.assign((id: string) => routes[id], {
  keys: () => Object.keys(routes),
  resolve: (id: string) => id,
  id: 'app',
});

let root: Root;

async function openMap(done: string[], words: string[] = []) {
  const progress = { ...freshProgress(), words };
  done.forEach((id, day) => {
    const lastSeen = new Date(Date.UTC(2030, 0, 1 + day)).toISOString();
    progress.glyphs[id] = { done: true, missesPerStroke: [0], lastSeen };
  });
  await saveProgress(progress);
  jest.isolateModules(() => {
    jest.doMock('@react-native-async-storage/async-storage', () => AsyncStorage);
    mockRun = jest.requireActual('../src/storage/currentProgress');
  });
  root = createRoot();
  await act(async () => root.render(<ExpoRoot context={context} location="/letters" />));
  await settle();
}

const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(text).join('');
const STAR = 'Čarobna riječ';
const isMap = () => !find('Natrag').length;

/** Buttons by their label or text. */
function find(name: string) {
  return root.container.queryAll(
    (node) =>
      node.props.accessibilityRole === 'button' &&
      (node.props.accessibilityLabel ?? text(node)) === name,
  );
}

async function press(name: string, times = 1) {
  const button = find(name).at(-1)!; // the open screen is the last one
  await act(async () => {
    for (let i = 0; i < times; i++) button.props.onClick();
  });
}

/** A screen that has just opened ignores taps for a moment. */
const settle = () => act(async () => jest.advanceTimersByTime(500));

/** Writes one letter without a miss, and waits until it has been seen on the card. */
async function writeLetter() {
  const { glyph } = mockCanvas;
  for (const { path } of glyph.strokes) {
    await act(async () => mockCanvas.onLine(pathToPoints(path)));
  }
  await act(async () => jest.advanceTimersByTime(1000));
}
async function writeWord() {
  for (let i = 0; i < 4; i++) await writeLetter();
}
/** Until Timo has sounded out the word and "Dalje" is there. */
async function listen() {
  for (let i = 0; i < 100 && !find('Dalje').length; i++) {
    await act(async () => jest.advanceTimersByTimeAsync(100));
  }
}

/** Without the invitation of the map, which has its own tests. */
const said = () =>
  jest
    .mocked(sayAll)
    .mock.calls.map(([ids]) => ids)
    .filter(([id]) => !/^(next|again)-/.test(id));
const saidAtTheEnd = () => jest.mocked(say).mock.calls.map(([id]) => id);
const savedWords = async () => (await loadProgress()).words;
const WORLD_1 = ['I', 'T', 'A', 'M', 'O'];

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2030-02-01T10:00:00.000Z') });
  jest.clearAllMocks();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await AsyncStorage.clear();
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

test('without T and A there is no star, because no word can be played', async () => {
  await openMap(['I', 'T']);
  expect(find('Slovo A')).toHaveLength(1);
  expect(find(STAR)).toHaveLength(0);
});

test('with T and A the star opens TATA, pale and still, with an empty card for T', async () => {
  await openMap(['I', 'T', 'A']);
  await press(STAR);
  expect(isMap()).toBe(false);
  expect(mockScene).toMatchObject({ word: 'TATA', finished: false });
  expect(mockCanvas).toMatchObject({ glyph: { id: 'T' }, takesInk: true, lines: [] });
  expect(said()).toEqual([['magic-tata-start']]);
});

test('the whole word: a sound after each letter, then it is sounded out, comes alive, and Dalje', async () => {
  await openMap(['I', 'T', 'A']);
  await press(STAR);
  await writeLetter();
  expect(mockCanvas.glyph.id).toBe('A');
  await writeLetter();
  await writeLetter();
  expect(mockScene.finished).toBe(false);
  expect(await savedWords()).toEqual([]);
  await writeLetter();
  expect(mockScene.finished).toBe(false); // still pale while the word is sounded out
  expect(said().filter((ids) => ids.some((id) => /^(sound|magic)/.test(id)))).toEqual([
    ['magic-tata-start'],
    ['sound-t'],
    ['sound-a'],
    ['sound-t'],
    ['sound-a'],
  ]);
  expect(saidAtTheEnd()).toEqual([]);
  expect(await savedWords()).toEqual(['TATA']);

  await listen();
  const row = ['sound-t', 'sound-a', 'sound-t', 'sound-a'];
  expect(saidAtTheEnd()).toEqual([...row, 'magic-tata', 'bravo']);
  expect(mockScene).toMatchObject({ word: 'TATA', finished: true });
  expect(text(root.container)).toContain('Tata! Bravo!');
  await press('Dalje');
  expect(isMap()).toBe(true);
});

test('the word is sounded out only after the sound of its last letter', async () => {
  await openMap(['I', 'T', 'A']);
  await press(STAR);
  for (let i = 0; i < 3; i++) await writeLetter();
  let end = () => {};
  jest.mocked(sayAll).mockImplementation(() => new Promise((resolve) => (end = resolve)));
  await writeLetter();
  await act(async () => jest.advanceTimersByTimeAsync(2000));
  expect(saidAtTheEnd()).toEqual([]);
  expect(find('Dalje')).toHaveLength(0);
  jest.mocked(sayAll).mockImplementation(mockSayAll);
  await act(async () => end());
  await listen();
  expect(saidAtTheEnd().at(-1)).toBe('bravo');
});

test('leaving while the word is sounded out goes to the map, and nothing more is said', async () => {
  await openMap(['I', 'T', 'A']);
  await press(STAR);
  await writeWord();
  await act(async () => jest.advanceTimersByTimeAsync(700));
  expect(saidAtTheEnd()).toEqual(['sound-t']);
  await press('Natrag');
  await act(async () => jest.advanceTimersByTimeAsync(10_000));
  expect(isMap()).toBe(true);
  expect(saidAtTheEnd()).toEqual(['sound-t']);
  expect(await savedWords()).toEqual(['TATA']);
});

test('the star goes through all words and then starts again', async () => {
  await openMap(WORLD_1);
  const opened: string[] = [];
  for (let i = 0; i < 5; i++) {
    await press(STAR);
    opened.push(mockScene.word);
    await writeWord();
    await listen();
    await press('Dalje');
    await settle();
  }
  expect(opened).toEqual(['TATA', 'MAMA', 'TIMO', 'ATOM', 'TATA']);
  expect(await savedWords()).toEqual(['MAMA', 'TIMO', 'ATOM', 'TATA']);
});

test('the star brings each word after its last letter', async () => {
  const made = ['TATA', 'MAMA', 'TIMO', 'ATOM'];
  const opened = async (done: string) => {
    await openMap([...done], made);
    await press(STAR);
    const { word } = mockScene;
    await act(async () => root.unmount());
    return word;
  };
  for (const [done, ...news] of [
    ['ITAMOEU', 'AUTO', 'MAMUT'],
    ['ITAMOEUS', 'SAT'],
    ['ITAMOEUSL', 'LIST'],
    ['ITAMOEUSLN', 'SLON'],
    ['ITAMOEUSLNV', 'LAV', 'AVION'],
    ['ITAMOEUSLNVK', 'KIT', 'VUK', 'VLAK'],
    ['ITAMOEUSLNVKJ', 'JAJE'],
    ['ITAMOEUSLNVKJR', 'KRAVA'],
    ['ITAMOEUSLNVKJRP', 'PAS'],
    ['ITAMOEUSLNVKJRPD', 'MEDO'],
    ['ITAMOEUSLNVKJRPDB', 'RIBA', 'ROBOT'],
    ['ITAMOEUSLNVKJRPDBZG', 'GOL'],
    ['ITAMOEUSLNVKJRPDBZGC', 'ZEC', 'OVCA'],
    ['ITAMOEUSLNVKJRPDBZGCH', 'MUHA'],
    ['ITAMOEUSLNVKJRPDBZGCHF', 'FEN'],
    ['ITAMOEUSLNVKJRPDBZGCHFČ', 'MAČAK'],
    ['ITAMOEUSLNVKJRPDBZGCHFČĆ', 'VOĆE'],
    ['ITAMOEUSLNVKJRPDBZGCHFČĆŠ', 'MIŠ'],
    ['ITAMOEUSLNVKJRPDBZGCHFČĆŠŽ', 'PUŽ'],
    ['ITAMOEUSLNVKJRPDBZGCHFČĆŠŽĐ', 'ANĐEO'],
  ]) {
    expect(await opened(done.slice(0, -1))).toBe('TATA'); // nothing new yet
    for (const word of news) {
      expect(await opened(done)).toBe(word);
      made.push(word);
    }
  }
  await openMap([]); // for afterEach
});

test.each([
  ['AVION', ['sound-a', 'sound-v', 'sound-i', 'sound-o', 'sound-n'], 'magic-avion', 'Avion!'],
  ['MAMUT', ['sound-m', 'sound-a', 'sound-m', 'sound-u', 'sound-t'], 'magic-mamut', 'Mamut!'],
  ['KRAVA', ['sound-k', 'sound-r', 'sound-a', 'sound-v', 'sound-a'], 'magic-krava', 'Krava!'],
  ['ROBOT', ['sound-r', 'sound-o', 'sound-b', 'sound-o', 'sound-t'], 'magic-robot', 'Robot!'],
  ['MAČAK', ['sound-m', 'sound-a', 'sound-ch', 'sound-a', 'sound-k'], 'magic-macak', 'Mačak!'],
])(
  '%s, a word of five letters, is written and sounded out to the end',
  async (id, row, whole, said) => {
    await openMap([...id], ['MAMA', 'TATA']); // their letters are in MAMUT and MAČAK too
    await press(STAR);
    expect(mockScene).toMatchObject({ word: id, finished: false });
    expect(text(root.container)).toContain(`Napiši riječ ${id}!`);
    for (let i = 0; i < 5; i++) await writeLetter();
    await listen();
    expect(saidAtTheEnd()).toEqual([...row, whole, 'bravo']);
    expect(mockScene.finished).toBe(true);
    expect(text(root.container)).toContain(`${said} Bravo!`);
    expect(await savedWords()).toEqual(['MAMA', 'TATA', id]);
  },
);

// Two letters on one card, with one sound.
test.each([
  ['KRALJ', ['K', 'R', 'A', 'LJ'], ['sound-k', 'sound-r', 'sound-a', 'sound-lj'], 'magic-kralj'],
  ['KONJ', ['K', 'O', 'NJ'], ['sound-k', 'sound-o', 'sound-nj'], 'magic-konj'],
  ['DŽIP', ['DŽ', 'I', 'P'], ['sound-dzh', 'sound-i', 'sound-p'], 'magic-dzip'],
])('%s is written and sounded out with one card for %j', async (id, glyphs, row, whole) => {
  await openMap(glyphs);
  await press(STAR);
  expect(mockScene).toMatchObject({ word: id, finished: false });
  for (const glyph of glyphs) {
    expect(mockCanvas.glyph.id).toBe(glyph);
    await writeLetter();
  }
  await listen();
  expect(saidAtTheEnd()).toEqual([...row, whole, 'bravo']);
  expect(await savedWords()).toEqual([id]);
  await press('Dalje');
  await settle();
  await press(GAMES);
  await settle();
  await press(ALBUM);
  expect(cards()).toEqual([id]);
});

test('the private word comes only when all its letters are done', async () => {
  await openMap(['T', 'R', 'O']);
  expect(find(STAR)).toHaveLength(0);
});

test('the private word is played like the others, and saved without telling what it is', async () => {
  await openMap(['T', 'R', 'O', 'NJ']);
  await press(STAR);
  expect(mockScene).toMatchObject({ word: 'private', finished: false });
  expect(text(root.container)).toContain('Napiši riječ TRONJ!');
  await writeWord();
  await listen();
  const row = ['sound-t', 'sound-r', 'sound-o', 'sound-nj'];
  expect(saidAtTheEnd()).toEqual([...row, 'magic-private', 'bravo']);
  expect(mockScene.finished).toBe(true);
  expect(text(root.container)).toContain('Tronj! Bravo!');
  const labels = root.container.queryAll((node) => node.props.accessibilityLabel === 'TRONJ');
  expect(labels.length).toBeGreaterThan(0);
  expect(await savedWords()).toEqual(['private']);
});

test('a private word that was made and then removed does not stop the others', async () => {
  await openMap(['I', 'T', 'A'], ['private', 'OLD']);
  await press(STAR);
  expect(mockScene.word).toBe('TATA');
});

test('a changed private word that was made before still gets its turn', async () => {
  await openMap(['T', 'A', 'R', 'O', 'NJ'], ['private', 'TATA']);
  await press(STAR);
  expect(mockScene.word).toBe('private');
});

test('a word left halfway is not saved and starts again, and the letters stay as they were', async () => {
  await openMap(['I', 'T', 'A']);
  const before = await loadProgress();
  await press(STAR);
  await writeLetter();
  await press('Natrag');
  expect(isMap()).toBe(true);
  expect(await loadProgress()).toEqual(before);
  await settle();
  await press(STAR);
  expect(mockScene.word).toBe('TATA');
  expect(mockCanvas.glyph.id).toBe('T');
});

test('the star ignores a tap that lands just after the map has come back', async () => {
  await openMap(['I', 'T', 'A']);
  await press(STAR);
  await press('Natrag');
  await press(STAR);
  expect(isMap()).toBe(true);
  await settle();
  await press(STAR);
  expect(isMap()).toBe(false);
});

const SPEAKER = 'Poslušaj glas';
const START = ['magic-tata-start'];
const bad = [
  { x: 0, y: 200 },
  { x: 100, y: 200 },
];

test('the bubble shows what Timo says while the child writes', async () => {
  await openMap(['I', 'T', 'A']);
  await press(STAR);
  expect(text(root.container)).toContain('Napiši riječ TATA!');
  await act(async () => mockCanvas.onLine(bad));
  expect(text(root.container)).not.toContain('Napiši riječ TATA!');
  expect(text(root.container)).toContain('Skoro! Probaj još jednom.');
  await act(async () => mockCanvas.onLine(bad));
  expect(text(root.container)).toContain('Kreni od žute točke!');
});

test('"Idemo zajedno!" goes away when they have drawn the line together', async () => {
  await openMap(['I', 'T', 'A']);
  await press(STAR);
  for (let misses = 0; misses < 4; misses++) {
    await act(async () => mockCanvas.onLine(bad));
    if (misses < 3 && mockCanvas.showStroke) await act(async () => mockCanvas.onShown());
  }
  expect(text(root.container)).toContain('Idemo zajedno!');
  await act(async () => mockCanvas.onShown());
  expect(mockCanvas).toMatchObject({ glyph: { id: 'T' }, takesInk: true, lesson: { stroke: 1 } });
  expect(text(root.container)).not.toContain('Idemo zajedno!');
  expect(text(root.container)).toContain('Napiši riječ TATA!');
});

test('the speaker says the word again, without a miss and without clearing the card', async () => {
  await openMap(['I', 'T', 'A']);
  await press(STAR);
  await act(async () => mockCanvas.onLine(pathToPoints(mockCanvas.glyph.strokes[0].path)));
  await act(async () => mockCanvas.onLine(bad));
  await settle();
  const { lesson, lines } = mockCanvas;
  expect(lines).toHaveLength(1);
  await press(SPEAKER);
  expect(said().at(-1)).toEqual(START);
  expect(text(root.container)).toContain('Napiši riječ TATA!');
  expect(mockCanvas).toMatchObject({ lesson, takesInk: true });
  expect(mockCanvas.lines).toBe(lines);
  await settle();
  const before = said().length;
  await press(SPEAKER);
  expect(said()).toHaveLength(before + 1);
});

test('the speaker does nothing while Timo is speaking', async () => {
  let end = () => {};
  await openMap(['I', 'T', 'A']);
  jest.mocked(sayAll).mockImplementation(() => new Promise((resolve) => (end = resolve)));
  await press(STAR);
  await settle();
  await press(SPEAKER);
  expect(said()).toEqual([START]);
  await act(async () => end());
  await press(SPEAKER);
  expect(said()).toEqual([START, START]);
  jest.mocked(sayAll).mockImplementation(mockSayAll);
});

test('each letter of a word has its own place on the card, and the ink stays where it was written', async () => {
  await openMap(['I', 'T', 'A']);
  await press(STAR);
  const ink: Point[][][] = [];
  for (const [dx, size] of [
    [30, 1],
    [-25, 0.8],
    [0, 1.2],
    [15, 0.7],
  ]) {
    expect(mockCanvas.place).toEqual({ x: 0, y: 0, scale: 1 });
    ink.push([]);
    for (const { path } of mockCanvas.glyph.strokes) {
      const line = pathToPoints(path).map(({ x, y }) => ({ x: dx + x * size, y: 10 + y * size }));
      ink.at(-1)!.push(line);
      await act(async () => mockCanvas.onLine(line));
      expect(mockCanvas.lesson.misses).toBe(0);
      expect(mockCanvas.lines).toEqual(ink.at(-1));
      const { x, y, scale } = mockCanvas.place!;
      expect([x, y, scale]).toEqual([dx, 10, size].map((n) => expect.closeTo(n)));
    }
    await act(async () => jest.advanceTimersByTime(1000));
  }
  expect(await savedWords()).toEqual(['TATA']);
});

const ALBUM = 'Moje riječi';
const NEXT = 'Sljedeća stranica';
const BACK = 'Prethodna stranica';
const ids = allWords.map(({ id }) => id);
const isAlbum = () => isMap() && find('Natrag na igre').length === 1;
const GAMES = 'Igre';
/** The words on the open page of the album, in their order. */
const cards = () =>
  root.container
    .queryAll((node) => node.props.accessibilityRole === 'button')
    .map((node) => String(node.props.accessibilityLabel))
    .filter((label) => allWords.some(({ glyphs }) => glyphs.join('') === label));

let arrowsBelow: number; // the page "Igre" stays below the album, with its own arrow
async function openAlbum(made: string[]) {
  await openMap(WORLD_1, made);
  await press(GAMES);
  await settle();
  arrowsBelow = find(NEXT).length;
  await press(ALBUM);
  await settle();
}

test('without a finished word the page has no card for the album', async () => {
  await openMap(WORLD_1);
  await press(GAMES);
  expect(find(ALBUM)).toHaveLength(0);
});

test('a word that the app does not have opens no album', async () => {
  await openMap(WORLD_1, ['OLD']);
  await press(GAMES);
  expect(find(ALBUM)).toHaveLength(0);
});

test('the card comes with the first finished word', async () => {
  await openMap(['I', 'T', 'A']);
  await press(STAR);
  await writeWord();
  await listen();
  await press('Dalje');
  expect(isMap()).toBe(true);
  await settle();
  await press(GAMES);
  expect(find(ALBUM)).toHaveLength(1);
});

const NEW_WORDS = ['MUHA', 'FEN', 'VOĆE', 'PUŽ', 'ANĐEO', 'KRALJ', 'KONJ', 'DŽIP'];
const labels = allWords.map(({ glyphs }) => glyphs.join(''));
test.each([
  ['1 word', 1, [labels.slice(0, 1)]],
  ['8 words', 8, [labels.slice(0, 8)]],
  ['9 words', 9, [labels.slice(0, 8), labels.slice(8, 9)]],
  [
    'all words',
    ids.length,
    [0, 8, 16, 24, 32].map((i) => labels.slice(i, i + 8)), // five pages
  ],
])('the album with %s has the right pages', async (_name, count, pages) => {
  await openAlbum(ids.slice(0, count).reverse()); // made in another order than in the list
  expect(mockScene).toMatchObject({ finished: true, still: true });
  for (const [i, page] of pages.entries()) {
    expect(cards()).toEqual(page);
    expect(find(BACK)).toHaveLength(i > 0 ? 1 : 0);
    expect(find(NEXT)).toHaveLength(arrowsBelow + (i < pages.length - 1 ? 1 : 0));
    if (i < pages.length - 1) await press(NEXT);
    await settle();
  }
  for (const page of pages.slice(0, -1).reverse()) {
    await press(BACK);
    expect(cards()).toEqual(page);
    await settle();
  }
});

test('progress with the words up to MIŠ keeps them, and the star brings MUHA', async () => {
  const later = ['private', ...NEW_WORDS]; // the private word needs NJ
  const made = ids.slice(0, ids.indexOf('MIŠ') + 1).filter((id) => !later.includes(id));
  await openMap([...'KRAVMEDOPSIBTZCUHČŠLNJG'], made);
  await press(STAR);
  expect(mockScene).toMatchObject({ word: 'MUHA', finished: false });
  expect(await savedWords()).toEqual(made);
});

test('progress from before the newer words keeps its made words, and the star brings a newer one', async () => {
  const old = ['AVION', 'TATA', 'VLAK', 'AUTO', 'SLON'];
  await openMap([...'ITAMOEUSLNVKJ'], [...old, 'MAMA', 'TIMO', 'ATOM', 'LAV', 'KIT', 'VUK']);
  await press(STAR);
  expect(mockScene).toMatchObject({ word: 'MAMUT', finished: false });
  await act(async () => root.unmount());
  await openAlbum(old);
  expect(cards()).toEqual(['TATA', 'AUTO', 'SLON', 'AVION', 'VLAK']);
  expect(await savedWords()).toEqual(old);
});

test('a picked word is written, comes to life and goes back to its page of the album', async () => {
  await openAlbum(ids);
  await press(NEXT);
  await settle();
  await press('AVION');
  expect(isMap()).toBe(false);
  expect(mockScene).toMatchObject({ word: 'AVION', finished: false });
  for (let i = 0; i < 5; i++) await writeLetter();
  await listen();
  expect(mockScene).toMatchObject({ word: 'AVION', finished: true });
  await press('Dalje');
  expect(isAlbum()).toBe(true);
  expect(cards()).toEqual(labels.slice(8, 16));
  expect(await savedWords()).toEqual([...ids.filter((id) => id !== 'AVION'), 'AVION']);
});

test('the house of a picked word goes back to its page of the album, and saves nothing', async () => {
  await openAlbum(ids);
  await press(NEXT);
  await settle();
  await press('AVION');
  await press('Natrag');
  expect(isAlbum()).toBe(true);
  expect(cards()).toEqual(labels.slice(8, 16));
  expect(await savedWords()).toEqual(ids);
});

test('the house of the album goes to the page "Igre"', async () => {
  await openAlbum(['TATA']);
  await press('Natrag na igre');
  expect(find('Natrag na igre')).toHaveLength(0);
  expect(find(ALBUM)).toHaveLength(1);
});

test('the album ignores a tap that lands just after it has opened or come back', async () => {
  await openMap(WORLD_1, ids);
  await press(GAMES);
  await settle();
  await press(ALBUM);
  await press(NEXT);
  await press('TATA');
  expect(isAlbum()).toBe(true);
  expect(cards()).toEqual(labels.slice(0, 8));
  await settle();
  await press('TATA');
  await press('Natrag');
  await press(NEXT); // it is where "Dalje" was
  expect(cards()).toEqual(labels.slice(0, 8));
});

test('a double tap on an arrow turns one page, and the next tap after a moment turns again', async () => {
  await openAlbum(ids);
  await press(NEXT);
  await press(NEXT);
  expect(cards()).toEqual(labels.slice(8, 16));
  await settle();
  await press(NEXT);
  expect(cards()).toEqual(labels.slice(16, 24));
  await press(BACK);
  expect(cards()).toEqual(labels.slice(16, 24));
});

test('two words tapped at once open only the first one', async () => {
  await openAlbum(ids);
  jest.mocked(sayAll).mockClear();
  const taps = ['MAMA', 'TATA'].map((name) => find(name)[0]);
  await act(async () => taps.forEach((button) => button.props.onClick()));
  expect(said()).toEqual([['magic-mama-start']]);
});

test.each([
  ['Slovo T', GAMES],
  [GAMES, 'Slovo T'],
])('%s and then %s, tapped before the map is covered: only the first opens', async (...names) => {
  await openMap([...'ITAMOEUSL'], ids);
  await press('Svijet Raketa');
  const taps = names.map((name) => find(name)[0]);
  await act(async () => taps.forEach((button) => button.props.onClick()));
  await settle();
  const lesson = names[0] === 'Slovo T';
  expect(said()).toEqual(lesson ? [['step-watch']] : []);
  expect(find('Natrag')).toHaveLength(lesson ? 1 : 0);
  expect(find('Natrag na slova')).toHaveLength(lesson ? 0 : 1);

  await press(lesson ? 'Natrag' : 'Natrag na slova');
  await settle();
  expect(find('Slovo T')).toHaveLength(1); // the map, with the picked world
  await press(GAMES); // it takes taps again
  expect(find('Natrag na slova')).toHaveLength(1);
});

test('a picked letter goes back to its world, and a picked word to its page of the album', async () => {
  await openMap([...'ITAMOEUSL'], ids);
  await press('Svijet Raketa');
  await press('Slovo T');
  await press('Natrag');
  expect(isMap()).toBe(true);
  expect(find('Slovo T')).toHaveLength(1);
  await settle();

  await press(GAMES);
  await settle();
  await press(ALBUM);
  await settle();
  // The page "Igre" below the album has an arrow too, so the one on top.
  await act(async () => find(NEXT).at(-1)!.props.onClick());
  await settle();
  await press('AVION');
  await press('Natrag');
  expect(isAlbum()).toBe(true);
  expect(cards()).toEqual(labels.slice(8, 16));
  await settle();
  await press('Natrag na igre');
  await settle();
  await press('Natrag na slova');
  expect(isAlbum()).toBe(false);
  expect(find('Slovo T')).toHaveLength(1); // still the picked world
});

test('the private word is in the album after ATOM, with its general scene', async () => {
  await openAlbum(['private', 'ATOM', 'AUTO']);
  expect(cards()).toEqual(['ATOM', 'TRONJ', 'AUTO']);
  await press('TRONJ');
  expect(mockScene).toMatchObject({ word: 'private', finished: false });
});
