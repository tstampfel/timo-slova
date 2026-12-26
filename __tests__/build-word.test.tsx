import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, useState as mockUseState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import BuildWordRoute from '../app/build-word';
import { letters } from '../content/letters';
import { voiceLines } from '../content/voice-lines';
import { words } from '../content/words';
import { LETTER_ORDER } from '../src/engine/session';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';

// The real game, router, storage and sounding out. Only the drawings, the voice and the page
// "Igre" are replaced. How the game is reached is tested in games-page.test.tsx.
jest.mock('../src/timo/Timo', () => ({ Timo: ({ mood }: { mood: string }) => `timo:${mood}` }));
let mockScene: { word: string; finished: boolean; still?: boolean };
jest.mock('../src/word/WordScene', () => ({
  WordScene: (props: typeof mockScene) => {
    mockScene = props;
    return null;
  },
}));
jest.mock('../src/lesson/LessonScreen', () => ({ Hills: () => null })); // for WordDone
jest.mock('../src/confetti/Confetti', () => ({ Confetti: () => 'confetti' }));

// A voice with a clock: each line takes LINE_MS, and a new one or stop() cuts it off. `mockLog` has
// what was started, `mockCut` what did not end.
const LINE_MS = 800;
let mockLog: string[];
let mockCut: string[];
let mockVoice: 'speaks' | 'missing' | 'stuck'; // stuck: silent, and only the time limit ends a line
let mockNow: { id: string; end: () => void } | undefined;
jest.mock('../src/voice', () => {
  let current = 0;
  const stop = () => {
    current++;
    if (mockNow) mockCut.push(mockNow.id);
    mockNow?.end();
    mockNow = undefined;
  };
  const say = (id: string) => {
    stop();
    mockLog.push(id);
    if (mockVoice === 'missing') return Promise.resolve();
    return new Promise<void>((resolve) => {
      const line = { id, end: resolve };
      mockNow = line;
      setTimeout(
        () => {
          if (mockNow === line) mockNow = undefined;
          resolve();
        },
        mockVoice === 'stuck' ? 6000 : LINE_MS,
      );
    });
  };
  const sayAll = async (ids: string[], onLine?: (id: string) => void) => {
    for (const id of ids) {
      const over = say(id);
      const line = current;
      onLine?.(id);
      await over;
      if (line !== current) return;
    }
  };
  return { say, sayAll, stop, isSpeaking: async () => !!mockNow && mockVoice === 'speaks' };
});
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
  './build-word.tsx': { default: BuildWordRoute },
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

