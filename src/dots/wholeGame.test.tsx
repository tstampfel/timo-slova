import { act, createElement as mockElement, useState as mockUseState } from 'react';
import type { ManualGestureConfig } from 'react-native-gesture-handler';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import { JOIN_MS } from '../canvas/ink';
import { pickDots } from '../engine/dots';
import { finishDots } from '../storage/currentProgress';
import type { Point } from '../types';
import { sayAll } from '../voice';
import { ConnectDotsScreen } from './ConnectDotsScreen';
import { outline, PICTURES } from './pictures';

// The real screen, canvas and finished picture together, played with touches. Every Skia path is
// kept as an element, so a test can see what is drawn. Only the native side is replaced.
type Callbacks = Record<string, ((event: object) => void) | undefined>;
let mockCallbacks: Callbacks;

jest.mock('../voice', () => ({
  sayAll: jest.fn(async () => {}),
  stop: jest.fn(),
  isSpeaking: jest.fn(async () => false),
}));
jest.mock('../storage/currentProgress', () => ({ finishDots: jest.fn() }));
jest.mock('../timo/Timo', () => ({ Timo: () => null }));
jest.mock('../ui/Hills', () => ({ Hills: () => null }));
jest.mock('../ui/Icon', () => ({ Icon: () => null, HOUSE: '' }));
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (run: (...args: unknown[]) => void, ...args: unknown[]) => run(...args),
  scheduleOnUI: (run: () => void) => run(),
}));
jest.mock('react-native-reanimated', () => {
  const shared = (value: unknown) => ({ get: () => value, set: (next: unknown) => (value = next) });
  return {
    __esModule: true,
    default: { View: ({ children }: { children?: React.ReactNode }) => children },
    useSharedValue: (initial: unknown) => mockUseState(() => shared(initial))[0],
    useDerivedValue: (get: () => unknown) => ({ get }),
    useAnimatedStyle: jest.fn(),
    useFrameCallback: () => ({ setActive: jest.fn() }),
    useReducedMotion: () => false,
    withRepeat: jest.fn(),
    withSequence: jest.fn(),
    withTiming: jest.fn(),
  };
});
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: React.ReactNode }) => children,
  GestureStateManager: { fail: jest.fn() },
  PointerType: { TOUCH: 0, STYLUS: 1 },
  State: { UNDETERMINED: 0, BEGAN: 2 },
  useManualGesture: (config: ManualGestureConfig) => (mockCallbacks = config as Callbacks),
  useHoverGesture: () => null,
  useSimultaneousGestures: () => null,
}));
jest.mock('@shopify/react-native-skia', () => {
  const inside = ({ children }: { children?: React.ReactNode }) => children;
  return {
    Canvas: inside,
    Group: inside,
    Circle: () => null,
    DashPathEffect: () => null,
    Path: (props: object) => mockElement('skia-path', props),
    // A built path is the list of its lines, each with the points it goes to.
    Skia: {
      PathBuilder: {
        Make: () => {
          const lines: number[][][] = [];
          return {
            moveTo: (x: number, y: number) => lines.push([[x, y]]),
            quadTo: () => {},
            lineTo: (x: number, y: number) => lines.at(-1)!.push([x, y]),
            build: () => lines,
          };
        },
      },
    },
  };
});

let root: Root;
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
const send = (name: string, { x, y }: Point) =>
  act(async () => {
    const changedTouches = [{ id: 1, x, y, absoluteX: x, absoluteY: y }];
    mockCallbacks[name]?.({ state: 2, pointerType: 0, changedTouches, numberOfTouches: 0 });
  });
const down = (at: Point) => send('onTouchesDown', at);
const move = (at: Point) => send('onTouchesMove', at);
const up = (at: Point) => send('onTouchesUp', at);
const middle = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(text).join('');
const seen = () => text(root.container);
const said = () => jest.mocked(sayAll).mock.calls.map(([ids]) => ids);
const paths = () => root.container.queryAll((node) => node.type === 'skia-path');
/** The lines of the child on the canvas during play: where each one starts and ends. */
const ink = () =>
  paths().flatMap(({ props: { path } }) =>
    typeof path === 'string'
      ? []
      : (path.get() as number[][][]).map((line) =>
          line.map((point) => point.map((units) => Math.round(units * 4.4))),
        ),
  );
