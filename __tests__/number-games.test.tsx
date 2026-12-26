import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, type ComponentProps } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import HowManyRoute from '../app/how-many';
import NumberGamesRoute from '../app/number-games';
import NumbersScreen from '../app/numbers';
import WhichMissingRoute from '../app/which-missing';
import { cardBox } from '../src/canvas/ink';
import type { LessonCanvas } from '../src/canvas/LessonCanvas';
import type { MovingDigit } from '../src/count/MovingDigit';
import type { NumberRow } from '../src/count/NumberRow';
import type { Pegboard } from '../src/count/Pegboard';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';
import type { Box } from '../src/strokes/free';
import { pathToPoints } from '../src/strokes/path';
import type { Point } from '../src/types';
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
let mockBoard: ComponentProps<typeof Pegboard> | undefined;
jest.mock('../src/count/Pegboard', () => ({
  Pegboard: (props: typeof mockBoard) => {
    mockBoard = props;
    return null;
  },
}));
let mockRow: ComponentProps<typeof NumberRow>;
jest.mock('../src/count/NumberRow', () => ({
  NumberRow: (props: typeof mockRow) => {
    mockRow = props;
    return null;
  },
}));
let mockMoving: ComponentProps<typeof MovingDigit> | undefined;
jest.mock('../src/count/MovingDigit', () => ({
  MovingDigit: (props: NonNullable<typeof mockMoving>) => {
    jest.requireActual('react').useEffect(() => {
      mockMoving = props;
      return () => (mockMoving = undefined);
    });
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
  finishGlyph: jest.fn(),
  finishNumber: jest.fn(),
}));

const routes: Record<string, { default: () => React.ReactNode }> = {
  './_layout.tsx': { default: () => <Stack screenOptions={{ headerShown: false }} /> },
  './numbers.tsx': { default: NumbersScreen },
  './number-games.tsx': { default: NumberGamesRoute },
  './how-many.tsx': { default: HowManyRoute },
  './which-missing.tsx': { default: WhichMissingRoute },
};
const context = Object.assign((id: string) => routes[id], {
  keys: () => Object.keys(routes),
  resolve: (id: string) => id,
  id: 'app',
});

let root: Root;

/** `done` are counted, the first one longest ago. */
async function openMap(done: number[]) {
  const progress = { ...freshProgress(), numbers: done };
  done
    .flatMap((value) => String(value).split(''))
    .forEach((id, day) => {
      const lastSeen = new Date(Date.UTC(2030, 0, 1 + day)).toISOString();
      progress.glyphs[id] = { done: true, missesPerStroke: [0], lastSeen };
    });
  await saveProgress(progress);
  jest.isolateModules(() => {
    jest.doMock('@react-native-async-storage/async-storage', () => AsyncStorage);
    mockRun = jest.requireActual('../src/storage/currentProgress');
  });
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

/** How many cogs the board shows, which is what the child has to write. */
const cogs = () => mockBoard!.cogs.length;

async function draw(line: Point[], card?: Box) {
  await act(async () => mockCanvas.onLine(line, card));
}

/** Writes the right digit, from the line that is next. */
async function write() {
  const strokes = mockCanvas.glyph.strokes.slice(mockCanvas.lesson.stroke);
  for (const { path } of strokes) await draw(pathToPoints(path));
  await wait(1000);
}

const miss = () =>
  draw([
    { x: 0, y: 100 },
    { x: 100, y: 100 },
  ]);

const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));

/** A screen that has just opened ignores touches for a moment. */
const settle = () => act(async () => jest.advanceTimersByTime(500));

/** Without the invitation of the map, which has its own tests. */
const said = () =>
  jest
    .mocked(sayAll)
    .mock.calls.map(([ids]) => ids)
    .filter(([id]) => !/^(next|again)-/.test(id));

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2030-02-01T10:00:00.000Z') });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await AsyncStorage.clear();
  jest.mocked(sayAll).mockClear();
  mockBoard = undefined;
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

