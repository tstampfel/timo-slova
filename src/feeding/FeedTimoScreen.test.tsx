import { act, type ReactElement, type ReactNode } from 'react';

import { startFeeding } from '../engine/feedTimo';
import { isSpeaking, sayAll, stop } from '../voice';
import { FeedTimoScreen } from './FeedTimoScreen';
import { BORDER, BOX, cogPlaces } from './layout';

// Renders the real screen to a web page, as in src/count/CountingScreen.test.tsx. Only the drawings,
// the voice and the native side of the gesture are replaced.
type Touch = { x: number; y: number };
type Config = { onTouchesDown: (event: { changedTouches: Touch[] }) => void };
type Activate = (event: { nativeEvent: { actionName: string } }) => void;
let mockBox: Config;
let mockButtons: Record<string, () => void> = {};
let mockScreenReader: Activate | undefined; // on "Gotovo"
let mockFingerOnBox: boolean;
let mockAppState: (state: string) => void;
let mockEndVoice: () => void;

jest.mock('../voice', () => ({
  sayAll: jest.fn(() => new Promise<void>((resolve) => (mockEndVoice = resolve))),
  stop: jest.fn(),
  isSpeaking: jest.fn(async () => true),
}));
jest.mock('../timo/Timo', () => ({ Timo: ({ mood }: { mood: string }) => `mood:${mood} ` }));
jest.mock('../reward/SparkBurst', () => ({ SparkBurst: () => 'sparks ' }));
jest.mock('../ui/Icon', () => ({ HOUSE: '', Icon: () => null }));
jest.mock('../ui/Pop', () => ({ Pop: ({ children }: { children: ReactNode }) => children }));
jest.mock('react-native-reanimated', () => ({
  Easing: { inOut: () => 0 },
  useDerivedValue: () => 0,
  useSharedValue: () => ({ get: () => 0, set: () => {} }),
  withTiming: (value: number) => value,
}));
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
    StyleSheet: { create: (styles: unknown) => styles },
    View: Children,
    Text: Children,
    Pressable: (props: {
      children?: ReactNode;
      accessibilityLabel?: string;
      onPress: () => void;
    }) => {
      const name = props.accessibilityLabel ?? 'Gotovo';
      // React Native gives every later finger to the view under the first one, so this tap is lost.
      mockButtons[name] = () => mockFingerOnBox || props.onPress();
      return [`[${name}] `, props.children];
    },
  };
});
jest.mock('react-native-gesture-handler', () => ({
  // Every finger comes to the detector that it lands on, also while others are down.
  GestureDetector: ({ gesture, children }: { gesture: Config; children: ReactElement }) => {
    const props = children.props as Record<string, unknown>;
    if (props.accessibilityRole !== 'button') {
      mockBox = gesture;
      return children;
    }
    mockButtons.Gotovo = () => gesture.onTouchesDown({ changedTouches: [{ x: 9, y: 9 }] });
    mockScreenReader = props.onAccessibilityAction as Activate;
    return ['[Gotovo] ', children];
  },
  GestureStateManager: { fail: jest.fn() },
  useManualGesture: (config: Config) => config,
}));

const { window: browser } = new (jest.requireActual('jsdom').JSDOM)();
Object.assign(globalThis, { document: browser.document, IS_REACT_ACT_ENVIRONMENT: true });
const { createRoot } = jest.requireActual('react-dom/client');

let page: HTMLElement;
let root: { render: (screen: ReactNode) => void; unmount: () => void };
const onRight = jest.fn();
const onDone = jest.fn();
const onHome = jest.fn();

const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
async function open(...values: number[]) {
  const newGame = () =>
    startFeeding(
      values.map((value) => ({ value })),
      0,
    );
  act(() => root.render(<FeedTimoScreen {...{ newGame, onRight, onDone, onHome }} />));
}
/** All these fingers land at the same moment. */
function touch(count: number, ...cogs: number[]) {
  const places = cogPlaces(count);
  const changedTouches = cogs.map((cog) => ({
    x: places[cog].x - BOX.left - BORDER,
    y: places[cog].y - BOX.top - BORDER,
  }));
  act(() => mockBox.onTouchesDown({ changedTouches }));
}
const press = (name: string) => act(() => mockButtons[name]());
const sees = (name: string) => page.textContent!.includes(`[${name}]`);
const said = () => jest.mocked(sayAll).mock.calls.map(([ids]) => ids.join());
/** Timo has said his line. */
async function heard() {
  await wait(300);
  await act(async () => mockEndVoice());
  await wait(300);
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  jest.mocked(isSpeaking).mockResolvedValue(true);
  mockButtons = {};
  mockScreenReader = undefined;
  mockFingerOnBox = false;
  page = browser.document.createElement('div');
  root = createRoot(page);
});
afterEach(() => {
  act(() => root.unmount());
  jest.useRealTimers();
});

test('a touch in the first half second gives nothing', async () => {
  await open(2);
  touch(5, 0);
  expect(said()).toEqual(['feed-2']);
  await wait(500);
  touch(5, 0);
  expect(said()).toEqual(['feed-2', 'number-1']);
});

test('quick taps, two fingers at once, and "Gotovo" while cogs fly: all are counted once', async () => {
  await open(4);
  await wait(500);
  expect(sees('Gotovo')).toBe(false);
  touch(7, 0, 1);
  touch(7, 1, 0);
  touch(7, 2);
  touch(7, 2);
  touch(7, 3);
  press('Gotovo');
  expect(said().slice(1)).toEqual(['number-2', 'number-3', 'number-4', 'hungry-yum']);
  expect(onRight).toHaveBeenCalledTimes(1);
});

