import { act } from 'react';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import type { Glyph } from '../types';
import { RewardScreen } from './RewardScreen';

const mockDrawn = jest.fn();
jest.mock('./RewardDrawings', () => ({
  Backdrop: () => null,
  RewardPicture: () => mockDrawn('picture'),
  Sparks: () => mockDrawn('sparks'),
}));
jest.mock('../timo/Timo', () => ({
  Timo: ({ mood }: { mood: string }) => mockDrawn(`timo ${mood}`),
}));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: ({ children }: { children: React.ReactNode }) => children,
  Group: ({ children }: { children: React.ReactNode }) => children,
  Path: () => null,
}));
jest.mock('react-native-reanimated', () => ({
  useDerivedValue: jest.fn(),
  useFrameCallback: jest.fn(),
  useReducedMotion: () => false,
  useSharedValue: jest.fn(),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 48 }),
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

async function show(shown: Glyph) {
  root = createRoot();
  await act(async () =>
    root.render(<RewardScreen glyph={shown} ink={[]} onNext={onNext} onLeave={jest.fn()} />),
  );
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
  await show(glyph('LJ', 'LJULJAČKA'));
  expect(drawn()).toEqual(new Set(['timo cheer', 'sparks']));
  const [word] = root.container.queryAll((n) => n.props.accessibilityLabel === 'LJULJAČKA');
  expect(word.children.map(text)).toEqual(['LJ', 'ULJAČKA']); // the dark tile, then the rest

  const [next] = root.container.queryAll(
    (n) => n.props.accessibilityRole === 'button' && text(n) === 'Dalje',
  );
  await act(async () => next.props.onClick());
  expect(onNext).toHaveBeenCalledTimes(1);
});