const CARD = 'Koliko ih je?';
const FIVE = [1, 2, 3, 4, 5];

/** The page "Igre", able to take taps. */
async function openPage(done: number[]) {
  await openMap(done);
  await press('Igre');
  await settle();
}

async function openGame(done = FIVE) {
  await openPage(done);
  await press(CARD);
  await settle();
}

test('the card is there only after 5, and without any game there is no button', async () => {
  await openMap([1, 2]);
  expect(find('Igre')).toHaveLength(0);
  await act(async () => root.unmount());
  await openPage([1, 2, 3, 4]); // only "Nahrani Timu" is open
  expect(find(CARD)).toHaveLength(0);
  await act(async () => root.unmount());
  await openPage(FIVE);
  expect(find(CARD)).toHaveLength(1);
});

test('three rounds with three different numbers, then the page, and only the game is saved', async () => {
  await openGame();
  const before = await loadProgress();
  const played = [];
  for (let round = 1; round <= 3; round++) {
    expect(said().at(-1)).toEqual(['how-many']);
    expect(mockCanvas).toMatchObject({ takesInk: true });
    expect(mockCanvas.lesson).toMatchObject({ step: 'alone', misses: 0 });
    expect(mockCanvas.glyph.id).toBe(String(cogs()));
    expect(text(root.container)).toContain('chest:?'); // the number would be the answer
    played.push(cogs());
    expect(find('Dalje')).toHaveLength(0);
    expect(await loadProgress()).toEqual(before);
    await write();
    expect(said().at(-1)).toEqual([`how-many-${cogs()}`]);
    expect(text(root.container)).toContain('sparks');
    expect(mockCanvas.takesInk).toBe(false);
    await press('Dalje', 2); // a double tap skips nothing
    await settle();
  }
  expect(new Set(played).size).toBe(3);
  expect(isPage()).toBe(true);
  expect(await loadProgress()).toEqual({ ...before, games: ['how-many'] });
  expect(find(CARD)).toHaveLength(1);
});

test('"Još jednom" is there only after the last round, and starts three new ones', async () => {
  await openGame();
  for (let round = 1; round <= 3; round++) {
    expect(find('Još jednom')).toHaveLength(0);
    await write();
    expect(find('Još jednom')).toHaveLength(round === 3 ? 1 : 0);
    if (round < 3) await press('Dalje');
    await settle();
  }
  await press('Još jednom', 2);
  expect(isPage()).toBe(false);
  expect(mockCanvas.takesInk).toBe(false); // as at the start of every round
  await settle();
  for (let round = 1; round <= 3; round++) {
    await write();
    await press('Dalje');
    await settle();
  }
  expect(isPage()).toBe(true);
});

test('the card stays the same one after "Još jednom", also when the last number comes again', async () => {
  mockMounted.mockClear();
  jest.spyOn(Math, 'random').mockReturnValue(0); // 1, 2 and 3
  await openGame();
  for (let round = 1; round <= 3; round++) {
    await write();
    if (round < 3) await press('Dalje');
    await settle();
  }
  expect(cogs()).toBe(3);
  jest.mocked(Math.random).mockReturnValue(0.5); // the new game begins with 3
  const soFar = said().length;
  await press('Još jednom');
  expect(cogs()).toBe(3);
  expect(said().slice(soFar)).toEqual([['how-many']]);
  expect(mockCanvas).toMatchObject({ takesInk: false, lines: [], lesson: { stroke: 0 } });
  await settle();
  expect(mockCanvas.takesInk).toBe(true);
  expect(mockMounted).toHaveBeenCalledTimes(1);
  jest.mocked(Math.random).mockRestore();
});

test('the game is saved when the third number is written, before the last "Dalje"', async () => {
  await openGame();
  for (let round = 1; round <= 2; round++) {
    await write();
    await press('Dalje');
    await settle();
  }
  expect((await loadProgress()).games).toBeUndefined();
  await write();
  expect((await loadProgress()).games).toEqual(['how-many']);
});

