import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, useState as mockUseState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import HungryRobotRoute from '../app/hungry-robot';
import { letters } from '../content/letters';
import { voiceLines } from '../content/voice-lines';
import { soundNear } from '../src/engine/nearSounds';
import { FOODS } from '../src/hungry/foods';
import { CHEW_MS, EAT_MS, FLY_MS } from '../src/hungry/motion';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';
import { isSpeaking, sayAll, stop } from '../src/voice';

// The real game, router and storage. Only the drawings, the voice and the page "Igre" are
// replaced. How the game is reached is tested in games-page.test.tsx.
jest.mock('../src/timo/Timo', () => ({ Timo: ({ mood }: { mood: string }) => `timo:${mood}` }));
let mockRobot: { eating: boolean; full: boolean; world: { name: string }; letter: string };
jest.mock('../src/hungry/HungryRobot', () => ({
  HungryRobot: (props: typeof mockRobot) => {
    mockRobot = props;
    return `holds:${props.letter}`;
  },
}));
jest.mock('../src/hungry/FoodPicture', () => ({ FoodPicture: () => null }));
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
const mockSequence = jest.fn();
const mockTiming = jest.fn();
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: ({ children }: { children: React.ReactNode }) => children },
  Easing: { inOut: jest.fn(), quad: jest.fn() },
  useAnimatedStyle: jest.fn(),
  useReducedMotion: () => mockStill,
  useSharedValue: () => mockUseState(() => ({ get: jest.fn(), set: jest.fn() }))[0],
  withSequence: (...args: unknown[]) => mockSequence(...args),
  withTiming: (...args: unknown[]) => mockTiming(...args),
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
  './hungry-robot.tsx': { default: HungryRobotRoute },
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
  await act(async () => root.render(<ExpoRoot context={context} location="/hungry-robot" />));
  await wait(500);
  if (ready) await finishAll();
}

// The line breaks of the bubble are read as spaces: see BubbleText.
const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node.replace(/\s/g, ' ') : node.children.map(text).join('');
const shown = () => text(root.container);
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
const said = () => jest.mocked(sayAll).mock.calls.map(([ids]) => ids);

const buttons = () => root.container.queryAll((node) => node.props.accessibilityRole === 'button');
const nameOf = (node: TestInstance): string => node.props.accessibilityLabel ?? text(node);
const button = (name: string) => buttons().find((node) => nameOf(node) === name);
const food = (node: TestInstance) => FOODS.find(({ word }) => word === nameOf(node))!;
const cards = () => buttons().filter((node) => food(node));
const isRight = (node: TestInstance) => food(node).letter === mockRobot.letter;
const right = () => cards().find(isRight)!;
const wrong = () => cards().filter((node) => !isRight(node));
const glowing = () =>
  cards().filter((node) => JSON.stringify(node.props.style).includes('outlineWidth'));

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

const LISTEN = 'Poslušaj opet';
const AGAIN = 'Još jednom';

const soundOf = (id: string) => letters.find((one) => one.id === id)!.sound;
const question = () => ['hungry', soundOf(mockRobot.letter)];

/** Feeds the robot and hears the next question to its end. */
async function playRound() {
  await tap(right());
  await finishAll();
  await wait(EAT_MS);
  await finishAll();
}

test('four rounds, each with one right picture, and only the game is saved', async () => {
  await openGame();
  const before = await loadProgress();
  const asked = new Set<string>();
  for (let round = 1; round <= 4; round++) {
    expect(!!button(AGAIN)).toBe(false);
    expect(cards().length).toBe(3);
    expect(cards().filter(isRight).length).toBe(1);
    const sounds = cards().map((node) => food(node).letter);
    expect(sounds.some((a) => sounds.some((b) => soundNear(a, b)))).toBe(false);
    expect(['I', 'T', 'A', 'M', 'O']).toContain(mockRobot.letter);
    expect(mockRobot).toMatchObject({ eating: false, full: false });
    asked.add(mockRobot.letter);
    await tap(wrong()[0]);
    await finishAll();
    await playRound();
  }
  expect(asked.size).toBe(4);
  expect(cards().length).toBe(0);
  expect(mockRobot.full).toBe(true);
  expect(!!button(AGAIN)).toBe(true);
  expect(await loadProgress()).toEqual({ ...before, games: ['hungry-robot'] });
});

