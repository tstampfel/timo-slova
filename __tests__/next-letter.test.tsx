import { act, type ReactNode, useEffect as mockUseEffect, useState as mockUseState } from 'react';
import { AppState, type AppStateStatus, StyleSheet } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import LettersScreen from '../app/letters';
import NumbersScreen from '../app/numbers';
import { LETTER_ORDER } from '../src/engine/session';
import { POP_PEAK, PULSE_PEAK, ROAD_PARTS, TIMO_SPOTS } from '../src/map/layout';
import { WORLDS } from '../src/map/lettersMap';
import { useInvitation } from '../src/map/useInvitation';
import { currentProgress } from '../src/storage/currentProgress';
import type { Progress } from '../src/types';
import { sayAll, stop } from '../src/voice';

// What the maps show after a lesson, step by step: see src/map/useShow.ts.

let mockFocused: boolean;
let mockStill = false;
const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({
  useIsFocused: () => mockFocused,
  useFocusEffect: (effect: () => () => void) =>
    mockUseEffect(() => (mockFocused ? effect() : undefined), [mockFocused, effect]),
  useRouter: () => ({ navigate: mockNavigate, dismissTo: jest.fn() }),
}));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: ({ children }: { children: ReactNode }) => children,
  Circle: () => null,
  Group: ({ children }: { children: ReactNode }) => children,
  Path: 'Path',
  DashPathEffect: () => null,
}));
// Every animation is at its biggest or farthest point at once: the first step of a sequence.
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: 'AnimatedView' },
  Easing: { in: jest.fn(), out: jest.fn(), inOut: jest.fn(), quad: jest.fn() },
  cancelAnimation: jest.fn(),
  useAnimatedStyle: (style: () => object) => ({ now: style }),
  useReducedMotion: () => mockStill,
  useSharedValue: (start: number) =>
    mockUseState(() => {
      let value = start;
      let from = start;
      const set = (next: number) => {
        from = value;
        value = next;
      };
      return { get: () => value, set, from: () => from };
    })[0],
  withDelay: (_: number, to: number) => to,
  withRepeat: (to: number) => to,
  withSequence: (first: number) => first,
  withTiming: (to: number) => to,
}));
jest.mock('../src/voice', () => ({ sayAll: jest.fn(async () => {}), stop: jest.fn() }));
// The offers of the maps are in games-page.test.tsx. Here the tests put in their own, or none.
let mockOffer: (() => void) | undefined;
jest.mock('../src/map/useInvitation', () => {
  const real = jest.requireActual('../src/map/useInvitation');
  return {
    useInvitation: (invitation: object) => real.useInvitation({ ...invitation, offer: mockOffer }),
  };
});
jest.mock('../src/voice/canSay', () => ({ canSay: () => true }));
jest.mock('../src/map/MachineCard', () => ({ MachineCard: () => null }));
jest.mock('../src/timo/BobbingTimo', () => ({
  BobbingTimo: ({ mood }: { mood: string }) => `timo ${mood}`,
}));
jest.mock('../src/storage/currentProgress', () => ({ currentProgress: jest.fn() }));

const NUMBER_ORDER = [
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 10],
  ...[11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
];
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

// A space that does not break is read as a space: see BubbleText.
const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node.replaceAll('\u00A0', ' ') : node.children.map(text).join('');
const all = () => text(root.container);
const labelled = (label: string) =>
  root.container.queryAll((n) => n.props.accessibilityLabel === label)[0];
/** Any touch on the map, also where nothing is. */
const touch = () =>
  act(async () => root.container.queryAll((n) => n.props.onTouchStart)[0].props.onTouchStart());
async function tap(label: string) {
  await touch();
  await act(async () => labelled(label).props.onClick());
}
const said = () => jest.mocked(sayAll).mock.calls.map(([[id]]) => id);
const DARK = '#12304A';
const world = () =>
  WORLDS.map(({ name }) => name).filter(
    (name) => StyleSheet.flatten(labelled(`Svijet ${name}`).props.style).backgroundColor === DARK,
  );
