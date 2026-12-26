import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, type ComponentProps } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import BridgeRoute from '../app/bridge/[section]';
import LetterGamesRoute from '../app/letter-games';
import NumberGamesRoute from '../app/number-games';
import type { BigGlyph, Friend } from '../src/bridge/BridgeDrawings';
import type { Plank } from '../src/bridge/Plank';
import type { LessonCanvas } from '../src/canvas/LessonCanvas';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';
import { pathToPoints } from '../src/strokes/path';
import type { Point } from '../src/types';

jest.setTimeout(30_000); // whole games, also on a busy computer

// The real page, game, router and storage. Only the drawings, the voice and the writing hand are
// replaced.
let mockCanvas: ComponentProps<typeof LessonCanvas>;
const mockMounted = jest.fn();
jest.mock('../src/canvas/LessonCanvas', () => ({
  LessonCanvas: (props: typeof mockCanvas) => {
    mockCanvas = props;
    jest.requireActual('react').useEffect(mockMounted, []);
    return null;
  },
}));
let mockBig: ComponentProps<typeof BigGlyph> | undefined;
let mockFriend: ComponentProps<typeof Friend>;
jest.mock('../src/bridge/BridgeDrawings', () => ({
  River: () => null,
  BigGlyph: (props: NonNullable<typeof mockBig>) => {
    jest.requireActual('react').useEffect(() => {
      mockBig = props;
      return () => (mockBig = undefined);
    });
    return null;
  },
  Friend: (props: typeof mockFriend) => {
    mockFriend = props;
    return null;
  },
}));
jest.mock('../src/bridge/BridgePicture', () => ({ BridgePicture: () => null }));
jest.mock('../src/bridge/Plank', () => ({
  Plank: ({ letter, lit }: ComponentProps<typeof Plank>) => (lit ? `[*${letter}]` : `[${letter}]`),
}));
jest.mock('../src/word/WordScene', () => ({ WordScene: () => null }));
jest.mock('../src/timo/Timo', () => ({
  Timo: ({ letter, mood }: { letter: string; mood: string }) => `chest:${letter}:${mood}`,
}));
jest.mock('../src/reward/RewardDrawings', () => ({}));
jest.mock('../src/reward/SparkBurst', () => ({ SparkBurst: () => 'sparks' }));

// Every line that is started. It takes `mockTakes` ms, or no time without a voice.
let mockSaid: string[];
let mockTakes: number;
let mockEnd: () => void;
jest.mock('../src/voice', () => {
  const say = (id: string) =>
    new Promise<void>((resolve) => {
      mockEnd();
      mockSaid.push(id);
      mockEnd = resolve;
      if (mockTakes) setTimeout(resolve, mockTakes);
      else resolve();
    });
  let list = 0;
  return {
    say: (id: string) => {
      list++;
      return say(id);
    },
    sayAll: async (ids: string[]) => {
      const mine = ++list;
      for (const id of ids) {
        await say(id);
        if (mine !== list) return;
      }
    },
    stop: () => {
      list++;
      mockEnd();
    },
    isSpeaking: async () => mockTakes > 0,
  };
});
jest.mock('../src/voice/recordings', () => ({ recordings: new Map() }));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: () => null,
  Group: () => null,
  Path: () => null,
}));
jest.mock('react-native-worklets', () => ({ scheduleOnRN: (run: () => void) => run() }));
const mockValues = new Set<{ set: jest.Mock }>();
let mockDrawing: (now: boolean, before: boolean) => void;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: ({ children }: { children?: React.ReactNode }) => children },
  useAnimatedReaction: (_: unknown, react: typeof mockDrawing) => (mockDrawing = react),
  useAnimatedStyle: jest.fn(),
  useReducedMotion: () => false,
  useSharedValue: () => {
    const { current } = jest.requireActual('react').useRef({ get: jest.fn(), set: jest.fn() });
    mockValues.add(current);
    return current;
  },
  withSequence: () => 'hop',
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
}));

