import { act, useEffect as mockUseEffect, useState as mockUseState } from 'react';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import type { FrameInfo, SharedValue } from 'react-native-reanimated';

import type { Glyph } from '../types';
import { RewardScreen } from './RewardScreen';

const mockDrawn = jest.fn();
let mockClock: SharedValue<number>;
jest.mock('./RewardDrawings', () => ({
  Backdrop: () => null,
  RewardPicture: () => mockDrawn('picture'),
  SPILL: 0,
  Sparks: ({ ms }: { ms: typeof mockClock }) => {
    mockClock = ms;
    mockDrawn('sparks');
    return 'sparks';
  },
}));
jest.mock('../timo/Timo', () => ({
  Timo: ({ mood }: { mood: string }) => mockDrawn(`timo ${mood}`),
}));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: ({ children }: { children: React.ReactNode }) => children,
  Group: ({ children }: { children: React.ReactNode }) => children,
  Path: () => null,
}));
// Like the real one, a new callback is registered again, and its time starts from 0.
let mockFrame: (at: number) => void;
jest.mock('react-native-reanimated', () => ({
  useDerivedValue: jest.fn(),
  useFrameCallback: (callback: (frame: FrameInfo) => void) =>
    mockUseEffect(() => {
      let first: number | null = null;
      let previous: number | null = null;
      mockFrame = (at) => {
        first ??= at;
        callback({
          timestamp: at,
          timeSincePreviousFrame: previous === null ? null : at - previous,
          timeSinceFirstFrame: at - first,
        });
        previous = at;
      };
    }, [callback]),
  useReducedMotion: () => false,
  useSharedValue: (initial: unknown) =>
    mockUseState(() => {
      let value = initial;
      return { get: () => value, set: (next: unknown) => (value = next) };
    })[0],
}));

const glyph = (id: string, word: string): Glyph => ({
  id,
  kind: 'letter',
  sound: '',
  strokes: [],
  words: [word],
});
const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(text).join('');

let root: Root;
const onNext = jest.fn();
const onAgain = jest.fn();

async function render(shown: Glyph, says?: string) {
  await act(async () =>
    root.render(
      <RewardScreen
        glyph={shown}
        ink={[]}
        says={says}
        onAgain={onAgain}
        onNext={onNext}
        onLeave={jest.fn()}
      />,
    ),
  );
}
async function show(shown: Glyph, says?: string) {
  root = createRoot();
  await render(shown, says);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockDrawn.mockReturnValue(null);
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
});
afterEach(() => act(async () => root.unmount()));

const drawn = () => new Set(mockDrawn.mock.calls.flat());

test('a letter with a picture', async () => {
  await show(glyph('I', 'IGLU'));
  expect(drawn()).toEqual(new Set(['timo cheer', 'picture', 'sparks']));
});

test('a letter without a picture has the word, the sparks, Timo and the button', async () => {
  // Every real letter has a picture, so this one is made up.
  await show(glyph('XY', 'XYLOFON'));
  expect(drawn()).toEqual(new Set(['timo cheer', 'sparks']));
  const [word] = root.container.queryAll((n) => n.props.accessibilityLabel === 'XYLOFON');
  expect(word.children.map(text)).toEqual(['XY', 'LOFON']); // the dark tile, then the rest

  const [next] = root.container.queryAll(
    (n) => n.props.accessibilityRole === 'button' && text(n) === 'Dalje',
  );
  await act(async () => next.props.onClick());
  expect(onNext).toHaveBeenCalledTimes(1);
});

const labelled = (label: string) =>
  root.container.queryAll((n) => n.props.accessibilityLabel === label)[0];

test('a tap on the picture says the word and plays the movement again', async () => {
  await show(glyph('I', 'IGLU'));
  for (let at = 0; at <= 2000; at += 100) mockFrame(at);
  await act(async () => labelled('Poslušaj riječ').props.onClick());
  expect(onAgain).toHaveBeenCalledTimes(1);
  expect(mockClock.get()).toBe(0);
  mockFrame(2100);
  expect(mockClock.get()).toBe(100);
});

test('without a picture a tap on the word does it', async () => {
  await show(glyph('LJ', 'LJULJAČKA'));
  expect(labelled('Poslušaj riječ')).toBeUndefined();
  expect(labelled('LJULJAČKA').props.accessibilityRole).toBe('button');
  for (let at = 0; at <= 2000; at += 100) mockFrame(at);
  await act(async () => labelled('LJULJAČKA').props.onClick());
  expect(onAgain).toHaveBeenCalledTimes(1);
  expect(mockClock.get()).toBe(0);
});

test.each([
  ['I', 'IGLU', 'Poslušaj riječ'],
  ['LJ', 'LJULJAČKA', 'LJULJAČKA'],
])('%s: without onAgain a tap changes nothing', async (id, word, label) => {
  root = createRoot();
  await act(async () =>
    root.render(<RewardScreen glyph={glyph(id, word)} ink={[]} onLeave={jest.fn()} />),
  );
  for (let at = 0; at <= 2000; at += 100) mockFrame(at);
  await act(async () => labelled(label).props.onClick?.());
  expect(mockClock.get()).toBe(2000);
});

test('the animation goes on when Timo says the next line', async () => {
  await show(glyph('I', 'IGLU'), 'Bravo!');
  for (let at = 5000; at <= 7000; at += 100) mockFrame(at);
  expect(mockClock.get()).toBe(2000);

  await render(glyph('I', 'IGLU'), 'I kao IGLU!');
  expect(text(root.container)).toContain('I kao IGLU!');
  mockFrame(7100);
  mockFrame(7200);
  expect(mockClock.get()).toBeGreaterThanOrEqual(2000);
});

test('the sparks are behind the word, so they never cover it', async () => {
  await show(glyph('LJ', 'LJULJAČKA'));
  const all = text(root.container);
  expect(all.indexOf('sparks')).toBeGreaterThanOrEqual(0);
  expect(all.indexOf('sparks')).toBeLessThan(all.indexOf('ULJAČKA'));
});

test('without onNext there is no button', async () => {
  root = createRoot();
  await act(async () =>
    root.render(<RewardScreen glyph={glyph('I', 'IGLU')} ink={[]} onLeave={jest.fn()} />),
  );
  expect(text(root.container)).toContain('GLU');
  expect(text(root.container)).not.toContain('Dalje');
});
