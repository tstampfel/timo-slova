import { act, type ReactElement, type ReactNode } from 'react';
import type { ManualGestureConfig } from 'react-native-gesture-handler';
import { createRoot, type Root } from 'test-renderer'; // comes with jest-expo

import { JOIN_MS } from '../canvas/ink';
import type { Way } from '../engine/dots';
import type { Point } from '../types';
import { DotsCanvas, INK_UNIT, TOUCH } from './DotsCanvas';

// The real canvas with worklets run in place. Only the drawing and the native side are replaced.
type Callbacks = Record<string, ((event: object) => void) | undefined>;
let mockCallbacks: Callbacks;
let mockHover: (event: object) => void;
let mockLines: () => string[];

jest.mock('react-native', () => ({
  StyleSheet: { absoluteFill: {}, create: (styles: object) => styles },
}));
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (run: (...args: unknown[]) => void, ...args: unknown[]) => run(...args),
  scheduleOnUI: (run: () => void) => run(),
}));
jest.mock('react-native-reanimated', () => {
  const { useState } = jest.requireActual('react');
  const shared = (value: unknown) => ({ get: () => value, set: (next: unknown) => (value = next) });
  return {
    useSharedValue: (initial: unknown) => useState(() => shared(initial))[0],
    useDerivedValue: (read: () => string[]) => (mockLines = read),
  };
});
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: ReactNode }) => children,
  GestureStateManager: { fail: jest.fn() },
  PointerType: { TOUCH: 0, STYLUS: 1 },
  State: { UNDETERMINED: 0, BEGAN: 2 },
  useManualGesture: (config: ManualGestureConfig) => (mockCallbacks = config as Callbacks),
  useHoverGesture: (config: { onUpdate: (event: object) => void }) => (mockHover = config.onUpdate),
  useSimultaneousGestures: () => null,
}));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: () => null,
  DashPathEffect: () => null,
  Group: () => null,
  Path: () => null,
  // A path is the list of the places where its lines start.
  Skia: {
    PathBuilder: {
      Make: () => {
        const starts: string[] = [];
        return {
          moveTo: (x: number, y: number) =>
            starts.push(`${Math.round(x * 4.4)} ${Math.round(y * 4.4)}`),
          quadTo: () => {},
          lineTo: () => {},
          build: () => starts,
        };
      },
    },
  },
}));

const DOTS: Point[] = [
  { x: 500, y: 200 },
  { x: 800, y: 200 },
  { x: 800, y: 500 },
];
const [FINGER, PEN] = [0, 1];
let pointerType: number;
const send = (name: string, id: number, x = 0, y = 0, left = 0) =>
  act(() => {
    const changedTouches = [{ id, x, y, absoluteX: x, absoluteY: y }];
    mockCallbacks[name]?.({ state: 2, pointerType, changedTouches, numberOfTouches: left });
  });
const down = (x: number, y: number, id = 1) => send('onTouchesDown', id, x, y);
const move = (x: number, y: number, id = 1) => send('onTouchesMove', id, x, y);
const up = (id = 1) => send('onTouchesUp', id);
const androidCancels = () => send('onTouchesCancel', 1);
const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));

const onReach = jest.fn<void, [Way]>();
const onLost = jest.fn<void, [boolean]>();
const inVain = () => onLost.mock.calls.filter(([line]) => line).length;
const reached = () => onReach.mock.calls.map(([way]) => way.reached);
let root: Root;
const show = (props: { dots?: Point[]; takesInk?: boolean; finished?: ReactElement } = {}) =>
  act(() =>
    root.render(
      <DotsCanvas dots={DOTS} reached={0} takesInk {...{ onReach, onLost }} {...props} />,
    ),
  );

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  pointerType = FINGER;
  root = createRoot();
  show();
});
afterEach(() => {
  act(() => root.unmount());
  jest.useRealTimers();
});

