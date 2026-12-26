import { act, useEffect as mockUseEffect, useState as mockUseState } from 'react';
import { AppState, BackHandler } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import type { Machine } from '../engine/machine';
import { pegCentres } from '../count/layout';
import { finishGame } from '../storage/currentProgress';
import type { Point } from '../types';
import { isSpeaking, sayAll, stop } from '../voice';
import { loosePlace, PEGS } from './layout';
import { MachineScreen } from './MachineScreen';

// The real screen, steps and texts. Only the drawings, the voice and the native side of the
// gesture are replaced.
type TouchEvent = { changedTouches: Point[]; numberOfTouches: number; handlerTag: number };
type Config = Record<'onTouchesDown' | 'onTouchesUp', (event: TouchEvent) => void>;
const mockConfigs: Config[] = [];
let mockBoard: { machine: Machine };
let mockFlying: boolean;

const mockConfetti = jest.fn();
let mockHidden: boolean | undefined;
let mockEndVoice: () => void;
jest.mock('../voice', () => ({
  sayAll: jest.fn(() => new Promise<void>((resolve) => (mockEndVoice = resolve))),
  stop: jest.fn(),
  isSpeaking: jest.fn(async () => true),
}));
jest.mock('../storage/currentProgress', () => ({ finishGame: jest.fn() }));
jest.mock('./MachineDrawings', () => ({
  Landscape: () => 'land ',
  Board: (props: typeof mockBoard) => {
    mockBoard = props;
    return 'machine ';
  },
  Launch: ({ flying }: { flying: boolean }) => {
    mockFlying = flying;
    return 'rocket ';
  },
}));
jest.mock('../confetti/Confetti', () => ({
  Confetti: ({ size, hidden }: { size: string; hidden?: boolean }) => {
    mockHidden = hidden;
    mockUseEffect(() => mockConfetti(size), [size]); // once per time it is mounted
    return 'confetti ';
  },
}));
jest.mock('../reward/RewardDrawings', () => ({ Drawn: () => null }));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: ({ children }: { children?: React.ReactNode }) => children,
  Group: () => null,
  Path: () => null,
}));
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children?: React.ReactNode }) => children,
  GestureStateManager: { fail: jest.fn() },
  useManualGesture: (config: Config) => mockConfigs.push(config),
}));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: ({ children }: { children?: React.ReactNode }) => children },
  cancelAnimation: jest.fn(),
  useAnimatedStyle: jest.fn(),
  useSharedValue: (initial: unknown) =>
    mockUseState(() => {
      let value = initial;
      return { get: () => value, set: (next: unknown) => (value = next) };
    })[0],
  withRepeat: jest.fn(),
  withTiming: jest.fn(),
}));

let root: Root;
let appState: (state: 'active' | 'background') => void;
let goBack: () => boolean | null | undefined;
const onLeave = jest.fn();

const pegs = pegCentres(10, PEGS).map(({ x, y }) => ({ x: x + PEGS.x, y: y + PEGS.y }));
/** In small steps, because the screen only changes at the end of each act. */
async function wait(ms: number) {
  for (let left = ms; left > 0; left -= 100) {
    await act(async () => jest.advanceTimersByTimeAsync(Math.min(left, 100)));
  }
}
const said = () => jest.mocked(sayAll).mock.calls.map(([ids]) => ids);
const button = (label: string) =>
  root.container.queryAll((node) => node.props.accessibilityLabel === label)[0];
/** The start button is no Pressable: a screen reader presses it with an action. */
const press = (label: string) =>
  act(async () => {
    const { onClick, onAccessibilityAction } = button(label).props;
    (onClick ?? onAccessibilityAction)();
  });
const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(text).join('');

/** All these fingers land at the same moment, and none of them lifts. */
const land = (...changedTouches: Point[]) =>
  act(async () =>
    mockConfigs
      .at(-1)!
      .onTouchesDown({ changedTouches, numberOfTouches: changedTouches.length, handlerTag: 1 }),
  );
const lift = (at: Point) =>
  act(async () =>
    mockConfigs.at(-1)!.onTouchesUp({ changedTouches: [at], numberOfTouches: 0, handlerTag: 1 }),
  );
async function tap(at: Point) {
  await land(at);
  await lift(at);
}
const cogsToSee = () => mockBoard.machine.cogs.length + mockBoard.machine.loose.length;
async function place(count: number) {
  for (let peg = 0; peg < count; peg++) await tap(pegs[peg]);
}
/** Every word is missing: its line is over at once. */
const withoutVoice = () => jest.mocked(sayAll).mockResolvedValue();

async function openNow() {
  root = createRoot();
  await act(async () => root.render(<MachineScreen onLeave={onLeave} />));
}

beforeEach(async () => {
  jest.useFakeTimers();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  jest.clearAllMocks();
  jest
    .mocked(sayAll)
    .mockImplementation(() => new Promise<void>((resolve) => (mockEndVoice = resolve)));
  jest.mocked(isSpeaking).mockResolvedValue(true);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    appState = listener as typeof appState;
    return { remove: jest.fn() };
  });
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, listener) => {
    goBack = listener as typeof goBack;
    return { remove: jest.fn() };
  });
  mockConfigs.length = 0;
  await openNow();
  await wait(500); // the first moment ignores touches
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