test('a double tap on "Gotovo" after too few is one miss', async () => {
  await open(3);
  await wait(500);
  touch(6, 0);
  const finish = mockButtons.Gotovo;
  act(() => {
    finish();
    finish();
  });
  act(finish);
  expect(said().filter((line) => line === 'feed-hungry')).toHaveLength(1);
  expect(sees('Gotovo')).toBe(false);
  touch(6, 4, 5);
  press('Gotovo');
  expect(said().at(-1)).toBe('hungry-yum');
  expect(onRight).not.toHaveBeenCalled();
});

test('"Gotovo" reacts while another finger is on the box, and a double tap is one miss', async () => {
  await open(3);
  await wait(500);
  mockFingerOnBox = true; // from here on
  touch(6, 0);
  const finish = mockButtons.Gotovo;
  act(() => {
    finish();
    finish();
  });
  act(finish);
  expect(said().filter((line) => line === 'feed-hungry')).toHaveLength(1);
  touch(6, 1, 2);
  press('Gotovo');
  expect(said().at(-1)).toBe('hungry-yum');
});

test('a screen reader can press "Gotovo"', async () => {
  await open(1);
  await wait(500);
  touch(4, 0);
  act(() => mockScreenReader?.({ nativeEvent: { actionName: 'activate' } }));
  expect(said().at(-1)).toBe('hungry-yum');
});

test('too many: he laughs, gives back, and counts slowly up to the number', async () => {
  await open(2, 1);
  await wait(500);
  touch(5, 0, 1, 2, 3);
  press('Gotovo');
  expect(page.textContent).toContain('mood:cheer');
  await heard(); // his laugh
  await wait(500); // the cogs fly back
  expect(said().at(-1)).toBe('number-1');
  await act(async () => mockEndVoice()); // a short word
  await wait(600);
  expect(said().at(-1)).toBe('number-1');
  await wait(400);
  expect(said().at(-1)).toBe('number-2');
  await wait(2000); // a voice that never reports its end
  expect(said().slice(-4)).toEqual(['feed-too-many', 'number-1', 'number-2', 'hungry-yum']);
  await heard();
  expect(said().at(-1)).toBe('feed-1');
  expect(onRight).not.toHaveBeenCalled();
});

test('in the background he stops counting, then says this number again and goes on', async () => {
  await open(3, 1);
  await wait(500);
  touch(6, 0, 1, 2, 3);
  press('Gotovo');
  await heard(); // his laugh
  await wait(500); // the cogs fly back
  await act(async () => mockEndVoice());
  await wait(1000);
  expect(said().slice(-2)).toEqual(['number-1', 'number-2']);
  const before = said().length;
  act(() => mockAppState('background'));
  await wait(30000);
  expect(said()).toHaveLength(before);
  act(() => mockAppState('active'));
  for (const number of [2, 3]) {
    expect(said().at(-1)).toBe(`number-${number}`);
    await act(async () => mockEndVoice());
    await wait(1000);
  }
  expect(said().slice(before)).toEqual(['number-2', 'number-3', 'hungry-yum']);
  await heard();
  expect(said().at(-1)).toBe('feed-1');
  expect(onRight).not.toHaveBeenCalled();
});

test('after the last round "Još jednom" starts one new game', async () => {
  await open(1, 2);
  for (const value of [1, 2]) {
    await wait(500);
    touch(value + 3, ...Array.from({ length: value }, (_, i) => i));
    press('Gotovo');
    expect(sees('Još jednom')).toBe(false);
    await heard();
  }
  expect(onDone).toHaveBeenCalledTimes(1);
  expect(onRight).toHaveBeenCalledTimes(2);
  const again = mockButtons['Još jednom'];
  act(() => {
    again();
    again();
  });
  expect(sees('Još jednom')).toBe(false);
  expect(said().filter((line) => line === 'feed-1')).toHaveLength(2);
  touch(4, 0); // a late tap
  expect(said().at(-1)).toBe('feed-1');
});

test('without a tap he says it once more after 8 seconds, and only once', async () => {
  await open(3);
  await act(async () => mockEndVoice());
  await wait(8000);
  expect(said()).toEqual(['feed-3', 'feed-3']);
  await act(async () => mockEndVoice());
  await wait(20000);
  expect(said()).toHaveLength(2);
  touch(6, 0);
  await act(async () => mockEndVoice());
  await wait(8000);
  expect(said().slice(2)).toEqual(['number-1', 'feed-tap-done']);
});

test('in the background he is quiet, and then asks again; a round that is over stays over', async () => {
  await open(3, 1);
  await wait(500);
  touch(6, 0);
  act(() => mockAppState('background'));
  expect(stop).toHaveBeenCalled();
  await wait(30000);
  expect(said()).toEqual(['feed-3', 'number-1']);
  act(() => mockAppState('active'));
  expect(said().at(-1)).toBe('feed-3');
  touch(6, 0, 1, 2);
  press('Gotovo');
  act(() => mockAppState('background'));
  act(() => mockAppState('active'));
  expect(said().slice(-2)).toEqual(['hungry-yum', 'feed-1']);
  await wait(500);
  touch(4, 3);
  press('Gotovo');
  act(() => mockAppState('background'));
  act(() => mockAppState('active'));
  expect(sees('Još jednom')).toBe(true);
  expect(said().filter((line) => line === 'hungry-yum')).toHaveLength(2);
});