test('each dot is told as soon as the line is there, before the finger lifts', () => {
  down(500, 200);
  expect(reached()).toEqual([]);
  move(530, 200);
  expect(reached()).toEqual([1]);
  move(700, 260);
  expect(reached()).toEqual([1]);
  move(790, 200);
  expect(reached()).toEqual([1, 2]);
  move(800, 495);
  expect(reached()).toEqual([1, 2, 3]);
  const { lines } = onReach.mock.lastCall![0];
  expect(lines).toHaveLength(2);
  expect(lines[0][0].x * INK_UNIT).toBeCloseTo(500);
});

test('the next dot is reached when the line touches its drawn edge, and a line starts there too', () => {
  expect(TOUCH).toBe(40.5); // the yellow dot is 65 wide, the line 16
  down(541, 200); // not at dot 1
  move(700, 200);
  up();
  expect(reached()).toEqual([]);
  down(540, 200);
  move(759, 200);
  expect(reached()).toEqual([1]);
  move(760, 200);
  up();
  wait(JOIN_MS);
  expect(reached()).toEqual([1, 2]);
  expect(inVain()).toBe(0);
  down(800, 241);
  move(800, 500);
  expect(reached()).toEqual([1, 2]);
});

const LIFTS = [40, 38, 34, 31, 29, 25, 15]; // units before the centre of dot 2
test.each(
  [FINGER, PEN].flatMap((type) =>
    [100, 400].flatMap((pause) => LIFTS.map((before) => [before, pause, type] as const)),
  ),
)('lifted %i before a dot, again after %i ms (pointer %i): the line goes on', (...at) => {
  const [before, pause, type] = at;
  pointerType = type;
  down(500, 200);
  for (let x = 504; x < 800 - before; x += 4) move(x, 200);
  move(800 - before, 200);
  up();
  expect(reached()).toEqual([1, 2]);
  wait(pause);
  down(800 - before, 200);
  for (let step = 1; step <= 75; step++) move(800 - before + (before * step) / 75, 200 + 4 * step);
  expect(reached()).toEqual([1, 2, 3]);
  expect(inVain()).toBe(0);
});

test('within the join time a line goes on from its end, also a little beside the dot', () => {
  down(500, 200);
  move(760, 200);
  up();
  wait(100);
  down(752, 206); // 48 from dot 2
  expect(onLost).not.toHaveBeenCalled();
  move(800, 500);
  expect(reached()).toEqual([2, 3]);
});

test('a line that starts between two close dots must be drawn on towards the next one', () => {
  show({ dots: [500, 800, 875].map((x) => ({ x, y: 200 })) });
  down(500, 200);
  move(800, 200);
  up();
  wait(JOIN_MS);
  expect(reached()).toEqual([2]);
  down(838, 200); // touches both dots
  move(838, 214); // drawn, but not towards dot 3
  expect(reached()).toEqual([2]);
  move(855, 200);
  expect(reached()).toEqual([2, 3]);
});

test('a short piece that is drawn on to a dot reaches it, a tap there does not', () => {
  const lineThen = (end: number) => {
    down(500, 200);
    move(755, 200);
    up();
    wait(100);
    down(780, 200);
    move(end, 200);
    up();
    wait(JOIN_MS);
  };
  lineThen(783); // slipped; this line has reached dot 1
  lineThen(783);
  expect(reached()).toEqual([1]);
  expect(inVain()).toBe(1);
  lineThen(790);
  expect(reached()).toEqual([1, 2]);
  expect(inVain()).toBe(1);
});

test('a finger that rests on a dot or is lifted there reaches nothing', () => {
  down(500, 200);
  move(505, 203);
  up();
  wait(JOIN_MS);
  expect(onReach).not.toHaveBeenCalled();
  expect(onLost).toHaveBeenCalledTimes(1); // the dot shows where to go
});

