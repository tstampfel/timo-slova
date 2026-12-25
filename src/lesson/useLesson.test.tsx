import { act } from 'react';
import { createRoot, type Root } from 'test-renderer'; // comes with jest-expo

import { letters } from '../../content/letters';
import { finishGlyph } from '../storage/currentProgress';
import { pathToPoints } from '../strokes/path';
import { sayAll, stop } from '../voice';
import { useLesson } from './useLesson';

let mockEndVoice = () => {};
let mockSpeaking: boolean;
let mockAppState: (state: string) => void;
const mockRemove = jest.fn();
jest.mock('react-native', () => ({
  AppState: {
    addEventListener: (_: string, listener: typeof mockAppState) => {
      mockAppState = listener;
      return { remove: mockRemove };
    },
  },
}));
jest.mock('../storage/currentProgress', () => ({ finishGlyph: jest.fn() }));
// A list is over when the test ends it, or when it is stopped, like the real one.
jest.mock('../voice', () => ({
  sayAll: jest.fn(() => new Promise<void>((resolve) => (mockEndVoice = resolve))),
  stop: jest.fn(() => mockEndVoice()),
  isSpeaking: jest.fn(async () => mockSpeaking),
}));

const I = letters.find(({ id }) => id === 'I')!;
const good = pathToPoints(I.strokes[0].path);
const bad = [...good].reverse();
const flat = good.map(({ x, y }) => ({ x: y, y: x })); // also wrong when it is written alone

let root: Root;
let lesson: ReturnType<typeof useLesson>;
function Lesson() {
  const current = useLesson(I);
  // eslint-disable-next-line react-hooks/globals -- how the test looks into the hook
  lesson = current;
  return null;
}

const said = () => jest.mocked(sayAll).mock.calls.map(([ids]) => ids);
const endVoice = () => act(async () => mockEndVoice());
const endDrawing = () => act(async () => lesson.onShown());
const appState = (state: string) => act(async () => mockAppState(state));
const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));
const draw = (line: typeof good) => act(async () => lesson.dispatch({ type: 'line', line }));

async function show() {
  await endDrawing();
  await endVoice();
}
async function miss(times: number, line = bad) {
  for (let i = 0; i < times; i++) {
    await draw(line);
    if (lesson.scene.busy === 'replay') await show();
  }
}
/** Everything written well up to the last step. */
async function toAlone() {
  await show();
  for (let step = 0; step < 2; step++) {
    await draw(good);
    await wait(1000);
  }
  expect(lesson.scene.shown.step).toBe('alone');
}

beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockSpeaking = true;
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  root = createRoot();
  await act(async () => root.render(<Lesson />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

test('says step-watch first, and the sound of the glyph for glyph-sound', async () => {
  expect(said()).toEqual([['step-watch']]);
  await show();
  expect(said()).toEqual([['step-watch'], ['sound-i', 'step-trace']]);
});

test('Timo is done only when he has drawn and has finished talking', async () => {
  await endDrawing();
  expect(lesson.scene.busy).toBe('demo');
  await endVoice();
  expect(lesson.scene.busy).toBeNull();
});

test('also when the voice is over first', async () => {
  await endVoice();
  expect(lesson.scene.busy).toBe('demo');
  await endDrawing();
  expect(lesson.scene.busy).toBeNull();
});

test('a finished letter stays for one second', async () => {
  await show();
  await draw(good);
  await wait(999);
  expect(lesson.scene).toMatchObject({ busy: 'finished', shown: { step: 'trace' } });
  await wait(1);
  expect(lesson.scene).toMatchObject({ busy: null, shown: { step: 'help' } });
});

test('leaving stops the voice, and nothing is said or saved after it', async () => {
  await endDrawing();
  jest.mocked(stop).mockClear();
  await act(async () => root.unmount());
  expect(stop).toHaveBeenCalled();
  expect(mockRemove).toHaveBeenCalled();
  await wait(10_000);
  expect(said()).toEqual([['step-watch']]);
  expect(finishGlyph).not.toHaveBeenCalled();
});

test.each([
  [1, 0],
  [2, 1],
  [3, 2],
])('after %i misses alone a finished letter is saved once, with %i', async (misses, saved) => {
  await toAlone();
  await miss(misses, flat);
  expect(finishGlyph).not.toHaveBeenCalled();
  await draw(good);
  await endVoice();
  await act(async () => lesson.dispatch({ type: 'listen' }));
  expect(jest.mocked(finishGlyph).mock.calls).toEqual([['I', [saved], expect.any(Date)]]);
});

test('with the last stroke drawn together, it is saved when Timo has drawn it', async () => {
  await toAlone();
  await miss(4, flat);
  expect(lesson.scene.busy).toBe('together');
  expect(finishGlyph).not.toHaveBeenCalled();
  await show();
  expect(jest.mocked(finishGlyph).mock.calls).toEqual([['I', [4], expect.any(Date)]]);
});

describe('after the last stroke', () => {
  async function finish() {
    await toAlone();
    await draw(good);
    await wait(1000);
    expect(lesson.scene).toMatchObject({ busy: null, lesson: { done: true } });
  }

  test('all is said only when the word is over', async () => {
    await finish();
    expect(said().at(-1)).toEqual(['sound-i', 'letter-done', 'word-iglu']);
    for (let second = 0; second < 4; second++) await wait(1000);
    expect(lesson.allSaid).toBe(false);
    await endVoice();
    expect(lesson.allSaid).toBe(true);
  });

  test('a silent voice holds it up for 3 seconds', async () => {
    await toAlone();
    mockSpeaking = false;
    await draw(good);
    await endVoice();
    await wait(2750);
    expect(lesson.allSaid).toBe(false);
    await wait(250);
    expect(lesson.allSaid).toBe(true);
  });

  test('in the background the stopped voice does not count, and the word is said again', async () => {
    await finish();
    await appState('background');
    await wait(10_000);
    expect(lesson.allSaid).toBe(false);
    await appState('active');
    expect(said().at(-1)).toEqual(['sound-i', 'letter-done', 'word-iglu']);
    expect(lesson.allSaid).toBe(false);
    await wait(1000);
    await endVoice();
    expect(lesson.allSaid).toBe(true);
  });

  test('the word said again is over when it has been said', async () => {
    await finish();
    await endVoice();
    await act(async () => lesson.dispatch({ type: 'sayWord' }));
    expect(said().at(-1)).toEqual(['word-iglu']);
    await wait(1000);
    expect(lesson.allSaid).toBe(false);
    await endVoice();
    expect(lesson.allSaid).toBe(true);
    expect(finishGlyph).toHaveBeenCalledTimes(1);
  });

  test('without a voice the word said again is over after 3 seconds', async () => {
    await finish();
    await endVoice();
    mockSpeaking = false;
    await act(async () => lesson.dispatch({ type: 'sayWord' }));
    await endVoice();
    expect(lesson.allSaid).toBe(false);
    await wait(3000);
    expect(lesson.allSaid).toBe(true);
  });

  test('what is said again after the background is not over yet', async () => {
    await finish();
    await endVoice();
    expect(lesson.allSaid).toBe(true);
    await appState('background');
    await appState('active');
    expect(lesson.allSaid).toBe(false);
    await wait(1000);
    await endVoice();
    expect(lesson.allSaid).toBe(true);
  });
});

describe('in the background', () => {
  test('the card takes no ink, so a half-drawn line is dropped, and the stroke starts again', async () => {
    expect(lesson.takesInk).toBe(false); // Timo is drawing
    await show();
    await miss(1);
    const { lesson: before } = lesson.scene;
    expect(lesson.takesInk).toBe(true);
    await appState('background');
    expect(lesson.takesInk).toBe(false);
    await appState('active');
    expect(lesson.takesInk).toBe(true);
    expect(lesson.scene.lesson).toBe(before); // not a miss, and the same stroke
  });

  // How to get there, and what is being said.
  const busy: [string, () => Promise<void>, string[]][] = [
    ['demo', async () => {}, ['step-watch']],
    ['replay', () => show().then(() => miss(1).then(() => draw(bad))), ['help-direction']],
    ['together', () => show().then(() => miss(4)), ['help-together']],
  ];

  test.each(busy)('%s: the voice stops and nothing more starts', async (name, start) => {
    await start();
    const before = said().length;
    jest.mocked(stop).mockClear();
    await appState('background');
    expect(stop).toHaveBeenCalled();
    await endDrawing();
    await wait(10_000);
    expect(said()).toHaveLength(before);
    expect(lesson.scene.busy).toBe(name);
  });

  test.each(busy)(
    '%s cut off before the drawing ends goes on after it',
    async (name, start, line) => {
      await start();
      await appState('background');
      await appState('active');
      expect(said().at(-1)).toEqual(line);
      await show();
      expect(lesson.scene.busy).not.toBe(name);
    },
  );

  test.each(busy)('%s cut off after the drawing ends goes on too', async (name, start, line) => {
    await start();
    await endDrawing();
    await appState('background');
    expect(lesson.scene.busy).toBe(name);
    await appState('active');
    expect(said().at(-1)).toEqual(line);
    expect(lesson.scene.busy).toBe(name);
    await endVoice();
    expect(lesson.scene.busy).not.toBe(name);
  });
});
