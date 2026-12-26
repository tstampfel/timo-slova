import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, createElement as mockElement, type ReactNode, useState as mockUseState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import JigsawRoute from '../app/jigsaw';
import { voiceLines } from '../content/voice-lines';
import { type Cut, cutPicture } from '../src/engine/jigsaw';
import { BOARD, LOOSE, PICKED, toScreen } from '../src/jigsaw/layout';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';
import type { Point, Progress } from '../src/types';

// The real game, router and storage, with worklets run in place. Only the drawings, the voice and
// the native side of the gesture are replaced. An animation is at its end at once.
jest.mock('../src/timo/Timo', () => ({
  Timo: ({ mood, letter }: { mood: string; letter: string }) => `timo:${mood}:${letter}`,
}));
const mockIsSame =
  (one: { middle: Point }) =>
  ({ middle }: { middle: Point }) =>
    middle.x === one.middle.x && middle.y === one.middle.y;
let mockGlowing: number | undefined;
let mockPieces: unknown[];
let mockLetter: string;
jest.mock('../src/jigsaw/JigsawDrawings', () => ({
  StillPicture: ({ letter }: { letter: { id: string } }) => {
    mockLetter = letter.id;
    return null;
  },
  PieceDrawing: ({ piece, picture }: { piece: { middle: Point }; picture?: string }) =>
    mockElement('piece', {
      place: (mockPieces as { middle: Point }[]).findIndex(mockIsSame(piece)),
      picture,
    }),
  PlacesDrawing: ({ pieces, glowing }: { pieces: unknown[]; glowing?: number }) => {
    mockPieces = pieces;
    mockGlowing = glowing;
    return null;
  },
  LivingDrawing: () => 'alive',
}));

// Skia records the picture of a puzzle in its own time, or not at all.
let mockRecorded: { resolve: (picture: string) => void; reject: () => void }[];

// A voice with a clock, as in build-word.test.tsx: each line takes LINE_MS.
const LINE_MS = 800;
let mockLog: string[];
let mockVoice: 'speaks' | 'missing';
let mockNow: { end: () => void } | undefined;
jest.mock('../src/voice', () => {
  let current = 0;
  const stop = () => {
    current++;
    mockNow?.end();
    mockNow = undefined;
  };
  const sayAll = async (ids: string[]) => {
    for (const id of ids) {
      stop();
      mockLog.push(id);
      const line = current;
      if (mockVoice === 'speaks') {
        await new Promise<void>((end) => {
          const now = { end };
          mockNow = now;
          setTimeout(() => {
            if (mockNow === now) mockNow = undefined;
            end();
          }, LINE_MS);
        });
      }
      if (line !== current) return;
    }
  };
  return { sayAll, stop, isSpeaking: async () => !!mockNow };
});
jest.mock('@shopify/react-native-skia', () => {
  const Inside = ({ children }: { children?: ReactNode }) => children;
  // The groups are kept, so the test can read where they are.
  const Group = (props: object) => mockElement('group', props);
  const drawAsPicture = () =>
    new Promise((resolve, reject) => mockRecorded.push({ resolve, reject }));
  return { Canvas: Inside, Group, Path: () => null, drawAsPicture };
});
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (run: (...args: unknown[]) => void, ...args: unknown[]) => run(...args),
  scheduleOnUI: (run: () => void) => run(),
}));
let mockStill: boolean;
const mockTiming = jest.fn();
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  const shared = (value: unknown) => ({ get: () => value, set: (next: unknown) => (value = next) });
  return {
    __esModule: true,
    default: { View },
    Easing: { inOut: jest.fn(), out: jest.fn(), quad: jest.fn() },
    makeMutable: shared,
    // Read by the test, so also what changed without a render.
    useAnimatedStyle: (read: () => object) => ({ read }),
    useDerivedValue: (read: () => unknown) => ({ get: read }),
    useFrameCallback: () => mockUseState(() => ({ setActive: jest.fn() }))[0],
    useReducedMotion: () => mockStill,
    useSharedValue: (initial: unknown) => mockUseState(() => shared(initial))[0],
    withDelay: (_: number, end: unknown) => end,
    withSequence: (...ends: unknown[]) => ends.at(-1),
    withTiming: (end: unknown) => {
      mockTiming(end);
      return end;
    },
  };
});
type Callbacks = Record<string, (event: object) => void>;
let mockCallbacks: Callbacks;
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: ReactNode }) => children,
  GestureStateManager: { fail: jest.fn() },
  useManualGesture: (config: Callbacks) => (mockCallbacks = config),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// The progress of a run is kept in memory, so every test starts the app again.
