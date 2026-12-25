import { act, useEffect as mockUseEffect, useState as mockUseState } from 'react';
import { BackHandler } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import type { FrameInfo, SharedValue } from 'react-native-reanimated';

import type { ConfettiSize } from '../engine/confetti';
import type { Glyph } from '../types';
import { RewardScreen } from './RewardScreen';

const mockDrawn = jest.fn();
let mockClock: SharedValue<number>;
jest.mock('./RewardDrawings', () => ({
  Backdrop: () => null,
  HOME_MS: 400,
  RewardPicture: () => mockDrawn('picture'),
}));
let mockHidden: boolean;
const mockOpened = jest.fn();
const mockClosed = jest.fn();
jest.mock('../confetti/Confetti', () => ({
  Confetti: ({ size, hidden }: { size: string; hidden: boolean }) => {
    mockHidden = hidden;
    mockUseEffect(() => {
      mockOpened(size);
      return mockClosed;
    }, [size]);
    return 'confetti';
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
let mockLessMotion = false;
jest.mock('react-native-reanimated', () => ({
  useDerivedValue: jest.fn(),
  useFrameCallback: (callback: (frame: FrameInfo) => void) => {
    const [loop] = mockUseState(() => ({
      active: false,
      setActive: (active: boolean) => {
        loop.active = active;
      },
    }));
    mockUseEffect(() => {
      let first: number | null = null;
      let previous: number | null = null;
      mockFrame = (at) => {
        if (!loop.active) return;
        first ??= at;
        callback({
          timestamp: at,
          timeSincePreviousFrame: previous === null ? null : at - previous,
          timeSinceFirstFrame: at - first,
        });
        previous = at;
      };
    }, [callback, loop]);
    return loop;
  },
  useReducedMotion: () => mockLessMotion,
  useSharedValue: (initial: unknown) =>
    mockUseState(() => {
      let value = initial;
      const shared = { get: () => value, set: (next: unknown) => (value = next) };
      if (typeof initial === 'number') mockClock = shared as typeof mockClock;
      return shared;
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
const onLeave = jest.fn();

async function render(shown: Glyph, says?: string, confetti: ConfettiSize | null = 'small') {
  await act(async () =>
    root.render(
      <RewardScreen
        glyph={shown}
        ink={[]}
        confetti={confetti}
        says={says}
        onAgain={onAgain}
        onNext={onNext}
        onLeave={onLeave}
      />,
    ),
  );
}
async function show(shown: Glyph, says?: string, confetti?: ConfettiSize | null) {
  root = createRoot();
  await render(shown, says, confetti);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockLessMotion = false;
  mockDrawn.mockReturnValue(null);
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
});
afterEach(() => act(async () => root.unmount()));

const drawn = () => new Set(mockDrawn.mock.calls.flat());

test('a letter with a picture', async () => {
  await show(glyph('I', 'IGLU'));
  expect(drawn()).toEqual(new Set(['timo cheer', 'picture']));
});

test('a letter without a picture has the word, Timo and the button', async () => {
  // Every real letter has a picture, so this one is made up.
  await show(glyph('XY', 'XYLOFON'));
  expect(drawn()).toEqual(new Set(['timo cheer']));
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

test('the ink has 400 ms to come to its place, and none with less motion', async () => {
  await show(glyph('I', 'IGLU'));
  expect(mockClock.get()).toBe(-400);
  await act(async () => root.unmount());
  mockLessMotion = true;
  await show(glyph('I', 'IGLU'));
  expect(mockClock.get()).toBe(0);
});

test('without a picture a tap on the word does it', async () => {
  await show(glyph('XY', 'XYLOFON'));
  expect(labelled('Poslušaj riječ')).toBeUndefined();
  expect(labelled('XYLOFON').props.accessibilityRole).toBe('button');
  for (let at = 0; at <= 2000; at += 100) mockFrame(at);
  await act(async () => labelled('XYLOFON').props.onClick());
  expect(onAgain).toHaveBeenCalledTimes(1);
  expect(mockClock.get()).toBe(0);
});

test.each([
  ['I', 'IGLU', 'Poslušaj riječ'],
  ['XY', 'XYLOFON', 'XYLOFON'],
])('%s: without onAgain a tap changes nothing', async (id, word, label) => {
  root = createRoot();
  await act(async () =>
    root.render(
      <RewardScreen glyph={glyph(id, word)} ink={[]} confetti={null} onLeave={onLeave} />,
    ),
  );
  for (let at = 0; at <= 2000; at += 100) mockFrame(at);
  await act(async () => labelled(label).props.onClick?.());
  expect(mockClock.get()).toBe(1600);
});

test('the animation goes on when Timo says the next line', async () => {
  await show(glyph('I', 'IGLU'), 'Bravo!');
  for (let at = 5000; at <= 7000; at += 100) mockFrame(at);
  expect(mockClock.get()).toBe(1600);

  await render(glyph('I', 'IGLU'), 'I kao IGLU!');
  expect(text(root.container)).toContain('I kao IGLU!');
  mockFrame(7100);
  mockFrame(7200);
  expect(mockClock.get()).toBeGreaterThanOrEqual(1600);
});

test.each(['small', 'big'] as const)(
  'the %s confetti is behind Timo and the word',
  async (size) => {
    mockDrawn.mockImplementation((what: string) => what);
    await show(glyph('LJ', 'LJULJAČKA'), 'Bravo!', size);
    expect(mockOpened.mock.calls).toEqual([[size]]);
    const all = text(root.container);
    expect(all.indexOf('confetti')).toBe(0);
    for (const inFront of ['Bravo!', 'timo cheer', 'ULJAČKA', 'Dalje']) {
      expect(all.indexOf(inFront)).toBeGreaterThan(0);
    }
  },
);

test('there may be no confetti', async () => {
  await show(glyph('I', 'IGLU'), undefined, null);
  expect(mockOpened).not.toHaveBeenCalled();
});

test('the confetti does not start again when Timo speaks or the picture is tapped', async () => {
  await show(glyph('I', 'IGLU'), 'Bravo!');
  await render(glyph('I', 'IGLU'), 'I kao IGLU!');
  await act(async () => labelled('Poslušaj riječ').props.onClick());
  expect(mockOpened).toHaveBeenCalledTimes(1);
  expect(mockClosed).not.toHaveBeenCalled();
});

test.each([
  ['Dalje', onNext],
  ['Natrag', onLeave],
])(
  '%s hides the confetti and leaves at once, and it is gone with the screen',
  async (name, leave) => {
    await show(glyph('I', 'IGLU'));
    const [button] = root.container.queryAll(
      (n) =>
        n.props.accessibilityRole === 'button' && (n.props.accessibilityLabel ?? text(n)) === name,
    );
    expect(mockHidden).toBe(false);
    await act(async () => button.props.onClick());
    expect(leave).toHaveBeenCalledTimes(1);
    expect(mockHidden).toBe(true);
    expect(mockClosed).not.toHaveBeenCalled(); // removed now, Android would draw it in front
    await act(async () => root.unmount());
    expect(mockClosed).toHaveBeenCalledTimes(1);
    root = createRoot(); // for afterEach
  },
);

test('Android back hides the confetti too, and is left to the navigation', async () => {
  const listen = jest.spyOn(BackHandler, 'addEventListener');
  await show(glyph('I', 'IGLU'), undefined, 'big');
  const onBack = listen.mock.calls[0][1] as () => boolean;
  expect(mockHidden).toBe(false);
  let taken: boolean | undefined;
  await act(async () => {
    taken = onBack();
  });
  expect(taken).toBe(false);
  expect(onLeave).not.toHaveBeenCalled();
  expect(mockHidden).toBe(true);
  expect(mockClosed).not.toHaveBeenCalled();
});

test('closing the screen ends the confetti', async () => {
  await show(glyph('I', 'IGLU'));
  await act(async () => root.unmount());
  expect(mockClosed).toHaveBeenCalledTimes(1);
  root = createRoot(); // for afterEach
});

test('without onNext there is no button', async () => {
  root = createRoot();
  await act(async () =>
    root.render(
      <RewardScreen glyph={glyph('I', 'IGLU')} ink={[]} confetti={null} onLeave={onLeave} />,
    ),
  );
  expect(text(root.container)).toContain('GLU');
  expect(text(root.container)).not.toContain('Dalje');
});
