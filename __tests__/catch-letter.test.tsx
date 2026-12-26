import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, useEffect as mockUseEffect, useState as mockUseState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import CatchLetterRoute from '../app/catch-letter';
import { letters } from '../content/letters';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';
import { isSpeaking, sayAll, stop } from '../src/voice';

// The real game, router and storage. Only the drawings, the voice and the page "Igre" are
// replaced. How the game is reached is tested in games-page.test.tsx.
jest.mock('../src/timo/Timo', () => ({ Timo: ({ mood }: { mood: string }) => `timo:${mood}` }));
const mockConfettiStart = jest.fn();
jest.mock('../src/confetti/Confetti', () => ({
  Confetti: () => {
    mockUseEffect(() => mockConfettiStart(), []);
    return 'confetti';
  },
}));
jest.mock('../src/voice', () => ({
  sayAll: jest.fn(),
  stop: jest.fn(),
  isSpeaking: jest.fn(),
}));
const mockRecordings = new Map<string, number[]>();
jest.mock('../src/voice/recordings', () => ({
  get recordings() {
    return mockRecordings;
  },
}));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: () => null,
  Group: () => null,
  Path: () => null,
}));
let mockStill = false;
const mockRepeat = jest.fn();
const mockSequence = jest.fn();
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: ({ children }: { children: React.ReactNode }) => children },
  Easing: { inOut: jest.fn(), quad: jest.fn() },
  useAnimatedStyle: jest.fn(),
  useReducedMotion: () => mockStill,
  useSharedValue: () => mockUseState(() => ({ get: jest.fn(), set: jest.fn() }))[0],
  withRepeat: (...args: unknown[]) => mockRepeat(...args),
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

const routes: Record<string, { default: () => React.ReactNode }> = {
  './_layout.tsx': { default: () => <Stack screenOptions={{ headerShown: false }} /> },
  './letter-games.tsx': { default: () => 'the page' },
  './catch-letter.tsx': { default: CatchLetterRoute },
};
const context = Object.assign((id: string) => routes[id], {
  keys: () => Object.keys(routes),
  resolve: (id: string) => id,
  id: 'app',
});

let root: Root;
let appState: ((state: AppStateStatus) => void)[];
const turn = (state: AppStateStatus) =>
  act(async () => appState.forEach((change) => change(state)));
// Every line that Timo says waits here. finishLine() ends the one that is said now.
let finishLine = async () => {};

async function openGame(done = ['I', 'T', 'A', 'M', 'O'], ready = true) {
  const progress = freshProgress();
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
  await act(async () => root.render(<ExpoRoot context={context} location="/catch-letter" />));
  await wait(500);
  if (ready) await finishAll();
}

// The line breaks of the bubble are read as spaces: see BubbleText.
const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node.replace(/\s/g, ' ') : node.children.map(text).join('');
const shown = () => text(root.container);
const count = (word: string) => shown().split(word).length - 1;
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
const said = () => jest.mocked(sayAll).mock.calls.map(([ids]) => ids);

const buttons = () => root.container.queryAll((node) => node.props.accessibilityRole === 'button');
const nameOf = (node: TestInstance): string => node.props.accessibilityLabel ?? text(node);
const button = (name: string) => buttons().find((node) => nameOf(node) === name);
const balloons = () => buttons().filter((node) => nameOf(node).startsWith('Balon '));
const idOf = (balloon: TestInstance) => nameOf(balloon).slice('Balon '.length);

const asked = () => said().findLast(([first]) => first === 'catch-letter')![1];
const soundOf = (id: string) => letters.find((one) => one.id === id)!.sound;
const right = () => balloons().filter((one) => soundOf(idOf(one)) === asked());
const wrong = () => balloons().filter((one) => soundOf(idOf(one)) !== asked());
const glowing = () =>
  balloons().filter((one) => JSON.stringify(one.props.style).includes('outlineWidth'));

const tap = (...nodes: TestInstance[]) =>
  act(async () => nodes.forEach((node) => node.props.onClick()));
