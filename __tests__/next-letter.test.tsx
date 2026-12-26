import { act, useEffect as mockUseEffect, type ReactNode } from 'react';
import { AppState, type AppStateStatus, StyleSheet } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import LettersScreen from '../app/letters';
import NumbersScreen from '../app/numbers';
import { LETTER_ORDER } from '../src/engine/session';
import { useInvitation } from '../src/map/useInvitation';
import { currentProgress } from '../src/storage/currentProgress';
import type { Progress } from '../src/types';
import { sayAll, stop } from '../src/voice';

// What the maps show after a lesson, step by step: see src/map/useShow.ts.

let mockFocused: boolean;
const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({
  useIsFocused: () => mockFocused,
  useFocusEffect: (effect: () => () => void) =>
    mockUseEffect(() => (mockFocused ? effect() : undefined), [mockFocused, effect]),
  useRouter: () => ({ navigate: mockNavigate, dismissTo: jest.fn() }),
}));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: () => null,
  Circle: () => null,
  Group: () => null,
  Path: () => null,
}));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: ({ children }: { children: ReactNode }) => children },
  Easing: { in: jest.fn(), out: jest.fn(), inOut: jest.fn(), quad: jest.fn() },
  useAnimatedStyle: jest.fn(),
  useReducedMotion: () => false,
  useSharedValue: () => ({ get: jest.fn(), set: jest.fn() }),
  withDelay: jest.fn(),
  withRepeat: jest.fn(),
  withSequence: jest.fn(),
  withTiming: jest.fn(),
}));
jest.mock('../src/voice', () => ({ sayAll: jest.fn(async () => {}), stop: jest.fn() }));
jest.mock('../src/voice/canSay', () => ({ canSay: () => true }));
jest.mock('../src/map/MachineCard', () => ({ MachineCard: () => null }));
jest.mock('../src/timo/BobbingTimo', () => ({
  BobbingTimo: ({ mood }: { mood: string }) => `timo ${mood}`,
}));
jest.mock('../src/storage/currentProgress', () => ({ currentProgress: jest.fn() }));

const NUMBER_ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 10];
let progress: Progress;
let day: number;
let root: Root;
let appState: (state: AppStateStatus) => void;

function finish(id: string, misses = 0) {
  const lastSeen = new Date(Date.UTC(2030, 0, 1 + day++)).toISOString();
  progress.glyphs[id] = { done: true, missesPerStroke: [misses], lastSeen };
}
const finishNumber = (value: number) => {
  String(value)
    .split('')
    .forEach((id) => finish(id));
  progress.numbers.push(value);
};

/** In small steps, so the screen can start new timers on the way. */
async function wait(ms: number) {
  for (let left = ms; left > 0; left -= 50) {
    await act(async () => jest.advanceTimersByTime(Math.min(left, 50)));
  }
}
let screen: 'letters' | 'numbers';
async function show(focused = true) {
  mockFocused = focused;
  // A new element, so the screen renders again and reads the focus.
  const Screen = screen === 'numbers' ? NumbersScreen : LettersScreen;
  await act(async () => root.render(<Screen />));
}
async function openLetters(count: number) {
  screen = 'letters';
  LETTER_ORDER.slice(0, count).forEach((id) => finish(id));
  await show();
}
async function openNumbers(count: number) {
  screen = 'numbers';
  NUMBER_ORDER.slice(0, count).forEach(finishNumber);
  await show();
}
/** A lesson covers the map for a while, and then the child comes back. */
async function play(change: () => void) {
  await show(false);
  await wait(30_000);
  change();
  jest.mocked(sayAll).mockClear();
  await show();
}

const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(text).join('');
const all = () => text(root.container);
const labelled = (label: string) =>
  root.container.queryAll((n) => n.props.accessibilityLabel === label)[0];
const tap = (label: string) => act(async () => labelled(label).props.onClick());
const said = () => jest.mocked(sayAll).mock.calls.map(([[id]]) => id);
const DARK = '#12304A';
const world = () =>
  ['Raketa', 'Garaža', 'Šuma'].filter(
    (name) => StyleSheet.flatten(labelled(`Svijet ${name}`).props.style).backgroundColor === DARK,
  );
