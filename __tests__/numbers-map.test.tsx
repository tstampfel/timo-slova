import { ExpoRoot, Stack } from 'expo-router';
import { act, type ComponentProps } from 'react';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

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
  './number/[value].tsx': { default: NumberRoute },
  './numbers.tsx': { default: NumbersScreen },
};
const context = Object.assign((id: string) => routes[id], {
  keys: () => Object.keys(routes),
  resolve: (id: string) => id,
  id: 'app',
});

let root: Root;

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
  mockProgress = { ...freshProgress(), numbers: [1, 2] };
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
  expect(numberButtons()).toEqual(['Broj 1', 'Broj 2', 'Broj 3']);
});

test('nothing else is written on the map, so nothing looks like a button that does nothing', () => {
  expect(text(root.container)).toBe('Timova radionica brojeva' + '12345' + '678910' + '0');
});

test.each([1, 3])('one tap opens %i', async (value) => {
  await act(async () => labelled(`Broj ${value}`)[0].props.onClick());
  expect(mockOpened?.number.value).toBe(value);
});

test('coming back shows what was counted in the meantime', async () => {
  await act(async () => labelled('Broj 3')[0].props.onClick());
  mockProgress.numbers.push(3); // the same object, as in the real storage
  await act(async () => mockOpened?.onHome());
  expect(numberButtons()).toEqual(['Broj 1', 'Broj 2', 'Broj 3', 'Broj 4']);
});