test('ten cogs show the button, nine do not', async () => {
  await place(9);
  expect(button('Pokreni raketu')).toBeUndefined();
  await tap(pegs[9]);
  expect(button('Pokreni raketu')).toBeDefined();
  expect(said()).toEqual([
    ['machine-start'],
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((number) => [`number-${number}`]),
    ['number-10', 'machine-button'],
  ]);
  expect(text(root.container)).toContain('Pritisni gumb!');
});

test('the second tap of a double tap on the card places no cog', async () => {
  await act(async () => root.unmount());
  await openNow();
  await tap(pegs[8]);
  await tap(loosePlace(3));
  expect(mockBoard.machine.cogs).toEqual([]);
});

test('a finger on a loose cog puts that cog on the first free peg as soon as it lands', async () => {
  await tap(pegs[0]);
  await land(loosePlace(2));
  expect(mockBoard.machine.cogs).toEqual([0, 1]);
  expect(mockBoard.machine.loose).toEqual([0, 1, 3, 4, 5, 6, 7, 8]);
  await lift(loosePlace(2));
  expect(mockBoard.machine.cogs).toEqual([0, 1]);
});

test('two fingers at the same moment place two cogs, on the pegs, in the row or on both', async () => {
  await land(pegs[3], pegs[8]);
  expect(mockBoard.machine.cogs).toEqual([3, 8]);
  await land(loosePlace(0), loosePlace(5));
  expect(mockBoard.machine.cogs).toEqual([3, 8, 0, 1]);
  await land(loosePlace(7), pegs[9]);
  expect(mockBoard.machine.cogs).toEqual([3, 8, 0, 1, 2, 9]);
  expect(cogsToSee()).toBe(10);
});

test('a hand that rests on the row does not block other taps', async () => {
  await land(loosePlace(9)); // it never lifts
  await land(loosePlace(4));
  await land(pegs[7]);
  await land(loosePlace(0));
  expect(mockBoard.machine.cogs).toEqual([0, 1, 7, 2]);
});

test('a touch well below the cogs, on an empty place or between row and pegs does nothing', async () => {
  await land({ x: 600, y: 790 });
  await land({ x: 850, y: 610 });
  expect(mockBoard.machine.cogs).toEqual([]);
  await tap(loosePlace(4));
  await tap(loosePlace(4));
  expect(mockBoard.machine.cogs).toEqual([0]);
});

test('there are always exactly ten cogs to see', async () => {
  const touches = [pegs[9], loosePlace(9), pegs[9], loosePlace(8), pegs[0], pegs[4], loosePlace(0)];
  for (const touch of [...touches, ...pegs, ...pegs]) {
    await land(touch);
    expect(cogsToSee()).toBe(10);
  }
  expect(mockBoard.machine.loose).toEqual([]);
});

// A new config is sent to Android again, and a finger landing at that moment could be lost.
test('placing cogs keeps the same gesture config', async () => {
  await place(3);
  await tap(loosePlace(0));
  expect(mockConfigs.length).toBeGreaterThan(1);
  expect(new Set(mockConfigs).size).toBe(1);
});

test('the start button reacts when a finger lands on it, also while another one rests', async () => {
  await place(9);
  await land(pegs[9]); // it never lifts
  const [, startConfig] = new Set(mockConfigs); // the first one is that of the cogs
  expect(button('Pokreni raketu').props.accessibilityState).toEqual({ disabled: false });
  await act(async () =>
    startConfig.onTouchesDown({
      changedTouches: [{ x: 9, y: 9 }],
      numberOfTouches: 2,
      handlerTag: 2,
    }),
  );
  expect(said().at(-1)).toEqual(['number-10']);
  expect(mockBoard.machine.stage).toBe('countdown');
  expect(button('Pokreni raketu').props.accessibilityState).toEqual({ disabled: true });
  expect(new Set(mockConfigs).size).toBe(2); // both stay the same

  const { machine } = mockBoard;
  await press('Pokreni raketu'); // once more
  expect(mockBoard.machine).toBe(machine);
});

test('the countdown goes on after 0.7 seconds when a word is missing', async () => {
  await place(10);
  withoutVoice();
  jest.mocked(sayAll).mockClear();
  await press('Pokreni raketu');
  await wait(699);
  expect(said()).toEqual([['number-10']]);
  await wait(1);
  expect(said()).toEqual([['number-10'], ['number-9']]);
  await wait(9 * 700);
  expect(said().at(-1)).toEqual(['number-0']);
  expect(mockFlying).toBe(false);
  await wait(700);
  expect(said().at(-1)).toEqual(['machine-fly']);
  expect(mockFlying).toBe(true);
});

test('the countdown waits for a word that takes longer', async () => {
  await place(10);
  await press('Pokreni raketu');
  await wait(1500);
  expect(said().at(-1)).toEqual(['number-10']);
  await act(async () => mockEndVoice());
  expect(said().at(-1)).toEqual(['number-9']);
});

