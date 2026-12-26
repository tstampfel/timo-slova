import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, type ComponentProps } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import LetterGamesRoute from '../app/letter-games';
import MagicDoorRoute from '../app/magic-door';
import type { LessonCanvas } from '../src/canvas/LessonCanvas';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';
import { pathToPoints } from '../src/strokes/path';
import type { Point, Progress } from '../src/types';
import type { LetterCard } from '../src/word/LetterCard';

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
jest.mock('../src/bridge/BridgePicture', () => ({ BridgePicture: () => null }));
const mockInk: Record<string, Point[][] | undefined> = {}; // on the door
jest.mock('../src/word/LetterCard', () => ({
  LetterCard: ({ glyph, ink, look }: ComponentProps<typeof LetterCard>) => {
    mockInk[glyph.id] = ink;
    return look === 'yellow' ? `[*${glyph.id}]` : `[${glyph.id}]`;
  },
}));
jest.mock('../src/word/WordScene', () => ({
  WordScene: ({ word, still }: { word: string; still?: boolean }) => (still ? null : `out:${word}`),
}));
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
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: ({ children }: { children?: React.ReactNode }) => children },
  useAnimatedStyle: jest.fn(),
  useReducedMotion: () => false,
  Easing: { in: jest.fn(), out: jest.fn(), inOut: jest.fn(), quad: jest.fn() },
  useSharedValue: () =>
    jest.requireActual('react').useRef({ get: jest.fn(), set: jest.fn() }).current,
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
  './magic-door.tsx': { default: MagicDoorRoute },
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
const CARD = 'Čarobna vrata';
const VOWELS = ['I', 'A', 'O', 'E', 'U']; // these can be said without a recording
const ASK = 'Tajna šifra! Napiši što čuješ!';

async function openPage(done: string[], more: Partial<Progress> = {}) {
  const progress = { ...freshProgress(), ...more };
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
  await act(async () => root.render(<ExpoRoot context={context} location="/letter-games" />));
  await wait(500);
}
async function openGame(more: Partial<Progress> = { words: ['TATA', 'MAMA'] }) {
  await openPage([...VOWELS, 'T'], more);
  await press(CARD);
  await wait(0);
}

/** Like the real card, which drops a line while it takes no ink. */
async function draw(line: Point[]) {
  if (!mockCanvas.takesInk) return;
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
/** Writes the whole code. Returns its letters. */
async function writeCode() {
  const code: string[] = [];
  for (let i = 0; i < 3; i++) {
    await canWrite();
    code.push(mockCanvas.glyph.id);
    await write();
    await until(() => mockCanvas.glyph.id !== code[i] || shown().includes('[*'));
  }
  return code;
}
const cameOut = () => shown().match(/out:(\p{L}+?)(?=sparks|out|$)/u)?.[1];
const toTheEnd = () => until(() => find(AGAIN).length > 0);

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2030-02-01T10:00:00.000Z') });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await AsyncStorage.clear();
  mockMounted.mockClear();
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
  jest.useRealTimers();
});

test('its card comes with 6 finished letters', async () => {
  await openPage(VOWELS);
  expect(find(CARD)).toHaveLength(0);
  await act(async () => root.unmount());
  await openPage([...VOWELS, 'T']);
  expect(find(CARD)).toHaveLength(1);
});

test('three letters by their sounds, then the door opens and something comes out', async () => {
  await openGame();
  const before = await loadProgress();
  const code: string[] = [];
  for (let i = 0; i < 3; i++) {
    await until(() => find(SPEAKER).length > 0);
    const { id, sound } = mockCanvas.glyph;
    expect(mockSaid.slice(-2)).toEqual(['door-code', sound]);
    // Nothing gives the letter away.
    expect(shown()).toContain(ASK);
    expect(shown()).toContain('chest:?');
    expect(shown()).not.toContain(`[${id}]`);
    expect(shown()).not.toMatch(/([AEIOU])\1\1/i);
    expect(mockCanvas).toMatchObject({ showStroke: false, lines: [], lesson: { misses: 0 } });
    await write();
    code.push(id);
    expect(shown()).toContain(code.map((one) => `[${one}]`).join(''));
    if (i < 2) await until(() => mockCanvas.glyph.id !== id);
  }
  expect(new Set(code).size).toBe(3);
  expect(await loadProgress()).toEqual({ ...before, games: ['magic-door'] });
  expect(cameOut()).toBeUndefined();

  await until(() => shown().includes('[*'));
  expect(shown()).toContain(code.map((one) => `[*${one}]`).join(''));
  expect(cameOut()).toBeUndefined(); // first it opens
  mockSaid = [];
  await until(() => cameOut() !== undefined);
  const word = cameOut()!;
  expect(['TATA', 'MAMA']).toContain(word);
  expect(shown()).toContain(`${word[0]}${word.slice(1).toLowerCase()}! Bravo!`);
  expect(find(AGAIN)).toHaveLength(0);
  await toTheEnd();
  expect(mockSaid).toEqual([`magic-${word.toLowerCase()}`, 'bravo']);
  expect(shown()).not.toContain('Dalje');

  await press('Natrag na igre', 2);
  await wait(500);
  expect(find('Natrag na igre')).toHaveLength(0);
});

