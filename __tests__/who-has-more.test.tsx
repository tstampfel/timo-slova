import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, useState as mockUseState } from 'react';
import { StyleSheet } from 'react-native';
import { createRoot, type Root } from 'test-renderer'; // comes with jest-expo

import WhoHasMoreRoute from '../app/who-has-more';
import type { MoreRound } from '../src/engine/whoHasMore';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';

// The real game, router and storage. Only the drawings, the voice, the page "Igre" and the choice of
// the rounds are replaced. What Timo says, and when, is tested in WhoHasMoreScreen.test.tsx.
jest.mock('../src/timo/Timo', () => ({ Timo: () => null }));
jest.mock('../src/more/Friend', () => ({
  Friend: ({ side, found }: { side: string; found: boolean }) => (found ? `found:${side} ` : null),
  COLORS: { left: 'blue', right: 'pink' },
}));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: () => null,
  Group: () => null,
  Path: () => null,
}));
let mockTalk = 0;
jest.mock('../src/voice', () => ({
  stop: () => void mockTalk++,
  sayAll: async (ids: string[], onLine?: (id: string) => void) => {
    const talk = ++mockTalk;
    for (const id of ids) {
      if (talk !== mockTalk) return;
      onLine?.(id);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  },
  isSpeaking: async () => true,
}));
let mockStill = false;
const mockSequence = jest.fn();
const mockDelay = jest.fn();
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: ({ children }: { children: React.ReactNode }) => children },
  useAnimatedStyle: jest.fn(),
  useReducedMotion: () => mockStill,
  useSharedValue: () => mockUseState(() => ({ get: jest.fn(), set: jest.fn() }))[0],
  withDelay: (...args: unknown[]) => mockDelay(...args),
  withSequence: (...args: unknown[]) => mockSequence(...args),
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
const mockGame: MoreRound[] = [
  { left: 4, right: 1, ask: 'more' },
  { left: 1, right: 5, ask: 'more' },
  { left: 5, right: 2, ask: 'less' },
  { left: 2, right: 2, ask: 'more' },
  { left: 2, right: 3, ask: 'more' },
];
jest.mock('../src/engine/whoHasMore', () => ({
  ...jest.requireActual('../src/engine/whoHasMore'),
  pickMoreRounds: () => mockGame,
}));

const routes: Record<string, { default: () => React.ReactNode }> = {
  './_layout.tsx': { default: () => <Stack screenOptions={{ headerShown: false }} /> },
  './number-games.tsx': { default: () => 'the page' },
  './who-has-more.tsx': { default: WhoHasMoreRoute },
};
const context = Object.assign((id: string) => routes[id], {
  keys: () => Object.keys(routes),
  resolve: (id: string) => id,
  id: 'app',
});

const [LEFT, RIGHT] = ['Lijeva skupina', 'Desna skupina'];
let root: Root;
// In small steps: what a timer changes is only drawn at the end of each act.
const wait = async (ms: number) => {
  for (let i = 0; i < ms; i += 100) await act(async () => jest.advanceTimersByTimeAsync(100));
};
const shown = () => JSON.stringify(root.container.toJSON());
// Five steps. The numbers pop in with two of them: see Pop.
const shakes = () => mockSequence.mock.calls.filter((steps) => steps.length === 5);
const buttons = (name: string) =>
  root.container.queryAll(({ props }) => props.accessibilityLabel === name);
const press = (name: string) => act(async () => buttons(name)[0].props.onClick());
const glows = (name: string) => !!StyleSheet.flatten(buttons(name)[0].props.style).outlineWidth;
/** The question, the tap, and the counting with what Timo says after it. */
const choose = async (name: string) => {
  await wait(3500);
  await press(name);
  await wait(10_500);
};

async function openGame(numbers = [1, 2, 3, 4, 5]) {
  const saved = { ...freshProgress(), numbers, words: ['MAMA'] };
  await saveProgress(saved);
  jest.isolateModules(() => {
    jest.doMock('@react-native-async-storage/async-storage', () => AsyncStorage);
    mockRun = jest.requireActual('../src/storage/currentProgress');
  });
  root = createRoot();
  await act(async () => root.render(<ExpoRoot context={context} location="/who-has-more" />));
  await wait(100);
  return saved;
}

beforeEach(async () => {
  jest.useFakeTimers();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await AsyncStorage.clear();
  mockStill = false;
  mockSequence.mockClear();
  mockDelay.mockClear();
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

test('without the numbers 1 to 5 there is no game', async () => {
  await openGame([1, 2, 3, 4]);
  expect(buttons(LEFT)).toHaveLength(0);
});

test('a whole game with misses saves only that it was played, and the house leads to the page', async () => {
  const saved = await openGame();
  await choose(RIGHT);
  for (const answer of [LEFT, RIGHT, RIGHT, 'Isto']) await choose(answer);
  expect(await loadProgress()).toEqual(saved);
  await choose(RIGHT);
  expect(await loadProgress()).toEqual({ ...saved, games: ['who-has-more'] });
  expect(buttons('Još jednom')).toHaveLength(1);
  expect(shown()).toContain('found:right');
  await press('Natrag na igre');
  await wait(1000);
  expect(shown()).toContain('the page');
});

test('a wrong group shakes, and after the 2nd miss the right one glows', async () => {
  await openGame();
  await choose(RIGHT);
  expect(shakes()).toHaveLength(1);
  expect([LEFT, RIGHT].map(glows)).toEqual([false, false]);
  await choose(RIGHT);
  expect(shakes()).toHaveLength(2);
  expect([LEFT, RIGHT].map(glows)).toEqual([true, false]);
});

test('"Isto" pops once when Timo tells about it, and glows after the 2nd miss', async () => {
  await openGame();
  for (const answer of [LEFT, RIGHT, RIGHT]) await choose(answer);
  await wait(3500);
  expect(mockDelay).toHaveBeenCalledTimes(1);
  await choose(LEFT);
  await choose(RIGHT);
  expect(glows('Isto')).toBe(true);
});

test('with reduced motion nothing shakes or pops', async () => {
  mockStill = true;
  await openGame();
  await choose(RIGHT);
  for (const answer of [LEFT, RIGHT, RIGHT]) await choose(answer);
  await wait(3500);
  expect(buttons('Isto')).toHaveLength(1);
  expect(shakes()).toHaveLength(0);
  expect(mockDelay).not.toHaveBeenCalled();
});
