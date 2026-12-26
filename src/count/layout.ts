import { boxOf, placeStroke } from '../strokes/free';
import { bringHome } from '../strokes/home';
import { pathToPoints } from '../strokes/path';
import type { Glyph, Point } from '../types';

const GAP = 24; // between two digits, in units of the writing box
const CARD_LEFT = -38; // the farthest that ink may go to the left on the card, with its width

/** How far to move each digit to the right, so that together they are centred around x = 0. */
export function sideBySide(glyphs: Glyph[]): number[] {
  const edges = glyphs.map(({ strokes }) => {
    const xs = strokes.flatMap(({ path }) => pathToPoints(path).map(({ x }) => x));
    return { left: Math.min(...xs), right: Math.max(...xs) };
  });
  const width = edges.reduce(
    (sum, { left, right }) => sum + right - left,
    GAP * (edges.length - 1),
  );
  let next = -width / 2;
  return edges.map(({ left, right }) => {
    const shift = next - left;
    next += right - left + GAP;
    return shift;
  });
}

/**
 * The second digit of a number, further to the right if the first one does not fit beside it in its
 * full size. That is only the 0 of 20: beside it the 2 would be less than half as big.
 */
export function besideFirst(first: Glyph, second: Glyph): Glyph {
  const box = ({ strokes }: Glyph) => boxOf(strokes.flatMap(({ path }) => pathToPoints(path)));
  const { left, right } = box(first);
  const by = right - left - (box(second).left - GAP - CARD_LEFT);
  if (by <= 0) return second;
  const place = { x: by, y: 0, scale: 1 };
  return { ...second, strokes: second.strokes.map((stroke) => placeStroke(stroke, place)) };
}

/**
 * Brings a finished digit to its normal height and size, but to the left, to stand beside the next one.
 * A slanted 1 can still be too wide for the card there: then it is made smaller as a whole. `cardLeft`
 * is for a card with another width.
 */
export function leftOf(
  next: Glyph,
  { strokes }: Glyph,
  ink: Point[][],
  cardLeft = CARD_LEFT,
): Point[][] {
  const edge = Math.min(
    ...next.strokes.flatMap(({ path }) => pathToPoints(path).map(({ x }) => x)),
  );
  const home = bringHome(ink, strokes);
  const { left, right, top, bottom } = boxOf(home.flat());
  const middle = (top + bottom) / 2;
  const scale = Math.min(1, (edge - GAP - cardLeft) / (right - left));
  return home.map((line) =>
    line.map(({ x, y }) => ({
      x: edge - GAP + (x - right) * scale,
      y: middle + (y - middle) * scale,
    })),
  );
}

/** The card for a result of up to two digits: see result.ts. */
export const RESULT_CARD = { width: 620, height: 364 };

/** Where the board of a game is on the 1280 x 800 screen. The card has the same sides. */
export const BOARD = { left: 440, top: 40, width: 792 };

/**
 * "Dalje" in the corner of the card, and the round arrow above it. Beside the card there is no room
 * for the arrow, and to the left of "Dalje" it would lie on a writing line.
 */
export const END_BUTTONS = { right: 76, bottom: 100, gap: 16 };

const PEGS_PER_ROW = 5;

type Size = { width: number; height: number };

function cellSize(count: number, board: Size): Size {
  return {
    width: board.width / PEGS_PER_ROW,
    height: board.height / (count / PEGS_PER_ROW),
  };
}

export function pegCentres(count: number, board: Size): Point[] {
  const cell = cellSize(count, board);
  return Array.from({ length: count }, (_, peg) => ({
    x: ((peg % PEGS_PER_ROW) + 0.5) * cell.width,
    y: (Math.floor(peg / PEGS_PER_ROW) + 0.5) * cell.height,
  }));
}

/** The board of a row of five numbers. */
export const ROW = { height: 164, border: 6 };

/** The middle of each place in the row, from the inner edge of the border. */
export const rowCentres = pegCentres(PEGS_PER_ROW, {
  width: BOARD.width - 2 * ROW.border,
  height: ROW.height - 2 * ROW.border,
});

/** The whole area around a peg counts, so every touch on the board finds one. */
export function pegAt(touch: Point, count: number, board: Size): number {
  const cell = cellSize(count, board);
  const within = (position: number, last: number) => Math.min(Math.max(position, 0), last);
  const column = within(Math.floor(touch.x / cell.width), PEGS_PER_ROW - 1);
  const row = within(Math.floor(touch.y / cell.height), count / PEGS_PER_ROW - 1);
  return row * PEGS_PER_ROW + column;
}
