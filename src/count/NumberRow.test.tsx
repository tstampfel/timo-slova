import { act } from 'react';
import { StyleSheet } from 'react-native';
import { createRoot } from 'test-renderer'; // comes with jest-expo

import { digits } from '../../content/numbers';
import { cardBox } from '../canvas/ink';
import { TOLERANCE } from '../lesson/scene';
import { inkAtLimits } from '../strokes/limits';
import { pathToPoints } from '../strokes/path';
import type { Point, Stroke } from '../types';
import { BOARD } from './layout';
import { ROW_INK } from './MovingDigit';
import { NumberRow } from './NumberRow';
import { inGap, onCard } from './WhichMissingScreen';

// Only the row and the places: the game is tested in __tests__/number-games.test.tsx.
jest.mock('./GameScreen', () => ({ CARD_BOTTOM: 72 }));
jest.mock('./useRound', () => ({}));
jest.mock('../reward/RewardDrawings', () => ({}));
jest.mock('@shopify/react-native-skia', () => ({}));
jest.mock('react-native-reanimated', () => ({}));

const ROW = [3, 4, 5, 6, 7];

/** The styles of the board and of its five places, and the number in each place. */
async function render(lit: number) {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot();
  await act(async () => root.render(<NumberRow row={ROW} missing={5} lit={lit} />));
  const [board] = root.container.children;
  if (typeof board === 'string') throw new Error('no board');
  const tiles = board.children.map((tile) => {
    if (typeof tile === 'string') throw new Error('text outside a place');
    const number = tile.queryAll((node) => node.type === 'Text')[0]?.children[0];
    return { number, style: StyleSheet.flatten(tile.props.style) };
  });
  const seen = { board: StyleSheet.flatten(board.props.style), tiles };
  await act(async () => root.unmount());
  return seen;
}

/** Each place from left to right: its number and its colour. */
async function places(lit: number) {
  const { tiles } = await render(lit);
  return tiles.map(({ number, style }) => {
    const colour = style.backgroundColor === '#FFC533' ? 'yellow' : 'white';
    return `${number ?? '_'} ${colour}`;
  });
}

test('the missing number is an empty place', async () => {
  expect(await places(0)).toEqual(['3 white', '4 white', '_ white', '6 white', '7 white']);
});

test('the numbers light up from the left, the gap too', async () => {
  expect(await places(2)).toEqual(['3 yellow', '4 yellow', '_ white', '6 white', '7 white']);
  expect(await places(3)).toEqual(['3 yellow', '4 yellow', '_ yellow', '6 white', '7 white']);
});

test('the board is as wide as the card', async () => {
  const { board } = await render(0);
  expect(board).toMatchObject({ width: BOARD.width, height: 164 });
});

test('the digit starts at the writing square', () => {
  // 1280 x 800: the card is 792 x 504 below the row, so its square is 342 wide.
  const from = onCard(224, 800);
  expect(from.side).toBeCloseTo(342.2, 1);
  expect(from.left + from.side / 2).toBeCloseTo(836);
  expect(from.top + from.side / 2).toBeCloseTo(476);
});

describe('the digit in the gap', () => {
  /** The ink on the screen, from the middle of the place, and how big the writing square is there. */
  async function landed(place: number, lines: Point[][]) {
    const { board, tiles } = await render(0);
    const { style } = tiles[place];
    expect(style.position).toBe('absolute'); // from the inner edge of the border
    const { left, top, side } = inGap(place, lines);
    const middleX = BOARD.left + board.borderWidth + style.left + style.width / 2;
    const middleY = BOARD.top + board.borderWidth + style.top + style.height / 2;
    const ink = lines.flat().map(({ x, y }) => ({
      x: left + (x / 100) * side - middleX,
      y: top + (y / 100) * side - middleY,
    }));
    return { ink, side };
  }
  const box = (ink: Point[]) => {
    const [xs, ys] = [ink.map(({ x }) => x), ink.map(({ y }) => y)];
    return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  };
  const exact = (strokes: Stroke[], change: (at: Point) => Point = (at) => at) =>
    strokes.map(({ path }) => pathToPoints(path).map(change));

  test('is in the middle of every place, in its normal size', async () => {
    for (const place of ROW.keys()) {
      const { ink, side } = await landed(place, exact(digits[5].strokes));
      const [left, right, top, bottom] = box(ink);
      expect(left + right).toBeCloseTo(0);
      expect(top + bottom).toBeCloseTo(0);
      expect(side).toBe(74);
    }
  });

  test.each(digits)('$id lands there from any part of the card', async ({ strokes }) => {
    const normal = await landed(2, exact(strokes));
    const aside = await landed(
      2,
      exact(strokes, ({ x, y }) => ({ x: x + 35, y: y - 20 })),
    );
    aside.ink.forEach(({ x, y }, i) => {
      expect(x).toBeCloseTo(normal.ink[i].x);
      expect(y).toBeCloseTo(normal.ink[i].y);
    });
    const small = await landed(
      2,
      exact(strokes, ({ x, y }) => ({ x: x * 0.6, y: y * 0.6 })),
    );
    expect(small.side).toBe(74); // as small as the child wrote it
    const [left, right, top, bottom] = box(small.ink);
    expect(left + right).toBeCloseTo(0);
    expect(top + bottom).toBeCloseTo(0);
  });

  test.each(digits)('$id stays inside the border, as big as the check allows', async (digit) => {
    const { tiles } = await render(0);
    const { width, borderWidth, borderRadius } = tiles[2].style;
    const [half, corner] = [width / 2 - borderWidth, borderRadius - borderWidth];
    // Also as far away as the wider card of this game allows.
    const card = cardBox({ width: BOARD.width, height: 504 });
    const written = inkAtLimits(digit.strokes, TOLERANCE, card);
    expect(written.length).toBeGreaterThanOrEqual(10);
    for (const lines of written) {
      const outside = (await landed(2, lines)).ink.filter(({ x, y }) => {
        const [across, down] = [x, y].map((at) => Math.max(Math.abs(at) - (half - corner), 0));
        return Math.hypot(across, down) + ROW_INK / 2 > corner;
      });
      expect(outside).toEqual([]);
    }
  });
});
