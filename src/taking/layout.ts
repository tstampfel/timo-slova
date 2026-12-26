import { RESULT_CARD } from '../count/layout';
import type { Point } from '../types';
import { isEating, type Play } from './play';

// Places on the 1280 x 800 screen, from docs/design/Oduzimanje.dc.html. The table is a little higher
// than there and the card bigger, so that the child has room to write two digits. The tablet's
// navigation bar covers the bottom 60, so everything that matters ends above 732.

export const TABLE = { left: 390, top: 108, width: 500, height: 232 };
export const WRITING = { left: 620, top: 356, ...RESULT_CARD };
/** "5 − 2", between Timo and the card. */
export const MINUS = { left: 386, top: 468, width: 230, height: 140 };

/** A piece of cheese as in the scene of MIŠ, with its outline. */
export const CHEESE = { width: 81, height: 61, middle: { x: 66, y: 178 } };
const PADDING = 16;

export type PiecePlace = Point & { scale: number };

/** The pieces on the table in reading order: up to 3 in a row, and from 6 on 5 in a row. */
export function pieces(count: number): PiecePlace[] {
  const perRow = count <= 5 ? 3 : 5;
  const rows = count <= 10 ? 2 : 4;
  const cell = {
    width: (TABLE.width - 2 * PADDING) / perRow,
    height: (TABLE.height - 2 * PADDING) / rows,
  };
  const scale = 0.86 * Math.min(cell.width / CHEESE.width, cell.height / CHEESE.height);
  const top = (TABLE.height - Math.ceil(count / perRow) * cell.height) / 2;
  return Array.from({ length: count }, (_, i) => ({
    x: PADDING + ((i % perRow) + 0.5) * cell.width,
    y: top + (Math.floor(i / perRow) + 0.5) * cell.height,
    scale,
  }));
}

/** The mouse is drawn in the box of its scene, 420 x 240. */
export const MOUSE_SCALE = 0.95;
const NOSE = { x: 174 * MOUSE_SCALE, y: 136 * MOUSE_SCALE };
const OUTSIDE = { x: 1290, y: 140 };
const BESIDE = { x: 860, y: 140 }; // the table

const COMES_MS = 1000;
const LEAVES_MS = 800;
/** From one piece to the next. Many pieces go faster, so that the child does not wait long. */
const stepMs = (eaten: number) => (eaten > 5 ? 400 : 700);

/** Where the upper left corner of the mouse goes now, and how long that takes. */
export function mouseWay(play: Play): Point & { ms: number } {
  const { taking, taken, canWrite } = play;
  if (!canWrite && !isEating(play)) return { ...OUTSIDE, ms: 0 };
  if (taken === taking.eaten) return { ...BESIDE, ms: LEAVES_MS };
  // It takes the last piece first, so the ones that are left keep their numbers.
  const { x, y } = pieces(taking.all)[taking.all - 1 - taken];
  return {
    x: TABLE.left + x - NOSE.x,
    y: TABLE.top + y - NOSE.y,
    ms: taken === 0 ? COMES_MS : stepMs(taking.eaten),
  };
}