test('a start away from the dot draws nothing, also when it comes to the dot later', () => {
  down(600, 300);
  expect(onLost).toHaveBeenCalledTimes(1);
  move(500, 200);
  move(800, 200);
  expect(mockLines()).toEqual([]);
  expect(onReach).not.toHaveBeenCalled();
});

test('a hand that rests elsewhere does not stop a finger at the dot', () => {
  down(900, 600, 7);
  down(500, 200, 1);
  move(800, 200, 1);
  move(890, 610, 7);
  expect(reached()).toEqual([2]);
});

test.each([
  ['a lift', up],
  ['a cancelled touch', androidCancels],
])(
  'after %s the reached dots stay, the open line goes, and the last dot is the start',
  (_, end) => {
    down(500, 200);
    move(800, 200);
    move(800, 350);
    expect(mockLines()).toHaveLength(2);
    end();
    wait(JOIN_MS);
    expect(mockLines()).toEqual(['500 200']);
    expect(onLost).toHaveBeenCalledTimes(1);
    down(800, 210);
    move(800, 500);
    expect(reached()).toEqual([2, 3]);
  },
);

test('only a line that was drawn, lifted and reached nothing is in vain', () => {
  const draw = (...points: [number, number][]) => {
    down(...points[0]);
    points.slice(1).forEach((point) => move(...point));
  };
  draw([500, 200], [650, 200]); // reaches the first dot
  up();
  wait(JOIN_MS);
  expect(inVain()).toBe(0);
  draw([500, 200], [650, 200]);
  up();
  wait(JOIN_MS);
  expect(inVain()).toBe(1);
  draw([500, 200], [650, 200]);
  androidCancels();
  wait(JOIN_MS);
  draw([500, 200], [502, 200]); // only a tap
  up();
  wait(JOIN_MS);
  down(900, 600); // a wrong place
  up();
  wait(JOIN_MS);
  expect(inVain()).toBe(1);
  draw([500, 200], [800, 200], [800, 300]); // goes on after the second dot
  up();
  wait(JOIN_MS);
  expect(inVain()).toBe(1);
});

test('joined taps are no line in vain, at the first dot and later, with or without a move', () => {
  const doubleTap = (x: number, y: number, slip = 0) => {
    for (const side of [-10, 10]) {
      down(x + side, y);
      if (slip) move(x + side + slip, y);
      up();
    }
    wait(JOIN_MS);
  };
  doubleTap(500, 200);
  expect(onReach).not.toHaveBeenCalled();
  down(500, 200);
  move(530, 200);
  up();
  wait(JOIN_MS);
  doubleTap(500, 200);
  doubleTap(500, 200, 3);
  expect(inVain()).toBe(0);
});

test('joined taps never reach a dot by the distance between them', () => {
  const tap = (x: number, y: number) => {
    down(x, y);
    move(x + 1, y); // the finger slips a little
    up();
  };
  tap(490, 200);
  tap(510, 200);
  wait(JOIN_MS);
  expect(reached()).toEqual([]);

  const near = [500, 575, 650].map((x) => ({ x, y: 200 })); // two dots closer than two joins
  show({ dots: near });
  down(500, 200);
  move(520, 200);
  up();
  wait(JOIN_MS);
  expect(reached()).toEqual([1]);
  tap(515, 200);
  tap(550, 200); // near dot 2
  wait(JOIN_MS);
  tap(515, 200);
  down(550, 200); // drawn on from there, it is still no line from dot 1
  move(570, 200);
  up();
  wait(JOIN_MS);
  down(500, 200);
  move(534, 200);
  up();
  tap(560, 200); // a line, and then a tap on dot 2
  wait(JOIN_MS);
  expect(reached()).toEqual([1]);
});

