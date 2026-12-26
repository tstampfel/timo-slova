import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, type ComponentProps } from 'react';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import NumberRoute from '../app/number/[value]';
import NumbersScreen from '../app/numbers';
import { checkedGlyphs } from '../content/stroke-order';
import { cardBox } from '../src/canvas/ink';
import type { LessonCanvas } from '../src/canvas/LessonCanvas';
import { digits } from '../content/numbers';
import type { Pegboard } from '../src/count/Pegboard';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';
import { pathToPoints } from '../src/strokes/path';
import { sayAll } from '../src/voice';

// The real map, lessons, router and storage. Only the drawings, the voice and the writing hand
// are replaced.
let mockCanvas: ComponentProps<typeof LessonCanvas>;
jest.mock('../src/canvas/LessonCanvas', () => ({
  LessonCanvas: (props: typeof mockCanvas) => {
    mockCanvas = props;
    return null;
  },
}));
let mockBoard: ComponentProps<typeof Pegboard> | undefined;
jest.mock('../src/count/Pegboard', () => ({
  Pegboard: (props: typeof mockBoard) => {
    mockBoard = props;
    return null;
  },
}));
jest.mock('../src/count/NumberCard', () => ({ NumberCard: () => null }));
jest.mock('../src/confetti/Confetti', () => ({
  Confetti: ({ size }: { size: string }) => `confetti ${size}`,
}));
jest.mock('../src/voice/recordings', () => ({ recordings: new Map() }));
jest.mock('../src/word/WordScene', () => ({ WordScene: () => null }));
jest.mock('../src/timo/Timo', () => ({ Timo: () => null }));
jest.mock('../src/reward/RewardDrawings', () => ({}));
jest.mock('../src/voice', () => ({
  sayAll: jest.fn(async () => {}),
  stop: jest.fn(),
  isSpeaking: async () => true,
}));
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
  useFrameCallback: jest.fn(),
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
// The progress of a run is kept in memory, so every test starts the app again.
let mockRun: typeof CurrentProgress;
jest.mock('../src/storage/currentProgress', () => ({
  currentProgress: () => mockRun.currentProgress(),
  finishNumber: (value: number) => mockRun.finishNumber(value),
  finishGlyph: (...args: Parameters<typeof mockRun.finishGlyph>) => mockRun.finishGlyph(...args),
}));

const routes: Record<string, { default: () => React.ReactNode }> = {
  './_layout.tsx': { default: () => <Stack screenOptions={{ headerShown: false }} /> },
  './numbers.tsx': { default: NumbersScreen },
  './number/[value].tsx': { default: NumberRoute },
};
const context = Object.assign((id: string) => routes[id], {
  keys: () => Object.keys(routes),
  resolve: (id: string) => id,
  id: 'app',
});

let root: Root;

/** `done` are counted, the first one longest ago. The digits in `hard` had many misses. */
async function openMap(done: number[], hard: string[] = []) {
  const progress = { ...freshProgress(), numbers: done };
  done
    .flatMap((value) => String(value).split(''))
    .forEach((id, day) => {
      const lastSeen = new Date(Date.UTC(2030, 0, 1 + day)).toISOString();
      progress.glyphs[id] = { done: true, missesPerStroke: [hard.includes(id) ? 4 : 0], lastSeen };
    });
  await saveProgress(progress);
  jest.isolateModules(() => {
    jest.doMock('@react-native-async-storage/async-storage', () => AsyncStorage);
    mockRun = jest.requireActual('../src/storage/currentProgress');
  });
  root = createRoot();
  await act(async () => root.render(<ExpoRoot context={context} location="/numbers" />));
  await settle();
}

const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(text).join('');
// The map stays mounted below a lesson, so what counts is that nothing is open above it.
const isMap = () => !find('Natrag').length && !find('Natrag na brojeve').length;

/** Buttons by their label or text. */
function find(name: string) {
  return root.container.queryAll(
    (node) =>
      node.props.accessibilityRole === 'button' &&
      (node.props.accessibilityLabel ?? text(node)) === name,
  );
}

