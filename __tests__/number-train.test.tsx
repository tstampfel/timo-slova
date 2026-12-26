import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, type ComponentProps } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import NumberGamesRoute from '../app/number-games';
import NumberTrainRoute from '../app/number-train';
import NumbersScreen from '../app/numbers';
import type { LessonCanvas } from '../src/canvas/LessonCanvas';
import { CARD_UNITS } from '../src/count/result';
import { NUMBER_STAGES } from '../src/engine/session';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { playNumber } from '../src/storage/playNumber';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';
import { pathToPoints } from '../src/strokes/path';
import type { NumberTrain } from '../src/train/NumberTrain';
import type { Point, Progress } from '../src/types';
import { sayAll, stop } from '../src/voice';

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
let mockTrain: ComponentProps<typeof NumberTrain>;
const mockCame = jest.fn(); // a train that was mounted anew
jest.mock('../src/train/NumberTrain', () => ({
  NumberTrain: (props: typeof mockTrain) => {
    mockTrain = props;
    jest.requireActual('react').useEffect(mockCame, []);
    return null;
  },
  Rails: () => null,
  ROLL_MS: { comes: 1200, leaves: 2400 },
}));
jest.mock('../src/reward/SparkBurst', () => ({ SparkBurst: () => 'sparks' }));
jest.mock('../src/voice/recordings', () => ({ recordings: new Map() }));
jest.mock('../src/word/WordScene', () => ({ WordScene: () => null }));
jest.mock('../src/timo/Timo', () => ({
  Timo: ({ letter }: { letter: string }) => `chest:${letter}`,
}));
jest.mock('../src/reward/RewardDrawings', () => ({}));
jest.mock('../src/voice', () => ({
  sayAll: jest.fn(async () => {}),
  stop: jest.fn(),
  isSpeaking: async () => true,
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
  './number-train.tsx': { default: NumberTrainRoute },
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

/** Progress as the lessons of the numbers from 1 to `last` leave it. */
async function playedTo(last: number) {
  startApp();
  let minute = 0;
  const now = () => new Date(Date.UTC(2030, 0, 1, 0, minute++));
  const order = NUMBER_STAGES.flat();
  for (const value of order.slice(0, order.indexOf(last) + 1))
    await playNumber(mockRun, value, now);
  return loadProgress();
}

async function openMap(saved: Partial<Progress>) {
  await saveProgress({ ...freshProgress(), ...saved });
  startApp();
  root = createRoot();
  await act(async () => root.render(<ExpoRoot context={context} location="/numbers" />));
  await settle();
}

const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(text).join('');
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

const missing = () => mockTrain.train.missing;
const hint = () => {
  const { row } = mockTrain.train;
  const gap = row.indexOf(missing());
  return gap === 0 ? row.slice(1) : row.slice(0, gap);
};

async function draw(line: Point[]) {
  await act(async () => mockCanvas.onLine(line, CARD_UNITS));
}
const miss = () =>
  draw([
    { x: 0, y: 100 },
    { x: 100, y: 100 },
  ]);

/** Writes the digits of the missing number, from the first line on. */
async function write() {
  for (let digit = 0; digit < String(missing()).length; digit++) {
    for (const { path } of mockCanvas.glyph.strokes) await draw(pathToPoints(path));
  }
}

const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
const settle = () => act(async () => jest.advanceTimersByTime(500));
const said = () => jest.mocked(sayAll).mock.calls.map(([ids]) => ids);
const heard = () => said().filter((ids) => ids.length > 0);
const app = (state: AppStateStatus) =>
  act(async () => mockAppState.forEach((change) => change(state)));

/** Until the train stands. */
const come = () => wait(1300);
async function until(stage: (typeof mockTrain)['stage']) {
  for (let i = 0; i < 100 && mockTrain.stage !== stage; i++) await wait(100);
  expect(mockTrain.stage).toBe(stage);
}
async function playTrain() {
  await come();
  await write();
  await until('leaves');
  await wait(2400);
}

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2030-02-01T10:00:00.000Z') });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await AsyncStorage.clear();
  jest.mocked(sayAll).mockClear();
  mockMounted.mockClear();
  mockCame.mockClear();
  mockAppState = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    mockAppState.push(listener);
    return { remove: () => mockAppState.splice(mockAppState.indexOf(listener), 1) } as never;
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

const NAME = 'Vlak do 20';

async function openGame(last = 10) {
  const saved = await playedTo(last);
  await openMap(saved);
  await press('Igre');
  await settle();
  if (!find(NAME).length) await press('Sljedeća stranica');
  jest.mocked(sayAll).mockClear();
  await press(NAME);
  await act(async () => {}); // the progress is there
  return loadProgress();
}

test('it has no card before 10 is finished', async () => {
  await openMap(await playedTo(0));
  await press('Igre');
  await settle();
  expect(find('Koji nedostaje?')).toHaveLength(1);
  expect(find(NAME)).toHaveLength(0);
  await press('Sljedeća stranica'); // the other games fill more than one page
  await settle();
  expect(find('Tko ima više?')).toHaveLength(1); // the last game
  expect(find(NAME)).toHaveLength(0);
  expect(find('Sljedeća stranica')).toHaveLength(0);
});

test.each([10, 15, 20])(
  'up to %i finished: four trains, then only "Još jednom"; just that it was played is saved',
  async (last) => {
    const before = await openGame(last);
    const asked = [];
    for (let i = 1; i <= 4; i++) {
      const { row } = mockTrain.train;
      expect(mockCame).toHaveBeenCalledTimes(i);
      expect(mockTrain).toMatchObject({ stage: 'comes', lit: [], written: undefined });
      expect(row[1] - row[0]).toBe(i === 4 ? -1 : 1);
      expect(Math.max(...row)).toBeLessThanOrEqual(last);
      expect(heard().at(-1)).toEqual(['train-ask']);
      expect(mockCanvas.takesInk).toBe(false);
      await come();
      expect(mockCanvas.takesInk).toBe(true);
      expect(text(root.container)).toContain('chest:?');
      asked.push(missing());

      await write();
      expect(mockTrain.written!.lines.length).toBeGreaterThan(0);
      expect(mockTrain.written!.before.length > 0).toBe(missing() > 9);
      expect(mockCanvas).toMatchObject({ takesInk: false, lines: [] }); // it left the card
      const soFar = heard().length;
      expect(find('Još jednom')).toHaveLength(0);
      await until('leaves');
      expect(heard().slice(soFar)).toEqual([
        ...row.map((value) => [`number-${value}`]),
        [`how-many-${missing()}`],
        ['train-whistle'],
      ]);
      expect(mockTrain.lit).toEqual(row);
      expect(mockTrain.written).toBeDefined(); // the number of the child drives with it
      await wait(2400);
    }
    expect(new Set(asked).size).toBe(4);
    expect(find('Dalje')).toHaveLength(0);
    expect(find('Još jednom')).toHaveLength(1);
    expect(await loadProgress()).toEqual({ ...before, games: ['number-train'] });
    await press('Natrag na igre');
    expect(isPage()).toBe(true);
  },
);

test('"Još jednom" brings one new game on the same card, also after a double tap', async () => {
  await openGame();
  for (let i = 1; i <= 4; i++) await playTrain();
  const soFar = heard().length;
  await press('Još jednom', 2);
  expect(heard().slice(soFar)).toEqual([['train-ask']]);
  expect(mockTrain).toMatchObject({ stage: 'comes', written: undefined });
  expect(mockCanvas).toMatchObject({ takesInk: false, lines: [], lesson: { stroke: 0 } });
  expect(find('Još jednom')).toHaveLength(0);
  await playTrain();
  expect(
    heard()
      .slice(soFar)
      .filter(([line]) => line === 'train-ask'),
  ).toHaveLength(2);
  expect(mockMounted).toHaveBeenCalledTimes(1);
});

test('a tap on the train while he reads goes on to the whistle at once, and nothing is lost', async () => {
  const before = await openGame();
  for (let i = 1; i <= 4; i++) {
    expect(mockTrain.onTap).toBeUndefined();
    await come();
    expect(mockTrain.onTap).toBeUndefined();
    await write();
    expect(mockTrain.onTap).toBeUndefined(); // the number is still on its way
    await wait(1000);
    const { onTap } = mockTrain;
    await act(async () => {
      onTap!();
      onTap!();
    });
    expect(heard().at(-1)).toEqual(['train-whistle']);
    expect(mockTrain).toMatchObject({ stage: 'leaves', onTap: undefined });
    const soFar = heard().length;
    await wait(2300);
    expect(heard()).toHaveLength(soFar);
    await wait(100);
  }
  expect(find('Još jednom')).toHaveLength(1);
  expect(await loadProgress()).toEqual({ ...before, games: ['number-train'] });
});

test('after a miss he reads up to the gap; after the second one the dot is there; nothing is saved', async () => {
  const before = await openGame(15);
  await come();
  for (const help of ['help-shape', 'help-start']) {
    const soFar = heard().length;
    await miss();
    expect(find('Poslušaj opet')).toHaveLength(0);
    for (const [i] of hint().entries()) {
      expect(mockTrain.lit).toEqual(hint().slice(0, i + 1));
      await wait(700);
    }
    expect(heard().slice(soFar)).toEqual([...hint().map((value) => [`number-${value}`]), [help]]);
  }
  expect(mockCanvas.lesson.misses).toBe(2);
  await write();
  await until('leaves');
  expect(await loadProgress()).toEqual(before);
});

describe('the question', () => {
  const asked = () => heard().filter(([line]) => line === 'train-ask').length;

  test('comes once more after 8 seconds without a line', async () => {
    await openGame();
    await come();
    await wait(7000);
    expect(asked()).toBe(1);
    await wait(2000);
    expect(asked()).toBe(2);
    await wait(60_000);
    expect(asked()).toBe(2);
  });

  test('does not come in the middle of a line, only 8 seconds after it', async () => {
    await openGame();
    await come();
    await wait(7000);
    const drawing = jest.mocked(mockCanvas.drawing.get);
    drawing.mockReturnValue(true);
    await wait(3000);
    expect(asked()).toBe(1);
    drawing.mockReturnValue(false); // the line was cancelled, so nothing is written
    await wait(7500);
    expect(asked()).toBe(1);
    await wait(1000);
    expect(asked()).toBe(2);
  });

  test('comes again with the speaker, and what is written stays', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.999); // the first missing number is 10
    await openGame();
    jest.mocked(Math.random).mockRestore();
    expect(missing()).toBe(10);
    await come();
    for (const { path } of mockCanvas.glyph.strokes) await draw(pathToPoints(path));
    const { lines, glyph } = mockCanvas;
    expect(glyph.id).toBe('0');
    expect(lines).toHaveLength(1);
    await wait(500);
    await press('Poslušaj opet');
    expect(asked()).toBe(2);
    expect(mockCanvas).toMatchObject({ lines, glyph });
  });

  test('comes again with the speaker before the first line too', async () => {
    await openGame();
    await come();
    await press('Poslušaj opet');
    expect(asked()).toBe(2);
    expect(mockCanvas.takesInk).toBe(true);
  });
});

test('the background stops everything, and coming back goes on at the same place', async () => {
  await openGame();
  await wait(600);
  await app('background');
  await wait(10_000);
  expect(mockTrain.stage).toBe('comes');
  await app('active');
  await come();
  expect(mockTrain.stage).toBe('stands');

  await write();
  await wait(1000);
  jest.mocked(stop).mockClear();
  await app('background');
  expect(stop).toHaveBeenCalled();
  let soFar = heard().length;
  const [reading] = heard().slice(-1);
  await wait(10_000);
  expect(heard()).toHaveLength(soFar);
  await app('active');
  expect(heard().slice(soFar)).toEqual([reading]);

  await until('leaves');
  await app('background');
  await wait(10_000);
  expect(mockCame).toHaveBeenCalledTimes(1);
  await app('active');
  await wait(2400);
  expect(mockCame).toHaveBeenCalledTimes(2);

  for (let i = 2; i <= 4; i++) await playTrain();
  soFar = heard().length;
  await app('background');
  await app('active');
  await wait(20_000);
  expect(heard()).toHaveLength(soFar); // the end stays quiet
  expect(find('Još jednom')).toHaveLength(1);
});

test('leaving halfway is quiet, and the game does not count as played', async () => {
  const before = await openGame();
  await come();
  await write();
  await press('Natrag na igre');
  expect(isPage()).toBe(true);
  const soFar = heard().length;
  await wait(20_000);
  expect(heard()).toHaveLength(soFar);
  expect(await loadProgress()).toEqual(before);
});
