import { act, type ReactNode } from 'react';
import type { ManualGestureConfig, TouchData } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';
import { createRoot, type Root } from 'test-renderer'; // comes with jest-expo

import type { Box } from '../strokes/free';
import type { Point } from '../types';
import { JOIN_MS } from './ink';
import { type TouchReport, WritingCanvas } from './WritingCanvas';

// The real canvas with worklets run in place. Only the drawing and the native side are replaced.
type Callbacks = Record<string, ((event: object) => void) | undefined>;
let mockCallbacks: Callbacks;
const mockFail = jest.fn();
const mockReactions = new Set<() => void>();

jest.mock('react-native', () => ({
  StyleSheet: { create: (styles: unknown) => styles },
  View: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (run: (...args: unknown[]) => void, ...args: unknown[]) => run(...args),
  scheduleOnUI: (run: () => void) => run(),
}));
jest.mock('react-native-reanimated', () => {
  const { useEffect, useState } = jest.requireActual('react');
  const shared = (value: unknown) => ({ get: () => value, set: (next: unknown) => (value = next) });
  return {
    useSharedValue: (initial: unknown) => useState(() => shared(initial))[0],
    useDerivedValue: () => null,
    useAnimatedReaction: (read: () => unknown, react: (now: unknown, before: unknown) => void) => {
      useEffect(() => {
        let before: unknown = null;
        const run = () => {
          const now = read();
          react(now, before);
          before = now;
        };
        mockReactions.add(run);
        return () => mockReactions.delete(run);
      });
    },
  };
});
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: ReactNode }) => children,
  GestureStateManager: { fail: () => mockFail() },
  PointerType: { TOUCH: 0, STYLUS: 1 },
  State: { UNDETERMINED: 0, BEGAN: 2 },
  useManualGesture: (config: ManualGestureConfig) => (mockCallbacks = config as Callbacks),
  useHoverGesture: () => null,
  useSimultaneousGestures: () => null,
}));
jest.mock('@shopify/react-native-skia', () => {
  const { useLayoutEffect } = jest.requireActual('react');
  // The size of the card in the design.
  const Canvas = ({ onSize }: { onSize: SharedValue<object> }) => {
    useLayoutEffect(() => {
      onSize.set({ width: 808, height: 648 });
    }, [onSize]);
    return null;
  };
  return { Canvas, Path: () => null };
});

// The order in which gesture-handler 3.3 calls back on Android, from its GestureHandler.kt: the
// first touch comes before onBegin, and a cancel ends all touches at once, with no onTouchesUp.
// The library then closes the gesture itself. After a lift the canvas has to do it.
let touches: TouchData[];
let open: boolean;
let pointerType: number; // of the touches to come: 0 a finger, 1 a pen

const at = (id: number, x: number, y: number): TouchData => ({
  id,
  x,
  y,
  absoluteX: x + 400,
  absoluteY: y + 100,
});
function send(name: string, changedTouches: TouchData[], numberOfTouches = touches.length) {
  const state = open ? 2 : 0;
  const event = { state, pointerType, changedTouches, allTouches: touches, numberOfTouches };
  act(() => {
    mockCallbacks[name]?.(event);
    mockReactions.forEach((run) => run());
  });
}
function down(id: number, x: number, y: number) {
  const touch = at(id, x, y);
  touches = [...touches, touch];
  send('onTouchesDown', [touch]);
  if (!open) {
    open = true;
    send('onBegin', []);
  }
}
function move(id: number, x: number, y: number) {
  const touch = at(id, x, y);
  touches = touches.map((one) => (one.id === id ? touch : one));
  send('onTouchesMove', [touch]);
}
function up(id: number) {
  const lifted = touches.filter((touch) => touch.id === id);
  send('onTouchesUp', lifted, touches.length - 1);
  touches = touches.filter((touch) => touch.id !== id);
}
function androidCancels() {
  const cancelled = touches;
  send('onTouchesCancel', cancelled, 0);
  touches = [];
  open = false;
}
const wait = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms);
    mockReactions.forEach((run) => run());
  });

const onLine = jest.fn<void, [Point[], Box?]>();
const onTouches = jest.fn<void, [TouchReport]>();
let isDrawing: boolean;
let pen: Point | null;
const sharedWith = <T,>(set: (now: T) => void) => ({ set }) as unknown as SharedValue<T>;
const drawing = sharedWith<boolean>((now) => (isDrawing = now));
const penAt = sharedWith<Point | null>((now) => (pen = now));
let root: Root;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockFail.mockImplementation(() => (open = false));
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  touches = [];
  open = false;
  pointerType = 0;
  isDrawing = false;
  pen = null;
  root = createRoot();
  takeInk(true);
});
function takeInk(takesInk: boolean) {
  const props = { lines: [], onLine, onTouches, drawing, penAt, takesInk };
  act(() => root.render(<WritingCanvas {...props} />));
}
afterEach(() => {
  act(() => root.unmount());
  jest.useRealTimers();
});