test('after a miss one cog lights up with each number, then the child tries again', async () => {
  await openGame();
  const value = cogs();
  expect(mockBoard!.lit).toBeUndefined();
  await miss();
  for (let number = 1; number <= value; number++) {
    expect(said().at(-1)).toEqual([`number-${number}`]);
    expect(mockBoard!.lit).toBe(number);
    expect(mockCanvas).toMatchObject({ takesInk: false });
    await wait(699); // also when the word cannot be heard
    expect(mockBoard!.lit).toBe(number);
    await wait(1);
  }
  expect(said().at(-1)).toEqual(['help-shape']);
  expect(mockBoard!.lit).toBeUndefined();
  expect(mockCanvas).toMatchObject({ takesInk: true, lesson: { misses: 1 } });
  await write();
  expect(said().at(-1)).toEqual([`how-many-${value}`]);
});

test('the next number waits until Timo has said the one before', async () => {
  await openGame();
  let endWord = () => {};
  jest.mocked(sayAll).mockImplementation(() => new Promise((resolve) => (endWord = resolve)));
  await miss();
  await wait(1900);
  expect(said().at(-1)).toEqual(['number-1']);
  await act(async () => endWord());
  expect(said().at(-1)).not.toEqual(['number-1']);
});

test('a number whose end is never reported takes 2 seconds', async () => {
  await openGame();
  const value = cogs();
  jest.mocked(sayAll).mockImplementation(() => new Promise(() => {}));
  await miss();
  for (let number = 1; number <= value; number++) {
    expect(said().at(-1)).toEqual([`number-${number}`]);
    await wait(1999);
    expect(said().at(-1)).toEqual([`number-${number}`]);
    await wait(1);
  }
  expect(said().at(-1)).toEqual(['help-shape']);
});

// "Dalje" lies on the card. A touch that begins while the card takes no ink never draws, also when
// it slides on until the card takes ink: see WritingCanvas.
test('the card takes no ink in the first half second of each round', async () => {
  await openPage(FIVE);
  await press(CARD);
  for (let round = 1; round <= 3; round++) {
    expect(said().at(-1)).toEqual(['how-many']);
    expect(mockCanvas.takesInk).toBe(false);
    await wait(499);
    expect(mockCanvas.takesInk).toBe(false);
    await wait(1);
    expect(mockCanvas.takesInk).toBe(true);
    await write();
    if (round < 3) await press('Dalje');
  }
});

test('the child may write while Timo still asks, because the board shows the question', async () => {
  jest.mocked(sayAll).mockImplementation(() => new Promise(() => {}));
  await openGame();
  expect(mockCanvas.takesInk).toBe(true);
});

test('the card stays the same one for all rounds, so it remembers that a pen is in use', async () => {
  mockMounted.mockClear();
  await openGame();
  await write();
  await press('Dalje');
  await settle();
  await write();
  expect(mockMounted).toHaveBeenCalledTimes(1);
});

test('after four misses they draw it together, and the round ends like any other', async () => {
  await openGame();
  const value = cogs();
  const counting = async () => {
    for (let number = 1; number <= value; number++) await wait(700);
  };
  for (let misses = 1; misses <= 3; misses++) {
    await miss();
    await counting();
  }
  expect(mockCanvas).toMatchObject({ takesInk: false, showStroke: true });
  await act(async () => mockCanvas.onShown());
  expect(mockCanvas).toMatchObject({ takesInk: true, showStroke: false });
  await miss();
  await counting();
  expect(said().at(-1)).toEqual(['help-together']);
  expect(mockCanvas.showStroke).toBe(true);
  await act(async () => mockCanvas.onShown());
  if (mockCanvas.takesInk) await write(); // 4 and 5 have a second line
  await wait(1000);
  expect(said().at(-1)).toEqual([`how-many-${value}`]);
  await press('Dalje');
  await settle();
  expect(said().at(-1)).toEqual(['how-many']);
  expect(mockCanvas).toMatchObject({ takesInk: true, lines: [] });
});

