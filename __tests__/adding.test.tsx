import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, type ComponentProps } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import AddingRoute from '../app/adding';
import NumberGamesRoute from '../app/number-games';
import NumbersScreen from '../app/numbers';
import type { CogRow, Funnel } from '../src/adding/AddingDrawings';
import { CARD_UNITS } from '../src/adding/play';
import type { LessonCanvas } from '../src/canvas/LessonCanvas';
import { voiceLines } from '../content/voice-lines';
import { NUMBER_STAGES } from '../src/engine/session';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { playNumber } from '../src/storage/playNumber';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';
import { pathToPoints } from '../src/strokes/path';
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
let mockFunnels: Record<string, ComponentProps<typeof Funnel>>;
let mockRow: ComponentProps<typeof CogRow> | undefined;
jest.mock('../src/adding/AddingDrawings', () => ({
  Funnel: (props: ComponentProps<typeof Funnel>) => {
    mockFunnels[props.side] = props;
    return null;
  },
  CogRow: (props: NonNullable<typeof mockRow>) => {
    jest.requireActual('react').useEffect(() => {
      mockRow = props;
      return () => (mockRow = undefined);
    });
    return null;
  },
  Machine: () => null,
  Pile: ({ sum }: ComponentProps<typeof CogRow>) => `out:${sum.first + sum.second}`,
  Shutter: () => 'closed',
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
  finishSum: (sum: Parameters<typeof mockRun.finishSum>[0]) => mockRun.finishSum(sum),
  finishGlyph: jest.fn(),
  finishNumber: jest.fn(),
}));