async function press(name: string, times = 1) {
  const [button] = find(name);
  await act(async () => {
    for (let i = 0; i < times; i++) button.props.onClick();
  });
}

/** Writes the digit of the open lesson without a miss, until the lesson is over. */
async function write() {
  for (let i = 0; i < 30 && !find('Dalje').length; i++) {
    const { glyph, lesson, showStroke, onShown, onLine } = mockCanvas;
    await act(async () => {
      if (lesson.step === 'watch' || showStroke) onShown();
      else onLine(pathToPoints(glyph.strokes[lesson.stroke].path));
    });
    await act(async () => jest.advanceTimersByTime(1000));
  }
}

/** A screen that has just opened ignores touches for a moment. */
const settle = () => act(async () => jest.advanceTimersByTime(500));

/** Puts a cog on each peg until all are counted, and waits for Timo. */
async function count(value: number) {
  await settle();
  for (let peg = 0; peg < value; peg++) await act(async () => mockBoard!.onTap(peg));
  await act(async () => jest.advanceTimersByTime(1000));
}

/** As if only these were in content/stroke-order.ts, for one test. */
const onlyChecked = (ids: string[]) => checkedGlyphs.splice(0, checkedGlyphs.length, ...ids);
const reallyChecked = [...checkedGlyphs];

/** Without the invitation of the map, which has its own tests. */
const said = () =>
  jest
    .mocked(sayAll)
    .mock.calls.map(([ids]) => ids)
    .filter(([id]) => !/^(next|again)-/.test(id));

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2030-02-01T10:00:00.000Z') });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await AsyncStorage.clear();
  jest.mocked(sayAll).mockClear();
  mockBoard = undefined;
});
afterEach(async () => {
  onlyChecked(reallyChecked);
  await act(async () => root.unmount());
  jest.mocked(sayAll).mockImplementation(async () => {});
  jest.useRealTimers();
});

test('with 4 unchecked the map offers no new number after 3, and the finished ones can still be played', async () => {
  onlyChecked(['1', '2', '3', '6']);
  await openMap([1, 2, 3]);
  expect(find('Broj 4')).toHaveLength(0);
  expect(find('Broj 6')).toHaveLength(0);
  for (const value of [1, 2, 3]) {
    await settle();
    await press(`Broj ${value}`);
    expect(mockCanvas.glyph.id).toBe(String(value));
    await press('Natrag');
    expect(isMap()).toBe(true);
  }
});

test('with nothing new left a tap on Timo starts two finished numbers, then the map', async () => {
  onlyChecked(['1', '2', '3']);
  await openMap([2, 1, 3]); // 2 was seen longest ago
  await press('Timo', 2); // a double tap opens it once
  for (const value of [2, 1]) {
    expect(mockCanvas.glyph.id).toBe(String(value));
    expect(mockCanvas.lesson).toMatchObject({ step: 'watch', done: false });
    await write();
    await press('Dalje');
    await count(value);
    await press('Dalje');
  }
  expect(isMap()).toBe(true);
  const { numbers, glyphs } = await loadProgress();
  expect([...numbers].sort()).toEqual([1, 2, 3]);
  expect(glyphs['1'].lastSeen).toMatch(/^2030-02-01/);
  expect(glyphs['3'].lastSeen).toMatch(/^2030-01-03/);
});

test('Timo starts with a hard number, also when another was seen longer ago', async () => {
  onlyChecked(['1', '2', '3']);
  await openMap([1, 2, 3], ['3']);
  await press('Timo');
  expect(mockCanvas.glyph.id).toBe('3');
  await write();
  await press('Dalje');
  await count(3);
  await press('Dalje');
  expect(mockCanvas.glyph.id).toBe('1');
});

test('while a number is yellow, Timo starts the same session as that number', async () => {
  await openMap([1]);
  await press('Timo');
  expect(mockCanvas.glyph.id).toBe('2');
});