const routes: Record<string, { default: () => React.ReactNode }> = {
  './_layout.tsx': { default: () => <Stack screenOptions={{ headerShown: false }} /> },
  './letter-games.tsx': { default: LetterGamesRoute },
  './number-games.tsx': { default: NumberGamesRoute },
  './bridge/[section].tsx': { default: BridgeRoute },
};
const context = Object.assign((id: string) => routes[id], {
  keys: () => Object.keys(routes),
  resolve: (id: string) => id,
  id: 'app',
});

let root: Root;
let mockAppState: ((state: AppStateStatus) => void)[];

const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
/** In small steps, because React shows a change only at the end of each. */
async function pass(ms: number) {
  for (let passed = 0; passed < ms; passed += 50) await wait(50);
}
async function until(happened: () => boolean) {
  for (let i = 0; i < 600 && !happened(); i++) await wait(50);
  expect(happened()).toBe(true);
}
// The line breaks of the bubble are read as spaces: see BubbleText.
const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node.replace(/\s/g, ' ') : node.children.map(text).join('');
const shown = () => text(root.container);
const find = (name: string) =>
  root.container.queryAll(
    (node) => node.props.accessibilityRole === 'button' && node.props.accessibilityLabel === name,
  );
async function press(name: string, times = 1) {
  const [button] = find(name);
  await act(async () => {
    for (let i = 0; i < times; i++) button.props.onClick();
  });
}
const app = (state: AppStateStatus) =>
  act(async () => mockAppState.forEach((change) => change(state)));

const SPEAKER = 'Poslušaj opet';
const AGAIN = 'Još jednom';
const LETTERS = ['O', 'M', 'A', 'T', 'I']; // the first one seen longest ago

async function openGame(section: 'letters' | 'numbers' = 'letters', done = LETTERS) {
  const progress = freshProgress();
  if (section === 'numbers') progress.numbers = done.map(Number);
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
  const page = section === 'letters' ? '/letter-games' : '/number-games';
  await act(async () => root.render(<ExpoRoot context={context} location={page} />));
  await wait(500);
  await press('Most za Timu');
  await wait(0);
}

/** Like the real card: the pen moves, then the line is handed over. */
async function draw(line: Point[]) {
  if (!mockCanvas.takesInk) return;
  await act(async () => mockDrawing(true, false));
  await act(async () => mockCanvas.onLine(line));
}
async function write() {
  const strokes = mockCanvas.glyph.strokes.slice(mockCanvas.lesson.stroke);
  for (const { path } of strokes) await draw(pathToPoints(path));
}
const miss = () =>
  draw([
    { x: 0, y: 100 },
    { x: 100, y: 100 },
  ]);
const canWrite = () => until(() => mockCanvas.takesInk);
/** Writes the letters that are left. Returns them. */
async function writeAll() {
  const written: string[] = [];
  for (let i = 0; i < 5; i++) {
    await until(() => find(SPEAKER).length > 0); // Timo has asked
    written.push(mockCanvas.glyph.id);
    await write();
    await until(() => mockCanvas.glyph.id !== written[i] || isCrossing());
  }
  return written;
}
const isCrossing = () => shown().includes(':idle');

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2030-02-01T10:00:00.000Z') });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await AsyncStorage.clear();
  mockMounted.mockClear();
  mockValues.clear();
  jest.spyOn(Math, 'random').mockReturnValue(0); // the glyphs are not mixed
  mockSaid = [];
  mockTakes = 1000;
  mockEnd = () => {};
  mockAppState = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    mockAppState.push(listener);
    return { remove: () => mockAppState.splice(mockAppState.indexOf(listener), 1) } as never;
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.mocked(Math.random).mockRestore();
  jest.useRealTimers();
});

