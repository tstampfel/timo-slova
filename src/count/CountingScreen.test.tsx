import { act, type ReactNode, useEffect as mockUseEffect } from 'react';

import type { ConfettiSize } from '../engine/confetti';
import { finishNumber } from '../storage/currentProgress';
import { isSpeaking, sayAll, stop } from '../voice';
import { CountingScreen } from './CountingScreen';
import { pegCentres } from './layout';

// Renders the real screen and board to a web page. Only the drawings, the voice and the native
// side of the gesture are replaced.
type Touch = { x: number; y: number };
type Config = { onTouchesDown: (event: { changedTouches: Touch[] }) => void };
const mockConfigs: Config[] = [];

let mockPress: () => void;
let mockGoHome: () => void;
let mockAppState: (state: string) => void;
let mockBack: () => boolean;

let mockEndVoice: () => void;
jest.mock('../voice', () => ({
  sayAll: jest.fn(() => new Promise<void>((resolve) => (mockEndVoice = resolve))),
  stop: jest.fn(),
  isSpeaking: jest.fn(async () => true),
}));
jest.mock('../storage/currentProgress', () => ({ finishNumber: jest.fn() }));
let mockStars: Touch[];
let mockHidden: boolean;
const mockOpened = jest.fn();
const mockClosed = jest.fn();
jest.mock('../confetti/Confetti', () => ({
  Confetti: ({ size, stars, hidden }: { size: string; stars: Touch[]; hidden: boolean }) => {
    mockHidden = hidden;
    mockStars = stars;
    mockUseEffect(() => {
      mockOpened(size);
      return mockClosed;
    }, [size]);
    return 'confetti';
  },
}));
jest.mock('../timo/Timo', () => ({ Timo: ({ mood }: { mood: string }) => `mood:${mood}` }));
jest.mock('../ui/NextButton', () => ({
  NextButton: ({ onPress }: { onPress: () => void }) => {
    mockPress = onPress;
    return 'Dalje';
  },
}));
jest.mock('./NumberCard', () => ({ NumberCard: () => 'card' }));
jest.mock('@shopify/react-native-skia', () => {
  const Children = ({ children }: { children?: ReactNode }) => children;
  return { Canvas: Children, Group: Children, Circle: () => null, Path: () => null };
});
jest.mock('react-native', () => {
  const Children = ({ children }: { children?: ReactNode }) => children;
  return {
    AppState: {
      addEventListener: (_: string, listener: typeof mockAppState) => {
        mockAppState = listener;
        return { remove: jest.fn() };
      },
    },
    BackHandler: {
      addEventListener: (_: string, listener: typeof mockBack) => {
        mockBack = listener;
        return { remove: jest.fn() };
      },
    },
    StyleSheet: { create: (styles: unknown) => styles },
    View: Children,
    Text: Children,
    Pressable: ({ children, onPress }: { children?: ReactNode; onPress: () => void }) => {
      mockGoHome = onPress;
      return children;
    },
  };
});
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children?: ReactNode }) => children,
  GestureStateManager: { fail: jest.fn() },
  useManualGesture: (config: Config) => mockConfigs.push(config),
}));

// Not the jsdom environment: the React Native preset fails in it. React DOM needs the page before
// it loads.
const { window: browser } = new (jest.requireActual('jsdom').JSDOM)();
Object.assign(globalThis, { document: browser.document, IS_REACT_ACT_ENVIRONMENT: true });
const { createRoot } = jest.requireActual('react-dom/client');

const centres = pegCentres(5, { width: 780, height: 152 });
let page: HTMLElement;
let root: { render: (screen: ReactNode) => void; unmount: () => void };

const onNext = jest.fn();
const onHome = jest.fn();
function open(value: number, confetti?: ConfettiSize) {
  openNow(value, confetti);
  act(() => jest.advanceTimersByTime(500)); // the first moment ignores touches
}

function openNow(value: number, confetti: ConfettiSize | null = null) {
  act(() =>
    root.render(
      <CountingScreen value={value} confetti={confetti} onNext={onNext} onHome={onHome} />,
    ),
  );
}

/** All these fingers land at the same moment. */
function touch(...pegs: number[]) {
  const changedTouches = pegs.map((peg) => centres[peg]);
  act(() => mockConfigs.at(-1)!.onTouchesDown({ changedTouches }));
}

const said = () => jest.mocked(sayAll).mock.calls.map(([ids]) => ids);

