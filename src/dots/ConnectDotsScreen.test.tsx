import { act } from 'react';
import { AppState } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import type { Way } from '../engine/dots';
import { finishDots } from '../storage/currentProgress';
import type { Point } from '../types';
import { isSpeaking, sayAll, stop } from '../voice';
import { ConnectDotsScreen } from './ConnectDotsScreen';

// The real screen and texts. The canvas has its own test; here it only tells what was reached.
type CanvasProps = {
  dots: Point[];
  reached: number;
  takesInk: boolean;
  onReach: (way: Way) => void;
  onLost: (inVain: boolean) => void;
  finished?: unknown;
};
let mockCanvas: CanvasProps;
let mockEndVoice: () => void;
const mockPulses = jest.fn();

jest.mock('../voice', () => ({
  sayAll: jest.fn(),
  stop: jest.fn(),
  isSpeaking: jest.fn(async () => true),
}));
jest.mock('../storage/currentProgress', () => ({ finishDots: jest.fn() }));
jest.mock('./DotsCanvas', () => ({
  DotsCanvas: (props: CanvasProps) => {
    mockCanvas = props;
    return null;
  },
}));
jest.mock('./FinishedPicture', () => ({ FinishedPicture: () => null }));
jest.mock('./Dot', () => ({
  Dot: (props: { number: number; look: string; pulses: number }) => {
    if (props.pulses > 0) mockPulses(props.number);
    return `${props.number}${props.look} `;
  },
}));
jest.mock('../timo/Timo', () => ({ Timo: () => null }));
jest.mock('../ui/Hills', () => ({ Hills: () => null }));
jest.mock('../ui/Icon', () => ({ Icon: () => null, HOUSE: '' }));

let root: Root;
let appState: (state: 'active' | 'background') => void;
const onLeave = jest.fn();
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
const said = () => jest.mocked(sayAll).mock.calls.map(([ids]) => ids);
// The line breaks of the bubble are read as spaces: see BubbleText.
const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node.replace(/\s/g, ' ') : node.children.map(text).join('');
const seen = () => text(root.container);
const button = (label: string) =>
  root.container.queryAll((node) => node.props.accessibilityLabel === label)[0];
const reach = (reached: number) =>
  act(async () => mockCanvas.onReach({ reached, lines: Array(reached - 1).fill([]) }));
const endVoice = async () => {
  await wait(250); // it is heard
  await act(async () => mockEndVoice());
};
async function finish() {
  for (let dot = 1; dot <= 5; dot++) await reach(dot);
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
  root = createRoot();
  await act(async () =>
    root.render(<ConnectDotsScreen first="star" count={5} onLeave={onLeave} />),
  );
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

test('Timo says each number, the next dot is yellow and the bubble names it', async () => {
  expect(seen()).toContain('1next 2later 3later 4later 5later');
  await reach(1);
  await reach(2);
  expect(seen()).toContain('Dva! Sad povuci do 3!');
  expect(seen()).toContain('1reached 2reached 3next 4later 5later');
  expect(said()).toEqual([['connect-dots'], ['number-1'], ['number-2']]);
});

test('the first moment takes no ink, so a double tap on the card draws nothing', async () => {
  expect(mockCanvas.takesInk).toBe(false);
  await wait(500);
  expect(mockCanvas.takesInk).toBe(true);
});

test('a lost line pulses the next dot, says nothing, and is over when the dot is reached', async () => {
  await reach(1);
  jest.mocked(sayAll).mockClear();
  await act(async () => mockCanvas.onLost(false));
  expect(mockPulses.mock.calls).toEqual([[2]]);
  expect(sayAll).not.toHaveBeenCalled();
  mockPulses.mockClear();
  await reach(2);
  expect(mockPulses).not.toHaveBeenCalled();
});

test('after three lines in vain Timo says once where to start, until a dot is reached', async () => {
  const lose = (inVain: boolean) => act(async () => mockCanvas.onLost(inVain));
  await reach(1);
  await reach(2);
  jest.mocked(sayAll).mockClear();
  for (const inVain of [true, false, true, false, false]) await lose(inVain);
  expect(sayAll).not.toHaveBeenCalled();
  await lose(true);
  expect(said()).toEqual([['dots-from-2']]);
  expect(seen()).toContain('Kreni od broja 2!');
  for (let i = 0; i < 4; i++) await lose(true);
  expect(said()).toEqual([['dots-from-2']]);

  await reach(3);
  await lose(true);
  await lose(true);
  expect(said()).toEqual([['dots-from-2'], ['number-3']]);
  await lose(true);
  expect(said().at(-1)).toEqual(['dots-from-3']);
});

test('the finished picture is saved, and the buttons wait for Timo', async () => {
  await wait(500);
  await finish();
  expect(said().at(-1)).toEqual(['number-5', 'dots-star']);
  expect(jest.mocked(finishDots).mock.calls).toEqual([['star']]);
  expect(mockCanvas.finished).toBeTruthy();
  expect(mockCanvas.takesInk).toBe(false);
  expect(button('Još jednom')).toBeUndefined();
  await endVoice();
  expect(seen()).toContain('Dalje');
});

test('"Još jednom" brings the next picture, also after a double tap', async () => {
  await wait(500);
  await finish();
  await endVoice();
  const before = mockCanvas.dots;
  const { onClick } = button('Još jednom').props;
  await act(async () => {
    onClick();
    onClick();
  });
  expect(mockCanvas.dots).not.toEqual(before);
  expect(mockCanvas.reached).toBe(0);
  expect(mockCanvas.finished).toBeFalsy();
  expect(mockCanvas.takesInk).toBe(false);
  await wait(500);
  expect(mockCanvas.takesInk).toBe(true);
  await finish();
  expect(jest.mocked(finishDots).mock.calls).toEqual([['star'], ['boat']]);
});

test('an unfinished picture is not saved', async () => {
  await reach(4);
  await act(async () => button('Natrag na igre').props.onClick());
  expect(onLeave).toHaveBeenCalledTimes(1);
  expect(finishDots).not.toHaveBeenCalled();
});

test('the background stops Timo, and what he has said is not said again', async () => {
  await wait(500);
  await reach(1);
  await reach(2);
  await act(async () => appState('background'));
  expect(stop).toHaveBeenCalled();
  expect(mockCanvas.takesInk).toBe(false);
  await act(async () => appState('active'));
  expect(said().slice(-2)).toEqual([['number-2'], ['number-2']]); // it was cut off
  expect(mockCanvas.reached).toBe(2);
  await endVoice();
  jest.mocked(sayAll).mockClear();
  await act(async () => appState('background'));
  await act(async () => appState('active'));
  await wait(5000);
  expect(sayAll).not.toHaveBeenCalled();
});

test('after the background the buttons of a finished picture are still there', async () => {
  await finish();
  await endVoice();
  await act(async () => appState('background'));
  await act(async () => appState('active'));
  expect(button('Još jednom')).toBeDefined();
});

test('without a voice the buttons come too', async () => {
  jest.mocked(isSpeaking).mockResolvedValue(false);
  await finish();
  await wait(3000);
  expect(button('Još jednom')).toBeDefined();
});