test.each([
  [
    'letters' as const,
    LETTERS,
    'bridge-letter',
    ['o', 'm', 'a', 't', 'i'].map((s) => `sound-${s}`),
  ],
  [
    'numbers' as const,
    ['3', '5', '1', '2', '4'],
    'bridge-number',
    [3, 5, 1, 2, 4].map((n) => `number-${n}`),
  ],
])(
  '%s: five planks, sounding in the order of writing, then the high-five',
  async (section, ids, ask, sounds) => {
    await openGame(section, ids);
    const before = await loadProgress();
    expect(mockFriend.world.name).toBe(section === 'letters' ? 'Garaža' : 'Raketa'); // E is next
    expect(await writeAll()).toEqual(ids);
    const asked = mockSaid.filter((line) => [ask, ...sounds].includes(line)); // without the cheers
    expect(asked).toEqual(sounds.flatMap((sound) => [ask, sound]));
    expect(shown()).toContain(ids.map((id) => `[${id}]`).join(''));
    expect(mockFriend.armUp).toBe(false);

    mockSaid = [];
    for (const [i, id] of ids.entries()) {
      await until(() => shown().includes(`[*${id}]`)); // it is lit while it sounds
      expect(mockSaid).toEqual(sounds.slice(0, i + 1));
    }
    await until(() => shown().includes('sparks'));
    expect(mockFriend.armUp).toBe(true);
    expect(shown()).toContain(':cheer');
    expect(find(AGAIN)).toHaveLength(0); // not before "Bravo!" is said
    await until(() => find(AGAIN).length > 0);
    expect(mockSaid).toEqual([...sounds, 'bravo']);
    expect(shown()).not.toContain('Dalje');
    expect(await loadProgress()).toEqual({ ...before, games: [`bridge-${section}`] });

    await press('Natrag na igre', 2);
    await wait(500);
    expect(find('Natrag na igre')).toHaveLength(0);
  },
);

test('the letter is on the card until Timo has asked, and never in the bubble or on his chest', async () => {
  mockTakes = 1800;
  await openGame();
  expect(mockBig).toMatchObject({ glyph: { id: 'O' }, light: false });
  expect(shown()).toContain('Napiši slovo, dobit ćeš dasku!');
  expect(shown()).toContain('chest:?');
  expect(shown()).not.toMatch(/Ooo/);
  await pass(3300);
  expect(mockBig).toBeDefined();
  await pass(800);
  expect(mockBig).toBeUndefined();
  expect(mockCanvas.takesInk).toBe(true);
});

test('it is there for 2 seconds, also when the question is short', async () => {
  mockTakes = 300;
  await openGame();
  await pass(1800);
  expect(mockBig).toBeDefined();
  await pass(300);
  expect(mockBig).toBeUndefined();
});

test('the child may write while it is there: it goes at the first touch, and the line counts', async () => {
  mockTakes = 5000;
  await openGame();
  await canWrite();
  expect(mockBig).toBeDefined();
  await act(async () => mockDrawing(true, false));
  expect(mockBig).toBeUndefined();
  await write();
  expect(shown()).toContain('[O]');
});

test('the speaker says the sound again and shows the letter for 2 seconds, as often as wanted', async () => {
  await openGame();
  expect(find(SPEAKER)).toHaveLength(0); // Timo still asks
  await until(() => find(SPEAKER).length > 0 && !mockBig);
  for (let time = 0; time < 3; time++) {
    mockSaid = [];
    await press(SPEAKER);
    expect(mockSaid).toEqual(['sound-o']);
    expect(mockBig).toMatchObject({ light: false });
    expect(mockCanvas).toMatchObject({ takesInk: true, lesson: { misses: 0 } });
    await pass(1900);
    expect(mockBig).toBeDefined();
    await pass(200);
    expect(mockBig).toBeUndefined();
  }
});

test('lines that are written stay, and the letter is light behind them', async () => {
  await openGame('letters', ['T', 'O', 'M', 'A', 'I']);
  await until(() => find(SPEAKER).length > 0);
  await draw(pathToPoints(mockCanvas.glyph.strokes[0].path));
  await pass(1500);
  expect(mockBig).toBeUndefined();
  await press(SPEAKER);
  expect(mockBig).toMatchObject({ light: true });
  expect(mockCanvas.lines).toHaveLength(1);
  expect(mockCanvas.lesson).toMatchObject({ stroke: 1, misses: 0 });
});

test('a tap on the speaker while Timo speaks does nothing', async () => {
  await openGame();
  await until(() => find(SPEAKER).length > 0);
  await press(SPEAKER);
  await wait(100);
  mockSaid = [];
  await press(SPEAKER);
  expect(mockSaid).toEqual([]);
});

