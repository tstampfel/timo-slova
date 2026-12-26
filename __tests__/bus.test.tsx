import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, type ComponentProps } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import BusRoute from '../app/bus';
import NumberGamesRoute from '../app/number-games';
import NumbersScreen from '../app/numbers';
import type { Bus, Passenger } from '../src/bus/BusDrawings';
import type { LessonCanvas } from '../src/canvas/LessonCanvas';
import { CARD_UNITS } from '../src/count/result';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';
import { pathToPoints } from '../src/strokes/path';
import type { Point, Progress } from '../src/types';
import { sayAll } from '../src/voice';

// The real map, games, router and storage. Only the drawings, the voice and the writing hand
// are replaced.
let mockCanvas: ComponentProps<typeof LessonCanvas>;
const mockMounted = jest.fn();
jest.mock('../src/canvas/LessonCanvas', () => ({
  LessonCanvas: (props: typeof mockCanvas) => {
    mockCanvas = props;
    jest.requireActual('react').useEffect(mockMounted, []);
    return null;
  },
}));
let mockBus: ComponentProps<typeof Bus>;
let mockOutside: ComponentProps<typeof Passenger>[] = [];
jest.mock('../src/bus/BusDrawings', () => ({
  BusPicture: () => null,
  useWay: (goal: number) => goal,
  Road: () => null,
  Sign: () => null,
  Sea: () => 'sea',
  Place: ({ way, at, children }: { way: unknown; at: number; children: React.ReactNode }) =>
    (way as number) === at ? children : null,
  Bus: (props: typeof mockBus) => {
    mockBus = props;
    mockOutside = []; // drawn before the ones at the stop
    return null;
  },
  Passenger: (props: (typeof mockOutside)[number]) => {
    mockOutside.push(props);
    return null;
  },
}));
jest.mock('../src/reward/SparkBurst', () => ({ SparkBurst: () => 'sparks' }));
jest.mock('../src/voice/recordings', () => ({ recordings: new Map() }));
jest.mock('../src/word/WordScene', () => ({ WordScene: () => null }));
jest.mock('../src/timo/Timo', () => ({
  Timo: ({ letter }: { letter: string }) => `chest:${letter}`,
}));
jest.mock('../src/reward/RewardDrawings', () => ({}));
let mockSpeaks = true;
jest.mock('../src/voice', () => ({
  sayAll: jest.fn(async () => {}),
  stop: jest.fn(),
  isSpeaking: async () => mockSpeaks,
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
let mockAppState: ((state: AppStateStatus) => void)[];
jest.mock('../src/storage/currentProgress', () => ({
  currentProgress: () => mockRun.currentProgress(),
  finishGame: (id: string) => mockRun.finishGame(id),
  finishGlyph: jest.fn(),
  finishNumber: jest.fn(),
}));

const routes: Record<string, { default: () => React.ReactNode }> = {
  './_layout.tsx': { default: () => <Stack screenOptions={{ headerShown: false }} /> },
  './numbers.tsx': { default: NumbersScreen },
  './number-games.tsx': { default: NumberGamesRoute },
  './bus.tsx': { default: BusRoute },
};
const context = Object.assign((id: string) => routes[id], {
  keys: () => Object.keys(routes),
  resolve: (id: string) => id,
  id: 'app',
});

let root: Root;

function startApp() {
  jest.isolateModules(() => {
    jest.doMock('@react-native-async-storage/async-storage', () => AsyncStorage);
    mockRun = jest.requireActual('../src/storage/currentProgress');
  });
}

/** `done` are counted, the first one longest ago. */
async function openMap(done: number[], saved: Partial<Progress> = {}) {
  const progress = { ...freshProgress(), ...saved, numbers: done };
  const invented = saved.glyphs ? [] : done;
  invented
    .flatMap((value) => String(value).split(''))
    .forEach((id, day) => {
      const lastSeen = new Date(Date.UTC(2030, 0, 1 + day)).toISOString();
      progress.glyphs[id] = { done: true, missesPerStroke: [0], lastSeen };
    });
  await saveProgress(progress);
  startApp();
  root = createRoot();
  await act(async () => root.render(<ExpoRoot context={context} location="/numbers" />));
  await settle();
}

// The line breaks of the bubble are read as spaces: see BubbleText.
const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node.replace(/\s/g, ' ') : node.children.map(text).join('');
// The page "Igre" stays mounted below a game, so what counts is that no game is open above it.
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

const upTo = (last: number) => Array.from({ length: last }, (_, i) => i + 1);
const FIVE = upTo(5);
const TEN = [...upTo(9), 0, 10];

/** The sum on the screen, such as "4 + 1". */
function sum() {
  const [, before, sign, by] = /(\d+) ([+−]) (\d)/.exec(text(root.container))!;
  return { before: Number(before), change: sign === '+' ? Number(by) : -Number(by) };
}
const result = () => sum().before + sum().change;
const praise = () =>
  sum().change > 0
    ? `sum-${sum().before}-plus-${sum().change}`
    : `taking-${sum().before}-minus-${-sum().change}`;
const isClosed = () => !mockCanvas.takesInk;

async function draw(line: Point[]) {
  await act(async () => mockCanvas.onLine(line, CARD_UNITS));
}
const miss = () =>
  draw([
    { x: 0, y: 100 },
    { x: 100, y: 100 },
  ]);

/** Writes the digits of the result, from the line that is next. */
async function write() {
  const more = result() > 9 && mockCanvas.lines.length === 0 ? 2 : 1;
  for (let digit = 0; digit < more; digit++) {
    const strokes = mockCanvas.glyph.strokes.slice(mockCanvas.lesson.stroke);
    for (const { path } of strokes) await draw(pathToPoints(path));
  }
  await wait(1000);
}

const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
/** In small steps, because the screen is drawn only after each one. */
async function play(ms: number) {
  for (let past = 0; past < ms; past += 100) await wait(100);
}
const settle = () => act(async () => jest.advanceTimersByTime(500));
const said = () => jest.mocked(sayAll).mock.calls.map(([ids]) => ids);
const app = (state: AppStateStatus) =>
  act(async () => mockAppState.forEach((change) => change(state)));

async function count(numbers: number) {
  for (let i = 0; i < numbers; i++) await wait(700);
}
/** The bus comes, and they get in or out. */
async function open() {
  while (isClosed()) await wait(200);
}
/** The whole ride, up to the last number. */
async function ride() {
  for (let stop = 1; stop <= 4; stop++) {
    await open();
    await write();
    if (stop < 4) await press('Dalje');
  }
}
const atSea = () => text(root.container).includes('sea');

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2030-02-01T10:00:00.000Z') });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await AsyncStorage.clear();
  jest.mocked(sayAll).mockClear();
  mockAppState = [];
  mockSpeaks = true;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    mockAppState.push(listener);
    return { remove: () => mockAppState.splice(mockAppState.indexOf(listener), 1) } as never;
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.mocked(sayAll).mockImplementation(async () => {});
  jest.useRealTimers();
});

const NAME = 'Autobus';

async function openGame(done = FIVE, saved: Partial<Progress> = {}) {
  await openMap(done, { addingRight: 6, takingRight: 6, ...saved });
  await press('Igre');
  await settle();
  if (find(NAME).length === 0) await press('Sljedeća stranica'); // more than six games are open
  await settle();
  await press(NAME);
  await settle();
}

test('it has a card only after the first step of both other games', async () => {
  await openMap(FIVE, { addingRight: 12, takingRight: 5 });
  await press('Igre');
  await settle();
  expect(find('Miš i sir')).toHaveLength(1);
  expect(find(NAME)).toHaveLength(0);
});

test('four stops, each from the result before, then the sea and the page; only that it was played is saved', async () => {
  await openGame(TEN);
  const before = await loadProgress();
  const changes = [];
  for (let stop = 1; stop <= 4; stop++) {
    const passengers = mockBus.passengers;
    expect(text(root.container)).toContain('chest:?');
    await open();
    expect(sum().before).toBe(passengers);
    changes.push(sum().change);
    expect(mockBus).toMatchObject({ passengers: result(), glowing: 0, waving: false });
    expect(said().at(-1)).toEqual(['bus-how-many']);
    expect(text(root.container)).toContain('Koliko ih je sad?');
    const line = praise();
    await write();
    expect(said().filter((lines) => lines.length > 0)).toContainEqual([line]);
    if (stop === 4) break;
    await press('Dalje', 2); // a double tap skips nothing
  }
  expect(changes.some((change) => change > 0)).toBe(true);
  expect(changes.some((change) => change < 0)).toBe(true);
  await play(4000);
  expect(atSea()).toBe(true);
  expect(mockBus.waving).toBe(true);
  expect(said().at(-1)).toEqual(['bravo']);
  expect(find('Još jednom')).toHaveLength(1);
  await press('Dalje');
  await settle();
  expect(isPage()).toBe(true);
  expect(await loadProgress()).toEqual({ ...before, games: ['bus'] });
});

test('he says who gets in or out, they go one by one, and only then he asks', async () => {
  await openGame(TEN);
  const start = mockBus.passengers;
  const steps: string[] = [];
  const passengers = new Set<number>();
  while (isClosed()) {
    const line = said().at(-1)?.[0];
    if (line && steps.at(-1) !== line) steps.push(line);
    passengers.add(mockBus.passengers);
    expect(mockOutside.filter(({ walks }) => walks).length).toBeLessThanOrEqual(1);
    await wait(100);
  }
  const { change } = sum();
  expect(steps).toEqual([`bus-${change > 0 ? 'in' : 'out'}-${Math.abs(change)}`]);
  const all = Array.from({ length: Math.abs(change) + 1 }, (_, i) => start + i * Math.sign(change));
  expect([...passengers, mockBus.passengers]).toEqual(expect.arrayContaining(all));
  expect(said().at(-1)).toEqual(['bus-how-many']);
  expect(mockOutside).toHaveLength(change > 0 ? 0 : -change);
});

test('after a miss all in the bus are counted and glow, and the letters keep their progress', async () => {
  await openGame();
  const before = await loadProgress();
  await open();
  await miss();
  for (let number = 1; number <= result(); number++) {
    expect(said().at(-1)).toEqual([`number-${number}`]);
    expect(mockBus.glowing).toBe(number);
    await wait(700);
  }
  expect(said().at(-1)).toEqual(['help-shape']);
  expect(mockBus.glowing).toBe(result());
  await miss();
  await count(result());
  expect(said().at(-1)).toEqual(['help-start']);
  await write();
  expect(mockBus.glowing).toBe(0);
  expect(find('Dalje')).toHaveLength(1);
  expect(await loadProgress()).toEqual(before);
});

test('he asks once more after 8 seconds without a line, and only once', async () => {
  await openGame();
  await open();
  const questions = () => said().filter(([line]) => line === 'bus-how-many').length;
  await play(7000);
  expect(questions()).toBe(1);
  await play(2000);
  expect(questions()).toBe(2);
  await wait(60_000);
  expect(questions()).toBe(2);
  expect(mockCanvas.takesInk).toBe(true);
});

test('"Dalje" and "Još jednom" come only at the sea, and then a new ride begins on the same card', async () => {
  mockMounted.mockClear();
  await openGame();
  await ride();
  while (!atSea()) {
    expect(find('Još jednom')).toHaveLength(0);
    expect(find('Dalje')).toHaveLength(0);
    await wait(100);
  }
  await play(3000);
  const soFar = said().length;
  await press('Još jednom', 2);
  expect(atSea()).toBe(false);
  expect(mockBus).toMatchObject({ waving: false, glowing: 0 });
  expect(mockCanvas).toMatchObject({ takesInk: false, lines: [], lesson: { stroke: 0 } });
  await open();
  const lines = said().slice(soFar).flat();
  expect(lines).toEqual([expect.stringMatching(/^bus-(in|out)-[123]$/), 'bus-how-many']);
  await write();
  expect(find('Dalje')).toHaveLength(1);
  expect(mockMounted).toHaveBeenCalledTimes(1);
});

test('the background stops the bus and the passengers, and nothing is said twice', async () => {
  await openGame();
  const { passengers } = mockBus;
  jest.mocked(sayAll).mockClear(); // what he said on the map
  await wait(500);
  await app('background');
  await wait(20_000);
  expect(mockBus.passengers).toBe(passengers);
  expect(said().flat()).toEqual([]);
  await app('active');
  while (!mockOutside.some(({ walks }) => walks)) await wait(100);
  const walking = mockBus.passengers;
  await app('background');
  await wait(20_000);
  expect(mockBus.passengers).toBe(walking);
  await app('active');
  await open();
  expect(said().flat()).toEqual([expect.stringMatching(/^bus-(in|out)-[123]$/), 'bus-how-many']);
});

test('the background on the way to the sea: the bus still arrives, and he says "Bravo!" once', async () => {
  await openGame();
  await ride();
  while (!atSea()) await wait(100);
  await app('background');
  await wait(20_000);
  expect(mockBus.waving).toBe(false);
  const soFar = said().length;
  await app('active');
  await play(5000);
  expect(said().slice(soFar).flat()).toEqual(['bravo']);
  expect(find('Još jednom')).toHaveLength(1);
});

test('without any voice the ride goes on', async () => {
  mockSpeaks = false;
  await openGame();
  await play(12_000);
  expect(mockCanvas.takesInk).toBe(true);
});

test('leaving halfway is quiet, and the game does not count as played', async () => {
  await openGame();
  await open();
  await press('Natrag na igre');
  expect(isPage()).toBe(true);
  const soFar = said().length;
  await wait(20_000);
  expect(said()).toHaveLength(soFar);
  expect((await loadProgress()).games).toBeUndefined();
});