test('Timo ignores a tap when the map has only just come back', async () => {
  await openMap([1, 2, 3]);
  await press('Broj 1');
  await press('Natrag');
  await press('Timo');
  expect(isMap()).toBe(true);
});

test.each([1, 2, 3, 4, 5])('%i goes from the map to saved progress', async (value) => {
  await openMap(Array.from({ length: value - 1 }, (_, i) => i + 1));
  await press(`Broj ${value}`);
  expect(mockCanvas.glyph.id).toBe(String(value));
  expect(mockCanvas.lesson.step).toBe('watch');
  await write();
  expect(text(root.container)).not.toContain('confetti');
  expect(said().at(-1)).toEqual([`number-${value}`, 'letter-done']);
  expect((await loadProgress()).numbers).not.toContain(value); // written, but not counted

  await press('Dalje');
  expect(said().at(-1)).toEqual([`count-${value}`]);
  await count(value);
  expect(said().at(-1)).toEqual([`number-${value}`, 'bravo']);
  expect(text(root.container)).toContain(value === 5 ? 'confetti big' : 'confetti small');
  expect((await loadProgress()).numbers).toContain(value);
});

test('after a written digit "Dalje" comes only when Timo has finished', async () => {
  let praiseOver = () => {};
  const praise = new Promise<void>((resolve) => (praiseOver = resolve));
  jest
    .mocked(sayAll)
    .mockImplementation((ids) => (ids.includes('letter-done') ? praise : Promise.resolve()));
  await openMap([]);
  await press('Broj 1');
  await write();
  expect(text(root.container)).not.toContain('confetti');
  expect(said().at(-1)).toEqual(['number-1', 'letter-done']);
  expect(find('Dalje')).toHaveLength(0);
  await act(async () => praiseOver());
  expect(find('Dalje')).toHaveLength(1);
});

test('the first session is only 1, and then the map offers 2', async () => {
  await openMap([]);
  await press('Broj 1');
  await write();
  await press('Dalje');
  await count(1);
  await press('Dalje');
  expect(isMap()).toBe(true);
  expect(find('Broj 2')).toHaveLength(1);
  expect(find('Broj 3')).toHaveLength(0);
});

test('the next number is followed by the review number, then the map', async () => {
  await openMap([1, 2]);
  await press('Broj 3');
  await write();
  await press('Dalje');
  await count(3);
  await press('Dalje', 2); // a double tap skips nothing
  expect(isMap()).toBe(false);
  expect(mockCanvas.glyph.id).toBe('1');
  expect(mockCanvas.lesson).toMatchObject({ step: 'watch', done: false });
  await write();
  await press('Dalje', 2);
  expect(said().at(-1)).toEqual(['count-1']);
  await count(1);
  await press('Dalje');
  expect(isMap()).toBe(true);
  const { numbers, glyphs } = await loadProgress();
  expect(numbers).toEqual([1, 2, 3]);
  expect(glyphs['1'].lastSeen).toMatch(/^2030-02-01/);
});

test('a finished number is played alone', async () => {
  await openMap([1, 2]);
  await press('Broj 2');
  await write();
  await press('Dalje');
  await count(2);
  await press('Dalje');
  expect(isMap()).toBe(true);
});

test('leaving before counting does not finish the number', async () => {
  await openMap([1]);
  await press('Broj 2');
  await write();
  await press('Dalje');
  await press('Natrag na brojeve');
  expect(isMap()).toBe(true);
  expect((await loadProgress()).numbers).toEqual([1]);
  expect(find('Broj 3')).toHaveLength(0);
});

test('6, 7, 8, 9, 0 and 10 open one after the other', async () => {
  const done = [1, 2, 3, 4, 5];
  for (const value of [6, 7, 8, 9, 0, 10]) {
    await openMap(done);
    const open = root.container
      .queryAll((node) => node.props.accessibilityRole === 'button')
      .map((node) => node.props.accessibilityLabel)
      .filter((label) => label.startsWith('Broj '));
    expect(open.sort()).toEqual([...done, value].map((one) => `Broj ${one}`).sort());
    if (value !== 10) await act(async () => root.unmount());
    done.push(value);
  }
});

