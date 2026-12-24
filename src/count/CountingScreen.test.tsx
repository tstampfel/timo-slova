import { act, type ReactNode } from 'react';

import { say, stop } from '../voice';
import { CountingScreen } from './CountingScreen';
import { pegCentres } from './layout';

// Renders the real screen and board to a web page. Only the drawings, the voice and the native
// side of the gesture are replaced.
type Touch = { x: number; y: number };
type Config = { onTouchesDown: (event: { changedTouches: Touch[] }) => void };
const mockConfigs: Config[] = [];

jest.mock('../voice', () => ({ say: jest.fn(), stop: jest.fn() }));
jest.mock('../timo/Timo', () => ({ Timo: ({ mood }: { mood: string }) => `mood:${mood}` }));
jest.mock('./NumberCard', () => ({ NumberCard: () => null }));
jest.mock('@shopify/react-native-skia', () => {
  const Children = ({ children }: { children?: ReactNode }) => children;
  return { Canvas: Children, Group: Children, Circle: () => null, Path: () => null };
});
jest.mock('react-native', () => {
  const Children = ({ children }: { children?: ReactNode }) => children;
  return {
    StyleSheet: { create: (styles: unknown) => styles },
    View: Children,
    Text: Children,
    Pressable: Children,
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

function open(value: number) {
  act(() => root.render(<CountingScreen value={value} onHome={() => {}} />));
}

/** All these fingers land at the same moment. */
function touch(...pegs: number[]) {
  const changedTouches = pegs.map((peg) => centres[peg]);
  act(() => mockConfigs.at(-1)!.onTouchesDown({ changedTouches }));
}

const said = () => jest.mocked(say).mock.calls.map(([id]) => id);

beforeEach(() => {
  jest.clearAllMocks();
  mockConfigs.length = 0;
  page = browser.document.createElement('div');
  root = createRoot(page);
});

test('each cog says its number, and Timo cheers after the last one', () => {
  open(3);
  expect(said()).toEqual([]);
  touch(4);
  touch(0);
  expect(said()).toEqual(['number-1', 'number-2']);
  expect(page.textContent).toContain('mood:show');
  touch(2);
  expect(said()).toEqual(['number-1', 'number-2', 'number-3']);
  expect(page.textContent).toContain('mood:cheer');
});

test('extra taps and taps on a placed cog say nothing', () => {
  open(2);
  touch(0);
  touch(0);
  expect(said()).toEqual(['number-1']);
  touch(1);
  touch(3);
  expect(said()).toEqual(['number-1', 'number-2']);
});

test('two fingers at the same moment place two cogs', () => {
  open(3);
  touch(0, 4);
  expect(page.textContent).toContain('Jedan, dva… Još!');
});

test('0 says its line at once and cheers, and taps do nothing', () => {
  open(0);
  touch(1);
  expect(said()).toEqual(['count-zero']);
  expect(page.textContent).toContain('mood:cheer');
});

test('leaving the screen stops the voice', () => {
  open(3);
  touch(0);
  expect(stop).not.toHaveBeenCalled();
  act(() => root.unmount());
  expect(stop).toHaveBeenCalledTimes(1);
});

// A new config is sent to Android again, and a finger landing at that moment could be lost.
test('placing a cog keeps the same gesture config', () => {
  open(3);
  touch(0);
  touch(1);
  expect(mockConfigs.length).toBeGreaterThan(1);
  expect(new Set(mockConfigs).size).toBe(1);
});