test('the robot is the one of the current world and asks for the sound of its letter', async () => {
  await openGame();
  expect(mockRobot.world.name).toBe('Garaža');
  expect(said()).toEqual([question()]);
  const { text: sound } = voiceLines[soundOf(mockRobot.letter)];
  expect(shown()).toContain(`Gladan sam! Što počinje na „${sound}”?`);
  await tap(button(LISTEN)!);
  expect(said()).toEqual([question(), question()]);
});

test('nothing takes a tap before the question was heard, and the speaker is hidden', async () => {
  await openGame(undefined, false);
  await finishLine(); // the sentence, but not the sound
  await wait(500);
  expect(!!button(LISTEN)).toBe(false);
  await tap(right());
  expect(said()).toHaveLength(1);
  await finishAll();
  await tap(right());
  expect(said()).toHaveLength(2);
});

test('without a voice the whole game can be played', async () => {
  jest.mocked(isSpeaking).mockImplementation(async () => false);
  jest.mocked(sayAll).mockImplementation(async (ids, onLine) => ids.forEach((id) => onLine?.(id)));
  await openGame(undefined, false);
  await wait(3000);
  for (let round = 1; round <= 4; round++) {
    await tap(right());
    await wait(3500); // he eats
    await wait(3500); // and asks again
  }
  expect(!!button(AGAIN)).toBe(true);
});

describe('with a voice that is silent and never reports its end', () => {
  beforeEach(() => {
    jest.mocked(isSpeaking).mockImplementation(async () => false);
    jest.mocked(sayAll).mockImplementation(async (ids, onLine) => {
      for (const id of ids) {
        onLine?.(id);
        await new Promise((resolve) => setTimeout(resolve, 6000)); // the limit of a line
      }
    });
  });

  test('the robot still eats before the next round', async () => {
    await openGame(undefined, false);
    await wait(3000);
    await tap(right());
    await wait(2500);
    expect(mockRobot.eating).toBe(false);
    await wait(750);
    expect(mockRobot.eating).toBe(true);
    expect(shown()).toContain('Njam, njam! Bravo!');
    await wait(EAT_MS - 750);
    expect(mockRobot.eating).toBe(true);
    await wait(1000);
    expect(mockRobot.eating).toBe(false);
    expect(said()).toHaveLength(3);
    expect(said().at(-1)).toEqual(question());
  });

  test('a wrong picture shakes once, and the pictures take taps again', async () => {
    await openGame(undefined, false);
    await wait(3000);
    await tap(wrong()[0]);
    await wait(3250);
    expect(mockSequence).toHaveBeenCalledTimes(1);
    await wait(3000); // the next line begins late
    expect(mockSequence).toHaveBeenCalledTimes(1);
    await tap(wrong()[1]);
    await wait(3250);
    await tap(right());
    expect(said().at(-1)).toContain('hungry-yum');
  });
});

test('the right picture says its word, and only then it is eaten', async () => {
  await openGame();
  const { line } = food(right());
  await tap(right());
  expect(said().at(-1)).toEqual([line, 'hungry-yum']);
  expect(mockRobot.eating).toBe(false);
  await finishLine();
  expect(mockRobot.eating).toBe(true);
  expect(shown()).toContain('Njam, njam! Bravo!');
});

test('the next round waits until he has chewed and laughed, also after short lines', async () => {
  await openGame();
  await tap(right());
  await finishAll();
  await wait(FLY_MS + CHEW_MS);
  expect(mockRobot.eating).toBe(true);
  expect(said()).toHaveLength(2);
  await wait(EAT_MS);
  expect(mockRobot.eating).toBe(false);
  expect(said()).toHaveLength(3);
  expect(said().at(-1)).toEqual(question());
});

test('a wrong picture says its word, then shakes, and stays', async () => {
  await openGame();
  const [one] = wrong();
  await tap(one);
  expect(said().at(-1)).toEqual([food(one).line, 'help-shape', soundOf(mockRobot.letter)]);
  expect(mockSequence).not.toHaveBeenCalled();
  await finishLine();
  expect(mockSequence).toHaveBeenCalledTimes(1);
  expect(shown()).toContain('Skoro! Probaj još jednom.');
  expect(shown()).toContain('timo:encourage');
  expect(cards().length).toBe(3);
  await tap(right()); // while the friendly line is said
  expect(said().at(-1)).toContain('hungry-yum');
});