/** Nothing of the cancelled touches is left, and none of it reaches the lesson as a stroke. */
function expectNothingLeft() {
  expect(onTouches).toHaveBeenLastCalledWith({ touches: [], drawing: null, ignored: false });
  expect(isDrawing).toBe(false);
  expect(pen).toBeNull();
  wait(10_000);
  expect(onLine).not.toHaveBeenCalled();
}

/** The next finger draws from its first point, and only its own line is handed over. */
function expectNextFingerWrites() {
  onLine.mockClear();
  mockFail.mockClear();
  down(0, 404, 104);
  expect(onTouches.mock.lastCall![0].drawing).toEqual({ id: 0, pen: false });
  move(0, 404, 324);
  expect(isDrawing).toBe(true);
  expect(pen).toEqual({ x: 804, y: 424 });
  move(0, 404, 544);
  up(0);
  expect(mockFail).toHaveBeenCalledTimes(1);
  wait(JOIN_MS);
  const line = [50, 50, 50].map((x, i) => ({ x, y: i * 50 }));
  const card = { left: expect.closeTo(-41.8, 1), right: expect.closeTo(141.8, 1) };
  expect(onLine.mock.calls).toEqual([[line, expect.objectContaining(card)]]);
}

describe('after Android cancels the touches, the next finger writes', () => {
  // What was on the card when the cancel came.
  const cancelled: [string, () => void][] = [
    ['a finger that has not moved', () => down(0, 300, 200)],
    [
      'a finger in the middle of a stroke',
      () => {
        down(0, 300, 200);
        move(0, 300, 400);
      },
    ],
    [
      'a stroke with more touches down',
      () => {
        down(0, 300, 200);
        move(0, 300, 300);
        down(1, 600, 500);
        down(2, 650, 550);
        move(0, 300, 400);
      },
    ],
    [
      'a touch left over after the one that drew a tap',
      () => {
        down(0, 300, 200);
        down(1, 600, 500);
        up(0);
      },
    ],
    [
      'a stroke that went on after a short lift',
      () => {
        down(0, 300, 200);
        move(0, 300, 300);
        up(0);
        wait(100);
        down(0, 300, 310);
        move(0, 300, 400);
      },
    ],
  ];

  test.each(cancelled)('%s', (_, start) => {
    start();
    androidCancels();
    expectNothingLeft();
    expectNextFingerWrites();
  });

  test.each(cancelled)('%s, with the next finger at once', (_, start) => {
    start();
    androidCancels();
    expectNextFingerWrites();
  });

  test('many cancels in a row', () => {
    for (let i = 0; i < 100; i++) {
      down(0, 300, 200);
      if (i % 2) move(0, 300, 400);
      if (i % 3) down(1, 600, 500);
      androidCancels();
      wait(i * 5); // shorter and longer than the time a lifted line waits
    }
    expectNothingLeft();
    expectNextFingerWrites();
  });

  test('a cancel with no touch on the card', () => {
    androidCancels();
    expectNothingLeft();
    expectNextFingerWrites();
  });
});

test('a finished stroke still counts when a hand lands at its end and is cancelled', () => {
  down(0, 300, 200);
  move(0, 300, 400);
  up(0);
  wait(100);
  down(0, 310, 410);
  androidCancels();
  wait(JOIN_MS);
  expect(onLine).toHaveBeenCalledTimes(1);
  expect(onLine.mock.lastCall![0]).toHaveLength(2);
});

test('a touch that begins while the card takes no ink never draws, also when it slides on', () => {
  takeInk(false);
  down(0, 300, 200);
  move(0, 300, 250);
  takeInk(true);
  move(0, 300, 400);
  up(0);
  expectNothingLeft();
  expectNextFingerWrites();
});

test('a hand that rests after the pen does not draw, also when the card took no ink between', () => {
  pointerType = 1;
  down(0, 300, 200);
  move(0, 300, 400);
  up(0);
  wait(JOIN_MS);
  expect(onLine).toHaveBeenCalledTimes(1);
  onLine.mockClear();
  takeInk(false);
  wait(1000);
  takeInk(true);
  pointerType = 0;
  down(0, 300, 200);
  move(0, 300, 400);
  up(0);
  wait(JOIN_MS);
  expect(onLine).not.toHaveBeenCalled();
});
