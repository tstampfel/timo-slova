import { act, useEffect as mockUseEffect } from 'react';
import { StyleSheet } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import LettersScreen from '../app/letters';
import { LETTER_ORDER } from '../src/engine/session';
import { ROBOT_PEAK } from '../src/map/layout';
import { WORLDS } from '../src/map/lettersMap';
import { currentProgress } from '../src/storage/currentProgress';
import type { Progress } from '../src/types';

let mockFocused: boolean;
const mockNavigate = jest.fn();
const mockRepeat = jest.fn(); // the pulses, by their biggest size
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
jest.mock('../src/map/MapGames', () => ({
  MapGames: ({ section, onOpen }: { section: string; onOpen: (href: string) => void }) => {
    const { Pressable } = jest.requireActual('react-native');
    return <Pressable accessibilityLabel="Igre" onPress={() => onOpen(`/${section}`)} />;
  },
}));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: ({ children }: { children: React.ReactNode }) => children },
  cancelAnimation: jest.fn(),
  Easing: { in: jest.fn(), out: jest.fn(), inOut: jest.fn(), quad: jest.fn() },
  useAnimatedStyle: jest.fn(),
  useReducedMotion: () => false,
  useSharedValue: () => ({ get: jest.fn(), set: jest.fn() }),
  withDelay: jest.fn(),
  withRepeat: (to: number) => mockRepeat(to),
  withSequence: jest.fn(),
  withTiming: (to: number) => to,
}));
jest.mock('../src/voice', () => ({ sayAll: jest.fn(async () => {}), stop: jest.fn() }));
jest.mock('../src/voice/recordings', () => ({ recordings: new Map() }));
jest.mock('../src/timo/BobbingTimo', () => ({ BobbingTimo: () => 'timo' }));
jest.mock('../src/storage/currentProgress', () => ({ currentProgress: jest.fn() }));

const DAY = 24 * 60 * 60 * 1000;
let day: number;
let now: number;
let progress: Progress;
let root: Root;

/** As at the end of a lesson. */
function finish(letter: string, misses = 0) {
  const lastSeen = new Date(Date.UTC(2030, 0, 1) + day++ * DAY).toISOString();
  progress.glyphs[letter] = { done: true, missesPerStroke: [misses], lastSeen };
}
async function render(focused = true) {
  mockFocused = focused;
  await act(async () => root.render(<LettersScreen />));
}
/** The first `count` letters are finished, and the map has been open for a while. */
async function open(count: number, change = () => {}) {
  LETTER_ORDER.slice(0, count).forEach((letter) => finish(letter));
  change();
  await render();
  now += 1000;
}
/** The lesson covers the map, and then the child comes back. */
async function playAndReturn(change = () => {}) {
  await render(false);
  change();
  await render();
  now += 1000;
}

const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(text).join('');
const labelled = (label: string) =>
  root.container.queryAll((n) => n.props.accessibilityLabel === label)[0];
const style = (node: TestInstance) => StyleSheet.flatten(node.props.style);
const tap = (label: string) => act(async () => labelled(label).props.onClick?.());

const card = (world: string) => labelled(`Svijet ${world}`);
/** The world with the dark card. */
const shown = () =>
  ['Raketa', 'Garaža', 'Šuma', 'Farma', 'Zmajevo brdo', 'Selo kapa', 'Blizanci'].filter(
    (world) => style(card(world)).backgroundColor === '#12304A',
  );
const buttons = () =>
  root.container
    .queryAll((n) => /^(Slovo|Timo)/.test(n.props.accessibilityLabel ?? ''))
    .map((n) => n.props.accessibilityLabel);

beforeEach(() => {
  jest.clearAllMocks();
  day = 0;
  now = 10_000;
  jest.spyOn(performance, 'now').mockImplementation(() => now);
  progress = { version: 1, glyphs: {}, words: [], numbers: [], hand: 'right' };
  jest.mocked(currentProgress).mockImplementation(async () => progress);
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  root = createRoot();
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.restoreAllMocks();
});