const routes: Record<string, { default: () => React.ReactNode }> = {
  './_layout.tsx': { default: () => <Stack screenOptions={{ headerShown: false }} /> },
  './numbers.tsx': { default: NumbersScreen },
  './number-games.tsx': { default: NumberGamesRoute },
  './adding.tsx': { default: AddingRoute },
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

const sum = () => ({ first: mockFunnels.first.value, second: mockFunnels.second.value });
const result = () => sum().first + sum().second;
const lineOf = () => `sum-${sum().first}-plus-${sum().second}`;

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
const settle = () => act(async () => jest.advanceTimersByTime(500));
const said = () => jest.mocked(sayAll).mock.calls.map(([ids]) => ids);
const app = (state: AppStateStatus) =>
  act(async () => mockAppState.forEach((change) => change(state)));

const tap = (side: 'first' | 'second') => act(async () => mockFunnels[side].onTap?.());
async function count(numbers: number) {
  for (let i = 0; i < numbers; i++) await wait(700);
}
/** Both funnels, until the card is open. */
async function fill() {
  await tap('first');
  await tap('second');
  await count(result());
}

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2030-02-01T10:00:00.000Z') });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await AsyncStorage.clear();
  jest.mocked(sayAll).mockClear();
  mockFunnels = {};
  mockAppState = [];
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

const NAME = 'Stroj za zbrajanje';

async function openGame(done = FIVE, saved: Partial<Progress> = {}) {
  await openMap(done, saved);
  await press('Igre');
  await settle();
  await press(NAME);
  await settle();
}

test('four different sums, then the page; the game and the right sums are saved', async () => {
  await openGame();
  const before = await loadProgress();
  const played = [];
  for (let round = 1; round <= 4; round++) {
    expect(said().at(-1)).toEqual([`${lineOf()}-ask`]);
    expect(mockCanvas.takesInk).toBe(false);
    expect(text(root.container)).toContain('closed');
    expect(text(root.container)).toContain('chest:?');
    played.push([sum().first, sum().second].sort().join('+'));
    await fill();
    expect(said().at(-1)).toEqual(['sum-how-many']);
    expect(mockCanvas.takesInk).toBe(true);
    expect(text(root.container)).not.toContain('closed');
    expect(find('Dalje')).toHaveLength(0);
    await write();
    expect(said().at(-1)).toEqual([lineOf()]);
    expect(text(root.container)).toContain(`out:${result()}`);
    expect((await loadProgress()).addingRight).toBe(round);
    expect(find('Još jednom')).toHaveLength(round === 4 ? 1 : 0);
    await press('Dalje', 2); // a double tap skips nothing
    await settle();
  }
  expect(new Set(played).size).toBe(4);
  expect(isPage()).toBe(true);
  expect(await loadProgress()).toEqual({ ...before, addingRight: 4, games: ['adding'] });
});

test('the cogs of the tapped funnel fall one by one while Timo counts, and the other one counts on', async () => {
  await openGame();
  const { first, second } = sum();
  await tap('second');
  for (let number = 1; number <= second; number++) {
    expect(said().at(-1)).toEqual([`number-${number}`]);
    expect(mockFunnels.second.inside).toBe(number);
    expect(text(root.container)).toContain(`${first} i još ${second}. Dodirni brojeve!`);
    await wait(700);
  }
  const soFar = said().length;
  await wait(7000); // he waits for the other funnel
  expect(said()).toHaveLength(soFar);
  expect(said().at(-1)).toEqual([]);
  expect(mockCanvas.takesInk).toBe(false);
  expect(mockFunnels.second.onTap).toBeUndefined();
  await tap('first');
  expect(said().at(-1)).toEqual([`number-${second + 1}`]);
  expect(mockFunnels.first.inside).toBe(1);
  await count(first);
  expect(mockCanvas.takesInk).toBe(true);
});

test('a tap in the first half second of a sum does nothing', async () => {
  await openGame();
  await fill();
  await write();
  await press('Dalje');
  await tap('first');
  expect(said().at(-1)).toEqual([`${lineOf()}-ask`]);
  expect(mockFunnels.first.onTap).toBeDefined();
  await settle();
  await tap('first');
  expect(said().at(-1)).toEqual(['number-1']);
});

describe('"Dodirni brojeve!"', () => {
  const reminders = () => said().filter(([line]) => line === 'sum-tap').length;

  test('comes once more after 8 seconds without a tap, and then the game goes on as always', async () => {
    await openGame();
    await wait(7000);
    expect(reminders()).toBe(0);
    await wait(2000);
    expect(reminders()).toBe(1);
    await wait(60_000);
    expect(reminders()).toBe(1);
    await fill();
    expect(mockCanvas.takesInk).toBe(true);
  });

  test('waits until Timo has said the sum', async () => {
    let over = () => {};
    await openMap(FIVE);
    await press('Igre');
    await settle();
    jest.mocked(sayAll).mockImplementation(() => new Promise((resolve) => (over = resolve)));
    await press(NAME);
    await wait(12_000);
    expect(reminders()).toBe(0);
    await act(async () => over());
    await wait(8000);
    expect(reminders()).toBe(1);
  });

  test('comes too when only one funnel was tapped, 8 seconds after its last cog', async () => {
    await openGame();
    await wait(7000);
    await tap('first');
    await count(sum().first);
    await wait(7900); // the 8 seconds before the tap no longer count
    expect(reminders()).toBe(0);
    await wait(100);
    expect(reminders()).toBe(1);
    expect(text(root.container)).toContain('closed');
    await wait(60_000);
    expect(reminders()).toBe(1);
    await tap('second');
    expect(said().at(-1)).toEqual([`number-${sum().first + 1}`]);
    await count(sum().second);
    expect(mockCanvas.takesInk).toBe(true);
  });

  test('comes only once for a sum, also when it came before the first tap', async () => {
    await openGame();
    await wait(9000);
    expect(reminders()).toBe(1);
    await tap('first');
    await count(sum().first);
    await wait(60_000);
    expect(reminders()).toBe(1);
  });

  test('is not said after both taps', async () => {
    await openGame();
    await tap('first');
    await count(sum().first);
    await wait(7000);
    await tap('second');
    await count(sum().second);
    await wait(60_000);
    expect(reminders()).toBe(0);
  });

  test('with one funnel tapped it is not said in the background, only 8 seconds later', async () => {
    await openGame();
    await tap('first');
    await count(sum().first);
    await wait(7000);
    await app('background');
    await wait(60_000);
    await app('active');
    await wait(7900);
    expect(reminders()).toBe(0);
    await wait(100);
    expect(reminders()).toBe(1);
  });

  test('is not said in the background, and the 8 seconds begin again afterwards', async () => {
    await openGame();
    await wait(7000);
    await app('background');
    await wait(60_000);
    expect(reminders()).toBe(0);
    await app('active');
    expect(said().at(-1)).toEqual([`${lineOf()}-ask`]);
    await settle(); // he has said it
    await wait(7000);
    expect(reminders()).toBe(0);
    await wait(2000);
    expect(reminders()).toBe(1);
  });

  test('is not said after leaving', async () => {
    await openGame();
    await press('Natrag na igre');
    await wait(60_000);
    expect(reminders()).toBe(0);
  });
});

test('after a miss the cogs show in a row and Timo counts them; then it is still a right sum', async () => {
  await openGame();
  await fill();
  expect(mockRow).toBeUndefined();
  await miss();
  for (let number = 1; number <= result(); number++) {
    expect(said().at(-1)).toEqual([`number-${number}`]);
    expect(mockRow!.lit).toBe(number);
    await wait(700);
  }
  expect(said().at(-1)).toEqual(['help-shape']);
  expect(mockRow!.lit).toBeUndefined();
  await write();
  expect(mockRow).toBeUndefined();
  expect((await loadProgress()).addingRight).toBe(1);
});

test('after the second miss the answer is shown, so the sum is done but does not count', async () => {
  await openGame();
  const { glyphs } = await loadProgress();
  await fill();
  for (let misses = 1; misses <= 2; misses++) {
    await miss();
    await count(result());
  }
  expect(said().at(-1)).toEqual(['help-start']);
  await write();
  expect(find('Dalje')).toHaveLength(1);
  const saved = await loadProgress();
  expect(saved.addingRight).toBeUndefined();
  expect(saved.glyphs).toEqual(glyphs);
});

test('the card stays the same one for all sums and after "Još jednom", which brings four new ones', async () => {
  mockMounted.mockClear();
  await openGame();
  for (let round = 1; round <= 4; round++) {
    await fill();
    await write();
    if (round < 4) await press('Dalje');
    await settle();
  }
  const soFar = said().length;
  await press('Još jednom', 2);
  expect(said().slice(soFar)).toEqual([[`${lineOf()}-ask`]]);
  expect(mockCanvas).toMatchObject({ takesInk: false, lines: [], lesson: { stroke: 0 } });
  expect(mockFunnels.first.inside).toBe(0);
  expect(text(root.container)).toContain('closed');
  await settle();
  for (let round = 1; round <= 4; round++) {
    await fill();
    await write();
    await press('Dalje');
    await settle();
  }
  expect(isPage()).toBe(true);
  expect(mockMounted).toHaveBeenCalledTimes(1);
});

test('six right sums open the step up to 10, but never above the finished numbers', async () => {
  await openGame(upTo(7), { addingRight: 5 });
  expect(result()).toBeLessThanOrEqual(5);
  await fill();
  await write();
  expect((await loadProgress()).addingRight).toBe(6);
  await press('Natrag na igre');
  await settle();
  await press(NAME);
  await settle();
  const results = [];
  for (let round = 1; round <= 4; round++) {
    results.push(result());
    await fill();
    await write();
    await press('Dalje');
    await settle();
  }
  expect(Math.max(...results)).toBeGreaterThan(5);
  expect(Math.max(...results)).toBeLessThanOrEqual(7);
});

test.each([15, 20])('up to %i finished: sums up to it, written with two digits', async (last) => {
  const saved = await playedTo(last);
  expect(saved.numberSeen).toHaveProperty(String(last));
  await openGame(saved.numbers, { ...saved, addingRight: 12 });
  const results = [];
  for (let round = 1; round <= 4; round++) {
    results.push(result());
    for (const value of [sum().first, sum().second, result()])
      expect(saved.numbers).toContain(value);
    expect(voiceLines).toHaveProperty(`${lineOf()}-ask`);
    expect(voiceLines).toHaveProperty(lineOf());
    await fill();
    if (result() > 9) {
      const [tens, units] = String(result());
      expect(mockCanvas.glyph.id).toBe(tens);
      for (const { path } of mockCanvas.glyph.strokes) await draw(pathToPoints(path));
      expect(mockCanvas).toMatchObject({ takesInk: true, glyph: { id: units } });
      expect(mockCanvas.lines).toHaveLength(1); // the first digit, on the left
      expect(said().at(-1)).toEqual(['sum-next-digit']);
      for (const { path } of mockCanvas.glyph.strokes) await draw(pathToPoints(path));
      await wait(1000);
    } else await write();
    expect(said().at(-1)).toEqual([lineOf()]);
    await press('Dalje');
    await settle();
  }
  expect(results.filter((value) => value > 10)).toHaveLength(3);
  expect(Math.max(...results)).toBeLessThanOrEqual(last);
  expect(await loadProgress()).toEqual({ ...saved, addingRight: 15, games: ['adding'] });
});

test('the background stops the counting, and coming back goes on with the same cog', async () => {
  await openGame();
  await tap('first');
  jest.mocked(stop).mockClear();
  await app('background');
  expect(stop).toHaveBeenCalled();
  const soFar = said().length;
  await wait(5000);
  expect(said()).toHaveLength(soFar);
  await app('active');
  expect(said().slice(soFar)).toEqual([['number-1']]);
  expect(mockFunnels.first.inside).toBe(1);
});

test('leaving halfway is quiet, and the game does not count as played', async () => {
  await openGame();
  await tap('first');
  await press('Natrag na igre');
  expect(isPage()).toBe(true);
  const soFar = said().length;
  await wait(5000);
  expect(said()).toHaveLength(soFar);
  expect((await loadProgress()).games).toBeUndefined();
});
