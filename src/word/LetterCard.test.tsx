import { act, type ComponentProps } from 'react';
import { StyleSheet as mockStyleSheet } from 'react-native';
import { withSequence } from 'react-native-reanimated';
import { createRoot, type Root } from 'test-renderer'; // comes with jest-expo

import { letters } from '../../content/letters';
import { inkPath } from '../reward/RewardDrawings';
import { TOLERANCE } from '../lesson/scene';
import { inkAtLimits } from '../strokes/limits';
import { pathToPoints } from '../strokes/path';
import type { Glyph, Point } from '../types';
import { LetterCard } from './LetterCard';

let mockCard: { backgroundColor?: string };
const mockPath = jest.fn();
let mockDrawn: { path: string; strokeWidth: number }[] = [];
let mockGroup: { translateX?: number; translateY?: number; scale?: number }[] = [];
let mockLessMotion = false;
const mockScale = { get: jest.fn(), set: jest.fn() }; // the same one in every render, like the real one
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: ({ children }: { children: React.ReactNode }) => children,
  Group: (props: { transform: typeof mockGroup; children: React.ReactNode }) => {
    mockGroup = props.transform;
    return props.children;
  },
  Path: ({ path, color, strokeWidth }: { path: string; color: string; strokeWidth: number }) => {
    mockDrawn.push({ path, strokeWidth });
    return mockPath(path, color);
  },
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
const ink = [
  [
    { x: 0, y: 0 },
    { x: 100, y: 100 },
  ],
];
const INK = 'M20.00 20.00 L80.00 80.00';
type Props = Omit<ComponentProps<typeof LetterCard>, 'glyph' | 'size'> & { glyph?: Glyph };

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
  expect(mockPath.mock.calls).toEqual([[INK, '#1F8A6D']]);
});

test('it is green, and yellow with dark ink while it is heard', async () => {
  await render({ look: 'green', popped: false, ink });
  expect(mockCard.backgroundColor).toBe('#1F8A6D');
  await render({ look: 'yellow', popped: true, ink });
  expect(mockCard.backgroundColor).toBe('#FFC533');
  expect(mockPath).toHaveBeenLastCalledWith(INK, '#12304A');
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

describe('the ink of the child', () => {
  const LEAST_ROOM = 4; // of a card of 100: the marks of Č, Ć, Š and Ž have the least
  // While the word is written, and the finished word with 4, 5 and 6 letters (see WordDone).
  const SIZES = [76, 128, 115.2, 90];

  /** What each size of card draws, as points of the card, and half of the width of the line. */
  async function drawn(glyph: Glyph, lines: Point[][]) {
    mockDrawn = [];
    await act(async () =>
      root.render(
        <>
          {SIZES.map((size) => (
            <LetterCard
              key={size}
              glyph={glyph}
              ink={lines}
              size={size}
              look="green"
              popped={false}
            />
          ))}
        </>,
      ),
    );
    return SIZES.map((size, i) => {
      const { path, strokeWidth } = mockDrawn[i];
      const numbers = path.match(/-?[\d.]+/g)!.map(Number);
      const points = numbers.flatMap((x, at) => (at % 2 ? [] : [{ x, y: numbers[at + 1] }]));
      return { size, path, points, half: strokeWidth / 2 };
    });
  }

  test('comes to the middle in its normal size, wherever it was written', async () => {
    const lines = T.strokes.map(({ path }) => pathToPoints(path));
    const aside = lines.map((line) => line.map(({ x, y }) => ({ x: x * 0.6 + 60, y: y * 0.6 })));
    const normal = await drawn(T, lines);
    for (const [i, { points }] of (await drawn(T, aside)).entries()) {
      points.forEach(({ x, y }, k) => {
        expect(x).toBeCloseTo(normal[i].points[k].x, 1);
        expect(y).toBeCloseTo(normal[i].points[k].y, 1);
      });
    }
  });

  test.each(letters)('$id is whole on the card, as far away as the check allows', async (glyph) => {
    const written = inkAtLimits(glyph.strokes, TOLERANCE);
    expect(written.length).toBeGreaterThanOrEqual(10);
    for (const lines of written) {
      for (const { size, points, half } of await drawn(glyph, lines)) {
        const corner = size / 4;
        const outside = points.filter(({ x, y }) => {
          const [across, down] = [x, y].map((at) => Math.max(corner - at, at - (size - corner), 0));
          return Math.hypot(across, down) + half > corner + 0.02; // the path is rounded to 0.01
        });
        expect(outside).toEqual([]);
      }
    }
  });

  /** The room between the line, with its width, and the edge of a card of 100, also in its corners. */
  function room(points: Point[], half: number) {
    const toEdge = ({ x, y }: Point) => {
      const [across, down] = [x, y].map((at) => Math.max(25 - at, at - 75, 0));
      return 25 - Math.hypot(across, down) - half;
    };
    return Math.min(...points.map(toEdge));
  }

  test.each(letters)('$id has room on the card, pale and written as the model', async (glyph) => {
    mockDrawn = [];
    await render({ look: 'white', popped: false, glyph });
    const [{ translateX }, { translateY }, { scale }] = mockGroup;
    const pale = mockDrawn.flatMap(({ path }) =>
      pathToPoints(path).map(({ x, y }) => ({
        x: translateX! + x * scale!,
        y: translateY! + y * scale!,
      })),
    );
    expect(room(pale, (mockDrawn[0].strokeWidth * scale!) / 2)).toBeGreaterThan(LEAST_ROOM);

    const lines = glyph.strokes.map(({ path }) => pathToPoints(path));
    for (const { size, points, half } of await drawn(glyph, lines)) {
      const written = points.map(({ x, y }) => ({ x: (x * 100) / size, y: (y * 100) / size }));
      expect(room(written, (half * 100) / size)).toBeGreaterThan(LEAST_ROOM);
    }
  });

  const fitting = letters.filter(({ id }) => id !== 'DŽ');
  test.each(fitting)('$id at the normal place keeps its size', async (glyph) => {
    const lines = glyph.strokes.map(({ path }) => pathToPoints(path));
    for (const { size, path } of await drawn(glyph, lines)) {
      const box = { x: size * 0.2, y: size * 0.2, width: size * 0.6, height: size * 0.6 };
      expect(path).toBe(lines.map((line) => inkPath(line, box)).join(' '));
    }
  });
});