const lesson = (glyph: string, rest?: string) => ({
  pathname: '/lesson/[glyph]',
  params: rest === undefined ? { glyph } : { glyph, rest },
});

test('with 9 finished letters T is played alone and the map returns to its world', async () => {
  await open(9);
  expect(shown()).toEqual(['Šuma']);

  await tap('Svijet Raketa');
  expect(shown()).toEqual(['Raketa']);
  expect(buttons()).toEqual(['Slovo I', 'Slovo T', 'Slovo A', 'Slovo M', 'Slovo O']);
  expect(text(root.container)).not.toContain('timo');

  await tap('Slovo T');
  expect(mockNavigate.mock.calls).toEqual([[lesson('T')]]);
  await playAndReturn(() => finish('T'));
  expect(shown()).toEqual(['Raketa']);

  await tap('Svijet Šuma'); // the framed card goes back
  expect(shown()).toEqual(['Šuma']);
  await tap('Slovo N');
  expect(mockNavigate).toHaveBeenLastCalledWith(lesson('N', 'I'));
});

test('the current world keeps its yellow frame, and only closed worlds are pale', async () => {
  await open(9);
  await tap('Svijet Garaža');
  const frames = ['Raketa', 'Garaža', 'Šuma', 'Farma'].map((world) => {
    const { borderWidth, borderColor, opacity } = style(card(world));
    return [borderWidth, borderColor, opacity];
  });
  expect(frames).toEqual([
    [undefined, undefined, undefined],
    [undefined, undefined, undefined],
    [5, '#FFC533', undefined],
    [undefined, undefined, 0.6],
  ]);
});

test('a closed world does nothing', async () => {
  await open(9);
  await tap('Svijet Farma');
  expect(shown()).toEqual(['Šuma']);
});

test('a finished letter in the current world is played alone too', async () => {
  await open(3);
  await tap('Slovo T');
  expect(mockNavigate).toHaveBeenLastCalledWith(lesson('T'));
});

test('a picked letter that moves the current world does not move the map', async () => {
  await open(LETTER_ORDER.length, () => ['I', 'T', 'A', 'M'].forEach((id) => finish(id)));
  expect(shown()).toEqual(['Raketa']); // O was seen longest ago, then E
  await tap('Slovo O');
  await playAndReturn(() => finish('O'));
  expect(style(card('Garaža')).borderColor).toBe('#FFC533');
  expect(shown()).toEqual(['Raketa']);
});

test('after a whole session the map shows the current world again', async () => {
  await open(9);
  await tap('Svijet Garaža');
  await tap('Slovo U');
  await playAndReturn(() => finish('U', 4)); // hard now, so its world is the current one
  expect(shown()).toEqual(['Garaža']);
  expect(style(card('Garaža')).borderColor).toBe('#FFC533');

  await tap('Slovo U'); // yellow now: the whole session
  expect(mockNavigate).toHaveBeenLastCalledWith(lesson('U', 'N'));
  await playAndReturn(() => {
    finish('U');
    finish('N');
  });
  expect(shown()).toEqual(['Šuma']);
});

test('an earlier world shows only its finished letters', async () => {
  await open(7, () => finish('T', 4));
  expect(shown()).toEqual(['Raketa']);
  await tap('Svijet Garaža');
  expect(buttons()).toEqual(['Slovo E', 'Slovo U']);
});

test('with all letters finished Timo starts the session and the letter below him opens alone', async () => {
  await open(LETTER_ORDER.length);
  expect(buttons()).toEqual(['Slovo I', 'Slovo T', 'Slovo A', 'Slovo M', 'Slovo O', 'Timo']);
  await tap('Slovo I');
  expect(mockNavigate).toHaveBeenLastCalledWith(lesson('I'));
  await playAndReturn();
  await tap('Timo');
  expect(mockNavigate).toHaveBeenLastCalledWith(lesson('I', 'T'));
});