/** The background of the circle of a letter. */
const color = (letter: string) =>
  labelled(`Slovo ${letter}`)
    .queryAll((n) => !!StyleSheet.flatten(n.props.style)?.backgroundColor)
    .map((n) => StyleSheet.flatten(n.props.style))
    .map(({ backgroundColor, width }) => [backgroundColor, width])[0];
const GREEN = '#1F8A6D';
const YELLOW = '#FFC533';
const PALE = '#D9ECF5';

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    appState = listener as typeof appState;
    return { remove: jest.fn() } as never;
  });
  day = 0;
  progress = { version: 1, glyphs: {}, words: [], numbers: [], hand: 'right' };
  jest.mocked(currentProgress).mockImplementation(async () => progress);
  root = createRoot();
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('after a lesson the steps run in order: green, path, pop, Timo, "Kreni!"', async () => {
  await openLetters(1);
  await play(() => finish('T'));
  expect([color('T'), color('A')]).toEqual([
    [YELLOW, 104],
    [PALE, 104],
  ]);
  await wait(400);
  expect([color('T'), color('A')]).toEqual([
    [GREEN, 104],
    [PALE, 104],
  ]);
  await wait(300 + 499); // the path
  expect(color('A')).toEqual([PALE, 104]);
  await wait(1);
  expect(color('A')).toEqual([YELLOW, 152]);
  await wait(549);
  expect(said()).toEqual([]);
  await wait(1);
  await wait(1); // his line starts in a timer of its own
  expect(said()).toEqual(['next-letter']);
  expect(all()).toContain('Novo slovo! Dodirni ga!');
  expect(labelled('Kreni!')).toBeUndefined();
  await wait(400);
  expect(labelled('Kreni!')).toBeDefined();
});

test.each([
  ['Slovo A', 500], // before the path is filled
  ['Timo', 800],
  ['Slovo A', 1300], // in the pop
  ['Timo', 1900],
  ['Kreni!', 2200],
])('a tap on %s after %i ms starts the session at once', async (label, ms) => {
  await openLetters(1);
  await play(() => finish('T'));
  await wait(ms);
  await tap(label);
  expect(mockNavigate.mock.calls).toEqual([
    [{ pathname: '/lesson/[glyph]', params: { glyph: 'A', rest: 'I' } }],
  ]);
  expect(stop).toHaveBeenCalled(); // before the lesson talks
  await show(false);
  const count = said().length;
  await wait(60_000);
  expect(said()).toHaveLength(count);
});

test('without a tap Timo waves and says it after 8 and 20 seconds, and then he is quiet', async () => {
  await openLetters(1);
  await play(() => finish('T'));
  await wait(1751);
  expect(said()).toHaveLength(1);
  expect(all()).toContain('timo show');
  await wait(7900);
  expect(said()).toHaveLength(1);
  await wait(200);
  expect(said()).toHaveLength(2);
  expect(all()).toContain('timo cheer');
  await wait(2000);
  expect(all()).toContain('timo show');
  await wait(10_000);
  expect(said()).toHaveLength(3);
  await wait(120_000);
  expect(said()).toHaveLength(3);
});

test('looking at another world or leaving the app never makes it more than three times', async () => {
  await openLetters(6);
  await play(() => finish('U'));
  for (let i = 0; i < 6; i++) {
    await wait(9000);
    await tap('Svijet Raketa');
    const count = said().length;
    await wait(9000);
    expect(said()).toHaveLength(count); // the yellow letter cannot be seen
    await tap('Svijet Garaža');
    await wait(9000);
    await act(async () => appState('background'));
    await act(async () => appState('active'));
  }
  await wait(60_000);
  expect(said()).toHaveLength(3);
});

test('a map opened normally has everything at once, and Timo says it once', async () => {
  await openLetters(2);
  expect(color('A')).toEqual([YELLOW, 152]);
  expect(labelled('Kreni!')).toBeDefined();
  await tap('Kreni!'); // too early: it was meant for the button of the screen before
  expect(mockNavigate).not.toHaveBeenCalled();
  await wait(60_000);
  expect(said()).toEqual(['next-letter']);
  await tap('Kreni!');
  expect(mockNavigate).toHaveBeenCalledTimes(1);
});

