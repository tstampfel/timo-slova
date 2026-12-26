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

const UP_TO_10 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 10];
let root: Root;
let onBack: (() => boolean | null | undefined)[];

// A space that does not break is read as a space: see BubbleText.
const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node.replaceAll('\u00A0', ' ') : node.children.map(text).join('');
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
  await act(async () => jest.advanceTimersByTime(500));
  await turn('Prethodna stranica'); // 11 is next, on the second page
  expect(labelled('Timov stroj')).toHaveLength(1);
});

const turn = (label: string) => act(async () => labelled(label)[0].props.onClick());

/** The map with all its cards, able to take taps. */
async function finishAll() {
  await act(async () => labelled('Broj 2')[0].props.onClick());
  mockProgress.numbers = [...UP_TO_10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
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

describe('the second page', () => {
  const settle = () => act(async () => jest.advanceTimersByTime(500));
  const shows = (value: number) => labelled(`Broj ${value}`).length > 0;
  /** Opens the map again with these numbers. */
  async function reopen(numbers: number[]) {
    await act(async () => root.unmount());
    mockProgress = { ...freshProgress(), numbers };
    root = createRoot();
    await act(async () => root.render(<ExpoRoot context={context} location="/numbers" />));
    await settle();
  }

  test('there is no arrow and no second page before 10 is finished', async () => {
    await reopen(UP_TO_10.slice(0, 10));
    expect(labelled('Sljedeća stranica')).toHaveLength(0);
    expect(shows(10)).toBe(true);
    expect(shows(11)).toBe(false);
  });

  test('the map opens on the page of the next number, and the arrows turn it', async () => {
    await reopen(UP_TO_10);
    for (let value = 11; value <= 20; value++) expect(labelled(`Broj ${value}`)).toHaveLength(1);
    expect(numberButtons()).toEqual(['Broj 11']);
    expect(text(root.container)).toContain('Novi broj!\nDodirni ga!');
    expect(labelled('Sljedeća stranica')).toHaveLength(0);

    await turn('Prethodna stranica');
    expect(shows(1)).toBe(true);
    expect(shows(11)).toBe(false);
    expect(labelled('Prethodna stranica')).toHaveLength(0);
    // The number is not here, so he does not ask for a tap on it. He and "Kreni!" still start it.
    expect(text(root.container)).not.toContain('Dodirni ga!');
    expect(labelled('Kreni!')).toHaveLength(1);

    await turn('Sljedeća stranica');
    expect(shows(11)).toBe(true);
    expect(text(root.container)).toContain('Novi broj!\nDodirni ga!');
  });

  test.each(['Broj 11', 'Kreni!', 'Timo'])('%s starts 11 and its review number', async (label) => {
    await reopen(UP_TO_10);
    await turn(label);
    expect(openedNumber()).toBe(11);
  });

  test('after a picked number the map still shows its page', async () => {
    await reopen(UP_TO_10);
    await turn('Prethodna stranica');
    await turn('Broj 3');
    expect(openedNumber()).toBe(3);
    await act(async () => mockOpened!.onHome());
    await settle();
    expect(shows(3)).toBe(true);
  });

  test('after 10 the map shows it for a moment, and turns to 11 when that pops up', async () => {
    await reopen(UP_TO_10.slice(0, 10));
    await turn('Broj 10');
    mockProgress.numbers.push(10);
    await act(async () => mockOpened!.onHome());
    await act(async () => jest.advanceTimersByTime(699));
    expect([shows(10), shows(11)]).toEqual([true, false]);
    await act(async () => jest.advanceTimersByTime(1));
    expect([shows(10), shows(11)]).toEqual([false, true]);
  });

  test('a hard number on the first page is next, so the map opens there', async () => {
    const lastSeen = '2030-01-02T10:00:00.000Z';
    await act(async () => root.unmount());
    mockProgress = { ...freshProgress(), numbers: [...UP_TO_10, 11] };
    mockProgress.glyphs['7'] = { done: true, missesPerStroke: [4], lastSeen };
    root = createRoot();
    await act(async () => root.render(<ExpoRoot context={context} location="/numbers" />));
    expect([shows(7), shows(11)]).toEqual([true, false]);
    expect(labelled('Sljedeća stranica')).toHaveLength(1);
  });

  test('an arrow does nothing when a number already opens', async () => {
    await reopen(UP_TO_10);
    const [number, arrow] = [labelled('Broj 11')[0], labelled('Prethodna stranica')[0]];
    await act(async () => {
      number.props.onClick();
      arrow.props.onClick();
    });
    await act(async () => mockOpened!.onHome());
    await settle();
    expect(shows(11)).toBe(true);
  });
});