const drawn = () =>
  paths()
    .map(({ props }) => props.path)
    .filter((path) => typeof path === 'string');
const at = ({ x, y }: Point) => `${x} ${y}`;
const xy = ({ x, y }: Point) => [x, y];

async function open(first: string, count: number) {
  await act(async () =>
    root.render(<ConnectDotsScreen first={first} count={count} onLeave={jest.fn()} />),
  );
  await wait(500); // the first moment takes no ink
}
/** Each line by itself, with a lift at every dot. */
async function play(dots: Point[]) {
  for (const [i, dot] of dots.slice(0, -1).entries()) {
    await down(dot);
    await move(middle(dot, dots[i + 1]));
    await move(dots[i + 1]);
    await up(dots[i + 1]);
    await wait(JOIN_MS);
  }
}
const dotsOf = (id: string, count: number) =>
  pickDots(PICTURES.find((one) => one.id === id)!.points, count);

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  root = createRoot();
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

test('during play the outline, the line under the finger and the kept lines are drawn', async () => {
  const dots = dotsOf('house', 5);
  const [one, two, three] = dots;
  await open('house', 5);
  expect(drawn()).toEqual([`M${[...dots, one].map(at).join(' L')}`]);
  expect(ink()).toEqual([]);

  await down(one);
  await move(middle(one, two));
  expect(ink()).toEqual([[xy(one), xy(middle(one, two))]]);
  await move(two);
  await up(two);
  await wait(JOIN_MS);
  expect(ink()).toEqual([[xy(one), xy(two)]]);
  expect(drawn()).toEqual([`M${[...dots.slice(1), one].map(at).join(' L')}`]);

  await down(two);
  await move(middle(two, three));
  expect(ink()).toHaveLength(2);
  await up(middle(two, three));
  await wait(JOIN_MS);
  expect(ink()).toEqual([[xy(one), xy(two)]]);
});

test.each([
  ['house', 5, 'fish'],
  ['house', 10, 'fish'],
  ['rocket', 5, 'house'],
])('a whole game: the %s with %i dots, and then the %s', async (id, count, next) => {
  const dots = dotsOf(id, count);
  const { fill } = PICTURES.find((one) => one.id === id)!;
  await open(id, count);
  await play(dots);

  const numbers = dots.map((_, i) => `number-${i + 1}`);
  expect(said()).toEqual([
    ['connect-dots'],
    ...numbers.slice(0, -1).map((number) => [number]),
    [numbers.at(-1), `dots-${id}`],
  ]);
  expect(jest.mocked(finishDots).mock.calls).toEqual([[id]]);
  // The picture in its colours, with one line of the child for each pair of dots.
  const colours = paths().filter(({ props }) => props.path === outline(dots));
  expect(colours.map(({ props }) => props.color)).toEqual([fill]);
  for (const dot of dots.slice(0, -1)) {
    const start = `M${dot.x.toFixed(2)} ${dot.y.toFixed(2)} `;
    expect(drawn().filter((path: string) => path.startsWith(start))).toHaveLength(1);
  }
  expect(ink()).toEqual([]);

  await wait(3000); // no voice
  expect(seen()).toContain('Dalje');
  const [again] = root.container.queryAll((n) => n.props.accessibilityLabel === 'Još jednom');
  await act(async () => again.props.onClick());
  await wait(500);
  const nextDots = dotsOf(next, count);
  expect(drawn()).toEqual([`M${[...nextDots, nextDots[0]].map(at).join(' L')}`]);
  expect(ink()).toEqual([]);
  await play(nextDots);
  expect(jest.mocked(finishDots).mock.calls).toEqual([[id], [next]]);
});

test('double taps on dot 1 are no lines, and the screen stays', async () => {
  await open('house', 5);
  const [{ x, y }] = dotsOf('house', 5);
  for (let i = 0; i < 4; i++) {
    for (const tap of [
      { x: x - 10, y },
      { x: x + 10, y },
    ]) {
      await down(tap);
      await up(tap);
    }
    await wait(JOIN_MS);
  }
  expect(said()).toEqual([['connect-dots']]);
  expect(seen()).toContain('Spoji točke! Kreni od broja 1!');
});
