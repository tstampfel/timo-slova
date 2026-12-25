import { act, useEffect as mockUseEffect, useState as mockUseState } from 'react';
import { createRoot, type Root } from 'test-renderer'; // comes with jest-expo
import type { FrameInfo } from 'react-native-reanimated';

import type { ConfettiSize } from '../engine/confetti';
import { Confetti } from './Confetti';

type Place = { x: number; y: number };
let mockAtlas: { sprites: unknown[]; transforms: () => Place[]; opacity: () => number };
let mockCanvasProps: { pointerEvents?: string };
let mockOpen = false; // whether there is a canvas
let mockStill = false;
let mockFrame: ((ms: number) => void) | null;

jest.mock('./Sheet', () => ({ ...jest.requireActual('./Sheet'), Sheet: () => null }));
jest.mock('@shopify/react-native-skia', () => ({
  Atlas: (props: typeof mockAtlas) => {
    mockAtlas = props;
    return null;
  },
  Canvas: ({ children, ...props }: { children: React.ReactNode }) => {
    mockCanvasProps = props;
    mockUseEffect(() => {
      mockOpen = true;
      return () => {
        mockOpen = false;
      };
    }, []);
    return children;
  },
  Group: ({ children }: { children: React.ReactNode }) => children,
  useTexture: () => null,
  // The middle of every piece, worked out from its transform.
  useRSXformBuffer:
    (count: number, modify: (place: { set: typeof Function }, i: number) => void) => () =>
      Array.from({ length: count }, (_, i) => {
        const middle = { x: 0, y: 0 };
        const set = (cos: number, sin: number, x: number, y: number) => {
          middle.x = x + 48 * cos - 48 * sin;
          middle.y = y + 48 * sin + 48 * cos;
        };
        modify({ set } as never, i);
        return middle;
      }),
}));
jest.mock('react-native-reanimated', () => ({
  useDerivedValue: (read: () => unknown) => read,
  useFrameCallback: (callback: (frame: FrameInfo) => void, active: boolean) =>
    mockUseEffect(() => {
      if (!active) return;
      mockFrame = (ms) => callback({ timeSincePreviousFrame: ms } as FrameInfo);
      return () => {
        mockFrame = null;
      };
    }, [callback, active]),
  useReducedMotion: () => mockStill,
  useSharedValue: (initial: unknown) =>
    mockUseState(() => {
      let value = initial;
      return { get: () => value, set: (next: unknown) => (value = next) };
    })[0],
}));

let root: Root;
const around = { x: 840, y: 330 };
const show = (size: ConfettiSize) =>
  act(async () => root.render(<Confetti size={size} around={around} />));
const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

beforeEach(() => {
  jest.useFakeTimers();
  mockStill = false;
  mockFrame = null;
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  root = createRoot();
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

test.each([
  ['small', 40, 2000],
  ['big', 120, 4000],
] as const)('%s: %i pieces in one drawing, gone after %i ms', async (size, count, ms) => {
  await show(size);
  expect(mockAtlas.sprites).toHaveLength(count);
  expect(mockAtlas.transforms()).toHaveLength(count);
  await wait(ms - 1);
  expect(mockOpen).toBe(true);
  expect(mockFrame).not.toBeNull();
  await wait(1);
  expect(mockOpen).toBe(false);
  expect(mockFrame).toBeNull();
});

test('the pieces move with the clock and fade at the end', async () => {
  await show('small');
  for (const { x, y } of mockAtlas.transforms()) {
    expect(x).toBeCloseTo(around.x);
    expect(y).toBeCloseTo(around.y);
  }
  mockFrame!(1000);
  expect(mockAtlas.transforms().some(({ x }) => Math.abs(x - around.x) > 300)).toBe(true);
  expect(mockAtlas.opacity()).toBe(1);
  mockFrame!(1000);
  expect(mockAtlas.opacity()).toBe(0);
});

test('it never takes a tap', async () => {
  await show('big');
  expect(mockCanvasProps.pointerEvents).toBe('none');
});

test('closing the screen stops it, and nothing is left running', async () => {
  const started = jest.spyOn(globalThis, 'setTimeout');
  const cleared = jest.spyOn(globalThis, 'clearTimeout');
  await show('big');
  const end = started.mock.calls.findIndex(([, ms]) => ms === 4000);
  await wait(1000);
  await act(async () => root.unmount());
  expect(mockOpen).toBe(false);
  expect(mockFrame).toBeNull();
  expect(cleared).toHaveBeenCalledWith(started.mock.results[end].value);
  root = createRoot(); // for afterEach
});

test.each(['small', 'big'] as const)(
  '%s with reduced motion: a few stars that do not move, for 2 seconds',
  async (size) => {
    mockStill = true;
    await show(size);
    expect(mockAtlas.sprites).toHaveLength(8);
    expect(mockAtlas.opacity()).toBe(1);
    expect(mockFrame).toBeNull();
    await wait(1999);
    expect(mockOpen).toBe(true);
    await wait(1);
    expect(mockOpen).toBe(false);
  },
);