afterEach(() => jest.useRealTimers());
beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(isSpeaking).mockResolvedValue(true);
  jest.clearAllMocks();
  mockConfigs.length = 0;
  page = browser.document.createElement('div');
  root = createRoot(page);
});

test('each cog says its number, and Timo cheers after the last one', () => {
  open(3);
  expect(said()).toEqual([['count-3']]);
  touch(4);
  touch(0);
  expect(said()).toEqual([['count-3'], ['number-1'], ['number-2']]);
  expect(page.textContent).toContain('mood:show');
  touch(2);
  expect(said().at(-1)).toEqual(['number-3', 'bravo']);
  expect(page.textContent).toContain('mood:cheer');
});

test('extra taps and taps on a placed cog say nothing', () => {
  open(2);
  touch(0);
  touch(0);
  expect(said()).toEqual([['count-2'], ['number-1']]);
  touch(1);
  touch(3);
  expect(said()).toEqual([['count-2'], ['number-1'], ['number-2', 'bravo']]);
});

test('two fingers at the same moment place two cogs', () => {
  open(3);
  touch(0, 4);
  expect(page.textContent).toContain('Jedan, dva… Još!');
});

test('0 says its line at once and cheers, and taps do nothing', () => {
  open(0);
  touch(1);
  expect(said()).toEqual([['count-zero']]);
  expect(page.textContent).toContain('mood:cheer');
});

test('leaving the screen stops the voice', () => {
  open(3);
  touch(0);
  jest.mocked(stop).mockClear();
  act(() => root.unmount());
  expect(stop).toHaveBeenCalledTimes(1);
});

test('the background stops the voice, and coming back says the same again', () => {
  open(3);
  touch(0);
  jest.mocked(stop).mockClear();
  act(() => mockAppState('background'));
  expect(stop).toHaveBeenCalledTimes(1);
  expect(said()).toEqual([['count-3'], ['number-1']]);
  act(() => mockAppState('active'));
  expect(said()).toEqual([['count-3'], ['number-1'], ['number-1']]);
});

test('a number is saved once, when all its cogs are on the board', () => {
  open(2);
  touch(0);
  expect(finishNumber).not.toHaveBeenCalled();
  touch(1);
  touch(2);
  expect(jest.mocked(finishNumber).mock.calls).toEqual([[2]]);
});

test('0 is saved at once', () => {
  open(0);
  expect(jest.mocked(finishNumber).mock.calls).toEqual([[0]]);
});

// A new config is sent to Android again, and a finger landing at that moment could be lost.
test('placing a cog keeps the same gesture config', () => {
  open(3);
  touch(0);
  touch(1);
  expect(mockConfigs.length).toBeGreaterThan(1);
  expect(new Set(mockConfigs).size).toBe(1);
});

const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));

test('"Dalje" takes the place of the task when Timo has said the number and "Bravo!"', async () => {
  open(2);
  const task = 'Sad stavi toliko kotačića na ploču.';
  touch(0);
  await wait(1000);
  await act(async () => mockEndVoice());
  expect(page.textContent).not.toContain('Dalje'); // one cog is missing
  touch(1);
  await wait(4000);
  expect(page.textContent).toContain(task);
  expect(page.textContent).not.toContain('Dalje');
  await act(async () => mockEndVoice());
  expect(page.textContent).toContain('Dalje');
  expect(page.textContent).not.toContain(task);
  mockPress();
  expect(onNext).toHaveBeenCalledTimes(1);
});

test('without a voice "Dalje" comes after 3 seconds', async () => {
  jest.mocked(isSpeaking).mockResolvedValue(false);
  open(1);
  touch(0);
  await act(async () => mockEndVoice());
  await wait(2900);
  expect(page.textContent).not.toContain('Dalje');
  await wait(100);
  expect(page.textContent).toContain('Dalje');
});

test('0 keeps its text beside "Dalje"', async () => {
  open(0);
  expect(page.textContent).not.toContain('Dalje');
  await wait(1000);
  await act(async () => mockEndVoice());
  expect(page.textContent).toContain('Nema nijednog kotačića.');
  expect(page.textContent).toContain('Dalje');
});

// "Dalje" of the lesson, on the 1280 x 800 screen. The screen has just changed below the finger.
test.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])(
  '%i: a second tap where "Dalje" was places no cog, and a moment later it does',
  (value) => {
    const boardTop = value <= 5 ? 518 : 438; // inside its border: 56 + the card + 36 + 6
    const secondTap = () =>
      act(() =>
        mockConfigs
          .at(-1)!
          .onTouchesDown({ changedTouches: [{ x: 1120 - 446, y: 660 - boardTop }] }),
      );
    openNow(value);
    secondTap();
    act(() => jest.advanceTimersByTime(499));
    secondTap();
    expect(said()).toEqual([[`count-${value}`]]);
    expect(finishNumber).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1));
    secondTap();
    expect(said().at(-1)![0]).toBe('number-1');
  },
);

