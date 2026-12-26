import { ExpoRoot, router, Stack } from 'expo-router';
import { act, type ComponentProps } from 'react';
import { BackHandler } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import MachineRoute from '../app/machine';
import NumberRoute from '../app/number/[value]';
import NumbersScreen from '../app/numbers';
import type { NumberLessonScreen } from '../src/count/NumberLessonScreen';
import { freshProgress } from '../src/storage/progress';

// The real map and router. Only the drawings, the number lesson and the storage are replaced.
let mockOpened: ComponentProps<typeof NumberLessonScreen> | undefined;
jest.mock('../src/count/NumberLessonScreen', () => ({
  NumberLessonScreen: (props: typeof mockOpened) => {
    mockOpened = props;
    return null;
  },
}));
let mockLeave: (() => void) | undefined;
jest.mock('../src/machine/MachineScreen', () => ({
  MachineScreen: ({ onLeave }: { onLeave: () => void }) => {
    mockLeave = onLeave;
    return null;
  },
}));
jest.mock('../src/map/MachineCard', () => ({
  MachineCard: ({ onOpen }: { onOpen: () => void }) => {
    const { Pressable } = jest.requireActual('react-native');
    return <Pressable accessibilityLabel="Timov stroj" onPress={onOpen} />;
  },
}));
jest.mock('../src/map/MapGames', () => ({
  MapGames: ({ section, onOpen }: { section: string; onOpen: (href: string) => void }) => {
    const { Pressable } = jest.requireActual('react-native');
    return <Pressable accessibilityLabel="Igre" onPress={() => onOpen(`/${section}`)} />;
  },
}));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: ({ children }: { children: React.ReactNode }) => children },
  Easing: { in: jest.fn(), out: jest.fn(), inOut: jest.fn(), quad: jest.fn() },
  useAnimatedStyle: jest.fn(),
  useReducedMotion: () => false,
  useSharedValue: () => ({ get: jest.fn(), set: jest.fn() }),
  withDelay: jest.fn(),
  withRepeat: jest.fn(),
  withSequence: jest.fn(),
  withTiming: jest.fn(),
}));
jest.mock('../src/voice', () => ({ sayAll: jest.fn(async () => {}), stop: jest.fn() }));
jest.mock('../src/voice/recordings', () => ({ recordings: new Map() }));
jest.mock('../src/timo/BobbingTimo', () => ({ BobbingTimo: () => null }));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: () => null,
  Group: () => null,
  Path: () => null,
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
let mockProgress: ReturnType<typeof freshProgress>;
jest.mock('../src/storage/currentProgress', () => ({ currentProgress: async () => mockProgress }));

const routes: Record<string, { default: () => React.ReactNode }> = {
  './_layout.tsx': { default: () => <Stack screenOptions={{ headerShown: false }} /> },
  './machine.tsx': { default: MachineRoute },
  './number/[value].tsx': { default: NumberRoute },
  './numbers.tsx': { default: NumbersScreen },
};
const context = Object.assign((id: string) => routes[id], {
  keys: () => Object.keys(routes),
  resolve: (id: string) => id,
  id: 'app',
});

let root: Root;
let onBack: (() => boolean | null | undefined)[];

const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(text).join('');
const labelled = (label: string) =>
  root.container.queryAll((node) => node.props.accessibilityLabel === label);
const numberButtons = () =>
  root.container
    .queryAll((node) => node.props.accessibilityRole === 'button')
    .map((node) => node.props.accessibilityLabel)
    .filter((label) => label.startsWith('Broj '));

beforeEach(async () => {
  jest.useFakeTimers();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mockOpened = undefined;
  mockProgress = { ...freshProgress(), numbers: [1] };
  onBack = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, listener) => {
    onBack.push(listener as (typeof onBack)[number]);
    return { remove: jest.fn() };
  });
  root = createRoot();
  await act(async () => root.render(<ExpoRoot context={context} location="/numbers" />));
  await act(async () => jest.advanceTimersByTime(500)); // the first moment ignores touches
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

test('all numbers are shown, but only done ones and the next one are buttons', () => {
  for (let value = 0; value <= 10; value++) expect(labelled(`Broj ${value}`)).toHaveLength(1);
  expect(numberButtons()).toEqual(['Broj 1', 'Broj 2']);
});

test('nothing else is written on the map, so nothing looks like a button that does nothing', () => {
  expect(text(root.container)).toBe(
    'Timova radionica brojeva' + 'Novi broj!\nDodirni ga!' + 'Kreni!' + '12345' + '678910' + '0',
  );
});

test.each([1, 2])('one tap opens %i', async (value) => {
  await act(async () => labelled(`Broj ${value}`)[0].props.onClick());
  expect(mockOpened?.number.value).toBe(value);
});

test('coming back shows what was counted in the meantime', async () => {
  await act(async () => labelled('Broj 2')[0].props.onClick());
  mockProgress.numbers.push(2); // the same object, as in the real storage
  await act(async () => mockOpened?.onHome());
  expect(numberButtons()).toEqual(['Broj 1', 'Broj 2', 'Broj 3']);
});

test("the card of Timo's machine is there only after 10, and a tap opens the machine", async () => {
  expect(labelled('Timov stroj')).toHaveLength(0);
  await act(async () => labelled('Broj 2')[0].props.onClick());
  mockProgress.numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 10];
  await act(async () => mockOpened?.onHome());
  await act(async () => jest.advanceTimersByTime(500));
  expect(labelled('Timov stroj')).toHaveLength(1);
  mockLeave = undefined;
  await act(async () => labelled('Timov stroj')[0].props.onClick());
  expect(mockLeave).toBeDefined();
  await act(async () => mockLeave!());
  expect(labelled('Timov stroj')).toHaveLength(1);
});

/** The map with all its cards, able to take taps. */
async function finishAll() {
  await act(async () => labelled('Broj 2')[0].props.onClick());
  mockProgress.numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 10];
  await act(async () => mockOpened?.onHome());
  await act(async () => jest.advanceTimersByTime(500));
  mockOpened = undefined;
  mockLeave = undefined;
}
const openedNumber = () => mockOpened?.number.value;

test.each([
  ['Broj 1', 'Broj 2'],
  ['Broj 1', 'Timov stroj'],
  ['Timov stroj', 'Broj 1'],
])('%s and then %s, tapped before the map is covered: only the first opens', async (...names) => {
  await finishAll();
  const taps = names.map((name) => labelled(name)[0]);
  await act(async () => taps.forEach((button) => button.props.onClick()));
  const machine = names[0] === 'Timov stroj';
  expect(openedNumber()).toBe(machine ? undefined : 1);
  expect(mockLeave !== undefined).toBe(machine);

  // Shown again, the map takes taps again.
  await act(async () => (machine ? mockLeave!() : mockOpened!.onHome()));
  await act(async () => jest.advanceTimersByTime(500));
  await act(async () => labelled('Broj 3')[0].props.onClick());
  expect(openedNumber()).toBe(3);
});

test('Android back before the number is drawn does not lock the map', async () => {
  await act(async () => {
    labelled('Broj 1')[0].props.onClick();
    onBack.forEach((listener) => expect(listener()).toBe(false));
    router.back(); // what the router does then
  });
  expect(mockOpened).toBeUndefined();
  await act(async () => labelled('Broj 2')[0].props.onClick());
  expect(openedNumber()).toBe(2);
});
