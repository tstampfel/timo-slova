import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, type ComponentProps } from 'react';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import LettersScreen from '../app/letters';
import ListenWriteRoute from '../app/listen-write';
import type { LessonCanvas } from '../src/canvas/LessonCanvas';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';
import { pathToPoints } from '../src/strokes/path';
import type { Point } from '../src/types';
import { sayAll, stop } from '../src/voice';

// The real map, game, router and storage. Only the drawings, the voice and the writing hand
// are replaced. What the number games share with this one is tested in number-games.test.tsx.
let mockCanvas: ComponentProps<typeof LessonCanvas>;
jest.mock('../src/canvas/LessonCanvas', () => ({
  LessonCanvas: (props: typeof mockCanvas) => {
    mockCanvas = props;
    return null;
  },
}));
jest.mock('../src/timo/Timo', () => ({
  Timo: ({ letter }: { letter: string }) => `chest:${letter}`,
}));
jest.mock('../src/reward/RewardDrawings', () => ({}));
jest.mock('../src/reward/SparkBurst', () => ({ SparkBurst: () => 'sparks' }));
jest.mock('../src/confetti/Confetti', () => ({ Confetti: () => 'confetti' }));
jest.mock('../src/voice', () => ({
  sayAll: jest.fn(async () => {}),
  stop: jest.fn(),
  isSpeaking: async () => true,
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
  default: { View: () => null },
  Easing: { inOut: jest.fn(), quad: jest.fn() },
  useAnimatedReaction: jest.fn(),
  useAnimatedStyle: jest.fn(),
  useDerivedValue: jest.fn(),
  useFrameCallback: jest.fn(),
  useReducedMotion: () => false,
  useSharedValue: () => ({ get: jest.fn(), set: jest.fn() }),
  withRepeat: jest.fn(),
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
const isMap = () => !find('Natrag na slova').length;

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
const draw = (line: Point[]) => act(async () => mockCanvas.onLine(line));
const miss = () =>
  draw([
    { x: 0, y: 100 },
    { x: 100, y: 100 },
  ]);

/** Writes the right letter, from the line that is next. */
async function write() {
  const strokes = mockCanvas.glyph.strokes.slice(mockCanvas.lesson.stroke);
  for (const { path } of strokes) await draw(pathToPoints(path));
  await wait(1000);
}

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
  jest.useRealTimers();
});

const CARD = 'Slušaj i napiši';
const TIMO = 'Poslušaj glas';
const WORLD_1 = ['I', 'T', 'A', 'M', 'O']; // I, A and O can be said without a recording

async function openGame() {
  await openMap(WORLD_1);
  await press(CARD);
  await wait(500);
}

test('the card is on the map only after 5 letters', async () => {
  await openMap(WORLD_1.slice(0, 4));
  expect(shown()).not.toContain(CARD);
  await act(async () => root.unmount());
  await openMap(WORLD_1);
  expect(find(CARD)).toHaveLength(1);
});

test('there is no card while fewer than three finished letters can be said', async () => {
  await openMap(['I', 'T', 'M', 'S', 'L', 'A']);
  expect(shown()).not.toContain(CARD);
  await act(async () => root.unmount());
  mockRecordings.set('sound-m', [1]);
  await openMap(['I', 'T', 'M', 'S', 'L', 'A']);
  expect(find(CARD)).toHaveLength(1);
});

test('three rounds with three different letters, then the map, and only the game is saved', async () => {
  await openGame();
  const before = await loadProgress();
  const played = [];
  for (let round = 1; round <= 3; round++) {
    const { id, sound, words } = mockCanvas.glyph;
    played.push(id);
    expect(said().at(-1)).toEqual(['listen-write', sound]);
    expect(mockCanvas).toMatchObject({ takesInk: true, showWay: false, showStroke: false });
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
  expect(isMap()).toBe(true);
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

test('after a miss the dot and the arrow come at once, and the sound can still be heard', async () => {
  await openGame();
  await miss();
  expect(said().at(-1)).toEqual(['help-start']);
  expect(mockCanvas).toMatchObject({ takesInk: true, showWay: true });
  await wait(500);
  await press(TIMO);
  expect(said().at(-1)).toEqual([mockCanvas.glyph.sound]);
  expect(mockCanvas.showWay).toBe(true);
});

test('after the second miss Timo draws the line, and the bubble still asks', async () => {
  await openGame();
  await miss();
  await miss();
  expect(mockCanvas).toMatchObject({ takesInk: false, showStroke: true });
  expect(shown()).toContain('Slušaj i napiši!');
  await act(async () => mockCanvas.onShown());
  expect(mockCanvas).toMatchObject({ takesInk: true, showStroke: false, showWay: true });
});

test('leaving halfway stops Timo, goes to the letters map and saves nothing', async () => {
  await openGame();
  const before = await loadProgress();
  await write();
  await press('Dalje');
  await wait(500);
  jest.mocked(stop).mockClear();
  await press('Natrag na slova');
  expect(isMap()).toBe(true);
  expect(stop).toHaveBeenCalled();
  expect(await loadProgress()).toEqual(before);
});
