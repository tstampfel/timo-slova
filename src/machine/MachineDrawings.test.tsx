import { act, type ReactNode, useState as mockUseState } from 'react';
import { createRoot, type Root } from 'test-renderer'; // comes with jest-expo
import { type SharedValue, withRepeat } from 'react-native-reanimated';

import { emptyMachine, type Machine } from '../engine/machine';
import { AWAY_MS } from './layout';
import { Launch } from './MachineDrawings';

// How the rocket moves. An animation is only written down here, it does not run.
let mockStill: boolean;
type GroupProps = { opacity?: SharedValue<unknown>; transform: SharedValue<unknown> };
let mockRocket: GroupProps; // the only group with an opacity

jest.mock('@shopify/react-native-skia', () => ({
  Group: ({ children, ...props }: GroupProps & { children: ReactNode }) => {
    if (props.opacity) mockRocket = props;
    return children;
  },
  Circle: () => null,
  Path: () => null,
  Rect: () => null,
}));
jest.mock('react-native-reanimated', () => ({
  cancelAnimation: jest.fn(),
  Easing: { in: jest.fn(), out: jest.fn() },
  ReduceMotion: { Never: 'never' },
  useDerivedValue: (get: () => unknown) => ({ get }),
  useReducedMotion: () => mockStill,
  useSharedValue: (initial: unknown) =>
    mockUseState(() => {
      let value = initial;
      return { get: () => value, set: (next: unknown) => (value = next) };
    })[0],
  withDelay: (wait: number, animation: object, delayMotion: string) => ({
    ...animation,
    wait,
    delayMotion,
  }),
  withRepeat: jest.fn(),
  withSequence: (...steps: unknown[]) => steps,
  withTiming: (to: number, { reduceMotion }: { reduceMotion?: string }) => ({ to, reduceMotion }),
}));

let root: Root;
async function show(still: boolean, stage: Machine['stage']) {
  mockStill = still;
  root = createRoot();
  const machine = { ...emptyMachine(), stage, number: 0 };
  await act(async () => root.render(<Launch machine={machine} flying={stage === 'flight'} />));
}

beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
});
afterEach(() => act(async () => root.unmount()));

const ON_PAD = [{ translateX: 110 }, { translateY: 276 }];

test('the rocket shakes in the countdown, but not with reduced motion', async () => {
  await show(false, 'countdown');
  expect(withRepeat).toHaveBeenCalledTimes(1);
  await act(async () => root.unmount());
  jest.mocked(withRepeat).mockClear();

  await show(true, 'countdown');
  expect(withRepeat).not.toHaveBeenCalled();
  expect(mockRocket.transform.get()).toEqual(ON_PAD);
});

test('with reduced motion the rocket stays where it is and fades out and in again', async () => {
  await show(true, 'flight');
  expect(mockRocket.transform.get()).toEqual(ON_PAD);
  // "never" everywhere: otherwise the tablet's setting would skip the fade.
  expect(mockRocket.opacity!.get()).toEqual([
    'never',
    { to: 0, reduceMotion: 'never' },
    { to: 1, reduceMotion: 'never', wait: AWAY_MS, delayMotion: 'never' },
  ]);
});

test('without it the rocket flies and does not fade', async () => {
  await show(false, 'flight');
  expect(mockRocket.opacity!.get()).toBe(1);
  expect(mockRocket.transform.get()).not.toEqual(ON_PAD);
});