/** The background of the circle of a letter. */
const color = (letter: string) =>
  labelled(`Slovo ${letter}`)
    .queryAll((n) => !!StyleSheet.flatten(n.props.style)?.backgroundColor)
    .map((n) => StyleSheet.flatten(n.props.style))
    .map(({ backgroundColor, width }) => [backgroundColor, width])[0];
type Moving = { transform: { scale?: number; translateY?: number }[] };
const styleNow = (node: TestInstance) =>
  (StyleSheet.flatten(node.props.style) as unknown as { now: () => Moving }).now().transform;
/** How big something gets in its bounce or pop: 1 when it does not move. */
const biggest = (label: string) =>
  styleNow(labelled(label).queryAll((n) => n.type === 'AnimatedView')[0])[0].scale;
const cardSize = (name: string) => styleNow(labelled(`Svijet ${name}`).parent!)[0].scale;
const timoHeight = () => styleNow(labelled('Timo').parent!)[1].translateY;
const paths = (node: TestInstance) => node.queryAll((n) => n.type === 'Path');
const wheel = (value: number) => paths(labelled(`Broj ${value}`)).at(-2)!.props.color;
/** The yellow part of the road, from 0 to 1. */
const roadEnd = () => paths(root.container).find((n) => n.props.strokeWidth === 22)?.props.end;
const road = () => roadEnd().get();
/** Where its last movement began. The same as `road` when it did not move. */
const roadFrom = () => roadEnd().from();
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
  mockOffer = undefined;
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
  expect(all()).not.toContain('Novo slovo!'); // he is still in the air
  expect(labelled('Kreni!')).toBeUndefined();
  await wait(398);
  expect(all()).not.toContain('Novo slovo!');
  await wait(1);
  expect(all()).toContain('Novo slovo!\nDodirni ga!');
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

test('with reduced motion the bubble comes with his words, because he does not hop', async () => {
  mockStill = true;
  try {
    await openLetters(1);
    await play(() => finish('T'));
    await wait(1749);
    expect(all()).not.toContain('Novo slovo!');
    await wait(1);
    expect(all()).toContain('Novo slovo!\nDodirni ga!');
    expect(labelled('Kreni!')).toBeUndefined();
  } finally {
    mockStill = false;
  }
});

