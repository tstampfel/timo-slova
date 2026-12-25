import { act } from 'react';
import { StyleSheet } from 'react-native';
import { createRoot } from 'test-renderer'; // comes with jest-expo

import { BOARD } from './layout';
import { NumberRow } from './NumberRow';
import { inGap, onCard } from './WhichMissingScreen';

// Only the row and the places: the game is tested in __tests__/number-games.test.tsx.
jest.mock('./GameScreen', () => ({ CARD_BOTTOM: 72 }));
jest.mock('./MovingDigit', () => ({}));
jest.mock('./useRound', () => ({}));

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

test('the digit goes from the writing square to the middle of its place', async () => {
  // 1280 x 800: the card is 792 x 504 below the row, so its square is 342 wide.
  const from = onCard(224, 800);
  expect(from.side).toBeCloseTo(342.2, 1);
  expect(from.left + from.side / 2).toBeCloseTo(836);
  expect(from.top + from.side / 2).toBeCloseTo(476);

  const { board, tiles } = await render(0);
  for (const [i, { style }] of tiles.entries()) {
    expect(style.position).toBe('absolute'); // from the inner edge of the border
    const { left, top, side } = inGap(i);
    expect(left + side / 2).toBe(BOARD.left + board.borderWidth + style.left + style.width / 2);
    expect(top + side / 2).toBe(BOARD.top + board.borderWidth + style.top + style.height / 2);
  }
});
