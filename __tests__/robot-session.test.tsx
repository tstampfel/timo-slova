import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, type ComponentProps, useEffect } from 'react';
import { AppState } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import StartScreen from '../app/index';
import RobotRoute from '../app/robot/[world]';
import type { LessonCanvas } from '../src/canvas/LessonCanvas';
import { LETTER_ORDER } from '../src/engine/session';
import type { RobotFriend } from '../src/robot/RobotFriend';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';
import { pathToPoints } from '../src/strokes/path';
import { say, sayAll, stop } from '../src/voice';

// The real screens, router and storage. Only the drawings, the voice and the writing hand are
// replaced.
let mockCanvas: ComponentProps<typeof LessonCanvas>;
jest.mock('../src/canvas/LessonCanvas', () => ({
  LessonCanvas: (props: typeof mockCanvas) => {
    mockCanvas = props;
    return null;
  },
}));
let mockRobot: ComponentProps<typeof RobotFriend>;
jest.mock('../src/robot/RobotFriend', () => ({
  RobotFriend: (props: typeof mockRobot) => {
    mockRobot = props;
    return null;
  },
}));
jest.mock('../src/confetti/Confetti', () => ({ Confetti: () => 'confetti' }));
jest.mock('../src/timo/Timo', () => ({ Timo: () => null }));
jest.mock('../src/timo/BobbingTimo', () => ({ BobbingTimo: () => null }));
jest.mock('../src/reward/RewardDrawings', () => ({ inkPath: () => 'ink' }));
jest.mock('../src/voice', () => ({
  say: jest.fn(async () => {}),
  sayAll: jest.fn(async (ids: string[], onLine?: (id: string) => void) =>
    ids.forEach((id) => onLine?.(id)),
  ),
  stop: jest.fn(),
  isSpeaking: async () => true,
}));
jest.mock('../src/voice/recordings', () => ({ recordings: new Map() }));
jest.mock('../content/privateGlyphs', () => ({ privateGlyphs: undefined }));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: ({ children }: { children: React.ReactNode }) => children,
  Group: ({ children }: { children: React.ReactNode }) => children,
  Path: () => null,
}));
jest.mock('react-native-worklets', () => ({ scheduleOnRN: jest.fn() }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: ({ children }: { children: React.ReactNode }) => children },
  useAnimatedReaction: jest.fn(),
  useAnimatedStyle: jest.fn(),
  useDerivedValue: jest.fn(),
  useFrameCallback: () => ({ setActive: jest.fn() }),
  useReducedMotion: () => false,
  useSharedValue: () => ({ get: jest.fn(), set: jest.fn() }),
  withSequence: jest.fn(),
  withTiming: jest.fn(),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
let mockRun: typeof CurrentProgress;
jest.mock('../src/storage/currentProgress', () => ({
  currentProgress: () => mockRun.currentProgress(),
  finishWord: (id: string) => mockRun.finishWord(id),
  wakeRobot: (world: string) => mockRun.wakeRobot(world),
}));

/** Says a line as soon as it opens, as the screens after the start screen may do. */
function SpeakingMap() {
  useEffect(() => void sayAll(['step-watch']), []);
  return 'the map';
}

const routes: Record<string, { default: () => React.ReactNode }> = {
  './_layout.tsx': { default: () => <Stack screenOptions={{ headerShown: false }} /> },
  './index.tsx': { default: StartScreen },
  './letters.tsx': { default: SpeakingMap },
  './robot/[world].tsx': { default: RobotRoute },
};
const context = Object.assign((id: string) => routes[id], {
  keys: () => Object.keys(routes),
  resolve: (id: string) => id,
  id: 'app',
});

let root: Root;
let setAppState: (state: string) => void;

/** Every robot has the parts of these letters. */
async function open(location: string, robotsAwake?: string[], robotParts = LETTER_ORDER) {
  await saveProgress({ ...freshProgress(), robotsAwake, robotParts });
  jest.isolateModules(() => {
    jest.doMock('@react-native-async-storage/async-storage', () => AsyncStorage);
    mockRun = jest.requireActual('../src/storage/currentProgress');
  });
  root = createRoot();
  await act(async () => root.render(<ExpoRoot context={context} location={location} />));
}

const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(text).join('');
const seen = () => text(root.container);
/** In small steps, because the timer of each stage starts when the one before has been shown. */
async function wait(ms: number) {
  for (let left = ms; left > 0; left -= 100) {
    await act(async () => jest.advanceTimersByTimeAsync(Math.min(left, 100)));
  }
}

function button(name: string) {
  const [found] = root.container.queryAll(
    (node) =>
      node.props.accessibilityRole === 'button' &&
      (node.props.accessibilityLabel ?? text(node)) === name,
  );
  return found;
}
const tap = (name: string) => act(async () => button(name).props.onClick());

/** Writes the four letters of a name, each without a miss. */
async function writeName() {
  for (let i = 0; i < 4; i++) {
    for (const { path } of mockCanvas.glyph.strokes) {
      await act(async () => mockCanvas.onLine(pathToPoints(path)));
    }
    await wait(1000);
  }
}
async function untilNext() {
  for (let i = 0; i < 100 && !button('Dalje'); i++) await wait(100);
}

const said = () => jest.mocked(say).mock.calls.map(([id]) => id);
const saidWhileWriting = () => jest.mocked(sayAll).mock.calls.flatMap(([ids]) => ids);
const AWAKE = 800;
const DANCED = AWAKE + 1500 + 3000;
const HELLO = 'Bok, ja sam MIMI! Napiši mi ime!';

beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    setAppState = listener as typeof setAppState;
    return { remove: () => {} };
  });
  await AsyncStorage.clear();
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('it wakes up, dances with confetti, is saved, tells its name and lets it be written', async () => {
  await open('/robot/Raketa');
  expect(mockRobot).toMatchObject({ world: { name: 'Raketa' }, awake: false });
  expect(seen()).not.toContain('Robot je živ!');

  await wait(AWAKE);
  expect(mockRobot.awake).toBe(true);
  expect(seen()).toContain('Robot je živ!');
  expect(said()).toEqual(['robot-alive']);
  expect(seen()).not.toContain('confetti');

  await wait(1500);
  expect(seen()).toContain('confetti');
  await wait(2999);
  expect((await loadProgress()).robotsAwake).toBeUndefined();
  expect(seen()).not.toContain(HELLO);
  await wait(1);
  expect((await loadProgress()).robotsAwake).toEqual(['Raketa']);
  expect(seen()).toContain(HELLO);

  await wait(500);
  expect(mockCanvas).toMatchObject({ glyph: { id: 'M' }, takesInk: true });
  expect(seen()).toContain(HELLO); // still in the bubble, but not said again
  expect(said()).toEqual(['robot-alive', 'name-mimi-start']);
  expect(saidWhileWriting()).toEqual([]);

  await writeName();
  const sounds = ['sound-m', 'sound-i', 'sound-m', 'sound-i'];
  expect(saidWhileWriting().filter((id) => id.startsWith('sound-'))).toEqual(sounds);
  await untilNext();
  expect(said().slice(2)).toEqual([...sounds, 'name-mimi', 'bravo']);
  expect((await loadProgress()).words).toEqual([]); // a name is no magic word
  await tap('Dalje');
  expect(seen()).toContain('the map');
});