test('the door has the ink of the child', async () => {
  await openGame();
  await canWrite();
  const { id, strokes } = mockCanvas.glyph;
  const lines = strokes.map(({ path }) =>
    pathToPoints(path).map(({ x, y }) => ({ x: x * 0.8 + 20, y: y * 0.8 + 5 })),
  );
  for (const line of lines) await draw(line);
  await until(() => mockCanvas.glyph.id !== id);
  expect(mockInk[id]).toEqual(lines);
  expect(shown()).toContain(`[${id}]`);
});

test('the door opens after misses too, and these change nothing in the progress', async () => {
  await openGame();
  const before = await loadProgress();
  for (let i = 0; i < 3; i++) {
    await canWrite();
    const { id, strokes } = mockCanvas.glyph;
    for (let stroke = 0; stroke < strokes.length; stroke++) {
      for (const help of ['help-shape', 'help-start']) {
        await canWrite();
        await miss();
        expect(mockSaid.at(-1)).toBe(help);
      }
      await miss();
      expect(mockCanvas).toMatchObject({ showStroke: true, takesInk: false });
      await act(async () => mockCanvas.onShown());
      await canWrite();
      await miss();
      expect(mockSaid.at(-1)).toBe('help-together');
      expect(shown()).not.toContain(`[${id}]`);
      await act(async () => mockCanvas.onShown());
      await until(() => mockCanvas.takesInk || shown().includes(`[${id}]`));
    }
    await until(() => mockCanvas.glyph.id !== id || shown().includes('[*'));
  }
  await toTheEnd();
  expect(await loadProgress()).toEqual({ ...before, games: ['magic-door'] });
});

test('never the same twice in a row, also when the game is opened again', async () => {
  await openGame();
  const seen: (string | undefined)[] = [];
  for (let game = 0; game < 4; game++) {
    await writeCode();
    await toTheEnd();
    seen.push(cameOut());
    if (game === 1) {
      await press('Natrag na igre');
      await wait(500);
      await press(CARD);
      await wait(0);
    } else {
      await press(AGAIN, 2);
      await pass(500);
      expect(shown()).not.toContain('[');
      expect(cameOut()).toBeUndefined();
    }
  }
  const [one, other] = seen;
  expect(one).not.toBe(other);
  expect(seen).toEqual([one, other, one, other]);
});

test('"Još jednom" keeps the card, and nothing old is said', async () => {
  await openGame();
  await writeCode();
  await toTheEnd();
  mockSaid = [];
  await press(AGAIN, 2);
  await pass(500);
  expect(mockSaid).toEqual(['door-code']);
  expect(mockCanvas.takesInk).toBe(false); // the sound was not heard yet
  await writeCode();
  await toTheEnd();
  expect(mockMounted).toHaveBeenCalledTimes(1);
});

test('without a line he says the sound once more after 8 seconds, only once', async () => {
  await openGame();
  await until(() => find(SPEAKER).length > 0);
  const { sound } = mockCanvas.glyph;
  mockSaid = [];
  await pass(7500);
  expect(mockSaid).toEqual([]);
  await pass(1000);
  expect(mockSaid).toEqual([sound]);
  expect(shown()).toContain(ASK);
  expect(mockCanvas.takesInk).toBe(true);
  await pass(20_000);
  expect(mockSaid).toEqual([sound]);
  await press(SPEAKER, 2); // the second tap comes while he speaks
  expect(mockSaid).toEqual([sound, sound]);
});

test('he does not remind in the middle of a line, only 8 seconds after it', async () => {
  await openGame();
  await until(() => find(SPEAKER).length > 0);
  const { sound } = mockCanvas.glyph;
  const drawing = jest.mocked(mockCanvas.drawing.get);
  mockSaid = [];
  await pass(7000);
  drawing.mockReturnValue(true);
  await pass(3000);
  expect(mockSaid).toEqual([]);
  drawing.mockReturnValue(false); // the line was cancelled, so nothing is written
  await pass(7500);
  expect(mockSaid).toEqual([]);
  await pass(1000);
  expect(mockSaid).toEqual([sound]);
});

test('after a line he does not remind', async () => {
  await openGame();
  await canWrite();
  await miss();
  mockSaid = [];
  await pass(20_000);
  expect(mockSaid).toEqual([]);
});

test('without a voice the game still goes to its end', async () => {
  mockTakes = 0;
  await openGame();
  await writeCode();
  await toTheEnd();
});

test('a robot friend comes out with its name', async () => {
  await openGame({ robotsAwake: ['Raketa', 'Garaža'] });
  await writeCode();
  await until(() => cameOut() !== undefined);
  expect(shown()).toMatch(/Mimi! Bravo!|Lulu! Bravo!/);
  expect(['MIMI', 'LULU']).toContain(cameOut());
});

test('after the background the open door stays, and what is over is not said again', async () => {
  await openGame();
  await writeCode();
  await app('background');
  mockSaid = [];
  await pass(5000);
  expect(cameOut()).toBeUndefined();
  await app('active');
  await toTheEnd();
  expect(mockSaid).toEqual([`magic-${cameOut()!.toLowerCase()}`, 'bravo']);
  mockSaid = [];
  await app('background');
  await pass(1000);
  await app('active');
  await pass(3000);
  expect(mockSaid).toEqual([]);
  expect(find(AGAIN)).toHaveLength(1);
});

test('leaving halfway saves nothing', async () => {
  await openGame();
  const before = await loadProgress();
  await canWrite();
  await write();
  await press('Natrag na igre');
  await wait(500);
  expect(find(CARD)).toHaveLength(1);
  expect(await loadProgress()).toEqual(before);
});
