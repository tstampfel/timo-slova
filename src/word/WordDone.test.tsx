import { act, useEffect as mockUseEffect } from 'react';
import { BackHandler, StyleSheet as mockStyleSheet, type ViewStyle } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import { words } from '../../content/words';
import { WordDone } from './WordDone';

// The real confetti, on a drawing layer that only counts its pieces.
let mockPieces: { sprites: unknown[]; transforms: { x: number; y: number }[] } | null;
let mockCanvas: ViewStyle;
const mockOpened = jest.fn();
let mockLessMotion = false;
const mockClock = { setActive: jest.fn() };
jest.mock('../confetti/Sheet', () => ({
  ...jest.requireActual('../confetti/Sheet'),
  Sheet: () => null,
}));
jest.mock('@shopify/react-native-skia', () => ({
  Atlas: (props: NonNullable<typeof mockPieces>) => {
    mockUseEffect(() => {
      mockOpened();
      mockPieces = props;
      return () => {
        mockPieces = null;
      };
    });
    return 'confetti ';
  },
  // Only the confetti has a canvas of the whole screen here, all others are mocked or small.
  Canvas: ({ style, children }: { style: ViewStyle; children: React.ReactNode }) => {
    const flat = mockStyleSheet.flatten(style);
    if (flat?.position === 'absolute') mockCanvas = flat;
    return children;
  },
  Group: ({ children }: { children: React.ReactNode }) => children,
  Path: () => null,
  // The middle of every piece, as in Confetti.test.tsx.
  useRSXformBuffer: (count: number, modify: (place: unknown, i: number) => void) =>
    Array.from({ length: count }, (_, i) => {
      const middle = { x: 0, y: 0 };
      const set = (cos: number, sin: number, x: number, y: number) =>
        Object.assign(middle, { x: x + 48 * (cos - sin), y: y + 48 * (sin + cos) });
      modify({ set }, i);
      return middle;
    }),
  useTexture: () => null,
}));
jest.mock('react-native-reanimated', () => ({
  useDerivedValue: () => null,
  useFrameCallback: () => mockClock,
  useReducedMotion: () => mockLessMotion,
  useSharedValue: (initial: unknown) => ({ get: () => initial, set: jest.fn() }),
}));
jest.mock('../lesson/LessonScreen', () => ({ Hills: () => 'hills ' }));
jest.mock('../timo/Timo', () => ({ Timo: () => 'timo ' }));
jest.mock('./WordScene', () => ({ WordScene: () => 'scene ' }));
let mockSizes: number[] = [];
jest.mock('./LetterCard', () => ({
  LetterCard: ({ size }: { size: number }) => {
    mockSizes.push(size);
    return 'card ';
  },
}));

type Sounding = { lit: number[]; alive: boolean; over: boolean; onAgain?: () => void };
let mockSounding: Sounding = { lit: [], alive: false, over: false };
jest.mock('./useSounding', () => ({ useSounding: () => mockSounding }));

const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(text).join('');
const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

let root: Root;
const onLeave = jest.fn();
async function show(sounding: Sounding) {
  mockSounding = sounding;
  await act(async () => root.render(<WordDone word={words[0]} ink={[]} onLeave={onLeave} />));
}
const wholeWord = { lit: [0, 1, 2, 3], alive: false, over: false };
const alive = { lit: [], alive: true, over: false };
const onAgain = jest.fn();
const over = { lit: [], alive: true, over: true, onAgain };
const HIDDEN = { opacity: 0 };

