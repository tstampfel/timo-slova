import { ExpoRoot, Stack } from 'expo-router';
import { act } from 'react';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import StartScreen from '../app/index';
import HowManyRoute from '../app/how-many';
import LessonRoute from '../app/lesson/[glyph]';
import LettersScreen from '../app/letters';
import NumberRoute from '../app/number/[value]';
import NumbersScreen from '../app/numbers';
import WordRoute from '../app/word/[id]';
import { freshProgress } from '../src/storage/progress';
import { SETTLE_MS } from '../src/ui/useJustOpened';

// The real screens and router. Only the drawings, the voice and the storage are replaced.
jest.mock('../src/canvas/LessonCanvas', () => ({ LessonCanvas: () => null }));
jest.mock('../src/count/Pegboard', () => ({ Pegboard: () => null }));
jest.mock('../src/word/WordScene', () => ({ WordScene: () => null }));
jest.mock('../src/confetti/Confetti', () => ({ Confetti: () => null }));
jest.mock('../src/reward/RewardDrawings', () => ({ inkPath: () => 'ink' }));
jest.mock('../src/timo/Timo', () => ({ Timo: () => null }));
jest.mock('../src/timo/BobbingTimo', () => ({ BobbingTimo: () => null }));
jest.mock('../src/voice', () => ({
  sayAll: async () => {},
  stop: () => {},
  isSpeaking: async () => true,
}));
jest.mock('../src/voice/recordings', () => ({ recordings: new Map() }));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: () => null,
  Group: () => null,
  Path: () => null,
}));
jest.mock('react-native-worklets', () => ({ scheduleOnRN: jest.fn() }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: ({ children }: { children: React.ReactNode }) => children },
  Easing: { in: jest.fn(), out: jest.fn(), inOut: jest.fn(), quad: jest.fn() },
  useAnimatedReaction: jest.fn(),
  useAnimatedStyle: jest.fn(),
  useDerivedValue: jest.fn(),
  useFrameCallback: () => ({ setActive: jest.fn() }),
  useReducedMotion: () => false,
  useSharedValue: () => ({ get: jest.fn(), set: jest.fn() }),
  withDelay: jest.fn(),
  withRepeat: jest.fn(),
  withSequence: jest.fn(),
  withTiming: jest.fn(),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
let mockProgress: ReturnType<typeof freshProgress>;
jest.mock('../src/storage/currentProgress', () => ({ currentProgress: async () => mockProgress }));

const routes: Record<string, { default: () => React.ReactNode }> = {
  './_layout.tsx': { default: () => <Stack screenOptions={{ headerShown: false }} /> },
  './index.tsx': { default: StartScreen },
  './letters.tsx': { default: LettersScreen },
  './lesson/[glyph].tsx': { default: LessonRoute },
  './word/[id].tsx': { default: WordRoute },
  './numbers.tsx': { default: NumbersScreen },
  './number/[value].tsx': { default: NumberRoute },
  './how-many.tsx': { default: HowManyRoute },
};
const context = Object.assign((id: string) => routes[id], {
  keys: () => Object.keys(routes),
  resolve: (id: string) => id,
  id: 'app',
});

let root: Root;

const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(text).join('');

/** The button with this label or text. */
function button(name: string) {
  const [found] = root.container.queryAll(
    (node) =>
      node.props.accessibilityRole === 'button' &&
      (node.props.accessibilityLabel ?? text(node)) === name,
  );
  return found;
}

const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));
const tap = (one: TestInstance) => act(async () => one.props.onClick());

beforeEach(async () => {
  jest.useFakeTimers();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mockProgress = { ...freshProgress(), numbers: [1, 2, 3, 4, 5] };
  for (const id of ['I', 'T', 'A']) {
    const lastSeen = '2030-01-01T10:00:00.000Z';
    mockProgress.glyphs[id] = { done: true, missesPerStroke: [0], lastSeen };
  }
  root = createRoot();
  await act(async () => root.render(<ExpoRoot context={context} location="/" />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

const MAP_HOUSE = 'Natrag na početak';

describe.each([
  ['a lesson', 'SLOVA', 'Slovo M', 'Natrag'],
  ['a word', 'SLOVA', 'Čarobna riječ', 'Natrag'],
  ['a number lesson', 'BROJEVI', 'Broj 6', 'Natrag'],
  ['a game', 'BROJEVI', 'Koliko ih je?', 'Natrag na brojeve'],
])('the house of %s', (_, door, opener, house) => {
  beforeEach(async () => {
    await tap(button(door));
    await wait(SETTLE_MS);
    await tap(button(opener));
    await wait(SETTLE_MS);
    expect(button(house)).toBeDefined();
  });

  /** The map is on top: nothing is open above it, and it was not closed. */
  const expectMap = () => {
    expect(button(house)).toBeUndefined();
    expect(button(MAP_HOUSE)).toBeDefined();
  };

  test('a second tap on it, while the screen closes, ends on the map', async () => {
    const closing = button(house);
    await tap(closing);
    await tap(closing);
    expectMap();
  });

  test('a late second tap, on the house of the map, ends on the map too', async () => {
    await tap(button(house));
    await wait(SETTLE_MS - 1);
    await tap(button(MAP_HOUSE));
    expectMap();
  });

  test('after that moment one tap on the house of the map goes to the start screen', async () => {
    await tap(button(house));
    await wait(SETTLE_MS);
    await tap(button(MAP_HOUSE));
    expect(button(MAP_HOUSE)).toBeUndefined();
    expect(button(door)).toBeDefined();
  });
});
