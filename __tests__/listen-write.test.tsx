import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, type ComponentProps } from 'react';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import LetterGamesRoute from '../app/letter-games';
import LettersScreen from '../app/letters';
import ListenWriteRoute from '../app/listen-write';
import { guidesFor } from '../src/canvas/guides';
import type { LessonCanvas } from '../src/canvas/LessonCanvas';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';
import { pathToPoints } from '../src/strokes/path';
import type { Point } from '../src/types';
import { isSpeaking, sayAll, stop } from '../src/voice';

// The real map, game, router and storage. Only the drawings, the voice and the writing hand
// are replaced. What the number games share with this one is tested in number-games.test.tsx.
let mockCanvas: ComponentProps<typeof LessonCanvas>;
jest.mock('../src/canvas/LessonCanvas', () => ({
  LessonCanvas: (props: typeof mockCanvas) => {
    mockCanvas = props;
    return null;
  },
}));
jest.mock('../src/word/WordScene', () => ({ WordScene: () => null }));
jest.mock('../src/timo/Timo', () => ({
  Timo: ({ letter }: { letter: string }) => `chest:${letter}`,
}));
jest.mock('../src/reward/RewardDrawings', () => ({}));
jest.mock('../src/reward/SparkBurst', () => ({ SparkBurst: () => 'sparks' }));
jest.mock('../src/confetti/Confetti', () => ({ Confetti: () => 'confetti' }));
jest.mock('../src/voice', () => ({
  sayAll: jest.fn(async () => {}),
  stop: jest.fn(),
  isSpeaking: jest.fn(async () => true),
}));
const mockRecordings = new Map<string, number[]>();
jest.mock('../src/voice/recordings', () => ({
  get recordings() {
    return mockRecordings;
  },
}));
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
  useFrameCallback: jest.fn(),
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
// The progress of a run is kept in memory, so every test starts the app again.
let mockRun: typeof CurrentProgress;
jest.mock('../src/storage/currentProgress', () => ({
  currentProgress: () => mockRun.currentProgress(),
  finishGame: (id: string) => mockRun.finishGame(id),
  finishGlyph: jest.fn(),
}));

const routes: Record<string, { default: () => React.ReactNode }> = {
  './_layout.tsx': { default: () => <Stack screenOptions={{ headerShown: false }} /> },
  './letters.tsx': { default: LettersScreen },
  './letter-games.tsx': { default: LetterGamesRoute },
  './listen-write.tsx': { default: ListenWriteRoute },
};
const context = Object.assign((id: string) => routes[id], {
  keys: () => Object.keys(routes),
  resolve: (id: string) => id,
  id: 'app',
});

let root: Root;

async function openMap(done: string[]) {
  const progress = freshProgress();
  for (const id of done) {
    const lastSeen = '2030-01-01T10:00:00.000Z';
    progress.glyphs[id] = { done: true, missesPerStroke: [0], lastSeen };
  }
  await saveProgress(progress);
  jest.isolateModules(() => {
    jest.doMock('@react-native-async-storage/async-storage', () => AsyncStorage);
    mockRun = jest.requireActual('../src/storage/currentProgress');
  });
  root = createRoot();
  await act(async () => root.render(<ExpoRoot context={context} location="/letters" />));
  await wait(500);
}

const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(text).join('');
const shown = () => text(root.container);
const isPage = () => !find('Natrag na igre').length;

/** Buttons by their label or text. */
function find(name: string) {
  return root.container.queryAll(
    (node) =>
      node.props.accessibilityRole === 'button' &&
      (node.props.accessibilityLabel ?? text(node)) === name,
  );
}

async function press(name: string, times = 1) {
  const [button] = find(name);
  await act(async () => {
    for (let i = 0; i < times; i++) button.props.onClick();
  });
}

const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
const said = () => jest.mocked(sayAll).mock.calls.map(([ids]) => ids);
/** Like the real card, which drops a line that begins while it takes no ink: see WritingCanvas. */
const draw = (line: Point[]) =>
  act(async () => {
    if (mockCanvas.takesInk) mockCanvas.onLine(line);
  });
