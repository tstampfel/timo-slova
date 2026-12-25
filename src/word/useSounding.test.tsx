import { act } from 'react';
import { createRoot, type Root } from 'test-renderer'; // comes with jest-expo

import { stop } from '../voice';
import { useSounding } from './useSounding';

let mockAppState: (state: string) => void;
jest.mock('react-native', () => ({
  AppState: {
    addEventListener: (_: string, listener: typeof mockAppState) => {
      mockAppState = listener;
      return { remove: jest.fn() };
    },
  },
}));
// How long each line can be heard. A line that is not here is missing: it is over at once.
let mockLengths: Record<string, number>;
let mockEnd = () => {};
const mockLog = (id: string) => log.push([at(), id]);
jest.mock('../voice', () => ({
  say: jest.fn(
    (id: string) =>
      new Promise<void>((resolve) => {
        mockLog(id);
        mockEnd = resolve;
        if (!mockLengths[id]) resolve();
        else setTimeout(resolve, mockLengths[id]);
      }),
  ),
  stop: jest.fn(() => mockEnd()),
  isSpeaking: async () => true,
}));

const SOUNDS = ['sound-t', 'sound-a', 'sound-t', 'sound-a'];
let root: Root;
let now: ReturnType<typeof useSounding>;
let log: [at: number, event: string][];
let start: number;
const at = () => Math.round(performance.now() - start);

function Sounding() {
  const current = useSounding(SOUNDS, 'magic-tata');
  // eslint-disable-next-line react-hooks/globals -- how the test looks into the hook
  now = current;
  return null;
}
/** In small steps, because React shows a change only at the end of each. */
async function wait(ms: number) {
  for (let passed = 0; passed < ms; passed += 10) {
    await act(async () => jest.advanceTimersByTimeAsync(10));
  }
}
const appState = (state: string) => act(async () => mockAppState(state));

/** Every change of the highlight, in steps of 10 ms. */
async function watch(ms: number) {
  let last = JSON.stringify(now.lit);
  for (let passed = 0; passed < ms; passed += 10) {
    await wait(10);
    const lit = JSON.stringify(now.lit);
    if (lit !== last) log.push([at(), `lit ${lit}`]);
    last = lit;
  }
}
const events = () => log.map(([, event]) => event);
const time = (event: string, nth = 0) => log.filter(([, one]) => one === event)[nth][0];

beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mockLengths = { 'sound-t': 390, 'sound-a': 900, 'magic-tata': 800, bravo: 700 };
  log = [];
  start = performance.now();
  root = createRoot();
  await act(async () => root.render(<Sounding />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

const ROW = [
  ...['sound-t', 'lit [0]', 'lit []'],
  ...['sound-a', 'lit [1]', 'lit []'],
  ...['sound-t', 'lit [2]', 'lit []'],
  ...['sound-a', 'lit [3]', 'lit []'],
];

test('TATA: t, a, t, a with one card each, then the word with all cards, then Bravo', async () => {
  await watch(8000);
  expect(events()).toEqual([...ROW, 'magic-tata', 'lit [0,1,2,3]', 'bravo', 'lit []']);
});

test('a card is lit as long as its sound, with a short break before the next one', async () => {
  await watch(8000);
  expect(time('sound-t')).toBeGreaterThanOrEqual(450); // the pause after the last letter
  expect(time('sound-t')).toBeLessThanOrEqual(550);
  const near = (from: number, to: number, ms: number) =>
    expect(Math.abs(to - from - ms)).toBeLessThanOrEqual(20);
  near(time('lit [0]'), time('lit []', 0), 390);
  near(time('lit []', 0), time('lit [1]'), 200);
  near(time('lit [1]'), time('lit []', 1), 900);
});

test('a missing sound in the middle: its card is lit for a moment and the row goes on', async () => {
  delete mockLengths['sound-a'];
  await watch(8000);
  expect(events()).toEqual([...ROW, 'magic-tata', 'lit [0,1,2,3]', 'bravo', 'lit []']);
  const silent = time('lit []', 1) - time('lit [1]');
  expect(Math.abs(silent - 600)).toBeLessThanOrEqual(20);
});

test('without any sound it still gets to the end', async () => {
  mockLengths = {};
  await wait(12_000);
  expect(now).toMatchObject({ lit: [], alive: true, over: true });
});

test('the scene is alive from Bravo on, and it is over only after Bravo', async () => {
  while (!log.some(([, event]) => event === 'bravo')) {
    expect(now.alive).toBe(false);
    await wait(50);
  }
  expect(now).toMatchObject({ alive: true, over: false });
  await wait(1000);
  expect(now.over).toBe(true);
});

test('leaving halfway stops the sound, and nothing is said after it', async () => {
  await wait(1200); // in the first a
  expect(now.lit).toEqual([1]);
  const before = events().length;
  jest.mocked(stop).mockClear();
  await act(async () => root.unmount());
  expect(stop).toHaveBeenCalled();
  await wait(10_000);
  expect(events()).toHaveLength(before);
});

test('in the background it is silent, and the row starts again after it', async () => {
  await wait(1200);
  await appState('background');
  expect(now.lit).toEqual([]);
  const before = events().length;
  await wait(10_000);
  expect(events()).toHaveLength(before);
  await appState('active');
  await watch(8000);
  expect(events().slice(before)).toEqual([
    ...ROW,
    ...['magic-tata', 'lit [0,1,2,3]', 'bravo', 'lit []'],
  ]);
});

test('coming back after the end says nothing again', async () => {
  await wait(8000);
  expect(now.over).toBe(true);
  const before = events().length;
  await appState('background');
  await appState('active');
  await wait(3000);
  expect(events()).toHaveLength(before);
  expect(now).toMatchObject({ alive: true, over: true });
});

describe('a tap on the finished word', () => {
  const REPLAY = [...ROW, 'magic-tata', 'lit [0,1,2,3]', 'lit []'];
  const tap = () => act(async () => now.onAgain!());
  beforeEach(async () => {
    await wait(8000);
    log = [];
  });

  test('sounds it out again without Bravo, and then it is over again', async () => {
    await tap();
    expect(now).toMatchObject({ alive: true, over: false });
    await watch(8000);
    expect(events()).toEqual(REPLAY);
    expect(now).toMatchObject({ lit: [], alive: true, over: true });
    log = [];
    await tap(); // and once more
    await watch(8000);
    expect(events()).toEqual(REPLAY);
  });

  test('two taps at once play it once, and there is no tap while it plays', async () => {
    const { onAgain } = now;
    await act(async () => {
      onAgain!();
      onAgain!();
    });
    expect(now.onAgain).toBeUndefined();
    await wait(1000);
    await act(async () => onAgain!()); // a late one
    await watch(8000);
    expect(events().filter((event) => event === 'magic-tata')).toHaveLength(1);
    expect(events().filter((event) => event === 'sound-t')).toHaveLength(2);
    expect(now.onAgain).toBeDefined();
  });

  test('without any sound it still comes to the end', async () => {
    mockLengths = {};
    await tap();
    await wait(8000);
    expect(now).toMatchObject({ lit: [], over: true });
  });

  test('leaving halfway stops the sound, and nothing is said after it', async () => {
    await tap();
    await wait(800); // in the first a
    expect(now.lit).toEqual([1]);
    const before = events().length;
    jest.mocked(stop).mockClear();
    await act(async () => root.unmount());
    expect(stop).toHaveBeenCalled();
    await wait(10_000);
    expect(events()).toHaveLength(before);
  });

  test('in the background it is silent, and it starts again after it', async () => {
    await tap();
    await wait(800);
    await appState('background');
    const before = events().length;
    await wait(10_000);
    expect(events()).toHaveLength(before);
    await appState('active');
    await watch(8000);
    expect(events().slice(before)).toEqual(REPLAY);
    expect(now.over).toBe(true);
  });
});

test('there is nothing to tap before Bravo is over', async () => {
  while (!now.over) {
    expect(now.onAgain).toBeUndefined();
    await wait(50);
  }
  expect(now.onAgain).toBeDefined();
});