test('a hard letter that comes back is not called new', async () => {
  await openLetters(1);
  await play(() => finish('T', 4));
  await wait(3000);
  expect(color('T')).toEqual([YELLOW, 152]);
  expect(said()).toEqual(['again-letter']);
  expect(all()).toContain('Vježbajmo ovo slovo!\nDodirni ga!');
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

test('each step moves only its own part: T bounces, the road fills, A pops, Timo hops', async () => {
  await openLetters(1);
  expect(road()).toBe(ROAD_PARTS[1]);
  await play(() => finish('T'));
  const parts = () => [biggest('Slovo T'), road(), biggest('Slovo A'), timoHeight()];
  const [T, A] = [TIMO_SPOTS[1].y, TIMO_SPOTS[2].y];
  const popped = POP_PEAK * PULSE_PEAK;
  expect(parts()).toEqual([1, ROAD_PARTS[1], 1, T]);
  await wait(400);
  expect(parts()).toEqual([1.2, ROAD_PARTS[1], 1, T]);
  await wait(300);
  expect(parts()).toEqual([1.2, ROAD_PARTS[2], 1, T]);
  expect(roadFrom()).toBe(ROAD_PARTS[1]);
  await wait(500);
  expect(parts()).toEqual([1.2, ROAD_PARTS[2], popped, T]);
  await wait(550);
  expect(parts()).toEqual([1.2, ROAD_PARTS[2], popped, A - 90]);
});

test('only the card of the next world bounces, after the letter', async () => {
  await openLetters(4);
  await play(() => finish('O'));
  await wait(650);
  expect([cardSize('Raketa'), cardSize('Garaža')]).toEqual([1, 1]);
  await wait(50);
  expect([cardSize('Raketa'), cardSize('Garaža')]).toEqual([1, 1.2]);
});

test('a tap on the card of the finished world does not stop the move to the next one', async () => {
  await openLetters(4);
  await play(() => finish('O'));
  await wait(700);
  await tap('Svijet Raketa');
  await wait(3000);
  expect(world()).toEqual(['Garaža']);
  expect(labelled('Kreni!')).toBeDefined();
  expect(said()).toEqual(['next-letter']);
});

test('the later letters of the finished world stay until the map moves to a hard letter', async () => {
  await openLetters(5);
  finish('E');
  await play(() => {
    finish('U');
    finish('I', 4);
  });
  const letters = () => text(root.container).split('Blizanci')[1];
  expect(letters()).toContain('EUSL');
  await wait(1050);
  expect(letters()).toContain('EUSL');
  await wait(50);
  expect(world()).toEqual(['Raketa']);
  expect(letters()).toContain('ITAMO');
  await tap('Svijet Garaža'); // now it is a world like any other, with only its finished letters
  expect(letters()).toContain('EU');
  expect(letters()).not.toContain('EUS');
});

test('a touch that stays on the map starts the wait again, and it stays at three lines', async () => {
  await openLetters(1);
  await play(() => finish('T'));
  await wait(1800);
  expect(said()).toHaveLength(1);
  await wait(7000);
  await touch();
  await wait(7900);
  expect(said()).toHaveLength(1);
  await wait(150);
  expect(said()).toHaveLength(2);
  await wait(11_000);
  await touch();
  await wait(11_900);
  expect(said()).toHaveLength(2);
  await wait(150);
  expect(said()).toHaveLength(3);
  await touch();
  await wait(60_000);
  expect(said()).toHaveLength(3);
});

test('a visit that is over is not spoken for, also when the progress comes late', async () => {
  await openLetters(1);
  await play(() => finish('T'));
  await wait(600);
  await tap('Slovo A'); // before the hop, so nothing was said yet
  jest
    .mocked(currentProgress)
    .mockImplementation(() => new Promise((done) => setTimeout(() => done(progress), 300)));
  await play(() => finish('A'));
  await wait(300 + 1700);
  expect(said()).toEqual([]);
  await wait(60_000);
  expect(said()).toHaveLength(3);
});

test.each(WORLDS.map(({ name, letters }) => [name, letters] as const))(
  'in %s the road is filled up to each next letter, and to the last one when it is finished',
  async (name, letters) => {
    await openLetters(LETTER_ORDER.indexOf(letters[0]));
    for (const [i, letter] of letters.entries()) {
      expect(road()).toBe(ROAD_PARTS[i]);
      await show(false);
      finish(letter);
      await show();
      if (i === letters.length - 1) break;
      await wait(2500); // the whole show
    }
    await wait(500); // the last letter turns green, and the map is still in this world
    expect(world()).toEqual([name]);
    expect(road()).toBe(ROAD_PARTS[letters.length - 1]);
  },
);

test('the road of another world is there at once, and only its own step moves it', async () => {
  await openLetters(4);
  await play(() => finish('O'));
  expect(road()).toBe(ROAD_PARTS[4]);
  await wait(1100);
  expect(world()).toEqual(['Garaža']);
  expect([roadFrom(), road()]).toEqual([ROAD_PARTS[0], ROAD_PARTS[0]]);
  await wait(3000);
  await tap('Svijet Raketa');
  expect([roadFrom(), road()]).toEqual([ROAD_PARTS[4], ROAD_PARTS[4]]);
  await tap('Svijet Garaža');
  expect([roadFrom(), road()]).toEqual([ROAD_PARTS[0], ROAD_PARTS[0]]);
});

describe('an offer that changes during a visit', () => {
  // After the first line of a visit that begins with the show, on every kind of map.
  const lessons: [string, () => Promise<void>][] = [
    ['the letters map', () => openLetters(1).then(() => play(() => finish('T')))],
    ['the change of a world', () => openLetters(4).then(() => play(() => finish('O')))],
    ['the numbers map', () => openNumbers(1).then(() => play(() => finishNumber(2)))],
  ];
  const openings: [string, () => Promise<void>][] = [
    ['the letters map', () => openLetters(2)],
    ['the numbers map', () => openNumbers(2)],
  ];
  /** An offer that is gone as soon as it was made, as when a game is no longer due. */
  const once = () => {
    const made = jest.fn(() => (mockOffer = undefined));
    mockOffer = made;
    return made;
  };
  /** A long time, with touches, which start every wait again. */
  async function waitLong() {
    await wait(30_000);
    await touch();
    await wait(30_000);
  }

  test.each([...lessons, ...openings])(
    '%s: after it was made and went away nothing more is said, and the wave goes on',
    async (_, open) => {
      const made = once();
      await open();
      while (!made.mock.calls.length) await wait(50);
      expect(all()).toContain('timo cheer');
      await wait(1000);
      expect(all()).toContain('timo cheer');
      await waitLong();
      expect(made).toHaveBeenCalledTimes(1);
      expect(said()).toEqual([expect.stringMatching(/^next-/), 'offer-game']);
    },
  );

  test.each(lessons)('%s: it comes after the second or third line, too late', async (_, open) => {
    await open();
    while (said().length < 2) await wait(50);
    const late = jest.fn();
    mockOffer = late;
    await touch();
    await waitLong();
    expect(said()).toHaveLength(3);
    mockOffer = undefined;
    await touch();
    mockOffer = late;
    await waitLong();
    expect(late).not.toHaveBeenCalled();
    expect(said()).toHaveLength(3);
  });

  test.each(lessons)('%s: a new function in every render is made once', async (_, open) => {
    const made = jest.fn();
    await open();
    while (!said().length) await wait(50);
    for (let i = 0; i < 7; i++) {
      mockOffer = () => made();
      await show(); // renders again, without a touch
      await wait(1000);
    }
    expect(made).not.toHaveBeenCalled();
    await wait(1100);
    expect(made).toHaveBeenCalledTimes(1);
    mockOffer = () => made();
    await touch();
    await waitLong();
    expect(made).toHaveBeenCalledTimes(1);
    expect(said()).toEqual([expect.stringMatching(/^next-/), 'offer-game']);
  });
});

describe('the numbers map', () => {
  test('each step changes only its own number', async () => {
    await openNumbers(1);
    await play(() => finishNumber(2));
    const parts = () => [wheel(2), biggest('Broj 2'), wheel(3), biggest('Broj 3'), timoHeight()];
    const popped = 1.15 * POP_PEAK * PULSE_PEAK;
    const PALE_WHEEL = '#D3DEE4';
    expect(parts()).toEqual([YELLOW, 1, PALE_WHEEL, 1, 264]);
    await wait(400);
    expect(parts()).toEqual([GREEN, 1.2, PALE_WHEEL, 1, 264]);
    await wait(300);
    expect(parts()).toEqual([GREEN, 1.2, YELLOW, popped, 264]);
    await wait(550);
    expect(parts()).toEqual([GREEN, 1.2, YELLOW, popped, 264 - 90]);
  });

  test('a touch starts the wait again here too', async () => {
    await openNumbers(1);
    await play(() => finishNumber(2));
    await wait(8300);
    await touch();
    await wait(7900);
    expect(said()).toHaveLength(1);
    await wait(150);
    expect(said()).toHaveLength(2);
  });

  test('pops up the next number, and all three start the session', async () => {
    await openNumbers(5);
    await play(() => finishNumber(6));
    expect(labelled('Kreni!')).toBeUndefined();
    await wait(1250);
    await wait(1);
    expect(said()).toEqual(['next-number']);
    await wait(400);
    expect(all()).toContain('Novi broj!\nDodirni ga!');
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
    await openNumbers(20);
    await wait(60_000);
    expect(said()).toEqual(['next-number']);
    await play(() => finishNumber(20));
    await wait(60_000);
    expect(said()).toEqual([]);
    expect(labelled('Kreni!')).toBeUndefined();
  });
});

test('an offer takes the place of the repeats, once', async () => {
  const offer = jest.fn();
  mockOffer = offer;
  const visit = {};
  function Map() {
    useInvitation({ visit, line: 'next-letter', ready: true, repeat: true });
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
  expect(said()).toEqual(['next-letter', 'offer-game']);
});