const miss = () =>
  draw([
    { x: 0, y: 100 },
    { x: 100, y: 100 },
  ]);

/** Writes the right letter, from the line that is next. */
async function write(place = { x: 0, y: 0, scale: 1 }) {
  const strokes = mockCanvas.glyph.strokes.slice(mockCanvas.lesson.stroke);
  for (const { path } of strokes) await draw(at(place, path));
  await wait(1000);
}

const at = ({ x, y, scale }: { x: number; y: number; scale: number }, path: string) =>
  pathToPoints(path).map((point) => ({ x: x + point.x * scale, y: y + point.y * scale }));

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2030-02-01T10:00:00.000Z') });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await AsyncStorage.clear();
  jest.mocked(sayAll).mockClear();
  mockRecordings.clear();
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.mocked(sayAll).mockImplementation(async () => {});
  jest.mocked(isSpeaking).mockImplementation(async () => true);
  jest.useRealTimers();
});

const CARD = 'Slušaj i napiši';
const TIMO = 'Poslušaj glas';
const WORLD_1 = ['I', 'T', 'A', 'M', 'O']; // I, A and O can be said without a recording

async function openGame(done = WORLD_1) {
  await openMap(done);
  await press('Igre');
  await wait(500);
  await press(CARD);
  await wait(500);
}

test('the game has a card only after 5 letters', async () => {
  await openMap(WORLD_1.slice(0, 4));
  await press('Igre');
  expect(find(CARD)).toHaveLength(0);
  await act(async () => root.unmount());
  await openMap(WORLD_1);
  await press('Igre');
  expect(find(CARD)).toHaveLength(1);
});

test('it has no card while fewer than three finished letters can be said', async () => {
  await openMap(['I', 'T', 'M', 'S', 'L', 'A']);
  await press('Igre');
  expect(find(CARD)).toHaveLength(0);
  await act(async () => root.unmount());
  mockRecordings.set('sound-m', [1]);
  await openMap(['I', 'T', 'M', 'S', 'L', 'A']);
  await press('Igre');
  expect(find(CARD)).toHaveLength(1);
});

test('three rounds with three different letters, then the page, and only the game is saved', async () => {
  await openGame();
  const before = await loadProgress();
  const played = [];
  for (let round = 1; round <= 3; round++) {
    const { id, sound, words } = mockCanvas.glyph;
    played.push(id);
    expect(said().at(-1)).toEqual(['listen-write', sound]);
    expect(mockCanvas).toMatchObject({ takesInk: true, showStroke: false });
    expect(mockCanvas.lesson).toMatchObject({ step: 'alone', misses: 0 });
    // Nothing else is on the screen, so nothing gives the letter away.
    expect(shown().endsWith('Slušaj i napiši!chest:?')).toBe(true);
    await write();
    expect(shown()).toContain(`${id} kao ${words[0]}!`);
    expect(shown()).toContain('sparks');
    expect(shown()).not.toContain('confetti');
    await press('Dalje', 2); // a double tap skips nothing
    await wait(500);
  }
  expect(played.sort()).toEqual(['A', 'I', 'O']); // no recording of T and M
  expect(isPage()).toBe(true);
  expect(await loadProgress()).toEqual({ ...before, games: ['listen-write'] });
});

test('a tap on Timo plays the sound again, and the bubble does not show it', async () => {
  await openGame();
  const { sound } = mockCanvas.glyph;
  await press(TIMO);
  expect(said().at(-1)).toEqual([sound]);
  expect(shown().endsWith('Slušaj i napiši!chest:?')).toBe(true);
  expect(mockCanvas.takesInk).toBe(true);
});

test('a tap on Timo does nothing while he speaks', async () => {
  let over = () => {};
  jest.mocked(sayAll).mockImplementation(() => new Promise((resolve) => (over = resolve)));
  await openGame();
  const soFar = said().length;
  await press(TIMO);
  expect(said()).toHaveLength(soFar);
  await act(async () => over());
  await press(TIMO);
  expect(said()).toHaveLength(soFar + 1);
});