/** Presses the button with this label or text. */
async function press(name: string) {
  const [button] = root.container.queryAll(
    (node) =>
      node.props.accessibilityRole === 'button' &&
      (node.props.accessibilityLabel === name || text(node).includes(name)),
  );
  await act(async () => button.props.onClick());
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockPieces = null;
  mockLessMotion = false;
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  root = createRoot();
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

test('the big confetti comes right after the whole word, behind everything but the land', async () => {
  await show(wholeWord);
  expect(mockPieces).toBeNull();
  await show(alive);
  expect(mockPieces!.sprites).toHaveLength(120);
  expect(text(root.container)).toMatch(/^hills confetti .*timo scene card /);
});

test('it plays once, also when Dalje appears while it falls', async () => {
  await show(alive);
  await wait(2000);
  await show(over);
  expect(mockPieces).not.toBeNull();
  await wait(2000);
  expect(mockPieces).toBeNull();
  mockOpened.mockClear();
  await show({ ...over });
  await wait(5000);
  expect(mockOpened).not.toHaveBeenCalled();
});

// Android draws a view that is removed while its screen closes in front of all others.
test.each(['Dalje', 'Natrag'])('%s leaves and hides it at once, but keeps it', async (button) => {
  await show(over);
  expect(mockCanvas).not.toMatchObject(HIDDEN);
  await press(button);
  expect(onLeave).toHaveBeenCalledTimes(1);
  expect(mockPieces).not.toBeNull();
  expect(mockCanvas).toMatchObject(HIDDEN);
});

test('Android back hides it too, and is left to the navigation', async () => {
  const listen = jest.spyOn(BackHandler, 'addEventListener');
  await show(over);
  const onBack = listen.mock.calls[0][1] as () => boolean;
  let taken: boolean | undefined;
  await act(async () => {
    taken = onBack();
  });
  expect(taken).toBe(false);
  expect(onLeave).not.toHaveBeenCalled();
  expect(mockPieces).not.toBeNull();
  expect(mockCanvas).toMatchObject(HIDDEN);
});

test('closing the screen ends it', async () => {
  await show(alive);
  await act(async () => root.unmount());
  expect(mockPieces).toBeNull();
  root = createRoot(); // for afterEach
});

test('with reduced motion there are only a few still stars, beside the scene', async () => {
  mockLessMotion = true;
  await show(alive);
  expect(mockPieces!.sprites).toHaveLength(8);
  for (const { x } of mockPieces!.transforms) {
    expect(Math.abs(x - 840)).toBeGreaterThan(360 + 20); // the scene, and most of a star
    expect(Math.abs(x - 840)).toBeLessThan(440 - 22); // the edge of the screen
  }
  await wait(2000);
  expect(mockPieces).toBeNull();
});

test.each([
  [4, 128],
  [5, 115.2],
  [6, 90],
])('the cards of a word of %i letters are %i wide and fit under the scene', async (count, size) => {
  mockSizes = [];
  mockSounding = wholeWord;
  const word = { ...words[0], glyphs: Array(count).fill('A') };
  await act(async () => root.render(<WordDone word={word} ink={[]} onLeave={onLeave} />));
  expect(mockSizes).toEqual(Array(count).fill(size));
  expect(count * size + (count - 1) * 36).toBeLessThanOrEqual(720);
});

test('a tap on the word sounds it out again, and the confetti does not come back', async () => {
  await show(over);
  await wait(5000);
  mockOpened.mockClear();
  await press('TATA');
  expect(onAgain).toHaveBeenCalledTimes(1);
  await show({ lit: [0], alive: true, over: false });
  expect(text(root.container)).not.toContain('Dalje');
  await press('TATA'); // does nothing while it plays
  expect(onAgain).toHaveBeenCalledTimes(1);
  await show(over);
  expect(text(root.container)).toContain('Dalje');
  await wait(5000);
  expect(mockOpened).not.toHaveBeenCalled();
});

describe('in the game "Složi riječ"', () => {
  const onNewGame = jest.fn();
  async function showGame(sounding: Sounding, last = false) {
    mockSounding = sounding;
    const again = last ? onNewGame : undefined;
    await act(async () =>
      root.render(<WordDone word={words[0]} ink={[]} onLeave={onLeave} inGame onNewGame={again} />),
    );
  }

  test('the bubble never shows the word, only "Bravo!"', async () => {
    await showGame(wholeWord);
    expect(text(root.container)).not.toContain('Tata');
    expect(text(root.container)).not.toContain('Bravo!');
    await showGame(over);
    expect(text(root.container)).not.toContain('Tata');
    expect(text(root.container)).toContain('Bravo!');
  });

  test('after the last word the round arrow is there instead of "Dalje"', async () => {
    await showGame(alive, true);
    await showGame(over, true);
    expect(text(root.container)).not.toContain('Dalje');
    await press('Još jednom');
    expect(onNewGame).toHaveBeenCalledTimes(1);
    expect(onLeave).not.toHaveBeenCalled();
  });
});