test('"Dalje" comes only when Timo has finished', async () => {
  await openGame();
  let praiseOver = () => {};
  jest.mocked(sayAll).mockImplementation(() => new Promise((resolve) => (praiseOver = resolve)));
  await write();
  expect(find('Dalje')).toHaveLength(0);
  await act(async () => praiseOver());
  expect(find('Dalje')).toHaveLength(1);
});

test('the background stops the counting, and coming back goes on with the same number', async () => {
  await openGame();
  await miss();
  jest.mocked(stop).mockClear();
  await act(async () => mockAppState.forEach((change) => change('background')));
  expect(stop).toHaveBeenCalled();
  const soFar = said().length;
  await wait(5000);
  expect(said()).toHaveLength(soFar);
  expect(mockCanvas.takesInk).toBe(false);
  await act(async () => mockAppState.forEach((change) => change('active')));
  expect(said().at(-1)).toEqual(['number-1']);
});

test('leaving halfway stops Timo, goes to the page and saves nothing', async () => {
  await openGame();
  const before = await loadProgress();
  await write();
  await press('Dalje');
  await settle();
  await miss();
  jest.mocked(stop).mockClear();
  await press('Natrag na igre');
  expect(isPage()).toBe(true);
  expect(stop).toHaveBeenCalled();
  const soFar = said().length;
  await wait(5000);
  expect(said()).toHaveLength(soFar);
  expect(await loadProgress()).toEqual(before);
});

test('a second tap where the last "Dalje" was does not open the game again', async () => {
  await openGame();
  for (let round = 1; round <= 3; round++) {
    await write();
    await press('Dalje');
    if (round < 3) await settle();
  }
  await press(CARD);
  expect(isPage()).toBe(true);
  await settle();
  await press(CARD);
  expect(isPage()).toBe(false);
});