test('a line during the question is no miss and does not cut off the sound, in every round', async () => {
  let over = () => {};
  jest.mocked(sayAll).mockImplementation(() => new Promise((resolve) => (over = resolve)));
  await openGame();
  for (let round = 1; round <= 2; round++) {
    const asked = ['listen-write', mockCanvas.glyph.sound];
    jest.mocked(stop).mockClear();
    await wait(4000);
    await miss();
    expect(said().at(-1)).toEqual(asked);
    expect(stop).not.toHaveBeenCalled();
    expect(mockCanvas).toMatchObject({ takesInk: false, lesson: { misses: 0 } });
    await act(async () => over());
    expect(mockCanvas.takesInk).toBe(true);
    await write();
    await act(async () => over());
    await press('Dalje');
    await wait(500);
  }
});

test('once the sound was heard, the child may write while Timo says it again', async () => {
  await openGame();
  jest.mocked(sayAll).mockImplementation(() => new Promise(() => {}));
  await press(TIMO);
  await wait(500);
  expect(mockCanvas.takesInk).toBe(true);
});

test('without a voice the card takes ink after 3 seconds, also when Timo is tapped', async () => {
  jest.mocked(isSpeaking).mockImplementation(async () => false);
  await openGame();
  await wait(2000);
  await press(TIMO);
  expect(mockCanvas.takesInk).toBe(false);
  await wait(500);
  expect(mockCanvas.takesInk).toBe(true);
});

test('after a very short recording Timo can be tapped again at once', async () => {
  await openGame();
  const { sound } = mockCanvas.glyph;
  jest.mocked(isSpeaking).mockImplementation(async () => false); // over before the first check
  const soFar = said().length;
  await press(TIMO);
  await press(TIMO);
  expect(said().slice(soFar)).toEqual([[sound], [sound]]);
});

test('after a miss the child tries again at once, and the sound can still be heard', async () => {
  await openGame();
  await miss();
  expect(said().at(-1)).toEqual(['help-shape']);
  await miss();
  expect(said().at(-1)).toEqual(['help-start']); // the dot and the arrow are there
  expect(mockCanvas).toMatchObject({ takesInk: true, lesson: { misses: 2 } });
  await wait(500);
  await press(TIMO);
  expect(said().at(-1)).toEqual([mockCanvas.glyph.sound]);
  expect(mockCanvas.lesson.misses).toBe(2);
});

test('after the third miss Timo draws the line, and the bubble still asks', async () => {
  await openGame();
  await miss();
  await miss();
  await miss();
  expect(mockCanvas).toMatchObject({ takesInk: false, showStroke: true });
  expect(shown()).toContain('Slušaj i napiši!');
  await act(async () => mockCanvas.onShown());
  expect(mockCanvas).toMatchObject({ takesInk: true, showStroke: false });
});

test('a letter may be smaller and to the side, but only after the sound, and is not shown before', async () => {
  let over = () => {};
  jest.mocked(sayAll).mockImplementation(() => new Promise((resolve) => (over = resolve)));
  const place = { x: 30, y: 5, scale: 0.75 };
  await openGame();
  for (let round = 1; round <= 3; round++) {
    const hidden = () => {
      expect(mockCanvas).toMatchObject({ lines: [], showStroke: false });
      expect(mockCanvas.lesson).toMatchObject({ step: 'alone', stroke: 0, misses: 0 });
      expect(shown().endsWith('Slušaj i napiši!chest:?')).toBe(true);
    };
    await write(place);
    hidden();
    await act(async () => over());
    hidden();
    await write(place);
    expect(mockCanvas.lines).toHaveLength(mockCanvas.glyph.strokes.length);
    expect(shown()).toContain(`${mockCanvas.glyph.id} kao `);
    await act(async () => over());
    await press('Dalje');
    await wait(500);
  }
  expect(isPage()).toBe(true);
});

