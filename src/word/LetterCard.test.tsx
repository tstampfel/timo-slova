import { act, type ComponentProps } from 'react';
import { StyleSheet as mockStyleSheet } from 'react-native';
import { withSequence } from 'react-native-reanimated';
import { createRoot, type Root } from 'test-renderer'; // comes with jest-expo

import { letters } from '../../content/letters';
import { LetterCard } from './LetterCard';

let mockCard: { backgroundColor?: string };
const mockPath = jest.fn();
let mockLessMotion = false;
const mockScale = { get: jest.fn(), set: jest.fn() }; // the same one in every render, like the real one
jest.mock('../reward/RewardDrawings', () => ({ inkPath: () => 'ink' }));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: ({ children }: { children: React.ReactNode }) => children,
  Group: ({ children }: { children: React.ReactNode }) => children,
  Path: ({ path, color }: { path: string; color: string }) => mockPath(path, color),
}));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: {
    View: ({ style, children }: { style: object; children: React.ReactNode }) => {
      mockCard = mockStyleSheet.flatten(style) as typeof mockCard;
      return children;
    },
  },
  useAnimatedStyle: () => ({}),
  useReducedMotion: () => mockLessMotion,
  useSharedValue: () => mockScale,
  withSequence: jest.fn(),
  withTiming: jest.fn(),
}));

const T = letters.find(({ id }) => id === 'T')!;
const ink = [[{ x: 0, y: 0 }]];
type Props = Omit<ComponentProps<typeof LetterCard>, 'glyph' | 'size'>;

let root: Root;
const render = (props: Props) =>
  act(async () => root.render(<LetterCard glyph={T} size={100} {...props} />));

beforeEach(() => {
  jest.clearAllMocks();
  mockPath.mockReturnValue(null);
  mockLessMotion = false;
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  root = createRoot();
});
afterEach(() => act(async () => root.unmount()));

test('a letter that is not written yet is pale, a written one shows the ink of the child', async () => {
  await render({ look: 'white', popped: false });
  expect(mockPath.mock.calls).toEqual(T.strokes.map(({ path }) => [path, '#BCD6E4']));
  mockPath.mockClear();
  await render({ look: 'white', popped: true, ink });
  expect(mockPath.mock.calls).toEqual([['ink', '#1F8A6D']]);
});

test('it is green, and yellow with dark ink while it is heard', async () => {
  await render({ look: 'green', popped: false, ink });
  expect(mockCard.backgroundColor).toBe('#1F8A6D');
  await render({ look: 'yellow', popped: true, ink });
  expect(mockCard.backgroundColor).toBe('#FFC533');
  expect(mockPath).toHaveBeenLastCalledWith('ink', '#12304A');
});

test('it pops once each time it is heard', async () => {
  await render({ look: 'green', popped: false, ink });
  expect(withSequence).not.toHaveBeenCalled();
  await render({ look: 'yellow', popped: true, ink });
  await render({ look: 'yellow', popped: true, ink });
  expect(withSequence).toHaveBeenCalledTimes(1);
  await render({ look: 'green', popped: false, ink });
  await render({ look: 'yellow', popped: true, ink });
  expect(withSequence).toHaveBeenCalledTimes(2);
});

test('with less motion only the colour changes', async () => {
  mockLessMotion = true;
  await render({ look: 'yellow', popped: true, ink });
  expect(mockCard.backgroundColor).toBe('#FFC533');
  expect(withSequence).not.toHaveBeenCalled();
});