test.each(['Slovo T', 'Timo', 'Čarobna riječ', 'Igre', 'Radionica'])(
  'after a tap on %s the map takes no other tap until it is shown again',
  async (first) => {
    await open(LETTER_ORDER.length, () => {
      progress.words.push('TATA');
    });
    const others = ['Slovo A', 'Timo', 'Čarobna riječ', 'Igre', 'Radionica', 'Svijet Garaža'];
    await tap(first);
    for (const other of others) await tap(other);
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(shown()).toEqual(['Raketa']);

    await playAndReturn();
    await tap('Slovo A');
    expect(mockNavigate).toHaveBeenCalledTimes(2);
  },
);

test('a late tap on the way back opens no letter and no world', async () => {
  await open(9);
  await tap('Svijet Raketa');
  await playAndReturn();
  now -= 600; // 400 ms after the return
  await tap('Slovo T');
  await tap('Radionica');
  await tap('Svijet Šuma');
  expect(mockNavigate).not.toHaveBeenCalled();
  expect(shown()).toEqual(['Raketa']);
});

describe('the robot card', () => {
  /** The worlds with a yellow dot. */
  const dots = () =>
    WORLDS.map(({ name }) => name).filter(
      (name) => card(name).queryAll((n) => style(n).width === 18).length > 0,
    );

  test('counts the parts of the shown world, and opens its workshop', async () => {
    await open(7, () => {
      progress.robotParts = ['I', 'T', 'A', 'M', 'O', 'E', 'U'];
      progress.robotsAwake = ['Raketa'];
    });
    expect(text(root.container)).toContain('2 od 4 dijela');
    expect(dots()).toEqual([]);
    expect(mockRepeat).not.toHaveBeenCalledWith(ROBOT_PEAK);
    await tap('Svijet Raketa');
    expect(text(root.container)).toContain('5 od 5 dijelova');

    await tap('Radionica');
    const workshop = { pathname: '/workshop/[world]', params: { world: 'Raketa' } };
    expect(mockNavigate).toHaveBeenLastCalledWith(workshop);
    await playAndReturn();
    expect(shown()).toEqual(['Raketa']);
  });

  test('pulses while parts from before the update wait, and their worlds have a dot', async () => {
    await open(7);
    expect(text(root.container)).toContain('0 od 4 dijela');
    expect(dots()).toEqual(['Raketa', 'Garaža']);
    expect(mockRepeat).toHaveBeenCalledWith(ROBOT_PEAK);
    await playAndReturn(() => {
      progress.robotParts = ['E', 'U'];
    });
    expect(text(root.container)).toContain('2 od 4 dijela');
    expect(dots()).toEqual(['Raketa']);
  });

  test('has the same signs for a robot that sleeps, and wakes it up at once', async () => {
    await open(9, () => {
      progress.robotParts = LETTER_ORDER.slice(0, 9);
      progress.robotsAwake = ['Raketa'];
    });
    expect(dots()).toEqual(['Garaža']);
    await tap('Svijet Raketa');
    expect(mockRepeat).not.toHaveBeenCalledWith(ROBOT_PEAK);
    await tap('Svijet Garaža');
    expect(mockRepeat).toHaveBeenCalledWith(ROBOT_PEAK);

    await tap('Radionica');
    const robot = { pathname: '/robot/[world]', params: { world: 'Garaža' } };
    expect(mockNavigate).toHaveBeenLastCalledWith(robot);
    await playAndReturn(() => {
      progress.robotsAwake = ['Raketa', 'Garaža'];
    });
    expect(shown()).toEqual(['Garaža']);
    expect(dots()).toEqual([]);
    now += 1000;
    await tap('Radionica');
    const workshop = { pathname: '/workshop/[world]', params: { world: 'Garaža' } };
    expect(mockNavigate).toHaveBeenLastCalledWith(workshop);
  });
});