test.each([
  ['a finger', FINGER],
  ['a pen', PEN],
])('a line in vain of %s counts, whatever comes next', (_, type) => {
  pointerType = type;
  const inVainThen = (next: () => void) => {
    down(500, 200);
    move(650, 200);
    up();
    wait(100);
    next();
    wait(JOIN_MS);
  };
  down(500, 200);
  move(530, 200);
  up();
  wait(JOIN_MS);
  const wrongPlace = () => {
    down(900, 600);
    move(850, 600);
    up();
  };
  inVainThen(() => {});
  expect(inVain()).toBe(1);
  inVainThen(wrongPlace);
  expect(inVain()).toBe(2);
  inVainThen(() => {
    wrongPlace();
    wrongPlace();
  });
  expect(inVain()).toBe(3);
  inVainThen(() => {
    down(500, 200);
    up();
  });
  expect(inVain()).toBe(4);
  expect(reached()).toEqual([1]);
  expect(mockLines()).toEqual([]);
});

test('a pen at a wrong place still wipes away what a hand drew', () => {
  down(500, 200);
  move(530, 200);
  move(650, 200);
  up();
  pointerType = PEN;
  down(900, 600);
  expect(mockLines()).toEqual([]);
  wait(JOIN_MS);
  expect(inVain()).toBe(0);
});

test('a line in vain counts too when the next one starts at once', () => {
  down(500, 200);
  move(530, 200);
  up();
  wait(JOIN_MS);
  down(500, 200);
  move(650, 200);
  up();
  wait(100);
  down(500, 200);
  expect(inVain()).toBe(1);
  wait(JOIN_MS);
  expect(inVain()).toBe(1);
});

test('a short lift between two dots is joined', () => {
  down(500, 200);
  move(650, 200);
  up();
  wait(JOIN_MS - 1);
  down(660, 210);
  wait(JOIN_MS);
  move(800, 200);
  expect(reached()).toEqual([1, 2]);
  expect(onLost).not.toHaveBeenCalled();
});

test('touches are ignored while a pen is in use, also in the next picture', () => {
  pointerType = PEN;
  down(500, 200);
  move(800, 200);
  move(800, 500);
  up();
  show({ takesInk: false, finished: <></> });
  const next = [...DOTS].reverse();
  show({ dots: next });
  onReach.mockClear();
  pointerType = FINGER;
  down(800, 500);
  move(800, 200);
  expect(onReach).not.toHaveBeenCalled();
  expect(onLost).not.toHaveBeenCalled(); // a hand gets no answer
  pointerType = PEN;
  down(800, 500, 2);
  move(800, 200, 2);
  expect(reached()).toEqual([2]);
});

test('a pen that starts at a wrong place, or only hovers, is in use too', () => {
  pointerType = PEN;
  down(600, 300);
  up();
  pointerType = FINGER;
  down(500, 200, 2);
  move(800, 200, 2);
  expect(onReach).not.toHaveBeenCalled();
  up(2);
  wait(9000);
  act(() => mockHover({ pointerType: PEN }));
  wait(2000);
  down(500, 200, 3);
  move(800, 200, 3);
  expect(onReach).not.toHaveBeenCalled();
});

test('a new picture starts without the lines of the one before', () => {
  down(500, 200);
  move(800, 200);
  move(800, 500);
  show({ takesInk: false, finished: <></> });
  move(500, 200); // the finger is still down
  expect(reached()).toEqual([2, 3]);
  expect(mockLines()).toEqual([]);
  show({ dots: [...DOTS] });
  expect(mockLines()).toEqual([]);
  up();
  down(500, 200);
  move(530, 200);
  expect(reached()).toEqual([2, 3, 1]);
});

test('without ink a touch does nothing, and the open line is gone afterwards', () => {
  down(500, 200);
  move(800, 200);
  move(800, 350);
  show({ takesInk: false });
  expect(mockLines()).toEqual(['500 200']);
  move(800, 500);
  up();
  down(800, 200);
  move(800, 500);
  show(); // the same touch goes on
  move(800, 480);
  expect(reached()).toEqual([2]);
  wait(JOIN_MS);
  expect(onLost).not.toHaveBeenCalled();
});