test('the help is that of writing alone, and a line drawn together gives the plank too', async () => {
  await openGame('letters', ['I', 'O', 'M', 'A', 'T']); // I has one line
  const before = await loadProgress();
  await canWrite();
  await miss();
  expect(mockSaid.at(-1)).toBe('help-shape');
  await miss();
  expect(mockSaid.at(-1)).toBe('help-start');
  await miss();
  expect(mockCanvas).toMatchObject({ showStroke: true, takesInk: false });
  await act(async () => mockCanvas.onShown());
  await canWrite();
  await miss();
  expect(mockSaid.at(-1)).toBe('help-together');
  expect(shown()).not.toContain('[I]');
  await act(async () => mockCanvas.onShown());
  await until(() => shown().includes('[I]'));
  await until(() => mockCanvas.glyph.id === 'O');
  expect(await loadProgress()).toEqual(before); // misses change nothing
});

test('without a voice the game still goes to its end', async () => {
  mockTakes = 0;
  await openGame();
  await writeAll();
  await until(() => find(AGAIN).length > 0);
});

test('"Još jednom" starts a new game on the same card, also after a double tap', async () => {
  await openGame();
  await writeAll();
  await until(() => find(AGAIN).length > 0);
  mockSaid = [];
  await press(AGAIN, 2);
  await pass(500);
  expect(shown()).not.toContain('[');
  expect(shown()).toContain(':think');
  expect(mockFriend.armUp).toBe(false);
  expect(mockSaid).toEqual(['bridge-letter']); // and no old "Bravo!"
  expect(await writeAll()).toEqual(LETTERS);
  await until(() => find(AGAIN).length > 0);
  expect(mockMounted).toHaveBeenCalledTimes(1);
});

test('after the background Timo goes on from his plank, and "Bravo!" does not come back', async () => {
  await openGame();
  await writeAll();
  await until(() => shown().includes('[*A]'));
  mockSaid = [];
  await app('background');
  await pass(5000);
  expect(mockSaid).toEqual([]);
  await app('active');
  await until(() => find(AGAIN).length > 0);
  expect(mockSaid).toEqual(['sound-a', 'sound-t', 'sound-i', 'bravo']);

  mockSaid = [];
  await app('background');
  await app('active');
  await pass(3000);
  expect(mockSaid).toEqual([]);
  expect(find(AGAIN)).toHaveLength(1);
});

test('"Još jednom" goes on in the list, and a new visit starts from the front', async () => {
  await openGame('letters', ['O', 'M', 'A', 'T', 'I', 'E', 'U']);
  expect(await writeAll()).toEqual(['O', 'M', 'A', 'T', 'I']);
  await until(() => find(AGAIN).length > 0);
  await press(AGAIN);
  await pass(500);
  expect(await writeAll()).toEqual(['E', 'U', 'O', 'M', 'A']);
  await press('Natrag na igre');
  await wait(500);
  await press('Most za Timu');
  await wait(0);
  expect(await writeAll()).toEqual(['O', 'M', 'A', 'T', 'I']);
});

test('after "Još jednom" Timo stands still at the start', async () => {
  const hopping = () => [...mockValues].filter(({ set }) => set.mock.lastCall?.[0] === 'hop');
  await openGame();
  mockValues.clear(); // without those of the page
  await writeAll();
  await until(() => find(AGAIN).length > 0);
  expect(hopping()).toHaveLength(1);
  await press(AGAIN);
  await pass(500);
  expect(hopping()).toHaveLength(0);
});

test('after the background a letter that was already hidden stays hidden', async () => {
  await openGame();
  await until(() => find(SPEAKER).length > 0 && !mockBig);
  await app('background');
  expect(mockBig).toBeUndefined();
  await app('active');
  await pass(500);
  expect(mockBig).toBeUndefined();
});

test('leaving on the bridge stops everything', async () => {
  await openGame();
  await writeAll();
  await until(() => shown().includes('[*M]'));
  await press('Natrag na igre');
  await wait(500);
  mockSaid = [];
  await pass(5000);
  expect(mockSaid).toEqual([]);
});