const finishAll = async () => {
  for (let line = 0; line < 3; line++) await finishLine();
  await wait(500);
};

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
  mockStill = false;
  mockRecordings.clear();
  for (const { sound } of letters) mockRecordings.set(sound, [1]);
  jest.mocked(isSpeaking).mockImplementation(async () => true);
  jest.mocked(sayAll).mockImplementation(async (ids, onLine) => {
    for (const id of ids) {
      onLine?.(id);
      await new Promise<void>((resolve) => {
        finishLine = () => act(async () => resolve());
      });
    }
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

const PAGE = 'the page';
const LISTEN = 'Poslušaj opet';
const AGAIN = 'Još jednom';

/** Pops both right balloons and hears the next question to its end. */
async function playRound() {
  for (let i = 0; i < 2; i++) {
    await tap(right()[0]);
    await finishAll();
  }
  await finishAll();
}

test.each([4, 30])('three rounds with %i letters, and only the game is saved', async (amount) => {
  const ids = letters.map(({ id }) => id);
  await openGame(amount === 4 ? ['I', 'T', 'A', 'M'] : ids);
  const before = await loadProgress();
  const played = new Set<string>();
  for (let round = 1; round <= 3; round++) {
    expect(!!button(AGAIN)).toBe(false);
    expect(balloons().length).toBe(6);
    expect(right().length).toBe(2);
    played.add(asked());
    await tap(wrong()[0]);
    expect(shown()).toContain('timo:encourage');
    await finishAll();
    await playRound();
  }
  expect(played.size).toBe(3);
  expect(balloons().length).toBe(0);
  expect(!!button(AGAIN)).toBe(true);
  expect(await loadProgress()).toEqual({ ...before, games: ['catch-letter'] });
});

test('the bubble shows the sentence and never the sound', async () => {
  await openGame();
  expect(said()).toEqual([['catch-letter', asked()]]);
  expect(shown()).toContain('Koje slovo čuješ?');
  await tap(button(LISTEN)!);
  expect(said().at(-1)).toEqual([asked()]);
  expect(shown()).toContain('Koje slovo čuješ?');
});

test('no balloon takes a tap before the question was heard', async () => {
  await openGame(undefined, false);
  await finishLine(); // the sentence, but not the sound
  await wait(500);
  await tap(right()[0]);
  await tap(button(LISTEN)!);
  expect(said()).toHaveLength(1);
  expect(balloons().length).toBe(6);
  await finishAll();
  await tap(right()[0]);
  expect(balloons().length).toBe(5);
});

test('without a voice the balloons take taps after 3 seconds', async () => {
  jest.mocked(isSpeaking).mockImplementation(async () => false);
  jest.mocked(sayAll).mockImplementation(async () => {});
  await openGame(undefined, false);
  await wait(2000);
  await tap(right()[0]);
  expect(balloons().length).toBe(6);
  await wait(500);
  await tap(right()[0]);
  expect(balloons().length).toBe(5);
});

test('a right balloon pops with confetti and says its sound', async () => {
  await openGame();
  await tap(right()[0]);
  expect(count('confetti')).toBe(1);
  expect(balloons().length).toBe(5);
  expect(said().at(-1)).toEqual([asked()]);
});

test('a wrong one wobbles, says its own sound and then the asked one, and stays', async () => {
  await openGame();
  const [one] = wrong();
  await tap(one);
  expect(said().at(-1)).toEqual([soundOf(idOf(one)), asked()]);
  expect(mockSequence).toHaveBeenCalledTimes(1);
  expect(count('confetti')).toBe(0);
  expect(balloons().length).toBe(6);
  expect(shown()).toContain('timo:encourage');
});

test('while a balloon says its sound no other takes a tap; the repeated question does not block', async () => {
  await openGame();
  await tap(wrong()[0]);
  await tap(right()[0]);
  expect(balloons().length).toBe(6);
  await finishLine(); // now the asked sound comes
  await tap(right()[0]);
  expect(balloons().length).toBe(5);
});

test('of two taps at the same moment only the first counts', async () => {
  await openGame();
  await tap(...right());
  expect(balloons().length).toBe(5);
  await finishAll();
  const [last] = right();
  await tap(last, last);
  expect(said().at(-1)).toEqual([asked(), 'bravo']);
  expect(said().filter((ids) => ids.includes('bravo'))).toHaveLength(1);
});

test('after the second wrong tap both right balloons glow, until the round ends', async () => {
  await openGame();
  await tap(wrong()[0]);
  await finishAll();
  expect(glowing().length).toBe(0);
  await tap(wrong()[0]);
  await finishAll();
  expect(glowing().map(nameOf)).toEqual(right().map(nameOf));
  expect(glowing().length).toBe(2);
  await playRound();
  expect(glowing().length).toBe(0);
});

test('after "Bravo!" the next round comes by itself, and a late tap does nothing in it', async () => {
  await openGame();
  await tap(right()[0]);
  await finishAll();
  const first = asked();
  await tap(right()[0]);
  expect(shown()).toContain('Bravo!');
  await tap(balloons()[0]);
  expect(said().at(-1)).toEqual([first, 'bravo']);
  await finishAll();
  expect(asked()).not.toBe(first);
});

test('"Još jednom" starts a new game, also with a double tap', async () => {
  await openGame();
  for (let round = 1; round <= 3; round++) await playRound();
  const questions = () => said().filter(([first]) => first === 'catch-letter').length;
  const playAgain = button(AGAIN)!;
  await tap(playAgain, playAgain);
  expect(questions()).toBe(4);
  expect(!!button(AGAIN)).toBe(false);
  expect(balloons().length).toBe(6);
  await finishAll();
  for (let round = 1; round <= 3; round++) await playRound();
  expect((await loadProgress()).games).toEqual(['catch-letter']);
});

test('the confetti of a round goes on in the next one, and does not start again', async () => {
  await openGame();
  await playRound();
  expect(balloons().length).toBe(6); // the next round is there
  expect(count('confetti')).toBe(2);
  await tap(right()[0]);
  expect(count('confetti')).toBe(3);
  expect(mockConfettiStart).toHaveBeenCalledTimes(3);
});

test('after the background a finished game still has its button, no balloons and nothing to say', async () => {
  await openGame();
  for (let round = 1; round <= 3; round++) await playRound();
  const soFar = said().length;
  for (const state of ['background', 'active'] as const) {
    await turn(state);
    await wait(5000);
    expect(!!button(AGAIN)).toBe(true);
    expect(balloons().length).toBe(0);
  }
  expect(said().length).toBe(soFar);
  await tap(button(AGAIN)!);
  expect(balloons().length).toBe(6);
  expect(said().length).toBe(soFar + 1);
});

test('the background during the last "Bravo!": it is said again, and then the button comes', async () => {
  await openGame();
  await playRound();
  await playRound();
  await tap(right()[0]);
  await finishAll();
  await tap(right()[0]);
  await turn('background');
  await wait(5000);
  expect(!!button(AGAIN)).toBe(false);
  await turn('active');
  expect(said().at(-1)).toEqual([asked(), 'bravo']);
  await finishAll();
  expect(!!button(AGAIN)).toBe(true);
});

test('a question cut off by the background is asked again, and no balloon opens before', async () => {
  await openGame(undefined, false);
  await finishLine();
  jest.mocked(stop).mockClear();
  await turn('background');
  expect(stop).toHaveBeenCalled();
  await wait(5000);
  await tap(right()[0]);
  expect(said().length).toBe(1);
  await turn('active');
  expect(said().length).toBe(2);
  expect(said()[1]).toEqual(said()[0]);
  await wait(500);
  await tap(right()[0]);
  expect(balloons().length).toBe(6);
  await finishAll();
  await tap(right()[0]);
  expect(balloons().length).toBe(5);
});

test('the house stops Timo, leads to the page "Igre" and saves nothing', async () => {
  await openGame();
  const before = await loadProgress();
  await playRound();
  jest.mocked(stop).mockClear();
  await tap(button('Natrag na igre')!);
  expect(shown()).toContain(PAGE);
  expect(stop).toHaveBeenCalled();
  expect(await loadProgress()).toEqual(before);
});

test('with reduced motion nothing floats or wobbles, and the game works', async () => {
  mockStill = true;
  await openGame();
  await tap(wrong()[0]);
  await finishAll();
  await playRound();
  expect(mockRepeat).not.toHaveBeenCalled();
  expect(mockSequence).not.toHaveBeenCalled();
  expect(balloons().length).toBe(6); // of the next round
});

test('without recordings only letters that can be said are on the balloons', async () => {
  mockRecordings.clear();
  await openGame();
  expect(new Set(balloons().map(idOf))).toEqual(new Set(['I', 'A', 'O']));
});
