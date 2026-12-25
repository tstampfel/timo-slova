import { act, useEffect as mockUseEffect, useState as mockUseState } from 'react';
import type { FrameInfo, SharedValue } from 'react-native-reanimated';
import { createRoot, type Root } from 'test-renderer'; // comes with jest-expo

import { WordScene } from './WordScene';

let mockDrawing: { word: string; finished: boolean; ms: SharedValue<number> };
jest.mock('./SceneDrawing', () => ({
  SceneDrawing: (props: typeof mockDrawing) => {
    mockDrawing = props;
    return null;
  },
}));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: ({ children }: { children: React.ReactNode }) => children,
  Group: ({ children }: { children: React.ReactNode }) => children,
}));
let mockLessMotion = false;
let mockFrame: ((ms: number) => void) | undefined;
jest.mock('react-native-reanimated', () => ({
  useDerivedValue: jest.fn(),
  useFrameCallback: (callback: (frame: FrameInfo) => void, active: boolean) =>
    mockUseEffect(() => {
      mockFrame = active
        ? (ms) => callback({ timeSincePreviousFrame: ms } as FrameInfo)
        : undefined;
    }),
  useReducedMotion: () => mockLessMotion,
  useSharedValue: (initial: unknown) =>
    mockUseState(() => {
      let value = initial;
      return { get: () => value, set: (next: unknown) => (value = next) };
    })[0],
}));

let root: Root;
async function show(finished: boolean) {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  root = createRoot();
  await act(async () => root.render(<WordScene word="TATA" finished={finished} />));
}
beforeEach(() => {
  mockLessMotion = false;
});
afterEach(() => act(async () => root.unmount()));

test('a word that is not finished stands still', async () => {
  await show(false);
  expect(mockDrawing).toMatchObject({ word: 'TATA', finished: false });
  expect(mockFrame).toBeUndefined();
  expect(mockDrawing.ms.get()).toBe(0);
});

test('a finished word moves', async () => {
  await show(true);
  expect(mockDrawing.finished).toBe(true);
  mockFrame!(16);
  mockFrame!(16);
  expect(mockDrawing.ms.get()).toBe(32);
});

test('it has colour but stands still when the tablet asks for less motion', async () => {
  mockLessMotion = true;
  await show(true);
  expect(mockDrawing.finished).toBe(true);
  expect(mockFrame).toBeUndefined();
});