let mockRun: typeof CurrentProgress;
jest.mock('../src/storage/currentProgress', () => ({
  currentProgress: () => mockRun.currentProgress(),
  finishJigsaw: (last: boolean) => mockRun.finishJigsaw(last),
}));

const routes: Record<string, { default: () => ReactNode }> = {
  './_layout.tsx': { default: () => <Stack screenOptions={{ headerShown: false }} /> },
  './letter-games.tsx': { default: () => 'the page' },
  './jigsaw.tsx': { default: JigsawRoute },
};
const context = Object.assign((id: string) => routes[id], {
  keys: () => Object.keys(routes),
  resolve: (id: string) => id,
  id: 'app',
});

let root: Root;
let appState: ((state: AppStateStatus) => void)[];
const app = (state: AppStateStatus) => act(async () => appState.forEach((change) => change(state)));

/** Opens the game with these letters, seen in this order. The question is over, unless not `ready`. */
async function openGame(ids: string[], saved: Partial<Progress> = {}, ready = true) {
  const progress = { ...freshProgress(), ...saved };
  ids.forEach((id, day) => {
    const lastSeen = new Date(Date.UTC(2030, 0, day + 1)).toISOString();
    progress.glyphs[id] = { done: true, missesPerStroke: [0], lastSeen };
  });
  await saveProgress(progress);
  jest.isolateModules(() => {
    jest.doMock('@react-native-async-storage/async-storage', () => AsyncStorage);
    mockRun = jest.requireActual('../src/storage/currentProgress');
  });
  root = createRoot();
  await act(async () => root.render(<ExpoRoot context={context} location="/jigsaw" />));
  if (ready) await wait(1500);
}

// The line breaks of the bubble are read as spaces: see BubbleText.
const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node.replace(/\s/g, ' ') : node.children.map(text).join('');
const shown = () => text(root.container);
/** In small steps, because React shows a change only at the end of each. */
async function wait(ms: number) {
  for (let passed = 0; passed < ms; passed += 50) {
    await act(async () => jest.advanceTimersByTimeAsync(50));
  }
}
const button = (name: string): TestInstance | undefined =>
  root.container.queryAll(
    (node) =>
      node.props.accessibilityRole === 'button' &&
      (node.props.accessibilityLabel ?? text(node)) === name,
  )[0];
const press = (...nodes: (TestInstance | undefined)[]) =>
  act(async () => nodes.forEach((node) => node!.props.onClick()));

const count = () => mockPieces.length;
const cut = (): Cut => ({ rows: count() === 9 ? 3 : 2, cols: count() === 4 ? 2 : 3 });
const placeOf = (piece: number) => toScreen(cutPicture(cut())[piece].middle);

type Moved = Record<string, number>[];
type Shared<T> = { get: () => T };
/** The pieces as they are drawn: the last one is above the others. */
function drawn() {
  return root.container
    .queryAll((node) => node.type === 'piece')
    .map((node) => {
      const group = node.parent!.props as { transform: Shared<Moved>; zIndex: Shared<number> };
      const [x, y, tilt, scale] = group.transform.get().map((one) => Object.values(one)[0]);
      const { place, picture } = node.props;
      return { piece: Number(place), picture, zIndex: group.zIndex.get(), x, y, tilt, scale };
    })
    .sort((a, b) => a.zIndex - b.zIndex);
}
/** Where the middle of a piece is now, and how large it is. */
function pieceAt(piece: number) {
  const found = drawn().filter((one) => one.piece === piece);
  expect(found).toHaveLength(1); // drawn once
  return found[0];
}
const near = ({ x, y }: Point) =>
  expect.objectContaining({ x: expect.closeTo(x, 3), y: expect.closeTo(y, 3) });

// Touches as gesture-handler sends them on Android: see src/canvas/WritingCanvas.test.tsx.
let touches: Map<number, Point>;
const send = (name: string, id: number, at: Point) =>
  act(async () =>
    mockCallbacks[name]({ changedTouches: [{ id, ...at }], numberOfTouches: touches.size }),
  );
