import { act, useEffect as mockUseEffect } from 'react';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import { words } from '../../content/words';
import { WordDone } from './WordDone';

// The real confetti, on a drawing layer that only counts its pieces.
let mockPieces: { sprites: unknown[]; transforms: { x: number; y: number }[] } | null;
const mockOpened = jest.fn();
let mockLessMotion = false;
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
  Canvas: ({ children }: { children: React.ReactNode }) => children,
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
  useFrameCallback: jest.fn(),
  useReducedMotion: () => mockLessMotion,
  useSharedValue: (initial: unknown) => ({ get: () => initial, set: jest.fn() }),
}));
jest.mock('../lesson/LessonScreen', () => ({ Hills: () => 'hills ' }));
jest.mock('../timo/Timo', () => ({ Timo: () => 'timo ' }));
jest.mock('./WordScene', () => ({ WordScene: () => 'scene ' }));
jest.mock('./LetterCard', () => ({ LetterCard: () => 'card ' }));

let mockSounding = { lit: [] as number[], alive: false, over: false };
jest.mock('./useSounding', () => ({ useSounding: () => mockSounding }));

const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(text).join('');
const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

let root: Root;
const onLeave = jest.fn();
async function show(sounding: typeof mockSounding) {
  mockSounding = sounding;
  await act(async () => root.render(<WordDone word={words[0]} ink={[]} onLeave={onLeave} />));
}
const wholeWord = { lit: [0, 1, 2, 3], alive: false, over: false };
const alive = { lit: [], alive: true, over: false };
const over = { lit: [], alive: true, over: true };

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

test.each(['Dalje', 'Natrag'])('%s leaves and ends it at once', async (button) => {
  await show(over);
  expect(mockPieces).not.toBeNull();
  await press(button);
  expect(onLeave).toHaveBeenCalledTimes(1);
  expect(mockPieces).toBeNull();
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