test('after the background "Dalje" waits until the lines are said again', async () => {
  open(1);
  touch(0);
  await wait(1000);
  await act(async () => mockEndVoice());
  expect(page.textContent).toContain('Dalje');
  act(() => mockAppState('background'));
  act(() => mockAppState('active'));
  expect(said().at(-1)).toEqual(['number-1', 'bravo']);
  await wait(1000);
  expect(page.textContent).not.toContain('Dalje');
  await act(async () => mockEndVoice());
  expect(page.textContent).toContain('Dalje');
});

test('a clock that is set back does not block the board', () => {
  openNow(3);
  jest.setSystemTime(Date.now() - 3_600_000);
  act(() => jest.advanceTimersByTime(500));
  touch(0);
  expect(said().at(-1)).toEqual(['number-1']);
});

test.each(['small', 'big'] as const)(
  'the %s confetti comes with the last cog, once, behind everything else',
  async (size) => {
    open(2, size);
    touch(0);
    expect(mockOpened).not.toHaveBeenCalled();
    touch(1);
    touch(2);
    await wait(1000);
    await act(async () => mockEndVoice());
    expect(mockOpened.mock.calls).toEqual([[size]]);
    expect(mockClosed).not.toHaveBeenCalled();
    const all = page.textContent!;
    expect(all.indexOf('confetti')).toBe(0);
    for (const inFront of ['Bravo!', 'mood:cheer', 'card', 'DVA', 'Dalje']) {
      expect(all.indexOf(inFront)).toBeGreaterThan(0);
    }
  },
);

test('0 has its confetti at once', () => {
  open(0, 'small');
  expect(mockOpened.mock.calls).toEqual([['small']]);
});

test('there may be no confetti', () => {
  open(0);
  expect(mockOpened).not.toHaveBeenCalled();
});

test.each([
  ['Dalje', () => mockPress(), onNext],
  ['the house', () => mockGoHome(), onHome],
])(
  '%s hides the confetti and leaves at once, and it is gone with the screen',
  async (_, press, leave) => {
    open(0, 'big');
    await wait(1000);
    await act(async () => mockEndVoice());
    expect(mockHidden).toBe(false);
    await act(async () => press());
    expect(leave).toHaveBeenCalledTimes(1);
    expect(mockHidden).toBe(true);
    expect(mockClosed).not.toHaveBeenCalled(); // removed now, Android would draw it in front
    act(() => root.unmount());
    expect(mockClosed).toHaveBeenCalledTimes(1);
  },
);

// Left, top, right and bottom on the 1280 x 800 screen, with the bubble and the words at their highest.
const others = [
  [32, 24, 104, 96], // the house
  [48, 148, 392, 330], // the bubble
  [64, 330, 392, 720], // Timo
  [820, 78, 1232, 454], // the words
];
test.each([
  ['one row', [440, 56, 780, 476], [440, 512, 1232, 676]],
  ['two rows', [440, 56, 780, 396], [440, 432, 1232, 676]],
])('with %s of pegs nothing covers a still star, nor does the navigation bar', (_, card, board) => {
  open(0, 'small');
  const r = 22;
  expect(mockStars).toHaveLength(8);
  for (const { x, y } of mockStars) {
    expect(x - r >= 0 && x + r <= 1280 && y - r >= 0 && y + r <= 740).toBe(true);
    const covering = [...others, card, board].filter(
      ([left, top, right, bottom]) =>
        x + r > left && x - r < right && y + r > top && y - r < bottom,
    );
    expect(covering).toEqual([]);
  }
});

test('closing the screen ends the confetti', () => {
  open(0, 'big');
  act(() => root.unmount());
  expect(mockClosed).toHaveBeenCalledTimes(1);
});

test('Android back hides the confetti too, and is left to the navigation', () => {
  open(0, 'big');
  expect(mockHidden).toBe(false);
  let taken: boolean | undefined;
  act(() => {
    taken = mockBack();
  });
  expect(taken).toBe(false);
  expect(onHome).not.toHaveBeenCalled();
  expect(mockHidden).toBe(true);
  expect(mockClosed).not.toHaveBeenCalled();
});