async function down(at: Point, id = 0) {
  touches.set(id, at);
  await send('onTouchesDown', id, at);
}
async function move(at: Point, id = 0) {
  touches.set(id, at);
  await send('onTouchesMove', id, at);
}
async function up(id = 0) {
  const at = touches.get(id)!;
  touches.delete(id);
  await send('onTouchesUp', id, at);
}
async function androidCancels() {
  touches.clear();
  await send('onTouchesCancel', 0, { x: 0, y: 0 });
}
async function drag(piece: number, to: Point) {
  await down(pieceAt(piece));
  await move(to);
  await up();
}
async function tap(at: Point) {
  await down(at);
  await up();
}
async function solve() {
  for (let piece = 0; piece < count(); piece++) await drag(piece, placeOf(piece));
}

const QUESTION = voiceLines.jigsaw.text;
const AGAIN = 'Još jednom';
const NEXT = 'Dalje';
const LISTEN = 'Poslušaj opet';

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2030-02-01T10:00:00.000Z') });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await AsyncStorage.clear();
  jest.clearAllMocks();
  appState = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    appState.push(listener);
    return { remove: () => appState.splice(appState.indexOf(listener), 1) } as never;
  });
  touches = new Map();
  mockStill = false;
  mockVoice = 'speaks';
  mockNow = undefined;
  mockLog = [];
  mockRecorded = [];
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

test('two puzzles, each comes to life with its word, and only the game and the counter are saved', async () => {
  await openGame(['I', 'T', 'A']);
  const before = await loadProgress();
  expect(shown()).toContain(QUESTION);
  expect(shown()).toContain('timo:think:?');
  expect(mockLetter).toBe('I');
  await solve();
  expect(shown()).toContain('alive');
  expect(shown()).toContain('timo:cheer:I');
  expect(shown()).toContain('I kao IGLU!');
  expect(mockLog).toEqual(['jigsaw', 'word-iglu']);
  expect(await loadProgress()).toEqual({ ...before, jigsawsDone: 1 });
  expect(button(NEXT)).toBeUndefined(); // not before he has said it
  await wait(1200);
  expect(button(AGAIN)).toBeUndefined();

  await press(button(NEXT));
  expect(shown()).not.toContain('alive');
  await wait(1200);
  expect(mockLetter).toBe('T');
  await solve();
  await wait(1200);
  expect(mockLog).toEqual(['jigsaw', 'word-iglu', 'jigsaw', 'word-torta']);
  expect(button(NEXT)).toBeUndefined();
  expect(await loadProgress()).toEqual({ ...before, jigsawsDone: 2, games: ['jigsaw'] });

  await press(button(AGAIN));
  await wait(1200);
  expect(mockLetter).toBe('A');
  expect(shown()).toContain(QUESTION);
});

test('the pieces get smaller after 6 and after 12 puzzles, also within a game', async () => {
  await openGame(['I', 'T', 'A'], { jigsawsDone: 11 });
  expect(count()).toBe(6);
  await solve();
  await wait(1200);
  await press(button(NEXT));
  await wait(1200);
  expect(count()).toBe(9);
  await solve();
  expect(shown()).toContain('alive');
  expect((await loadProgress()).jigsawsDone).toBe(13);
});

test('a touched piece stands straight, a dragged one is as large as its place and snaps in', async () => {
  await openGame(['I', 'T', 'A']);
  const home = pieceAt(0);
  expect(home.scale).toBeCloseTo(LOOSE);
  await down(home);
  expect(pieceAt(0)).toMatchObject({ tilt: 0, scale: expect.closeTo(PICKED) });
  await move({ x: home.x - 200, y: home.y + 60 });
  expect(pieceAt(0)).toEqual(near({ x: home.x - 200, y: home.y + 60 }));
  expect(pieceAt(0).scale).toBeCloseTo(BOARD.scale);
  await move({ x: placeOf(0).x + 40, y: placeOf(0).y - 30 });
  await up();
  expect(pieceAt(0)).toEqual(near(placeOf(0)));
});

test('a tap on a piece and one on its place puts it there', async () => {
  await openGame(['I', 'T', 'A']);
  for (let piece = 0; piece < 4; piece++) {
    await tap(pieceAt(piece));
    expect(pieceAt(piece).scale).toBeCloseTo(PICKED);
    await tap(placeOf(piece));
    expect(pieceAt(piece)).toEqual(near(placeOf(piece)));
  }
  expect(shown()).toContain('alive');
});

