import { act, useState as mockUseState } from 'react';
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
// The real hook, on a registry that keeps the callbacks here instead of on the UI thread.
type Callback = (frame: FrameInfo) => void;
const mockCallbacks = new Map<number, { callback: Callback; active: boolean }>();
let mockIds = 0;
jest.mock(
  'react-native-reanimated/src/frameCallback/FrameCallbackRegistryJS',
  () =>
    class {
      registerFrameCallback(callback: Callback) {
        mockCallbacks.set(++mockIds, { callback, active: false });
        return mockIds;
      }
      unregisterFrameCallback(id: number) {
        mockCallbacks.delete(id);
      }
      manageStateFrameCallback(id: number, active: boolean) {
        mockCallbacks.get(id)!.active = active;
      }
    },
);
let mockLessMotion = false;
jest.mock('react-native-reanimated', () => ({
  useDerivedValue: jest.fn(),
  useFrameCallback: jest.requireActual('react-native-reanimated/src/hook/useFrameCallback')
    .useFrameCallback,
  useReducedMotion: () => mockLessMotion,
  useSharedValue: (initial: unknown) =>
    mockUseState(() => {
      let value = initial;
      return { get: () => value, set: (next: unknown) => (value = next) };
    })[0],
}));

let root: Root;
const render = (finished: boolean) =>
  act(async () => root.render(<WordScene word="TATA" finished={finished} />));

function frames(count: number) {
  for (let i = 0; i < count; i++) {
    for (const { callback, active } of mockCallbacks.values()) {
      if (active) callback({ timeSincePreviousFrame: 16 } as FrameInfo);
    }
  }
}

beforeEach(() => {
  mockLessMotion = false;
  mockCallbacks.clear();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  root = createRoot();
});
afterEach(() => act(async () => root.unmount()));

test('it stands still, and starts to move when the word is finished', async () => {
  await render(false);
  frames(5);
  expect(mockDrawing).toMatchObject({ word: 'TATA', finished: false });
  expect(mockDrawing.ms.get()).toBe(0);
  await render(true);
  frames(2);
  expect(mockDrawing.finished).toBe(true);
  expect(mockDrawing.ms.get()).toBe(32);
});

test('it goes on moving when the screen renders again', async () => {
  await render(true);
  frames(2);
  await render(true);
  frames(2);
  expect(mockDrawing.ms.get()).toBe(64);
});

test('it has colour but stands still when the tablet asks for less motion', async () => {
  mockLessMotion = true;
  await render(false);
  await render(true);
  frames(5);
  expect(mockDrawing.finished).toBe(true);
  expect(mockDrawing.ms.get()).toBe(0);
});

test('in the album it has colour but stands still', async () => {
  await act(async () => root.render(<WordScene word="TATA" finished still />));
  frames(5);
  expect(mockDrawing.finished).toBe(true);
  expect(mockDrawing.ms.get()).toBe(0);
});