test('more taps while a word is said, or while he eats, change nothing', async () => {
  await openGame();
  const [one, other] = wrong();
  await tap(one, one, other);
  await tap(right());
  expect(said()).toHaveLength(2);
  await finishAll();
  await tap(right(), right());
  await tap(wrong()[0]);
  await finishLine();
  await tap(wrong()[0]);
  await tap(right());
  expect(said()).toHaveLength(3);
});

test('after the 2nd miss the right picture glows, until the round ends', async () => {
  await openGame();
  await tap(wrong()[0]);
  await finishAll();
  expect(glowing().length).toBe(0);
  await tap(wrong()[0]);
  await finishAll();
  expect(glowing().map(nameOf)).toEqual([nameOf(right())]);
  await playRound();
  expect(glowing().length).toBe(0);
});

test('"Još jednom" starts a new game, also with a double tap', async () => {
  await openGame();
  for (let round = 1; round <= 4; round++) await playRound();
  const soFar = said().length;
  const playAgain = button(AGAIN)!;
  await tap(playAgain, playAgain);
  expect(said().length).toBe(soFar + 1);
  expect(cards().length).toBe(3);
  expect(mockRobot).toMatchObject({ eating: false, full: false });
  await finishAll();
  for (let round = 1; round <= 4; round++) await playRound();
  expect((await loadProgress()).games).toEqual(['hungry-robot']);
});

describe('after the background', () => {
  async function leaveAndReturn() {
    jest.mocked(stop).mockClear();
    await turn('background');
    expect(stop).toHaveBeenCalled();
    const soFar = said().length;
    await wait(8000);
    expect(said().length).toBe(soFar); // silent while away
    await turn('active');
  }

  test('a question that was cut off is asked again, and nothing opens before', async () => {
    await openGame(undefined, false);
    await leaveAndReturn();
    expect(said()).toEqual([question(), question()]);
    await tap(right());
    expect(said()).toHaveLength(2);
  });

  test('a miss does not come back, only its question', async () => {
    await openGame();
    await tap(wrong()[0]);
    await finishLine();
    await leaveAndReturn();
    expect(said()).toHaveLength(3);
    expect(said().at(-1)).toEqual(question());
    expect(mockSequence).toHaveBeenCalledTimes(1);
  });

  test('a picture that was given is not eaten again: the next round comes', async () => {
    await openGame();
    const { letter } = mockRobot;
    await tap(right());
    await finishLine();
    await leaveAndReturn();
    expect(mockRobot.letter).not.toBe(letter);
    expect(mockRobot.eating).toBe(false);
    expect(said().at(-1)).toEqual(question());
    expect(said()).toHaveLength(3);
  });

  test('the last round ends with its button, and it stays silent', async () => {
    await openGame();
    for (let round = 1; round <= 3; round++) await playRound();
    await tap(right());
    const soFar = said().length;
    for (let time = 0; time < 2; time++) {
      await turn('background');
      await wait(5000);
      await turn('active');
      await wait(5000);
      expect(!!button(AGAIN)).toBe(true);
      expect(cards().length).toBe(0);
    }
    expect(said().length).toBe(soFar);
    expect((await loadProgress()).games).toEqual(['hungry-robot']);
  });
});

test('the house stops the voice, leads to the page "Igre" and saves nothing', async () => {
  await openGame();
  const before = await loadProgress();
  await playRound();
  jest.mocked(stop).mockClear();
  await tap(button('Natrag na igre')!);
  expect(shown()).toContain('the page');
  expect(stop).toHaveBeenCalled();
  expect(await loadProgress()).toEqual(before);
});

test('with reduced motion nothing shakes or flies, and the game works', async () => {
  mockStill = true;
  await openGame();
  await tap(wrong()[0]);
  await finishAll();
  await playRound();
  expect(mockSequence).not.toHaveBeenCalled();
  expect(mockTiming).not.toHaveBeenCalled();
  expect(said().at(-1)).toEqual(question());
});

test('a letter without a recording is asked too: the robot shows it', async () => {
  mockRecordings.clear();
  await openGame(['T', 'M', 'S', 'L', 'N']);
  expect(shown()).toContain(`holds:${mockRobot.letter}`);
  await playRound();
  expect(said().at(-1)).toEqual(question());
});

test('with 4 finished letters it is closed', async () => {
  await openGame(['I', 'T', 'A', 'M']);
  expect(cards().length).toBe(0);
});
