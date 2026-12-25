import { act } from 'react';
import { StyleSheet } from 'react-native';
import { createRoot } from 'test-renderer'; // comes with jest-expo

import { NumberRow } from './NumberRow';
import { inGap, onCard } from './WhichMissingScreen';

// Only the row and the places: the game is tested in __tests__/number-games.test.tsx.
jest.mock('./GameScreen', () => ({
  BOARD: { left: 440, top: 40, width: 792 },
  CARD_BOTTOM: 72,
}));
jest.mock('./MovingDigit', () => ({}));
jest.mock('./useRound', () => ({}));

/** Each place from left to right: its number and its colour. */
async function places(lit: number) {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot();
  await act(async () => root.render(<NumberRow row={[3, 4, 5, 6, 7]} missing={5} lit={lit} />));
  const [board] = root.container.children;
  if (typeof board === 'string') throw new Error('no board');
  const seen = board.children.map((tile) => {
    if (typeof tile === 'string') throw new Error('text outside a place');
    const number = tile.queryAll((node) => node.type === 'Text')[0]?.children[0];
    const { backgroundColor } = StyleSheet.flatten(tile.props.style);
    return `${number ?? '_'} ${backgroundColor === '#FFC533' ? 'yellow' : 'white'}`;
  });
  await act(async () => root.unmount());
  return seen;
}

test('the missing number is an empty place', async () => {
  expect(await places(0)).toEqual(['3 white', '4 white', '_ white', '6 white', '7 white']);
});

test('the numbers light up from the left, the gap too', async () => {
  expect(await places(2)).toEqual(['3 yellow', '4 yellow', '_ white', '6 white', '7 white']);
  expect(await places(3)).toEqual(['3 yellow', '4 yellow', '_ yellow', '6 white', '7 white']);
});

test('the digit goes from the writing square to the middle of its place', () => {
  // 1280 x 800: the card is 792 x 504 below the row, so its square is 342 wide.
  const from = onCard(224, 800);
  expect(from.side).toBeCloseTo(342.2, 1);
  expect(from.left + from.side / 2).toBeCloseTo(836);
  expect(from.top + from.side / 2).toBeCloseTo(476);
  const middles = [1, 2, 3]
    .map(inGap)
    .map(({ left, top, side }) => [left + side / 2, top + side / 2]);
  expect(middles).toEqual([
    [680, 122],
    [836, 122],
    [992, 122],
  ]);
});
