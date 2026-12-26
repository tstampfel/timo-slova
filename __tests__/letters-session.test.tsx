import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, type ComponentProps } from 'react';
import { StyleSheet } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import StartScreen from '../app/index';
import LessonRoute from '../app/lesson/[glyph]';
import LettersScreen from '../app/letters';
import RobotRoute from '../app/robot/[world]';
import WorkshopRoute from '../app/workshop/[world]';
import { checkedGlyphs } from '../content/stroke-order';
import type { LessonCanvas } from '../src/canvas/LessonCanvas';
import { LETTER_WORLDS } from '../src/engine/session';
import type * as CurrentProgress from '../src/storage/currentProgress';
import type { Progress } from '../src/types';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';
import { WORLDS } from '../src/map/lettersMap';
import { isAsleep } from '../src/robot/parts';
import { pathToPoints } from '../src/strokes/path';
import { say, sayAll, stop } from '../src/voice';

// The real map, lessons, router and storage. Only the drawings, the voice and the writing hand
// are replaced.
let mockCanvas: ComponentProps<typeof LessonCanvas>;
jest.mock('../src/canvas/LessonCanvas', () => ({
  LessonCanvas: (props: typeof mockCanvas) => {
    mockCanvas = props;
    return null;
  },
}));
jest.mock('../src/timo/Timo', () => ({ Timo: () => null }));
jest.mock('../src/reward/RewardDrawings', () => ({ inkPath: () => 'ink' }));
jest.mock('../src/confetti/Confetti', () => ({
  Confetti: ({ size }: { size: string }) => `confetti ${size}`,
}));
jest.mock('../src/voice', () => ({
  say: jest.fn(async () => {}),
  sayAll: jest.fn(async () => {}),
  stop: jest.fn(),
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
// The progress of a run is kept in memory, so every test starts the app again.
let mockRun: typeof CurrentProgress;
jest.mock('../src/storage/currentProgress', () => ({
  currentProgress: () => mockRun.currentProgress(),
  finishGlyph: (...args: Parameters<typeof mockRun.finishGlyph>) => mockRun.finishGlyph(...args),
  addRobotPart: (letter: string) => mockRun.addRobotPart(letter),
  wakeRobot: (world: string) => mockRun.wakeRobot(world),
  finishWord: (id: string) => mockRun.finishWord(id),
}));

const routes: Record<string, { default: () => React.ReactNode }> = {
  // Like app/_layout.tsx: the map stays open below a lesson.
  './_layout.tsx': { default: () => <Stack screenOptions={{ headerShown: false }} /> },
  './index.tsx': { default: StartScreen },
  './letters.tsx': { default: LettersScreen },
  './lesson/[glyph].tsx': { default: LessonRoute },
  './workshop/[world].tsx': { default: WorkshopRoute },
  './robot/[world].tsx': { default: RobotRoute },
};
const context = Object.assign((id: string) => routes[id], {
  keys: () => Object.keys(routes),
  resolve: (id: string) => id,
  id: 'app',
});

let root: Root;

async function openMap(
  done: string[],
  hard: string[] = [],
  robots: Partial<Progress> = {},
  location = '/letters',
) {
  const progress: Progress = { ...freshProgress(), ...robots };
  done.forEach((id, day) => {
    const lastSeen = new Date(Date.UTC(2030, 0, 1 + day)).toISOString();
    progress.glyphs[id] = { done: true, missesPerStroke: [hard.includes(id) ? 4 : 0], lastSeen };
  });
  await saveProgress(progress);
  jest.isolateModules(() => {
    jest.doMock('@react-native-async-storage/async-storage', () => AsyncStorage);
    mockRun = jest.requireActual('../src/storage/currentProgress');
  });
  root = createRoot();
  await act(async () => root.render(<ExpoRoot context={context} location={location} />));
}

const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(text).join('');
const isLesson = () => find('Natrag').length > 0;

/** Buttons by their label or text. */
function find(name: string) {
  return root.container.queryAll(
    (node) =>
      node.props.accessibilityRole === 'button' &&
      (node.props.accessibilityLabel ?? text(node)) === name,
  );
}

const settle = () => act(async () => jest.advanceTimersByTime(500)); // see useJustOpened
async function press(name: string, times = 1) {
  if (/^(Slovo|Timo)/.test(name)) await settle();
  const button = find(name).at(-1)!; // of the screen on top
  await act(async () => {
    for (let i = 0; i < times; i++) button.props.onClick();
  });
}

/** Writes the letter of the open lesson without a miss, until the lesson is over. */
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

/** The colour of the circle of a letter on the map. */
const circle = (letter: string) =>
  find(`Slovo ${letter}`)[0]
    .queryAll((node) => !!StyleSheet.flatten(node.props.style)?.backgroundColor)
    .map((node) => StyleSheet.flatten(node.props.style).backgroundColor)[0];

/** The part on the rope of the workshop. */
const hanging = () =>
  ['NOGE', 'TIJELO', 'RUKE', 'GLAVA', 'ANTENA'].filter((part) => find(part).length > 0);

/** Taps the part on the rope and waits until it is on the robot. */
async function putOn() {
  await act(async () => jest.advanceTimersByTime(600)); // see useJustOpened
  await press(hanging()[0]);
  await act(async () => jest.advanceTimersByTime(600));
}

/** Time goes on in small steps until this is true, or for 10 seconds. */
async function until(isTrue: () => boolean) {
  for (let i = 0; i < 100 && !isTrue(); i++) {
    await act(async () => jest.advanceTimersByTimeAsync(100));
  }
}

/** How many robots are complete and still sleep. */
async function sleeping() {
  const progress = await loadProgress();
  return WORLDS.filter((world) => isAsleep(world, progress)).length;
}

const isWaking = () => text(root.container).includes('Robot je živ!');

/** Writes the name of the robot, from the waking or from the start line, until "Dalje" comes. */
async function writeName() {
  await until(() => find('Poslušaj glas').length > 0);
  while (find('Poslušaj glas').length) {
    const { glyph, lesson } = mockCanvas;
    await act(async () => mockCanvas.onLine(pathToPoints(glyph.strokes[lesson.stroke].path)));
    await act(async () => jest.advanceTimersByTime(1000));
  }
  await until(() => find('Dalje').length > 0);
}

/**
 * "Dalje" after the reward. After a new letter through the workshop, with every waiting part, and
 * after the last part of a robot through its waking.
 */
async function goOn() {
  await press('Dalje');
  if (!hanging().length) return;
  const before = await sleeping();
  while (hanging().length) await putOn();
  await leaveWorkshop();
  if ((await sleeping()) === before) return; // no robot got its last part
  await writeName();
  await press('Dalje');
}

async function leaveWorkshop(times = 1) {
  await act(async () => jest.advanceTimersByTime(1000)); // "Bravo!"
  await press('Dalje', times);
}

/** As if only these were in content/stroke-order.ts, for one test. */
const onlyChecked = (ids: string[]) => checkedGlyphs.splice(0, checkedGlyphs.length, ...ids);
const reallyChecked = [...checkedGlyphs];

const saved = async () => (await loadProgress()).glyphs;

beforeEach(async () => {
  jest.mocked(say).mockClear();
  jest.useFakeTimers({ now: new Date('2030-02-01T10:00:00.000Z') });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await AsyncStorage.clear();
});
afterEach(async () => {
  onlyChecked(reallyChecked);
  await act(async () => root.unmount());
  jest.mocked(sayAll).mockImplementation(async () => {});
  jest.useRealTimers();
});

test('the first session is one letter, and the map marks it afterwards', async () => {
  await openMap([]);
  expect(text(root.container)).toContain('0 od 30 slova');
  await press('Slovo I');
  await write();
  expect(text(root.container)).toContain('IGLU');
  await goOn();
  expect(isLesson()).toBe(false);
  expect(text(root.container)).toContain('1 od 30 slova');
  expect(find('Slovo T')).toHaveLength(1);
});

test('"Dalje" comes only when Timo has said the word', async () => {
  let wordOver = () => {};
  const word = new Promise<void>((resolve) => (wordOver = resolve));
  jest
    .mocked(sayAll)
    .mockImplementation((ids) => (ids.includes('word-iglu') ? word : Promise.resolve()));
  await openMap([]);
  await press('Slovo I');
  await write();
  expect(text(root.container)).toContain('IGLU');
  expect(find('Dalje')).toHaveLength(0);
  await act(async () => wordOver());
  expect(find('Dalje')).toHaveLength(1);
});

test('two letters are played one after the other, then the map shows the new marks', async () => {
  await openMap(['I']);
  await press('Slovo T');
  expect(mockCanvas.glyph.id).toBe('T');
  await write();
  await goOn();
  expect(mockCanvas.glyph.id).toBe('I');
  expect(mockCanvas.lesson).toMatchObject({ step: 'watch', done: false });
  await write();
  await goOn();
  expect(isLesson()).toBe(false);
  expect(text(root.container)).toContain('2 od 30 slova');
  expect(find('Slovo A')).toHaveLength(1);
  expect((await saved()).I.lastSeen).toMatch(/^2030-02-01/);
});

test('after I and T the map opens A, and then it offers M', async () => {
  await openMap(['I', 'T']);
  await press('Slovo A');
  expect(mockCanvas.glyph.id).toBe('A');
  await write();
  await goOn();
  await press('Natrag');
  expect((await saved()).A.done).toBe(true);
  expect(find('Slovo M')).toHaveLength(1);
});

test('one session goes from M to A, and then the map offers O', async () => {
  await openMap(['A', 'I', 'T']); // A was seen longest ago, so it is the review letter
  await press('Slovo M');
  expect(mockCanvas.glyph.id).toBe('M');
  await write();
  await goOn();
  expect(mockCanvas.glyph.id).toBe('A');
  await write();
  await goOn();
  expect(isLesson()).toBe(false);
  expect((await saved()).M.done).toBe(true);
  expect((await saved()).A.lastSeen).toMatch(/^2030-02-01/);
  expect(find('Slovo O')).toHaveLength(1);
});

test.each([2, 3, 4, 5, 6, 7])(
  'the letters of world %i come in their order after the world before, and each can be played',
  async (number) => {
    const world = LETTER_WORLDS[number - 1];
    const before = LETTER_WORLDS.slice(0, number - 1).flat();
    await openMap(before);
    for (const id of world) {
      await press(`Slovo ${id}`);
      expect(mockCanvas.glyph.id).toBe(id);
      await write();
      await goOn();
      await press('Natrag'); // skips the review letter
      expect((await saved())[id].done).toBe(true);
    }
    expect(text(root.container)).toContain(`${before.length + world.length} od 30 slova`);
  },
);

test('an unchecked J is passed over, and after the last checked letter there is only practice', async () => {
  onlyChecked([...'ITAMOEUSLNVKC']);
  await openMap([...'ITAMOEUSLNVK']);
  expect(find('Slovo J')).toHaveLength(0);
  await press('Slovo C');
  await write();
  await goOn();
  await press('Natrag'); // skips the review letter
  expect(text(root.container)).toContain('13 od 30 slova');
  expect(find('Slovo J')).toHaveLength(0);
  await press('Timo'); // alone, above the letter seen longest ago
  expect(mockCanvas.glyph.id).toBe('I');
  await write();
  await goOn();
  expect(mockCanvas.glyph.id).toBe('T');
  await write();
  await goOn();
  expect(isLesson()).toBe(false);
  await press('Timo');
  expect(mockCanvas.glyph.id).toBe('A');
});

describe('a finished letter of an earlier world', () => {
  const NINE = [...'ITAMOEUSL'];
  beforeEach(async () => {
    await openMap(NINE);
    await settle();
    await press('Svijet Raketa');
    await press('Slovo T');
    expect(mockCanvas).toMatchObject({ glyph: { id: 'T' }, lesson: { step: 'watch' } });
  });

  test('is played alone, and the next session is still the right one', async () => {
    await write();
    expect(text(root.container)).toContain('confetti small');
    await goOn();
    expect(isLesson()).toBe(false);
    expect(find('Slovo T')).toHaveLength(1); // still its world
    expect((await saved()).T).toMatchObject({ done: true, missesPerStroke: [0, 0] });
    expect((await saved()).T.lastSeen).toMatch(/^2030-02-01/);
    expect(Object.keys(await saved())).toEqual(NINE);

    await settle();
    await press('Svijet Šuma');
    await press('Slovo N');
    expect(mockCanvas.glyph.id).toBe('N');
    await write();
    await goOn();
    expect(mockCanvas.glyph.id).toBe('I');
  });

  test('stays finished when the child stops in the middle', async () => {
    const before = await saved();
    await act(async () => mockCanvas.onShown());
    expect(mockCanvas.lesson.step).toBe('trace');
    await press('Natrag');
    expect(isLesson()).toBe(false);
    expect(find('Slovo T')).toHaveLength(1);
    expect(await saved()).toEqual(before);
  });
});

test.each(['Slovo A', 'Svijet Garaža'])(
  'T and then %s, tapped before the lesson covers the map: only T opens, and its world stays',
  async (second) => {
    await openMap([...'ITAMOEUSL']);
    await act(async () => jest.advanceTimersByTime(500)); // see useJustOpened
    await press('Svijet Raketa');
    jest.mocked(sayAll).mockClear();
    const taps = ['Slovo T', second].map((name) => find(name)[0]);
    await act(async () => taps.forEach((button) => button.props.onClick()));
    expect(mockCanvas.glyph.id).toBe('T');
    expect(jest.mocked(sayAll).mock.calls.map(([ids]) => ids)).toEqual([['step-watch']]);

    await write();
    await goOn();
    expect(isLesson()).toBe(false);
    expect(find('Slovo T')).toHaveLength(1);
  },
);

test('the letter that completes a world gets the big confetti, once, and all others the small one', async () => {
  await openMap(['I', 'T', 'A', 'M']);
  await press('Slovo O');
  expect(text(root.container)).not.toContain('confetti');
  await write();
  expect(text(root.container)).toContain('confetti big');
  await goOn();
  expect(mockCanvas.glyph.id).toBe('I');
  expect(text(root.container)).not.toContain('confetti');
  await write();
  expect(text(root.container)).toContain('confetti small');
  await act(async () => root.unmount());

  await openMap(['O', 'I', 'T', 'A', 'M']); // O is now the review letter
  await press('Slovo E');
  await write();
  expect(text(root.container)).toContain('confetti small');
  await goOn();
  expect(mockCanvas.glyph.id).toBe('O');
  await write();
  expect(text(root.container)).toContain('confetti small');
});

test('leaving during the second letter goes to the map and keeps the first one', async () => {
  await openMap(['I']);
  await press('Slovo T');
  await write();
  await goOn();
  await press('Natrag');
  expect(isLesson()).toBe(false);
  expect(text(root.container)).toContain('2 od 30 slova');
  expect((await saved()).T.done).toBe(true);
  expect((await saved()).I.lastSeen).toMatch(/^2030-01-01/);
});

test('leaving during the first letter marks nothing, and the next tap starts it again', async () => {
  await openMap(['I']);
  await press('Slovo T');
  await press('Natrag');
  expect(isLesson()).toBe(false);
  expect(text(root.container)).toContain('1 od 30 slova');
  expect(await saved()).not.toHaveProperty('T');
  await press('Slovo T');
  expect(mockCanvas.glyph.id).toBe('T');
});

test('a double tap on "Dalje" does not skip the second letter', async () => {
  await openMap(['I']);
  await press('Slovo T');
  await write();
  await press('Dalje', 2);
  expect(hanging()).toEqual(['NOGE']);
  while (hanging().length) await putOn();
  await act(async () => jest.advanceTimersByTime(1000)); // "Bravo!"
  await press('Dalje', 2);
  expect(isLesson()).toBe(true);
  expect(mockCanvas.glyph.id).toBe('I');
});

describe('the workshop', () => {
  const robotParts = async () => (await loadProgress()).robotParts;

  test('comes after a new letter, before the review letter, and not after that one', async () => {
    await openMap(['I']);
    await press('Slovo T');
    await write();
    await press('Dalje');
    expect(hanging()).toEqual(['NOGE']); // I is from before the update
    await putOn();
    expect(hanging()).toEqual(['TIJELO']);
    await putOn();
    expect(hanging()).toEqual([]);
    expect(await robotParts()).toEqual(['I', 'T']);

    await act(async () => jest.advanceTimersByTime(1000)); // "Bravo!"
    await press('Dalje');
    expect(mockCanvas.glyph.id).toBe('I');
    await write();
    await press('Dalje');
    expect(isLesson()).toBe(false);
    expect(await robotParts()).toEqual(['I', 'T']);
  });

  test('comes only after the new letter when a hard one is played first', async () => {
    await openMap(['I'], ['I']);
    await press('Slovo I');
    await write();
    await press('Dalje');
    expect(hanging()).toEqual([]);
    expect(mockCanvas.glyph.id).toBe('T');
    await write();
    await press('Dalje');
    expect(hanging()).toEqual(['NOGE']);
    while (hanging().length) await putOn();
    await act(async () => jest.advanceTimersByTime(1000)); // "Bravo!"
    await press('Dalje');
    expect(isLesson()).toBe(false);
    expect(await robotParts()).toEqual(['I', 'T']);
  });

  test('opens from the card on the map, and both ways out lead back to the same world', async () => {
    await openMap([...'ITAMOE']);
    await act(async () => jest.advanceTimersByTime(600)); // see useJustOpened
    await press('Svijet Raketa');
    await press('Radionica');
    expect(hanging()).toEqual(['NOGE']);
    await putOn();
    await press('Natrag');
    expect(isLesson()).toBe(false);
    expect(text(root.container)).toContain('1 od 5 dijelova');

    await act(async () => jest.advanceTimersByTime(600));
    await press('Radionica');
    expect(hanging()).toEqual(['TIJELO']);
    while (hanging().length > 0 && hanging()[0] !== 'ANTENA') await putOn();
    await press('Natrag');
    expect(isLesson()).toBe(false);
    expect(text(root.container)).toContain('4 od 5 dijelova');
  });

  test.each([
    ['right after the workshop', [], 'I', 'T'],
    ['after the review letter', ['I'], 'T', 'A'],
  ])('%s the map plays its show for the new letter', async (_, before, letter, next) => {
    await openMap(before);
    await press(`Slovo ${letter}`);
    await write();
    await goOn();
    if (before.length) {
      await write();
      await press('Dalje');
    }
    expect(isLesson()).toBe(false);
    expect([circle(letter), circle(next)]).toEqual(['#FFC533', '#D9ECF5']);
    await act(async () => jest.advanceTimersByTime(400));
    expect([circle(letter), circle(next)]).toEqual(['#1F8A6D', '#D9ECF5']);
    await act(async () => jest.advanceTimersByTime(800));
    expect([circle(letter), circle(next)]).toEqual(['#1F8A6D', '#FFC533']);
    expect(find('Kreni!')).toHaveLength(0);
    await act(async () => jest.advanceTimersByTime(950));
    expect(find('Kreni!')).toHaveLength(1);
  });

  test('after the last letter of a world its whole robot is seen before the map moves on', async () => {
    await openMap([...'ITAM']);
    await press('Slovo O');
    await write();
    await goOn();
    await write();
    await press('Dalje');
    expect(text(root.container)).toContain('5 od 5 dijelova');
    await act(async () => jest.advanceTimersByTime(1100));
    expect(text(root.container)).toContain('0 od 4 dijela');
  });

  test('a part that was not tapped waits, and the letter stays finished', async () => {
    await openMap([]);
    await press('Slovo I');
    await write();
    await press('Dalje');
    expect(hanging()).toEqual(['NOGE']);
    await press('Natrag');
    expect(isLesson()).toBe(false);
    expect((await saved()).I.done).toBe(true);
    expect(await robotParts()).toBeUndefined();

    await press('Slovo T');
    await write();
    await press('Dalje');
    expect(hanging()).toEqual(['NOGE']);
  });

  test('a part is saved with the tap, also when the child leaves while it flies', async () => {
    await openMap([]);
    await press('Slovo I');
    await write();
    await press('Dalje');
    await act(async () => jest.advanceTimersByTime(600));
    await press('NOGE');
    await press('Natrag');
    expect(isLesson()).toBe(false);
    expect(await robotParts()).toEqual(['I']);
  });
});

describe('the robot', () => {
  const awake = async () => (await loadProgress()).robotsAwake;
  const [RAKETA, GARAZA, , , ZMAJEVO_BRDO] = LETTER_WORLDS;
  const settle = () => act(async () => jest.advanceTimersByTime(600)); // see useJustOpened
  // Nothing is open above it: every screen but the map has its own house.
  const inWorkshop = () =>
    text(root.container).includes('Tvoj robot') && find('Natrag').length === 1;
  const said = () => jest.mocked(say).mock.calls.map(([id]) => id);
  const saidLast = () => jest.mocked(sayAll).mock.lastCall![0];

  /** Opens the workshop of a world from the map. */
  async function openWorkshop(world: string) {
    await settle();
    await press(`Svijet ${world}`);
    await press('Radionica');
    await settle();
  }

  const pass = (ms: number) => act(async () => jest.advanceTimersByTime(ms));
  /** The map shows O turn green, and then it moves on to the next world, where E pops up. */
  async function seeShow() {
    expect(circle('O')).toBe('#FFC533');
    await pass(400);
    expect(circle('O')).toBe('#1F8A6D');
    expect(text(root.container)).toContain('5 od 5 dijelova');
    expect(find('Slovo E')).toHaveLength(0);
    await pass(700);
    expect(text(root.container)).toContain('0 od 4 dijela');
    expect(circle('E')).toBe('#FFC533');
    expect(find('Kreni!')).toHaveLength(0);
    await pass(950);
    expect(find('Kreni!')).toHaveLength(1);
    await pass(1); // his line begins one timer later
  }

  test('start, new letter, reward, workshop, robot, review letter, map with its show, start', async () => {
    const robots = { robotParts: ['I', 'T', 'A', 'M'] };
    await openMap(['I', 'T', 'A', 'M'], [], robots, '/');
    expect(find('MIMI')).toHaveLength(0);
    await press('SLOVA');
    await press('Slovo O');
    await write();
    await press('Dalje');
    expect(hanging()).toEqual(['ANTENA']);
    await putOn();
    await leaveWorkshop(2); // a double tap opens it once
    await until(isWaking);
    expect(isWaking()).toBe(true);
    await writeName();
    expect(await awake()).toEqual(['Raketa']);
    await press('Dalje');
    expect(mockCanvas).toMatchObject({ glyph: { id: 'I' }, lesson: { step: 'watch' } });
    await write();
    await press('Dalje');
    expect(isLesson()).toBe(false);
    expect((await saved()).I.lastSeen).toMatch(/^2030-02-01/);
    await seeShow();
    await press('Natrag na početak');
    expect(find('MIMI')).toHaveLength(1);
    await settle();
    await press('MIMI');
    expect(said().at(-1)).toBe('name-mimi');
  });

  test.each([
    ['during its dance', false],
    ['before its name is written', true],
  ])('the map plays its show also when the child leaves the robot %s', async (_, danced) => {
    await openMap(['I', 'T', 'A', 'M'], [], { robotParts: ['I', 'T', 'A', 'M'] });
    await press('Slovo O');
    await write();
    await press('Dalje');
    await putOn();
    await leaveWorkshop();
    await until(() => (danced ? find('Poslušaj glas').length > 0 : isWaking()));
    jest.mocked(sayAll).mockClear();
    jest.mocked(stop).mockClear();
    await press('Natrag');
    expect(isLesson()).toBe(false);
    expect(await awake()).toEqual(danced ? ['Raketa'] : undefined);
    await seeShow();
    // Timo invites the child, and nothing of the robot stops him.
    expect(saidLast()).toEqual(['next-letter']);
    const [invited] = jest.mocked(sayAll).mock.invocationCallOrder.slice(-1);
    const stops = jest.mocked(stop).mock.invocationCallOrder;
    expect(stops.every((order) => order < invited)).toBe(true);
  });

  test('the house of the robot ends the session, as in a lesson', async () => {
    await openMap(['I', 'T', 'A', 'M'], [], { robotParts: ['I', 'T', 'A', 'M'] });
    await press('Slovo O');
    await write();
    await press('Dalje');
    await putOn();
    await leaveWorkshop();
    await until(isWaking);
    await press('Natrag');
    expect(isLesson()).toBe(false);
    expect((await saved()).O.done).toBe(true);
    expect((await saved()).I.lastSeen).toMatch(/^2030-01-01/);
    expect(await awake()).toBeUndefined();
    await until(() => find('Slovo E').length > 0);
    await press('Slovo E');
    await write();
    await goOn();
    expect(mockCanvas.glyph.id).toBe('I'); // the skipped review letter
  });

  test('worlds from before the update: one robot at a time, right after its last part', async () => {
    await openMap([...RAKETA, ...GARAZA]);
    for (const [world, name, all] of [
      ['Garaža', 'name-lulu', ['Garaža']],
      ['Raketa', 'name-mimi', ['Garaža', 'Raketa']],
    ] as const) {
      await openWorkshop(world);
      while (hanging().length) await putOn();
      await leaveWorkshop();
      await writeName();
      expect(said()).toContain(name);
      expect(await awake()).toEqual(all);
      await press('Dalje');
      expect(isLesson()).toBe(false); // the map, not a finished workshop
    }
  });

  test('a tap on an awake robot writes its name again, and both ways out lead to the workshop', async () => {
    const letters = LETTER_WORLDS.slice(0, 5).flat();
    const robots = { robotParts: ZMAJEVO_BRDO, robotsAwake: ['Zmajevo brdo'] };
    await openMap(letters, [], robots);
    await openWorkshop('Zmajevo brdo');
    expect(inWorkshop()).toBe(true);
    await press('Robot', 2);
    expect(saidLast()).toEqual(['name-zigi-start']);
    await press('Natrag');
    expect(inWorkshop()).toBe(true);

    await settle();
    await press('Robot');
    await writeName();
    expect(isWaking()).toBe(false);
    await press('Dalje');
    expect(inWorkshop()).toBe(true);
    await press('Natrag'); // late
    expect(inWorkshop()).toBe(true);
    await settle();
    await press('Natrag');
    expect(isLesson()).toBe(false);
    expect(await awake()).toEqual(['Zmajevo brdo']);
  });

  /** The house of the robot during its dance, and later a tap on its card on the map. */
  async function leaveAsleepAndTapCard() {
    await until(isWaking);
    await press('Natrag');
    expect(isLesson()).toBe(false);
    expect(await awake()).toBeUndefined();
    await settle();
    await press('Radionica');
    expect(inWorkshop()).toBe(false);
    expect(isWaking()).toBe(false); // from its beginning, with closed eyes
    await until(isWaking);
    expect(isWaking()).toBe(true);
  }

  test('left asleep after a new letter, a tap on its card wakes it up from the beginning', async () => {
    await openMap(['I', 'T', 'A', 'M'], [], { robotParts: ['I', 'T', 'A', 'M'] });
    await press('Slovo O');
    await write();
    await press('Dalje');
    await putOn();
    await leaveWorkshop();
    await until(isWaking);
    await press('Natrag');
    await settle();
    await press('Svijet Raketa'); // the map has gone on to the next world
    await press('Radionica');
    await leaveAsleepAndTapCard();
    await writeName();
    await press('Dalje');
    expect(isLesson()).toBe(false);
    expect(await awake()).toEqual(['Raketa']);
  });

  test('left asleep in a world from before the update, it is the same', async () => {
    await openMap([...RAKETA, ...GARAZA]);
    await openWorkshop('Garaža');
    while (hanging().length) await putOn();
    await leaveWorkshop();
    await leaveAsleepAndTapCard();
    await writeName();
    await press('Dalje');
    expect(isLesson()).toBe(false);
    expect(await awake()).toEqual(['Garaža']);
    await openWorkshop('Garaža'); // now the card opens the workshop
    expect(inWorkshop()).toBe(true);
  });

  test('a name left in the middle starts again from its first letter, only from the workshop', async () => {
    await openMap([...RAKETA, 'E'], [], { robotParts: RAKETA });
    await settle();
    await press('Svijet Raketa');
    await press('Radionica');
    await until(() => find('Poslušaj glas').length > 0);
    expect(mockCanvas.glyph.id).toBe('M');
    while (mockCanvas.glyph.id === 'M') {
      const { glyph, lesson } = mockCanvas;
      await act(async () => mockCanvas.onLine(pathToPoints(glyph.strokes[lesson.stroke].path)));
      await act(async () => jest.advanceTimersByTime(1000));
    }
    expect(mockCanvas.glyph.id).toBe('I');
    await press('Natrag');
    expect(isLesson()).toBe(false);
    expect(await awake()).toEqual(['Raketa']); // the dance was over

    await settle();
    await press('Radionica');
    await settle();
    expect(inWorkshop()).toBe(true);
    await press('Robot');
    expect(mockCanvas).toMatchObject({ glyph: { id: 'M' }, lines: [], lesson: { stroke: 0 } });
  });

  test('a robot without all its parts takes no tap', async () => {
    await openMap(['I', 'T'], [], { robotParts: ['I', 'T'] });
    await openWorkshop('Raketa');
    expect(inWorkshop()).toBe(true);
    expect(find('Robot')).toHaveLength(0);
  });
});

test('a tap on the picture says the word again', async () => {
  await openMap([]);
  await press('Slovo I');
  await write();
  jest.mocked(sayAll).mockClear();
  await press('Poslušaj riječ');
  expect(jest.mocked(sayAll).mock.calls.map(([ids]) => ids)).toEqual([['word-iglu']]);
});

test('"Idemo zajedno!" goes away when they have drawn the line together', async () => {
  jest.mocked(sayAll).mockImplementation(async (ids, onLine) => ids.forEach((id) => onLine?.(id)));
  await openMap(['I']);
  await press('Slovo T');
  await act(async () => mockCanvas.onShown());
  const wrong = [
    { x: 0, y: 200 },
    { x: 100, y: 200 },
  ];
  for (let misses = 0; misses < 4; misses++) {
    await act(async () => mockCanvas.onLine(wrong));
    if (misses < 3 && mockCanvas.showStroke) await act(async () => mockCanvas.onShown());
  }
  expect(text(root.container)).toContain('Idemo zajedno!');
  const before = jest.mocked(sayAll).mock.calls.length;
  await act(async () => mockCanvas.onShown());
  expect(mockCanvas).toMatchObject({ takesInk: true, lesson: { step: 'trace', stroke: 1 } });
  expect(text(root.container)).not.toContain('Idemo zajedno!');
  expect(text(root.container)).toContain('Kreni od žute točke!');
  expect(sayAll).toHaveBeenCalledTimes(before); // only the text changes
});

test('in Sam a U may be written in the two lines of before', async () => {
  await openMap([...'ITAMOE']);
  await press('Slovo U');
  expect(mockCanvas.glyph.id).toBe('U');
  await act(async () => mockCanvas.onShown());
  for (let i = 0; i < 2; i++) {
    await act(async () => mockCanvas.onLine(pathToPoints(mockCanvas.glyph.strokes[0].path)));
    await act(async () => jest.advanceTimersByTime(1000));
  }
  expect(mockCanvas.lesson.step).toBe('alone');
  const [first, second] = mockCanvas.glyph.otherWays![0].map(({ path }) => pathToPoints(path));
  await act(async () => mockCanvas.onLine(first));
  expect(mockCanvas).toMatchObject({ lines: [first], lesson: { stroke: 1 } });
  expect(mockCanvas.glyph.strokes).toHaveLength(2); // the dot of the help is on the second one
  await act(async () => mockCanvas.onLine(second));
  await act(async () => jest.advanceTimersByTime(1000));
  expect((await saved()).U).toMatchObject({ done: true, missesPerStroke: [0, 0] });
});
