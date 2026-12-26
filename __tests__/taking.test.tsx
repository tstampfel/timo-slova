import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, type ComponentProps } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import NumberGamesRoute from '../app/number-games';
import NumbersScreen from '../app/numbers';
import TakingRoute from '../app/taking';
import type { LessonCanvas } from '../src/canvas/LessonCanvas';
import { CARD_UNITS } from '../src/count/result';
import { voiceLines } from '../content/voice-lines';
import { NUMBER_STAGES } from '../src/engine/session';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { playNumber } from '../src/storage/playNumber';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';
import { pathToPoints } from '../src/strokes/path';
import type { Mouse, Table } from '../src/taking/TakingDrawings';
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
let mockTable: ComponentProps<typeof Table>;
let mockMouse: ComponentProps<typeof Mouse>;
jest.mock('../src/taking/TakingDrawings', () => ({
  Table: (props: typeof mockTable) => {
    mockTable = props;
    return null;
  },
  Mouse: (props: typeof mockMouse) => {
    mockMouse = props;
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
  finishTaking: (one: Parameters<typeof mockRun.finishTaking>[0]) => mockRun.finishTaking(one),
  finishGlyph: jest.fn(),
  finishNumber: jest.fn(),
}));

const routes: Record<string, { default: () => React.ReactNode }> = {
  './_layout.tsx': { default: () => <Stack screenOptions={{ headerShown: false }} /> },
  './numbers.tsx': { default: NumbersScreen },
  './number-games.tsx': { default: NumberGamesRoute },
  './taking.tsx': { default: TakingRoute },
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

// The bubble or the expression on the screen tells what the mouse takes.
const eaten = () => Number(/− (\d+)/.exec(text(root.container))![1]);
const all = () => mockTable.count;
const result = () => all() - eaten();
const isClosed = () => !mockCanvas.takesInk && !text(root.container).includes('−');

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

const tap = () => act(async () => mockTable.onTap?.());
async function count(numbers: number) {
  for (let i = 0; i < numbers; i++) await wait(700);
}
/** The mouse comes, takes its pieces and leaves the table. */
async function eat() {
  while (isClosed()) await wait(200);
}
async function open() {
  await tap();
  await count(all());
  await eat();
}

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2030-02-01T10:00:00.000Z') });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await AsyncStorage.clear();
  jest.mocked(sayAll).mockClear();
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

const NAME = 'Miš i sir';

async function openGame(done = FIVE, saved: Partial<Progress> = {}) {
  await openMap(done, { addingRight: 6, ...saved });
  await press('Igre');
  await settle();
  await press(NAME);
  await settle();
}

test('it has a card only after the first step of "Stroj za zbrajanje"', async () => {
  await openMap(FIVE, { addingRight: 5 });
  await press('Igre');
  await settle();
  expect(find('Stroj za zbrajanje')).toHaveLength(1);
  expect(find(NAME)).toHaveLength(0);
});

test('four different rounds, then the page; the game and the right answers are saved', async () => {
  await openGame();
  const before = await loadProgress();
  const played = [];
  for (let round = 1; round <= 4; round++) {
    expect(said().at(-1)).toEqual(['cheese-tap']);
    expect(isClosed()).toBe(true);
    expect(text(root.container)).toContain('chest:?');
    await open();
    played.push(`${all()}-${eaten()}`);
    expect(said().at(-1)).toEqual([`mouse-ate-${eaten()}`]);
    expect(mockCanvas.takesInk).toBe(true);
    expect(mockMouse.full).toBe(false);
    await write();
    expect(said().at(-1)).toEqual([`taking-${played.at(-1)!.replace('-', '-minus-')}`]);
    expect(mockMouse.full).toBe(true);
    expect((await loadProgress()).takingRight).toBe(round);
    expect(find('Još jednom')).toHaveLength(round === 4 ? 1 : 0);
    await press('Dalje', 2); // a double tap skips nothing
    await settle();
  }
  expect(new Set(played).size).toBe(4);
  expect(isPage()).toBe(true);
  expect(await loadProgress()).toEqual({ ...before, takingRight: 4, games: ['taking'] });
});

test('he counts with the child, then the mouse takes the pieces one by one, and only then he asks', async () => {
  await openGame();
  await tap();
  for (let number = 1; number <= all(); number++) {
    expect(said().at(-1)).toEqual([`number-${number}`]);
    expect(mockTable).toMatchObject({ glowing: number, taken: 0, onTap: undefined });
    await wait(700);
  }
  const seen = new Set<number>();
  while (isClosed()) {
    seen.add(mockTable.taken);
    expect(said().at(-1)).toEqual([]); // he is quiet
    expect(mockTable.glowing).toBe(0);
    await wait(100);
  }
  expect([...seen]).toEqual(Array.from({ length: eaten() + 1 }, (_, i) => i));
  expect(text(root.container)).toContain(`Miš je pojeo ${eaten()} sir`);
  expect(text(root.container)).toContain('Koliko ih je ostalo?');
});

test('a tap in the first half second does nothing, and later ones while he counts neither', async () => {
  await openGame();
  await open();
  await write();
  await press('Dalje');
  await tap();
  expect(said().at(-1)).toEqual(['cheese-tap']);
  await settle();
  const { onTap } = mockTable;
  await act(async () => {
    onTap!();
    onTap!();
  });
  expect(said().slice(-2)).toEqual([['cheese-tap'], ['number-1']]);
});

describe('"Dodirni sir i broji sa mnom!"', () => {
  const reminders = () => said().filter(([line]) => line === 'cheese-tap').length - 1;

  test('comes once more after 8 seconds without a tap', async () => {
    await openGame();
    await wait(7000);
    expect(reminders()).toBe(0);
    await wait(2000);
    expect(reminders()).toBe(1);
    await wait(60_000);
    expect(reminders()).toBe(1);
    await open();
    expect(mockCanvas.takesInk).toBe(true);
  });

  test('does not come after the tap, or after leaving', async () => {
    await openGame();
    await open();
    await wait(60_000);
    expect(reminders()).toBe(0);
    await press('Natrag na igre');
    await wait(60_000);
    expect(reminders()).toBe(0);
  });
});

test('after a miss the pieces that are left glow and are counted; then it still counts', async () => {
  await openGame();
  await open();
  await miss();
  for (let number = 1; number <= result(); number++) {
    expect(said().at(-1)).toEqual([`number-${number}`]);
    expect(mockTable.glowing).toBe(number);
    await wait(700);
  }
  expect(said().at(-1)).toEqual(['help-shape']);
  expect(mockTable.glowing).toBe(result());
  await write();
  expect(mockTable.glowing).toBe(0);
  expect((await loadProgress()).takingRight).toBe(1);
});

test('after the second miss the answer is shown, so the round is done but does not count', async () => {
  await openGame();
  const { glyphs } = await loadProgress();
  await open();
  for (let misses = 1; misses <= 2; misses++) {
    await miss();
    await count(result());
  }
  expect(said().at(-1)).toEqual(['help-start']);
  await write();
  expect(find('Dalje')).toHaveLength(1);
  const saved = await loadProgress();
  expect(saved.takingRight).toBeUndefined();
  expect(saved.glyphs).toEqual(glyphs);
});

test('the card stays the same one for all rounds and after "Još jednom"', async () => {
  mockMounted.mockClear();
  await openGame();
  for (let round = 1; round <= 4; round++) {
    await open();
    await write();
    if (round < 4) await press('Dalje');
    await settle();
  }
  const soFar = said().length;
  await press('Još jednom', 2);
  expect(said().slice(soFar)).toEqual([['cheese-tap']]);
  expect(mockCanvas).toMatchObject({ takesInk: false, lines: [], lesson: { stroke: 0 } });
  expect(mockTable).toMatchObject({ taken: 0, glowing: 0 });
  await settle();
  await open();
  await write();
  expect(find('Dalje')).toHaveLength(1);
  expect(mockMounted).toHaveBeenCalledTimes(1);
});

test.each([15, 20])(
  'up to %i finished: as many pieces, also with results of two digits',
  async (last) => {
    const saved = await playedTo(last);
    expect(saved.numberSeen).toHaveProperty(String(last));
    await openGame(saved.numbers, { ...saved, addingRight: 12, takingRight: 12 });
    const amounts = [];
    for (let round = 1; round <= 4; round++) {
      amounts.push(all());
      await open();
      for (const value of [all(), eaten(), result()]) expect(saved.numbers).toContain(value);
      await write();
      const line = `taking-${all()}-minus-${eaten()}`;
      expect(said().at(-1)).toEqual([line]);
      expect(voiceLines).toHaveProperty(line);
      expect(voiceLines).toHaveProperty(`mouse-ate-${eaten()}`);
      await press('Dalje');
      await settle();
    }
    expect(amounts.filter((value) => value > 10)).toHaveLength(3);
    expect(Math.max(...amounts)).toBeLessThanOrEqual(last);
    // There is no step after the third, so the count stays.
    const right = { addingRight: 12, takingRight: 12 };
    expect(await loadProgress()).toEqual({ ...saved, ...right, games: ['taking'] });
  },
);

test('the background stops the mouse, and coming back goes on with the same piece', async () => {
  await openGame();
  await tap();
  await count(all());
  await wait(1000);
  expect(mockTable.taken).toBe(1);
  await app('background');
  const soFar = said().filter((lines) => lines.length > 0).length;
  await wait(10_000);
  expect(mockTable.taken).toBe(1);
  await app('active');
  expect(mockTable.taken).toBe(1);
  await eat();
  expect(
    said()
      .filter((lines) => lines.length > 0)
      .slice(soFar),
  ).toEqual([[`mouse-ate-${eaten()}`]]);
});

test('the background stops the counting, and coming back goes on with the same number', async () => {
  await openGame();
  await tap();
  jest.mocked(stop).mockClear();
  await app('background');
  expect(stop).toHaveBeenCalled();
  const soFar = said().length;
  await wait(5000);
  expect(said()).toHaveLength(soFar);
  await app('active');
  expect(said().slice(soFar)).toEqual([['number-1']]);
});

test('leaving halfway is quiet, and the game does not count as played', async () => {
  await openGame();
  await tap();
  await count(all());
  await press('Natrag na igre');
  expect(isPage()).toBe(true);
  const soFar = said().length;
  await wait(20_000);
  expect(said()).toHaveLength(soFar);
  expect((await loadProgress()).games).toBeUndefined();
});
