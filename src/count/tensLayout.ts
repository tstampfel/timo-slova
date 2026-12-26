import { restOf } from '../engine/tens';
import type { Point } from '../types';

// The full box of ten and the cogs beside it on the 1280 x 800 screen, from docs/design/Broj13.dc.html.
// The boxes are a little bigger than there, so that a second one and nine single cogs are easy to tap.

const CELL = 72; // the space of one cog, and where a finger finds it
const PADDING = 14;
const IN_ROW = 5;
const SIZE = { width: IN_ROW * CELL + 2 * PADDING, height: 2 * CELL + 2 * PADDING };

export const COG_SCALE = (CELL * 0.92) / 83; // a cog is 83 wide

/** The drawing with both sides. The boxes are inside it. */
export const TENS = { left: 400, top: 140, width: 852, height: SIZE.height };
export const BOXES = {
  ten: { ...SIZE, x: 0, y: 0 },
  rest: { ...SIZE, x: TENS.width - SIZE.width, y: 0 },
};
/** The number below, as on the card of the design. */
export const TENS_CARD = { left: 520, top: 386, width: 460, height: 330 };

type Side = (typeof BOXES)[keyof typeof BOXES];

/** Up to ten cogs in rows of five. A single row is in the middle of the box. */
export function cogsIn({ x, y, width, height }: Side, count: number): Point[] {
  const rows = Math.ceil(count / IN_ROW);
  const inRow = Math.min(count, IN_ROW);
  return Array.from({ length: count }, (_, i) => ({
    x: x + width / 2 + ((i % IN_ROW) - (inRow - 1) / 2) * CELL,
    y: y + height / 2 + (Math.floor(i / IN_ROW) - (rows - 1) / 2) * CELL,
  }));
}

/** The cog beside the full box that a finger touches. The spaces of the cogs have no gaps. */
export function restCogAt(touch: Point, value: number): number | undefined {
  const at = cogsIn(BOXES.rest, restOf(value)).findIndex(
    ({ x, y }) => Math.abs(touch.x - x) <= CELL / 2 && Math.abs(touch.y - y) <= CELL / 2,
  );
  if (at >= 0) return at;
  // The frame of the second box belongs to it.
  return value === 20 && touch.x >= BOXES.rest.x ? 0 : undefined;
}