test('the speaker says the hello again at once', async () => {
  await open('/robot/Raketa');
  await wait(DANCED);
  await wait(500);
  await tap('Poslušaj glas');
  expect(saidWhileWriting()).toEqual(['name-mimi-start']);
});

test('a robot that is awake only gets its name written again', async () => {
  await open('/robot/Blizanci', ['Blizanci']);
  expect(mockCanvas.glyph.id).toBe('NJ');
  expect(saidWhileWriting()).toEqual(['name-njonjo-start']);
  await writeName();
  await untilNext();
  expect(said()).toContain('name-njonjo');
  expect(await loadProgress()).toMatchObject({ words: [], robotsAwake: ['Blizanci'] });
});

test('left during the dance it is not awake, left before the writing it is', async () => {
  await open('/robot/Raketa');
  await wait(DANCED - 1);
  await tap('Natrag');
  await wait(5000);
  expect((await loadProgress()).robotsAwake).toBeUndefined();
  await act(async () => root.unmount());

  await open('/robot/Raketa');
  await wait(DANCED);
  await tap('Natrag');
  expect((await loadProgress()).robotsAwake).toEqual(['Raketa']);
});

test('in the background nothing goes on, and the stage starts again afterwards', async () => {
  await open('/robot/Raketa');
  await wait(AWAKE + 1000);
  await act(async () => setAppState('background'));
  await wait(20_000);
  expect(said()).toEqual(['robot-alive']);
  await act(async () => setAppState('active'));
  expect(said()).toEqual(['robot-alive', 'robot-alive']);
  await wait(1500 + 3000);
  expect(seen()).toContain(HELLO);
});

test('an unknown world leads to the start screen', async () => {
  await open('/robot/Mjesec');
  expect(seen()).toContain('Što ćemo danas učiti?');
});

test('a robot without all its parts does not wake up, and leads to the map', async () => {
  const allButOne = LETTER_ORDER.filter((id) => id !== 'L');
  await open('/robot/Garaža', undefined, allButOne);
  await wait(DANCED);
  expect(seen()).toContain('the map');
  expect(said()).toEqual([]);
  expect((await loadProgress()).robotsAwake).toBeUndefined();
});

describe('on the start screen', () => {
  test('without an awake robot there is none', async () => {
    await open('/');
    expect(button('MIMI')).toBeUndefined();
  });

  test('only the awake ones stand there, and a tap says the name', async () => {
    await open('/', ['Blizanci', 'Raketa']);
    expect(button('LULU')).toBeUndefined();
    expect(button('NJONJO')).toBeDefined();
    await wait(500);
    await tap('MIMI');
    expect(said()).toEqual(['name-mimi']);
  });

  test('a late tap does nothing', async () => {
    await open('/', ['Raketa']);
    await wait(499);
    await tap('MIMI');
    expect(said()).toEqual([]);
  });

  test('a name is stopped when the child leaves, before the next screen speaks', async () => {
    await open('/', ['Raketa']);
    await wait(500);
    await tap('MIMI');
    expect(stop).not.toHaveBeenCalled();
    await tap('SLOVA');
    expect(seen()).toContain('the map');
    expect(stop).toHaveBeenCalledTimes(1);
    const [stopped] = jest.mocked(stop).mock.invocationCallOrder;
    const [spoken] = jest.mocked(sayAll).mock.invocationCallOrder;
    expect(stopped).toBeLessThan(spoken);
  });

  test('a name is stopped when the app goes to the background', async () => {
    await open('/', ['Raketa']);
    await wait(500);
    await tap('MIMI');
    await act(async () => setAppState('background'));
    expect(stop).toHaveBeenCalledTimes(1);
  });
});
