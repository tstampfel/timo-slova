import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import FeedTimoRoute from '../app/feed-timo';
import NumberGamesRoute from '../app/number-games';
import NumbersScreen from '../app/numbers';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';
import type { Progress } from '../src/types';
import { sayAll } from '../src/voice';

// The real map, games, router and storage. Only the drawings, the voice and what takes
// the touches of several fingers are replaced.
let mockTap: (cog: number) => void;
let mockCount: number;
jest.mock('../src/feeding/Cogs', () => ({
  FLY_MS: 500,
  Cogs: () => null,
  CogBox: ({ count, onTap }: { count: number; onTap: typeof mockTap }) => {
    mockTap = onTap;
    mockCount = count;
    return null;
  },
}));
jest.mock('../src/feeding/FinishButton', () => ({
  FinishButton: ({ onPress }: { onPress: () => void }) => {
    const { Pressable } = jest.requireActual('react-native');
    return <Pressable accessibilityRole="button" accessibilityLabel="Gotovo" onPress={onPress} />;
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
  finishFeedRound: () => mockRun.finishFeedRound(),
  finishGlyph: jest.fn(),
  finishNumber: jest.fn(),
}));

const routes: Record<string, { default: () => React.ReactNode }> = {
  './_layout.tsx': { default: () => <Stack screenOptions={{ headerShown: false }} /> },
  './numbers.tsx': { default: NumbersScreen },
  './number-games.tsx': { default: NumberGamesRoute },
  './feed-timo.tsx': { default: FeedTimoRoute },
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
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
/** In small steps, because the screen is drawn only after each one. */
async function play(ms: number) {
  for (let past = 0; past < ms; past += 100) await wait(100);
}
const settle = () => act(async () => jest.advanceTimersByTime(500));
const said = () => jest.mocked(sayAll).mock.calls.map(([ids]) => ids);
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

const NAME = 'Nahrani Timu';

async function openGame(done: number[], saved: Partial<Progress> = {}) {
  await openMap(done, saved);
  await press('Igre');
  await settle();
  if (find(NAME).length === 0) await press('Sljedeća stranica'); // more than six games are open
  await settle();
  await press(NAME);
  await settle();
}

/** One round with this many cogs too few or too many. */
async function feed(wrong = 0) {
  await act(async () => upTo(mockCount - 3 + wrong).forEach((cog) => mockTap(cog - 1)));
  await press('Gotovo');
}

test('it has a card as soon as 1, 2 and 3 are finished', async () => {
  await openMap([1, 2]);
  expect(find('Igre')).toHaveLength(0);
  await act(async () => root.unmount());
  await openMap([1, 2, 3]);
  await press('Igre');
  await settle();
  expect(find(NAME)).toHaveLength(1);
});

test('three rounds, then again or the page; only the right rounds and that it was played are saved', async () => {
  await openGame([1, 2, 3]);
  const before = await loadProgress();
  const asked = new Set<number>();
  for (let round = 1; round <= 3; round++) {
    asked.add(mockCount - 3);
    await feed();
    await wait(1500);
  }
  expect([...asked].sort()).toEqual([1, 2, 3]);
  expect(await loadProgress()).toEqual({ ...before, games: ['feed-timo'], feedingRight: 3 });
  expect(find('Dalje')).toHaveLength(0);
  await press('Još jednom', 2);
  expect(find('Još jednom')).toHaveLength(0);
  expect(said().at(-1)).toEqual([`feed-${mockCount - 3}`]);
  await press('Natrag na igre');
  await settle();
  expect(isPage()).toBe(true);
});

test('a round with a miss is not saved as right', async () => {
  await openGame([1, 2, 3, 4, 5], { feedingRight: 1 });
  await feed(1);
  await play(12000);
  expect(said()).toContainEqual(['hungry-yum']);
  expect((await loadProgress()).feedingRight).toBe(1);
});