describe('Koji nedostaje?', () => {
  const NAME = 'Koji nedostaje?';
  const TO_ZERO = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];

  async function openRow() {
    await openPage(TO_ZERO);
    await press(NAME);
    await settle();
  }

  /** Writes the digit without waiting for anything after it. */
  async function writeDigit() {
    const strokes = mockCanvas.glyph.strokes.slice(mockCanvas.lesson.stroke);
    for (const { path } of strokes) await draw(pathToPoints(path));
  }

  /** The digit moves, and Timo reads the five numbers and praises. */
  async function toTheEnd() {
    await wait(900);
    for (let i = 0; i < 5; i++) await wait(700);
    await wait(1000);
  }

  test('its card comes only after 0, beside the first one', async () => {
    await openPage(TO_ZERO.slice(0, 9));
    expect(find(CARD)).toHaveLength(1);
    expect(text(root.container)).not.toContain(NAME);
    await act(async () => root.unmount());
    await openPage(TO_ZERO);
    expect(find(CARD)).toHaveLength(1);
    expect(find(NAME)).toHaveLength(1);
  });

  test('three rounds with three different gaps, then the page, and only the game is saved', async () => {
    await openRow();
    const before = await loadProgress();
    const missing = [];
    for (let round = 1; round <= 3; round++) {
      expect(said().at(-1)).toEqual(['which-missing']);
      expect(mockCanvas).toMatchObject({ takesInk: true });
      expect(mockCanvas.glyph.id).toBe(String(mockRow.missing));
      expect(mockRow.lit).toBe(0);
      expect(text(root.container)).toContain('chest:?');
      missing.push(mockRow.missing);
      expect(await loadProgress()).toEqual(before);
      await writeDigit();
      await toTheEnd();
      expect(said().at(-1)).toEqual([`how-many-${mockRow.missing}`]);
      expect(text(root.container)).toContain('sparks');
      await press('Dalje', 2);
      await settle();
    }
    expect(new Set(missing).size).toBe(3);
    expect(isPage()).toBe(true);
    expect(await loadProgress()).toEqual({ ...before, games: ['which-missing'] });
  });

  test('a digit may be written to the side, and the help goes there too', async () => {
    await openRow();
    const [first, ...others] = mockCanvas.glyph.strokes.map(({ path }) =>
      pathToPoints(path).map(({ x, y }) => ({ x: x + 30, y })),
    );
    await draw(first);
    // The digit may have only one line, and then it is on its way to the gap.
    expect(mockCanvas.place).toEqual({ x: 30, y: 0, scale: 1 });
    for (const line of others) await draw(line);
    expect(mockCanvas.lesson.misses).toBe(0);
    expect(mockMoving!.lines).toEqual([first, ...others]);
  });

  test('the written digit moves into the gap, then each number lights up as Timo says it', async () => {
    await openRow();
    const { row, missing } = mockRow;
    expect(mockMoving).toBeUndefined();
    await writeDigit();
    expect(mockCanvas).toMatchObject({ takesInk: false, lines: [] });
    expect(mockMoving!.lines).toHaveLength(mockCanvas.glyph.strokes.length);
    const soFar = said().filter((ids) => ids.length > 0).length;
    await wait(899);
    expect(said().filter((ids) => ids.length > 0)).toHaveLength(soFar);
    expect(mockRow.lit).toBe(0);
    await wait(1);
    for (const [i, value] of row.entries()) {
      expect(said().at(-1)).toEqual([`number-${value}`]);
      expect(mockRow.lit).toBe(i + 1);
      expect(find('Dalje')).toHaveLength(0);
      await wait(700);
    }
    expect(said().at(-1)).toEqual([`how-many-${missing}`]);
    expect(mockRow.lit).toBe(5); // and the digit stays in its place
    expect(mockMoving).toBeDefined();
    await wait(1000);
    await press('Dalje');
    expect(mockMoving).toBeUndefined();
  });

  test('after a miss Timo reads up to the gap and stops, then the child tries again', async () => {
    await openRow();
    const { row, missing } = mockRow;
    await miss();
    for (const [i, value] of row.slice(0, row.indexOf(missing)).entries()) {
      expect(said().at(-1)).toEqual([`number-${value}`]);
      expect(mockRow.lit).toBe(i + 1);
      expect(mockCanvas).toMatchObject({ takesInk: false });
      await wait(700);
    }
    expect(said().at(-1)).toEqual(['help-shape']);
    expect(said()).not.toContainEqual([`number-${missing}`]);
    expect(mockRow.lit).toBe(0);
    expect(mockCanvas).toMatchObject({ takesInk: true });
  });

  test('in the background the digit waits, and coming back brings it into the row', async () => {
    await openRow();
    await writeDigit();
    await act(async () => mockAppState.forEach((change) => change('background')));
    await wait(5000);
    expect(mockRow.lit).toBe(0);
    await act(async () => mockAppState.forEach((change) => change('active')));
    await wait(900);
    expect(said().at(-1)).toEqual([`number-${mockRow.row[0]}`]);
  });

  test('leaving while the digit moves is quiet and saves nothing', async () => {
    await openRow();
    const before = await loadProgress();
    await writeDigit();
    await press('Natrag na igre');
    expect(isPage()).toBe(true);
    const soFar = said().length;
    await wait(5000);
    expect(said()).toHaveLength(soFar);
    expect(await loadProgress()).toEqual(before);
  });
});

test('the game takes a digit wherever it is on its own card', async () => {
  await openGame();
  const { path } = mockCanvas.glyph.strokes[0];
  const aside = pathToPoints(path).map(({ x, y }) => ({ x: x + 105, y })); // also a 1 is too far for a lesson
  await draw(aside);
  expect(mockCanvas.lines).toEqual([]);
  await draw(aside, cardBox({ width: 792, height: 424 }));
  expect(mockCanvas.lines).toEqual([aside]);
});
