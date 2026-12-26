import { act, type ReactElement, useState as mockUseState } from 'react';
import { withRepeat, withSequence } from 'react-native-reanimated';
import { createRoot, type Root } from 'test-renderer'; // comes with jest-expo

import { Bounce, Pop } from './Moves';

let mockStill: boolean;
const mockStarts: number[] = []; // the first value of every shared value
jest.mock('@shopify/react-native-skia', () => ({ Canvas: () => null, Path: () => null }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: () => null },
  Easing: { inOut: jest.fn(), quad: jest.fn() },
  useAnimatedStyle: jest.fn(),
  useReducedMotion: () => mockStill,
  useSharedValue: (start: number) =>
    mockUseState(() => {
      mockStarts.push(start);
      return { get: jest.fn(), set: jest.fn() };
    })[0],
  withDelay: jest.fn(),
  withRepeat: jest.fn(),
  withSequence: jest.fn(),
  withTiming: jest.fn(),
}));

let root: Root;
const render = (element: ReactElement) => act(async () => root.render(element));
beforeEach(() => {
  jest.clearAllMocks();
  mockStarts.length = 0;
  mockStill = false;
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  root = createRoot();
});
afterEach(() => act(async () => root.unmount()));

test('a fresh one pops up from nothing and pulses, any other one only pulses', async () => {
  await render(<Pop fresh>{null}</Pop>);
  expect(mockStarts.slice(0, 2)).toEqual([0, 1]);
  expect(withSequence).toHaveBeenCalledTimes(1);
  expect(withRepeat).toHaveBeenCalledTimes(1);

  await act(async () => root.unmount());
  root = createRoot();
  mockStarts.length = 0;
  await render(<Pop fresh={false}>{null}</Pop>);
  expect(mockStarts.slice(0, 2)).toEqual([1, 1]);
  expect(withSequence).toHaveBeenCalledTimes(1);
  expect(withRepeat).toHaveBeenCalledTimes(2);
});

test('with reduced motion it is there at once, in full size, and nothing moves', async () => {
  mockStill = true;
  await render(<Pop fresh>{null}</Pop>);
  expect(mockStarts.slice(0, 2)).toEqual([1, 1]);
  await render(<Bounce on>{null}</Bounce>);
  expect(withSequence).not.toHaveBeenCalled();
  expect(withRepeat).not.toHaveBeenCalled();
});

test('the pulse is not started again when the next visit is a normal one', async () => {
  await render(<Pop fresh>{null}</Pop>);
  await render(<Pop fresh={false}>{null}</Pop>);
  expect(withRepeat).toHaveBeenCalledTimes(1);
  expect(withSequence).toHaveBeenCalledTimes(1);
});
