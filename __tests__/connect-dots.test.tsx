import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, type ComponentProps } from 'react';
import { createRoot, type Root } from 'test-renderer'; // comes with jest-expo

import ConnectDotsRoute from '../app/connect-dots';
import NumberGamesRoute from '../app/number-games';
import type { ConnectDotsScreen } from '../src/dots/ConnectDotsScreen';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { freshProgress, saveProgress } from '../src/storage/progress';
import type { Progress } from '../src/types';

// The real page, route and storage. The game itself is played in src/dots.
let mockGame: ComponentProps<typeof ConnectDotsScreen> | undefined;
jest.mock('../src/dots/ConnectDotsScreen', () => ({
  ConnectDotsScreen: (props: NonNullable<typeof mockGame>) => {
    mockGame = props;
    return null;
  },
}));
jest.mock('../src/word/WordScene', () => ({ WordScene: () => null }));
jest.mock('../src/voice/recordings', () => ({ recordings: new Map() }));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: () => null,
  Group: () => null,
  Path: () => null,
}));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: ({ children }: { children?: React.ReactNode }) => children },
  useAnimatedStyle: jest.fn(),
  useSharedValue: () => ({ get: jest.fn(), set: jest.fn() }),
  withSequence: jest.fn(),
  withTiming: jest.fn(),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// The progress of a run is kept in memory, so every test starts the app again.
let mockRun: typeof CurrentProgress;
jest.mock('../src/storage/currentProgress', () => ({
  currentProgress: () => mockRun.currentProgress(),
}));

const routes: Record<string, { default: () => React.ReactNode }> = {
  './_layout.tsx': { default: () => <Stack screenOptions={{ headerShown: false }} /> },
  './number-games.tsx': { default: NumberGamesRoute },
  './connect-dots.tsx': { default: ConnectDotsRoute },
};
const context = Object.assign((id: string) => routes[id], {
  keys: () => Object.keys(routes),
  resolve: (id: string) => id,
  id: 'app',
});

let root: Root;
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
const card = () =>
  root.container.queryAll((node) => node.props.accessibilityLabel === 'Spoji točke');

async function openPage(saved: Partial<Progress>) {
  await saveProgress({ ...freshProgress(), ...saved });
  jest.isolateModules(() => {
    jest.doMock('@react-native-async-storage/async-storage', () => AsyncStorage);
    mockRun = jest.requireActual('../src/storage/currentProgress');
  });
  root = createRoot();
  await act(async () => root.render(<ExpoRoot context={context} location="/number-games" />));
  await wait(500);
}

beforeEach(async () => {
  jest.useFakeTimers();
  mockGame = undefined;
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await AsyncStorage.clear();
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

test('before 1-5 are finished the game has no card', async () => {
  await openPage({ numbers: [1, 2, 3, 4] });
  expect(card()).toHaveLength(0);
});

test.each([
  [[1, 2, 3, 4, 5], undefined, { count: 5, first: 'house' }],
  [[1, 2, 3, 4, 5, 6, 7], 'house', { count: 7, first: 'fish' }],
  [[1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 10], 'rocket', { count: 10, first: 'house' }],
])('with %j finished, and %s as the last picture, it opens with %j', async (...args) => {
  const [numbers, lastDots, expected] = args;
  await openPage({ numbers, lastDots });
  await act(async () => card()[0].props.onClick());
  await wait(500);
  expect(mockGame).toMatchObject(expected);
  await act(async () => mockGame!.onLeave());
  await wait(500);
  expect(card()).toHaveLength(1);
});