test('a lesson with nothing new is a normal opening', async () => {
  await openLetters(2);
  await play(() => finish('T'));
  expect(labelled('Kreni!')).toBeDefined();
  await wait(60_000);
  expect(said()).toEqual(['next-letter']);
});

test('at the end of a world the map stays there first, and then moves to the next one', async () => {
  await openLetters(4);
  await play(() => finish('O'));
  expect(world()).toEqual(['Raketa']);
  await wait(400);
  expect(color('O')).toEqual([GREEN, 104]);
  await wait(300 + 399); // the card of the next world bounces
  expect(world()).toEqual(['Raketa']);
  await wait(1);
  expect(world()).toEqual(['Garaža']);
  expect(color('E')).toEqual([YELLOW, 152]);
  await wait(950);
  await wait(1);
  expect(said()).toEqual(['next-letter']);
  await tap('Kreni!');
  expect(mockNavigate).toHaveBeenCalledWith({
    pathname: '/lesson/[glyph]',
    params: { glyph: 'E', rest: 'I' },
  });
});

test('in the world before, Timo already starts the next letter', async () => {
  await openLetters(4);
  await play(() => finish('O'));
  await wait(600);
  await tap('Timo');
  expect(mockNavigate.mock.calls[0][0].params.glyph).toBe('E');
});

test('a hard letter that comes back is not called new', async () => {
  await openLetters(1);
  await play(() => finish('T', 4));
  await wait(3000);
  expect(color('T')).toEqual([YELLOW, 152]);
  expect(said()).toEqual(['again-letter']);
  expect(all()).toContain('Vježbajmo ovo slovo! Dodirni ga!');
});

test('with no new letter left there is no "Kreni!", and Timo starts the practice', async () => {
  await openLetters(LETTER_ORDER.length - 1);
  await play(() => finish('DŽ'));
  await wait(60_000);
  expect(labelled('Kreni!')).toBeUndefined();
  expect(said()).toEqual([]);
  await tap('Timo');
  expect(mockNavigate.mock.calls[0][0].params).toEqual({ glyph: 'I', rest: 'T' });
});

describe('the numbers map', () => {
  test('pops up the next number, and all three start the session', async () => {
    await openNumbers(5);
    await play(() => finishNumber(6));
    expect(labelled('Kreni!')).toBeUndefined();
    await wait(1250);
    await wait(1);
    expect(said()).toEqual(['next-number']);
    await wait(400);
    expect(all()).toContain('Novi broj! Dodirni ga!');
    for (const label of ['Broj 7', 'Timo', 'Kreni!']) {
      mockNavigate.mockClear();
      await tap(label);
      expect(mockNavigate.mock.calls[0][0]).toEqual({
        pathname: '/number/[value]',
        params: { value: 7, rest: '1' },
      });
      await show(false);
      await show();
      await wait(600);
    }
  });

  test('the next number can be tapped before it pops up, and he speaks at most three times', async () => {
    await openNumbers(1);
    await play(() => finishNumber(2));
    await wait(60_000);
    expect(said()).toEqual(['next-number', 'next-number', 'next-number']);
    await play(() => finishNumber(3));
    await wait(600);
    await tap('Broj 4');
    expect(mockNavigate.mock.calls[0][0].params.value).toBe(4);
  });

  test('says it once when opened normally, and nothing when all are done', async () => {
    await openNumbers(10);
    await wait(60_000);
    expect(said()).toEqual(['next-number']);
    await play(() => finishNumber(10));
    await wait(60_000);
    expect(said()).toEqual([]);
    expect(labelled('Kreni!')).toBeUndefined();
  });
});

test('an offer takes the place of the repeats, once', async () => {
  const offer = jest.fn();
  const visit = {};
  function Map() {
    useInvitation({ visit, line: 'next-letter', ready: true, repeat: true, offer });
    return null;
  }
  mockFocused = true;
  await act(async () => root.render(<Map />));
  await wait(7999);
  expect(said()).toEqual(['next-letter']);
  expect(offer).not.toHaveBeenCalled();
  await wait(1);
  expect(offer).toHaveBeenCalledTimes(1);
  await act(async () => appState('background'));
  await act(async () => appState('active'));
  await wait(60_000);
  expect(offer).toHaveBeenCalledTimes(1);
  expect(said()).toEqual(['next-letter']);
});