test('after a miss the card gets the place where the child wrote', async () => {
  jest.spyOn(Math, 'random').mockReturnValue(0);
  await openGame();
  while (mockCanvas.glyph.id !== 'A') {
    await write();
    await press('Dalje');
    await wait(500);
  }
  await draw(at({ x: 30, y: 5, scale: 0.75 }, mockCanvas.glyph.strokes[0].path));
  await miss();
  expect(mockCanvas).toMatchObject({ lesson: { stroke: 1, misses: 1 } });
  expect(mockCanvas.place!.scale).toBeCloseTo(0.75);
  expect(mockCanvas.place!.x).toBeCloseTo(30);
  expect(mockCanvas.place!.y).toBeCloseTo(5);
  jest.mocked(Math.random).mockRestore();
});

/** Opens the game and writes until the A is on the card. */
async function openA() {
  jest.spyOn(Math, 'random').mockReturnValue(0);
  await openGame();
  while (mockCanvas.glyph.id !== 'A') {
    await write();
    await press('Dalje');
    await wait(500);
  }
  jest.mocked(Math.random).mockRestore();
}

test('a letter may be far to the side, backwards and partly in one go', async () => {
  await openA();
  const place = { x: 60, y: 30, scale: 0.7 };
  const [left, right, bar] = mockCanvas.glyph.strokes.map(({ path }) => at(place, path));
  const legs = [...left.reverse(), ...right];
  await draw(legs);
  expect(mockCanvas).toMatchObject({ lesson: { stroke: 2, misses: 0 }, lines: [legs, []] });
  await draw(bar.reverse());
  expect(mockCanvas.lines).toEqual([legs, [], bar]);
  expect(shown()).toContain('A kao ');
});

test('the dot comes with the second miss, and a line that does not fit on the card is none', async () => {
  await openA();
  const help = () => guidesFor(mockCanvas.lesson.step, mockCanvas.lesson.misses);
  await draw(at({ x: 100, y: 0, scale: 1 }, mockCanvas.glyph.strokes[0].path));
  expect(said().at(-1)).toEqual(['help-shape']);
  expect(mockCanvas).toMatchObject({ takesInk: true, lesson: { misses: 0 }, lines: [] });
  await miss();
  expect(help()).toMatchObject({ dot: false, arrow: false });
  await miss();
  expect(help()).toMatchObject({ dot: true, arrow: true });
  await draw(at({ x: 0, y: 0, scale: 1 }, mockCanvas.glyph.strokes[0].path));
  expect(mockCanvas.lesson).toMatchObject({ stroke: 1, misses: 0 });
  expect(help()).toMatchObject({ dot: false, arrow: false }); // counted for each line
});

test('leaving halfway stops Timo, goes to the page and saves nothing', async () => {
  await openGame();
  const before = await loadProgress();
  await write();
  await press('Dalje');
  await wait(500);
  jest.mocked(stop).mockClear();
  await press('Natrag na igre');
  expect(isPage()).toBe(true);
  expect(stop).toHaveBeenCalled();
  expect(await loadProgress()).toEqual(before);
});

test('a U in the two lines of before is one round, and the others still come', async () => {
  await openGame(['I', 'T', 'M', 'O', 'U']); // I, O and U can be said
  const played = [];
  for (let round = 1; round <= 3; round++) {
    const { id, otherWays } = mockCanvas.glyph;
    played.push(id);
    if (otherWays) {
      const [first, second] = otherWays[0].map(({ path }) => pathToPoints(path));
      const soFar = said().length;
      await draw(first);
      expect(mockCanvas).toMatchObject({ takesInk: true, lesson: { stroke: 1 } });
      expect(said().slice(soFar).flat()).not.toContain('listen-write'); // not asked again
      await draw(second);
      await wait(1000);
    } else await write();
    await press('Dalje');
    await wait(500);
  }
  expect(played.sort()).toEqual(['I', 'O', 'U']);
  expect(isPage()).toBe(true);
});
