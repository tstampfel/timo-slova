import { ExpoRoot, Stack } from 'expo-router';
import { act } from 'react';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import StartScreen from '../app/index';
import HowManyRoute from '../app/how-many';
import LessonRoute from '../app/lesson/[glyph]';
import LettersScreen from '../app/letters';
import NumberGamesRoute from '../app/number-games';
import NumberRoute from '../app/number/[value]';
import NumbersScreen from '../app/numbers';
import WordRoute from '../app/word/[id]';
import { freshProgress } from '../src/storage/progress';
import { SETTLE_MS } from '../src/ui/useJustOpened';

// The real screens and router. Only the drawings, the voice and the storage are replaced.
jest.mock('../src/canvas/LessonCanvas', () => ({ LessonCanvas: () => null }));
jest.mock('../src/count/Pegboard', () => ({ Pegboard: () => null }));
jest.mock('../src/count/TensBoxes', () => ({ TensBoxes: () => null }));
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
  cancelAnimation: jest.fn(),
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
  './number-games.tsx': { default: NumberGamesRoute },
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

// The buttons that open the screen, its house, the house of the screen below, and what is there
// after a tap on that one.
describe.each([
  ['a lesson', ['SLOVA', 'Slovo M'], 'Natrag', MAP_HOUSE, 'SLOVA'],
  ['a word', ['SLOVA', 'Čarobna riječ'], 'Natrag', MAP_HOUSE, 'SLOVA'],
  ['a number lesson', ['BROJEVI', 'Broj 6'], 'Natrag', MAP_HOUSE, 'BROJEVI'],
  ['the page "Igre"', ['BROJEVI', 'Igre'], 'Natrag na brojeve', MAP_HOUSE, 'BROJEVI'],
  ['a game', ['BROJEVI', 'Igre', 'Koliko ih je?'], 'Natrag na igre', 'Natrag na brojeve', 'Igre'],
])('the house of %s', (_, openers, house, houseBelow, opener) => {
  beforeEach(async () => {
    for (const name of openers) {
      await tap(button(name));
      await wait(SETTLE_MS);
    }
    expect(button(house)).toBeDefined();
  });

  /** The screen below is on top: nothing is open above it, and it was not closed. */
  const expectBelow = () => {
    expect(button(house)).toBeUndefined();
    expect(button(houseBelow)).toBeDefined();
  };

  test('a second tap on it, while the screen closes, ends on the screen below', async () => {
    const closing = button(house);
    await tap(closing);
    await tap(closing);
    expectBelow();
  });

  test('a late second tap, on the house of the screen below, ends there too', async () => {
    await tap(button(house));
    await wait(SETTLE_MS - 1);
    await tap(button(houseBelow));
    expectBelow();
  });

  test('after that moment one tap on the house of the screen below goes one step on', async () => {
    await tap(button(house));
    await wait(SETTLE_MS);
    await tap(button(houseBelow));
    expect(button(houseBelow)).toBeUndefined();
    expect(button(opener)).toBeDefined();
  });
});