/** Opens the game with these finished words. The first question is over, unless `ready` is false. */
async function openGame(made = ['KONJ', 'MAČAK'], ready = true) {
  const progress = { ...freshProgress(), words: made };
  for (const id of LETTER_ORDER) {
    const lastSeen = '2030-01-01T10:00:00.000Z';
    progress.glyphs[id] = { done: true, missesPerStroke: [0], lastSeen };
  }
  await saveProgress(progress);
  jest.isolateModules(() => {
    jest.doMock('@react-native-async-storage/async-storage', () => AsyncStorage);
    mockRun = jest.requireActual('../src/storage/currentProgress');
  });
  root = createRoot();
  await act(async () => root.render(<ExpoRoot context={context} location="/build-word" />));
  if (ready) await wait(1000);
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

const buttons = () => root.container.queryAll((node) => node.props.accessibilityRole === 'button');
const nameOf = (node: TestInstance): string => node.props.accessibilityLabel ?? text(node);
const button = (name: string) => buttons().find((node) => nameOf(node) === name);
const cards = () => buttons().filter((node) => nameOf(node).startsWith('Slovo '));
const letterOf = (node: TestInstance) => nameOf(node).replace('Slovo ', '');
const isIn = (node: TestInstance) => !!node.props.accessibilityState?.disabled;
const free = (letter: string) => cards().filter((node) => letterOf(node) === letter && !isIn(node));
const glyphs = () => words.find(({ id }) => id === mockScene.word)!.glyphs;
const wrong = () => cards().find((node) => !glyphs().includes(letterOf(node)))!;
const soundOf = (id: string) => letters.find((one) => one.id === id)!.sound;
const glowing = () =>
  cards()
    .filter((node) => JSON.stringify(node.props.style).includes('outlineWidth'))
    .map(letterOf);

const tap = (...nodes: TestInstance[]) =>
  act(async () => nodes.forEach((node) => node.props.onClick()));
async function tapLetter(letter: string, which = 0) {
  await tap(free(letter)[which]);
  await wait(1000);
}
const build = async () => {
  for (const letter of glyphs()) await tapLetter(letter);
};
/** Hears the finished word to its end. */
const hearWord = () => wait(12_000);

const LISTEN = 'Poslušaj opet';
const AGAIN = 'Još jednom';
const HOUSE = 'Natrag na igre';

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
  mockVoice = 'speaks';
  mockNow = undefined;
  mockLog = [];
  mockCut = [];
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

test.each([
  ['KONJ', 'MAČAK'],
  ['DŽIP', 'KRALJ'],
  ['KONJ', 'MAMA'],
])('%s and then %s are built, each sounds out, and only the game is saved', async (...ids) => {
  await openGame(ids);
  const before = await loadProgress();
  for (const [i, id] of ids.entries()) {
    const { glyphs: own, sound } = words.find((word) => word.id === id)!;
    expect(mockScene).toMatchObject({ word: id, finished: true, still: true });
    expect(cards()).toHaveLength(own.length + 1);
    mockLog = [];
    await build();
    await hearWord();
    const sounds = own.map(soundOf);
    expect(mockLog).toEqual([...sounds, ...sounds, sound, 'bravo']);
    expect(mockScene).toMatchObject({ word: id, finished: true, still: false });
    expect(!!button('Dalje')).toBe(i === 0);
    expect(!!button(AGAIN)).toBe(i === 1);
    if (i === 0) await tap(button('Dalje')!);
    await wait(1000);
  }
  expect(await loadProgress()).toEqual({ ...before, games: ['build-word'] });
});

test('MAMA: the second M first, and the second A first', async () => {
  await openGame(['TATA', 'MAMA']);
  if (mockScene.word !== 'MAMA') {
    await build();
    await hearWord();
    await tap(button('Dalje')!);
    await wait(1000);
  }
  await tapLetter('M', 1);
  await tapLetter('A', 1);
  await tapLetter('M');
  await tapLetter('A');
  expect(mockLog).not.toContain('help-shape');
  await hearWord();
  expect(mockLog).toContain('magic-mama');
});

test('the word is never shown in the bubble, and not said before the end', async () => {
  await openGame();
  for (const letter of glyphs()) {
    expect(shown()).not.toMatch(/konj/i);
    expect(mockLog).not.toContain('magic-konj');
    await tapLetter(letter);
  }
  for (let time = 0; time < 12_000; time += 250) {
    await wait(250);
    expect(shown()).not.toMatch(/konj/i);
  }
  expect(mockLog).toContain('magic-konj');
  expect(shown()).toContain('Bravo!');
});

test('nothing takes a tap before the question was heard, and the speaker is hidden', async () => {
  await openGame(undefined, false);
  await wait(500);
  expect(shown()).toContain(voiceLines['build-word'].text);
  expect(!!button(LISTEN)).toBe(false);
  await tap(free('K')[0]);
  await tap(wrong());
  expect(mockLog).toEqual(['build-word']);
  await wait(500);
  expect(!!button(LISTEN)).toBe(true);
  await tapLetter('K');
  expect(free('K')).toHaveLength(0);
});

describe('what Timo asks', () => {
  test('the first question once more after 8 seconds, and then he is quiet', async () => {
    await openGame();
    await wait(7500);
    expect(mockLog).toEqual(['build-word']);
    await wait(1000);
    expect(mockLog).toEqual(['build-word', 'build-word']);
    await wait(60_000);
    expect(mockLog).toHaveLength(2);
  });

  test('after a right card only when the child waits 2 seconds, and once more after 8', async () => {
    await openGame();
    await tap(free('K')[0]);
    await wait(LINE_MS + 1800);
    expect(mockLog).toEqual(['build-word', 'sound-k']);
    await wait(400);
    expect(mockLog).toEqual(['build-word', 'sound-k', 'build-next']);
    expect(shown()).toContain(voiceLines['build-next'].text);
    await wait(LINE_MS + 7500);
    expect(mockLog).toHaveLength(3);
    await wait(1000);
    expect(mockLog.slice(3)).toEqual(['build-next']);
    await wait(60_000);
    expect(mockLog).toHaveLength(4);
  });

  test('after a card without a recording he waits 2 seconds too', async () => {
    await openGame();
    mockVoice = 'missing';
    await tap(free('K')[0]);
    await wait(1900);
    expect(mockLog.at(-1)).toBe('sound-k');
    await wait(300);
    expect(mockLog.at(-1)).toBe('build-next');
  });

  test('a card can be tapped while he asks: it cuts the question off, never a sound', async () => {
    await openGame();
    await tap(free('K')[0]);
    await wait(LINE_MS + 2200);
    expect(mockLog.at(-1)).toBe('build-next');
    await tap(free('O')[0]);
    expect(mockLog.at(-1)).toBe('sound-o');
    expect(mockCut).toEqual(['build-next']);
    await wait(LINE_MS + 200);
    await tap(free('NJ')[0]);
    await hearWord();
    expect(mockCut).toEqual(['build-next']);
  });

  test('the speaker says the question of now, but not while he speaks', async () => {
    await openGame();
    await tap(button(LISTEN)!);
    await tap(button(LISTEN)!);
    expect(mockLog).toEqual(['build-word', 'build-word']);
    await wait(1000);
    await tapLetter('K');
    await tap(button(LISTEN)!);
    expect(mockLog.at(-1)).toBe('build-next');
  });
});

describe('a wrong card', () => {
  test('shakes, says its sound, stays, and Timo is friendly', async () => {
    await openGame();
    const sound = soundOf(letterOf(wrong()));
    await tap(wrong());
    expect(mockSequence).toHaveBeenCalledTimes(1);
    expect(mockLog.at(-1)).toBe(sound);
    expect(shown()).toContain('Skoro! Probaj još jednom.');
    expect(shown()).toContain('timo:encourage');
    await wait(1000);
    expect(mockLog.at(-1)).toBe('help-shape');
    expect(cards().filter(isIn)).toHaveLength(0);
    await tapLetter('K'); // while the friendly line is said
    expect(mockLog.at(-1)).toBe('sound-k');
    expect(mockSequence).toHaveBeenCalledTimes(1);
  });

  test('after the 2nd miss the right card glows, until it is in its place', async () => {
    await openGame();
    await tap(wrong());
    await wait(2000);
    expect(glowing()).toEqual([]);
    await tap(free('O')[0]);
    await wait(2000);
    expect(glowing()).toEqual(['K']);
    await tapLetter('K');
    expect(glowing()).toEqual([]);
  });

  test.each(['speaks', 'missing'] as const)(
    'a double tap is one miss (the voice %s)',
    async (voice) => {
      await openGame(undefined, false);
      mockVoice = voice;
      await wait(4000);
      await tap(wrong(), wrong());
      await wait(200);
      await tap(wrong());
      await wait(3000);
      expect(glowing()).toEqual([]);
      expect(mockSequence).toHaveBeenCalledTimes(1);
    },
  );
});

test('more taps while a sound is said change nothing', async () => {
  await openGame();
  await tap(free('K')[0], free('O')[0], wrong());
  await tap(free('O')[0]);
  await tap(wrong());
  expect(mockLog).toEqual(['build-word', 'sound-k']);
  expect(cards().filter(isIn).map(letterOf)).toEqual(['K']);
});

test.each(['missing', 'stuck'] as const)(
  'when the voice is %s, the whole game can be played',
  async (voice) => {
    mockVoice = voice;
    await openGame(undefined, false);
    await wait(3500);
    for (const end of ['Dalje', AGAIN]) {
      for (const letter of glyphs()) {
        await tap(free(letter)[0]);
        await wait(3500);
      }
      await wait(60_000);
      expect(!!button(end)).toBe(true);
      if (end === 'Dalje') await tap(button(end)!);
      await wait(3500);
    }
  },
);

test('"Dalje" and "Još jednom" work once, also with a double tap', async () => {
  await openGame();
  await build();
  await hearWord();
  const next = button('Dalje')!;
  await tap(next, next);
  expect(mockScene.word).toBe('MAČAK');
  await wait(1000);
  await build();
  await hearWord();
  const again = button(AGAIN)!;
  mockLog = [];
  await tap(again, again);
  expect(mockLog).toEqual(['build-word']);
  expect(mockScene).toMatchObject({ word: 'KONJ', still: true });
  expect(cards().filter(isIn)).toHaveLength(0);
});

test('"Još jednom" takes other words when there are enough', async () => {
  await openGame(['KONJ', 'MAČAK', 'SAT', 'MAMA']);
  const played: string[] = [];
  for (let word = 0; word < 4; word++) {
    played.push(mockScene.word);
    await build();
    await hearWord();
    await tap((button('Dalje') ?? button(AGAIN))!);
    await wait(1000);
  }
  expect(played.sort()).toEqual(['KONJ', 'MAMA', 'MAČAK', 'SAT'].sort());
});

describe('after the background', () => {
  async function leaveAndReturn() {
    await turn('background');
    const soFar = mockLog.length;
    await wait(20_000);
    expect(mockLog).toHaveLength(soFar); // silent while away
    mockLog = [];
    await turn('active');
  }

  test('a question that was cut off is asked again, and nothing opens before', async () => {
    await openGame(undefined, false);
    await leaveAndReturn();
    expect(mockLog).toEqual(['build-word']);
    await tap(free('K')[0]);
    expect(mockLog).toHaveLength(1);
  });

  test('a miss does not come back, only the question', async () => {
    await openGame();
    await tapLetter('K');
    await tap(wrong());
    await leaveAndReturn();
    expect(mockLog).toEqual(['build-next']);
    expect(shown()).not.toContain('Skoro!');
    expect(mockSequence).toHaveBeenCalledTimes(1);
    expect(cards().filter(isIn).map(letterOf)).toEqual(['K']);
  });

  test('the last card is not said again: the word sounds out', async () => {
    await openGame();
    await tapLetter('K');
    await tapLetter('O');
    await tap(free('NJ')[0]);
    await leaveAndReturn();
    await hearWord();
    expect(mockLog).toEqual(['sound-k', 'sound-o', 'sound-nj', 'magic-konj', 'bravo']);
  });

  test('the end stays silent, with its button', async () => {
    await openGame();
    await build();
    await hearWord();
    await tap(button('Dalje')!);
    await wait(1000);
    await build();
    await hearWord();
    await leaveAndReturn();
    await wait(20_000);
    expect(mockLog).toEqual([]);
    expect(!!button(AGAIN)).toBe(true);
  });
});

test('the house leads to the page "Igre", is silent then and saves nothing', async () => {
  await openGame();
  const before = await loadProgress();
  await tap(free('K')[0]);
  await tap(button(HOUSE)!);
  mockLog = [];
  await wait(20_000);
  expect(shown()).toContain('the page');
  expect(mockLog).toEqual([]);
  expect(await loadProgress()).toEqual(before);
});

test('the house of the finished word leads there too', async () => {
  await openGame();
  await build();
  await hearWord();
  await tap(button('Natrag')!);
  await wait(500);
  expect(shown()).toContain('the page');
});

test('with reduced motion nothing shakes or flies, and the game works', async () => {
  mockStill = true;
  await openGame();
  await tap(wrong());
  await wait(2000);
  await build();
  expect(mockSequence).not.toHaveBeenCalled();
  expect(mockTiming).not.toHaveBeenCalled();
  await hearWord();
  expect(!!button('Dalje')).toBe(true);
});

test('with one finished word it is closed', async () => {
  await openGame(['KONJ']);
  expect(cards()).toHaveLength(0);
});