test.each([
  ['dragged', (piece: number, to: number) => drag(piece, placeOf(to))],
  [
    'tapped',
    async (piece: number, to: number) => {
      await tap(pieceAt(piece));
      await tap(placeOf(to));
    },
  ],
])(
  '%s to a wrong place it goes back, and after the 2nd miss the right one glows',
  async (_, put) => {
    await openGame(['I', 'T', 'A']);
    const home = pieceAt(1);
    await put(1, 2);
    expect(pieceAt(1)).toEqual(near(home));
    expect(shown()).toContain(voiceLines['help-shape'].text);
    expect(mockGlowing).toBeUndefined();
    await put(1, 3);
    expect(mockLog).toEqual(['jigsaw', 'help-shape', 'help-shape']);
    expect(mockGlowing).toBe(1);
    await put(1, 1);
    expect(mockGlowing).toBeUndefined();
    expect(await loadProgress()).not.toHaveProperty('jigsawsDone');
  },
);

test('a touched piece is above all others, and no view on the screen changes for it', async () => {
  await openGame(['I', 'T', 'A'], { jigsawsDone: 12 });
  const views = () => root.container.queryAll((node) => node.type !== 'group');
  const before = views();
  const order = () => drawn().map(({ piece }) => piece);
  for (const piece of [0, 4, 8, 2]) {
    await down(pieceAt(piece));
    expect(order().at(-1)).toBe(piece);
    expect(order().toSorted()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    await move({ x: 700, y: 60 });
    expect(order().at(-1)).toBe(piece);
    await up();
    expect(order().at(-1)).toBe(piece); // also while it glides back
  }
  const after = views();
  expect(after).toHaveLength(before.length);
  after.forEach((node, i) => expect(node).toBe(before[i]));
});

describe('the recorded picture', () => {
  const pictures = () => [...new Set(drawn().map(({ picture }) => picture))];

  test('is recorded once for a puzzle, and until then every piece draws itself', async () => {
    await openGame(['I', 'T', 'A'], { jigsawsDone: 12 });
    expect(drawn()).toHaveLength(9); // each once
    expect(pictures()).toEqual([undefined]);
    await down(pieceAt(0));
    await move({ x: 700, y: 400 });
    await act(async () => mockRecorded[0].resolve('of I')); // in the middle of a move
    expect(pictures()).toEqual(['of I']);
    expect(pieceAt(0)).toEqual(near({ x: 700, y: 400 }));
    await up();
    await app('background');
    await app('active');
    await wait(1200);
    expect(pictures()).toEqual(['of I']);
    expect(mockRecorded).toHaveLength(1);
  });

  test('of the puzzle before is never on the next one, also after "Još jednom"', async () => {
    await openGame(['I', 'T', 'A']);
    await solve(); // before it was recorded
    await wait(1200);
    await press(button(NEXT));
    await act(async () => mockRecorded[0].resolve('of I'));
    expect(pictures()).toEqual([undefined]);
    await act(async () => mockRecorded[1].resolve('of T'));
    expect(pictures()).toEqual(['of T']);
    await wait(1200);
    await solve();
    await wait(1200);
    await press(button(AGAIN));
    expect(drawn()).toHaveLength(4);
    expect(pictures()).toEqual([undefined]);
    await act(async () => mockRecorded[2].resolve('of A'));
    expect(pictures()).toEqual(['of A']);
  });

  test('is not needed', async () => {
    await openGame(['I', 'T', 'A']);
    await act(async () => mockRecorded[0].reject());
    expect(pictures()).toEqual([undefined]);
    await solve();
    expect(shown()).toContain('alive');
  });
});

test('a right piece ends the "Skoro!" of the miss before, without another word', async () => {
  await openGame(['I', 'T', 'A']);
  await drag(1, placeOf(2));
  await wait(1200);
  expect(shown()).toContain(voiceLines['help-shape'].text);
  expect(shown()).toContain('timo:encourage');
  await drag(0, placeOf(0));
  expect(shown()).not.toContain(voiceLines['help-shape'].text);
  expect(shown()).toContain(QUESTION);
  expect(shown()).toContain('timo:think');
  await wait(2000);
  expect(mockLog).toEqual(['jigsaw', 'help-shape']);
  await wait(8000); // he still asks once more
  expect(mockLog).toEqual(['jigsaw', 'help-shape', 'jigsaw']);
});

test('when Android cancels the touch the piece glides back, and Timo says nothing', async () => {
  await openGame(['I', 'T', 'A']);
  const home = pieceAt(2);
  await down(home);
  await move(placeOf(2)); // even there
  await androidCancels();
  expect(pieceAt(2)).toEqual(near(home));
  expect(pieceAt(2).scale).toBeCloseTo(LOOSE);
  expect(mockLog).toEqual(['jigsaw']);
  await drag(2, placeOf(2));
  expect(pieceAt(2)).toEqual(near(placeOf(2)));
});

test('at the edge of the screen a piece stays in sight, and glides back', async () => {
  await openGame(['I', 'T', 'A']);
  const home = pieceAt(3);
  await down(home);
  await move({ x: 1279, y: 1500 });
  expect(pieceAt(3).x).toBeLessThan(1280);
  expect(pieceAt(3).y).toBeLessThan(800);
  await up();
  expect(pieceAt(3)).toEqual(near(home));
  expect(mockLog).toEqual(['jigsaw']);
});

test('a second finger takes no second piece, and lifting it lets nothing go', async () => {
  await openGame(['I', 'T', 'A']);
  const home = pieceAt(1);
  await down(pieceAt(0), 0);
  await move({ x: 700, y: 700 }, 0);
  await down(home, 1);
  await move(placeOf(1), 1);
  expect(pieceAt(1)).toEqual(near(home));
  await up(1);
  await move(placeOf(0), 0);
  await up(0);
  expect(pieceAt(0)).toEqual(near(placeOf(0)));
});

test.each([200, 2000, 5000])('a finger alone is a tap on a place, after %i ms too', async (ms) => {
  await openGame(['I', 'T', 'A']);
  const press = async (to: number) => {
    await tap(pieceAt(1));
    await down(placeOf(to));
    await wait(ms);
    await up();
  };
  await press(2);
  expect(mockLog).toEqual(['jigsaw', 'help-shape']);
  await press(1);
  expect(pieceAt(1)).toEqual(near(placeOf(1)));
});

describe.each([800, 2000, 5000])('two fingers that land together and lift after %i ms', (ms) => {
  test.each([
    ['right', 0, 1],
    ['wrong', 1, 0],
  ])('the one on the %s place first: the piece goes in, and it is no miss', async (_, ...order) => {
    await openGame(['I', 'T', 'A']);
    await tap(pieceAt(1));
    await down(placeOf(1), 0);
    await wait(100);
    await down(placeOf(2), 1);
    await wait(ms - 100);
    for (const finger of order) await up(finger);
    expect(pieceAt(1)).toEqual(near(placeOf(1)));
    expect(mockLog).not.toContain('help-shape');
  });
});

test('beside a resting hand a long press is still a tap', async () => {
  await openGame(['I', 'T', 'A']);
  await tap(pieceAt(1));
  await down(placeOf(2), 0);
  await wait(1000);
  await down(placeOf(1), 1);
  await wait(3000);
  await up(1);
  expect(pieceAt(1)).toEqual(near(placeOf(1)));
  await up(0);
  expect(mockLog).not.toContain('help-shape');
});

test('a hand that rests on the right place does not take the answer of a tap on a wrong one', async () => {
  await openGame(['I', 'T', 'A']);
  await tap(pieceAt(1));
  await down(placeOf(1), 0);
  await wait(1000);
  await down(placeOf(2), 1);
  await up(1);
  expect(shown()).toContain(voiceLines['help-shape'].text);
  await tap(pieceAt(1));
  await up(0);
  expect(pieceAt(1).scale).toBeCloseTo(PICKED); // the hand was no tap
});

test('a finger whose end never came does not block the pieces', async () => {
  await openGame(['I', 'T', 'A']);
  const home = pieceAt(0);
  await down(home, 0);
  await move({ x: 700, y: 700 }, 0);
  touches.clear();
  await down(pieceAt(1), 1);
  expect(pieceAt(0)).toEqual(near(home));
  await move(placeOf(1), 1);
  await up(1);
  expect(pieceAt(1)).toEqual(near(placeOf(1)));
});

test('a touch in the first half second takes nothing, also not when it stays', async () => {
  await openGame(['I', 'T', 'A'], {}, false);
  const home = pieceAt(0);
  await down(home);
  await wait(600);
  await move(placeOf(0));
  await up();
  expect(pieceAt(0)).toEqual(near(home));
  await drag(0, placeOf(0)); // Timo is still speaking
  expect(pieceAt(0)).toEqual(near(placeOf(0)));
  expect(mockLog).toEqual(['jigsaw']);
});

test('without a touch Timo asks once more after 8 seconds, and only once', async () => {
  await openGame(['I', 'T', 'A']);
  await wait(5000);
  await drag(0, placeOf(0)); // the wait starts again
  await wait(5000);
  expect(mockLog).toEqual(['jigsaw']);
  await wait(4000);
  expect(mockLog).toEqual(['jigsaw', 'jigsaw']);
  await wait(30_000);
  expect(mockLog).toHaveLength(2);
});

test('he does not ask while the child holds a piece', async () => {
  await openGame(['I', 'T', 'A']);
  await down(pieceAt(0));
  await wait(12_000);
  expect(mockLog).toEqual(['jigsaw']);
});

test('the speaker says the question again, later the word, but not while Timo speaks', async () => {
  await openGame(['I', 'T', 'A']);
  await press(button(LISTEN), button(LISTEN));
  await press(button(LISTEN));
  expect(mockLog).toEqual(['jigsaw', 'jigsaw']);
  await solve();
  await wait(1200);
  await press(button(LISTEN));
  expect(mockLog.slice(2)).toEqual(['word-iglu', 'word-iglu']);
  expect(button(NEXT)).toBeDefined(); // it stays
});

test('a double tap on "Dalje" and on "Još jednom" goes on once', async () => {
  await openGame(['I', 'T', 'A', 'M', 'O']);
  await solve();
  await wait(1200);
  await press(button(NEXT), button(NEXT));
  expect(mockLetter).toBe('T');
  await wait(1200);
  await solve();
  await wait(1200);
  await press(button(AGAIN), button(AGAIN));
  expect(mockLetter).toBe('A');
  await wait(1200);
  await solve();
  await wait(1200);
  await press(button(NEXT));
  expect(mockLetter).toBe('M');
});

describe('after the background', () => {
  test('a held piece is back, and the question comes once more', async () => {
    await openGame(['I', 'T', 'A']);
    await drag(1, placeOf(1));
    const home = pieceAt(0);
    await down(home);
    await move(placeOf(0));
    await app('background');
    expect(pieceAt(0)).toEqual(near(home));
    await up(); // too late
    await wait(20_000);
    expect(mockLog).toEqual(['jigsaw']);
    await app('active');
    await wait(1200);
    expect(mockLog).toEqual(['jigsaw', 'jigsaw']);
    expect(pieceAt(0)).toEqual(near(home));
    expect(pieceAt(1)).toEqual(near(placeOf(1)));
    await drag(0, placeOf(0));
    expect(pieceAt(0)).toEqual(near(placeOf(0)));
  });

  test('a picked piece is no longer picked', async () => {
    await openGame(['I', 'T', 'A']);
    await tap(pieceAt(0));
    await app('background');
    await app('active');
    expect(pieceAt(0).scale).toBeCloseTo(LOOSE);
    await wait(1200);
    await tap(placeOf(0));
    expect(pieceAt(0).x).toBeGreaterThan(960);
  });

  test('a finished picture is there with "Dalje", its word is not said again, and it counts once', async () => {
    await openGame(['I', 'T', 'A']);
    await solve();
    await app('background');
    await app('active');
    await wait(5000);
    expect(shown()).toContain('alive');
    expect(button(NEXT)).toBeDefined();
    expect(mockLog).toEqual(['jigsaw', 'word-iglu']);
    expect((await loadProgress()).jigsawsDone).toBe(1);
    await press(button(LISTEN));
    expect(mockLog).toEqual(['jigsaw', 'word-iglu', 'word-iglu']);
  });
});

test('the house during a move leads to the page, is silent then and saves nothing', async () => {
  await openGame(['I', 'T', 'A']);
  const before = await loadProgress();
  await down(pieceAt(0));
  await move(placeOf(0));
  await press(button('Natrag na igre'));
  await up();
  mockLog = [];
  await wait(20_000);
  expect(shown()).toContain('the page');
  expect(mockLog).toEqual([]);
  expect(await loadProgress()).toEqual(before);
});

test('without a voice the buttons come all the same', async () => {
  mockVoice = 'missing';
  await openGame(['I', 'T', 'A'], {}, false);
  await wait(3500);
  expect(button(LISTEN)).toBeDefined();
  await solve();
  await wait(3500);
  expect(button(NEXT)).toBeDefined();
});

test('with reduced motion nothing glides, and the game works', async () => {
  mockStill = true;
  await openGame(['I', 'T', 'A']);
  await drag(0, placeOf(1));
  await tap(pieceAt(0));
  await tap(placeOf(1));
  expect(pieceAt(0).x).toBeGreaterThan(960);
  await solve();
  expect(shown()).toContain('alive');
  expect(mockTiming).not.toHaveBeenCalled();
});

test('with two finished letters it is closed', async () => {
  await openGame(['I', 'T']);
  expect(shown()).not.toContain('Slagalica');
});