test('for the sound of a digit the bubble shows "Jedan!" and the voice line stays', async () => {
  await openMap([]);
  await press('Broj 1');
  await write();
  jest.mocked(sayAll).mockImplementation(async (ids, onLine) => onLine?.(ids[0]));
  await press('Poslušaj glas');
  expect(said().at(-1)).toEqual(['number-1']);
  expect(text(root.container)).toContain('Jedan!');
});

test('0 is counted without cogs', async () => {
  await openMap([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  await press('Broj 0');
  await write();
  await press('Dalje');
  expect(said().at(-1)).toEqual(['count-zero']);
  await count(0);
  expect(find('Dalje')).toHaveLength(1);
  expect((await loadProgress()).numbers).toContain(0);
});

test('10 is written as 1 and then 0 beside it, each in the last two steps', async () => {
  await openMap([1, 2, 3, 4, 5, 6, 7, 8, 9, 0]);
  await press('Broj 10');
  expect(mockCanvas.glyph.id).toBe('1');
  expect(mockCanvas.lesson.step).toBe('help');
  expect(said()).toEqual([['number-1', 'step-help']]);
  await write();
  expect(said().at(-1)).toEqual(['number-1', 'letter-done']);

  await press('Dalje', 2);
  expect(mockCanvas.glyph.id).toBe('0');
  expect(mockCanvas.lesson.step).toBe('help');
  expect(said().at(-1)).toEqual(['number-0', 'step-help']);
  const right = Math.max(...mockCanvas.lines.flat().map(({ x }) => x));
  const zero = digits.find(({ id }) => id === '0')!;
  expect(right).toBeLessThan(Math.min(...pathToPoints(zero.strokes[0].path).map(({ x }) => x)));
  await write();
  expect(mockCanvas.lines).toHaveLength(2); // the 1 and the 0
  expect(said().at(-1)).toEqual(['ten-written', 'letter-done']);

  await press('Dalje');
  expect(said().at(-1)).toEqual(['count-10']);
  await count(10);
  expect((await loadProgress()).numbers).toContain(10);
});

test('the 0 of 10 has to stand to the right of the 1, not around it', async () => {
  await openMap([1, 2, 3, 4, 5, 6, 7, 8, 9, 0]);
  await press('Broj 10');
  await write();
  await press('Dalje');
  const zero = pathToPoints(mockCanvas.glyph.strokes[0].path);
  await act(async () => mockCanvas.onLine(zero)); // the step before
  await act(async () => jest.advanceTimersByTime(1000));
  expect(mockCanvas.lesson.step).toBe('alone');
  const card = cardBox({ width: 808, height: 648 });
  await act(async () => {
    mockCanvas.onLine(
      zero.map(({ x, y }) => ({ x: x - 60, y })),
      card,
    );
  });
  expect(mockCanvas.lines).toHaveLength(1); // only the 1
  expect(said().at(-1)).toEqual(['help-shape']);
  await act(async () => mockCanvas.onLine(zero, card));
  expect(mockCanvas.lines).toHaveLength(2);
});

test.each([1, 6])('%i: tapping twice in the same places changes nothing', async (value) => {
  await openMap(Array.from({ length: value - 1 }, (_, i) => i + 1));
  await press(`Broj ${value}`);
  await write();
  await press('Dalje');
  await act(async () => mockBoard!.onTap(value <= 5 ? 4 : 9)); // the peg under that "Dalje"
  expect(said().at(-1)).toEqual([`count-${value}`]);
  expect((await loadProgress()).numbers).not.toContain(value);
});

test('a second tap where the last "Dalje" was opens nothing on the map', async () => {
  await openMap([1, 2, 3]);
  await press('Broj 3');
  await write();
  await press('Dalje');
  await count(3);
  await press('Dalje');
  await press('Broj 3');
  expect(isMap()).toBe(true);
  await settle();
  await press('Broj 3');
  expect(isMap()).toBe(false);
});