async function finish() {
  await place(10);
  withoutVoice();
  await press('Pokreni raketu');
  await wait(11 * 700);
  expect(finishGame).not.toHaveBeenCalled();
  await wait(6500);
}

test('after the landing it is saved, and the buttons wait for Timo', async () => {
  await finish();
  expect(mockFlying).toBe(false);
  expect(said().at(-1)).toEqual(['machine-landed']);
  expect(jest.mocked(finishGame).mock.calls).toEqual([['machine']]);
  expect(button('Još jednom')).toBeUndefined();
  await wait(3000);
  expect(text(root.container)).toContain('Dalje');

  const next = root.container.queryAll(
    (node) => node.props.accessibilityRole === 'button' && text(node) === 'Dalje',
  );
  await act(async () => next[0].props.onClick());
  expect(onLeave).toHaveBeenCalledTimes(1);
});

test('the round arrow starts again with empty pegs', async () => {
  await finish();
  await wait(3000);
  await press('Još jednom');
  expect(mockBoard.machine.cogs).toEqual([]);
  expect(said().at(-1)).toEqual(['machine-start']);
  expect(button('Pokreni raketu')).toBeUndefined();
  expect(button('Još jednom')).toBeUndefined();
});

const fallsNow = () => text(root.container).includes('confetti');

test('the big confetti falls once per launch, behind the machine, the rocket and the buttons', async () => {
  await place(10);
  withoutVoice();
  await press('Pokreni raketu');
  await wait(11 * 700 - 100);
  expect(mockConfetti).not.toHaveBeenCalled();
  await wait(100);
  expect(text(root.container)).toMatch(/^land confetti machine rocket /);
  await act(async () => appState('background'));
  await act(async () => appState('active'));
  expect(mockConfetti.mock.calls).toEqual([['big']]);
  await wait(6500 + 3000);
  expect(fallsNow()).toBe(false);

  await press('Još jednom');
  expect(fallsNow()).toBe(false);
  await place(10);
  await press('Pokreni raketu');
  await wait(11 * 700);
  expect(mockConfetti.mock.calls).toEqual([['big'], ['big']]);
});

test.each([
  ['the house', () => press('Natrag na brojeve')],
  ['Android back', () => act(async () => void expect(goBack()).toBe(true))],
])('%s in the flight stops it there, and hides the confetti without removing it', async (_, go) => {
  await place(10);
  withoutVoice();
  await press('Pokreni raketu');
  await wait(11 * 700 + 6400); // just before the landing
  expect(fallsNow()).toBe(true);
  jest.mocked(stop).mockClear();
  jest.mocked(sayAll).mockClear();
  expect(mockHidden).toBe(false);
  await go();
  expect(onLeave).toHaveBeenCalledTimes(1);
  expect(mockHidden).toBe(true);
  expect(stop).toHaveBeenCalled();
  await wait(1000);
  expect(fallsNow()).toBe(true);
  expect(sayAll).not.toHaveBeenCalled();
  expect(finishGame).not.toHaveBeenCalled();
});

test('after landing, leaving says nothing again and the buttons stay until the screen is gone', async () => {
  await place(10);
  withoutVoice();
  await press('Pokreni raketu');
  await wait(11 * 700 + 6500 + 3000);
  jest.mocked(sayAll).mockClear();
  await press('Natrag na brojeve');
  await wait(1000);
  expect(sayAll).not.toHaveBeenCalled();
  expect(button('Još jednom')).toBeDefined();
});

test.each([
  ['the cogs', 0],
  ['the countdown', 2 * 700],
  ['the flight', 11 * 700 + 1000],
])('leaving in the middle of %s stops everything', async (_part, after) => {
  await place(after ? 10 : 3);
  withoutVoice();
  if (after) await press('Pokreni raketu');
  await wait(after);
  jest.mocked(stop).mockClear();
  jest.mocked(sayAll).mockClear();
  await act(async () => root.unmount());
  expect(stop).toHaveBeenCalled();
  await wait(20_000);
  expect(sayAll).not.toHaveBeenCalled();
  expect(finishGame).not.toHaveBeenCalled();
});

test('the background stops the countdown, and coming back says the same word again', async () => {
  await place(10);
  withoutVoice();
  await press('Pokreni raketu');
  await wait(700);
  jest.mocked(stop).mockClear();
  jest.mocked(sayAll).mockClear();
  await act(async () => appState('background'));
  expect(stop).toHaveBeenCalled();
  await wait(5000);
  expect(sayAll).not.toHaveBeenCalled();
  await act(async () => appState('active'));
  expect(said()).toEqual([['number-9']]);
});

test('the flight stops in the background and starts again after it', async () => {
  await place(10);
  withoutVoice();
  await press('Pokreni raketu');
  await wait(11 * 700 + 5000);
  await act(async () => appState('background'));
  expect(mockFlying).toBe(false);
  await wait(10_000);
  await act(async () => appState('active'));
  expect(mockFlying).toBe(true);
  await wait(6400);
  expect(finishGame).not.toHaveBeenCalled();
  await wait(100);
  expect(finishGame).toHaveBeenCalledTimes(1);
});
