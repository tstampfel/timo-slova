import { RESULT_CARD } from '../count/layout';
import type { Point } from '../types';

// Places on the 1280 x 800 screen, from docs/design/Zbrajanje.dc.html. The machine is bigger than
// there, so that the child has room to write two digits. The tablet's navigation bar covers the
// bottom 60, so everything that matters ends above 732.

/** The body of the machine. */
export const BODY = { left: 400, top: 316, width: 680, height: 402 };
/** The white card on it. */
export const WRITING = { left: 430, top: 336, ...RESULT_CARD };

/** The box of a funnel with its cogs above it. */
export const FUNNEL = { width: 320, height: 280, top: 40, left: { first: 400, second: 760 } };
export const RIM = 130; // the upper edge of the funnel in its box

/** The row of cogs after a miss, over the empty funnels. */
export const COG_ROW = { left: 400, top: 70, width: 680, height: 100 };

/** Where the machine gives out the cogs. */
export const PILE = { left: 1080, top: 500, width: 196, height: 220 };
export const SPOUT = { x: -30, y: 60 }; // from the box of the pile: still inside the machine, not seen

export type CogPlace = Point & { scale: number };

/** Cogs in rows of up to `perRow`, each row in the middle, from the bottom up. */
function rows(count: number, perRow: number, cell: number, bottom: Point): CogPlace[] {
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, count - row * perRow);
    return {
      x: bottom.x + ((i % perRow) - (inRow - 1) / 2) * cell,
      y: bottom.y - (row + 0.5) * cell,
      scale: (cell * 0.92) / COG_WIDTH,
    };
  });
}
const COG_WIDTH = 83;

/** The cogs above a funnel: up to 19. */
export function heap(count: number): CogPlace[] {
  const bottom = { x: FUNNEL.width / 2, y: RIM };
  if (count <= 4) return rows(count, 4, 68, bottom);
  return count <= 10 ? rows(count, 5, 54, bottom) : rows(count, 9, 34, bottom);
}

/** All cogs of the sum in reading order: one row, or two from 11 on. */
export function cogRow(count: number): CogPlace[] {
  const { width, height } = COG_ROW;
  const inRow = 10;
  const cell = count <= inRow ? width / inRow : height / 2;
  return Array.from({ length: count }, (_, i) => ({
    x: width / 2 + ((i % inRow) - (Math.min(count, inRow) - 1) / 2) * cell,
    y: count <= inRow ? height / 2 : (Math.floor(i / inRow) + 0.5) * cell,
    scale: (cell * 0.92) / COG_WIDTH,
  }));
}

/** The cogs that the machine gives out: up to 20, on the floor beside it. */
export function pile(count: number): CogPlace[] {
  const bottom = { x: PILE.width / 2 + 4, y: PILE.height - 12 };
  return count <= 12 ? rows(count, 4, 46, bottom) : rows(count, 5, 37, bottom);
}
