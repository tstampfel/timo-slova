import type { Point } from '../types';
import { BOX as TIMO_BOX } from '../timo/poses';

// Places on the 1280 x 800 screen, from docs/design/NahraniTimu.dc.html. The box is wider than there,
// so that 13 cogs fit. The tablet's navigation bar covers the bottom 60, so everything that matters
// ends above 732.

export const TIMO = { left: 140, top: 290, width: 310 };
/** Where the cogs fly: the middle of his mouth. */
export const MOUTH = {
  x: TIMO.left + TIMO.width / 2,
  y: TIMO.top + (148 * TIMO.width) / TIMO_BOX.width,
};
export const BUBBLE = { left: 85, top: 112, width: 420 };

export const NUMBER = { left: 640, top: 126, width: 230, height: 230 };
export const BUTTON = { left: 960, top: 180, width: 240, height: 120 }; // "Gotovo"

/** The box with the cogs, from its outer edge. */
export const BOX = { left: 540, top: 512, width: 700, height: 204 };
export const BORDER = 6;
/** As the cogs on Timo's ears. */
export const BRASS = '#E0A22E';
export const COG_SCALE = 0.98; // of about 83
const ROW = (BOX.height - 2 * BORDER) / 2;

/** Rows of 5 as on the pegboard, and rows of 7 when there are more than 10. */
const grid = (count: number) => (count <= 10 ? { inRow: 5, pitch: 114 } : { inRow: 7, pitch: 97 });

/** The middle of each cog in the box, on the screen. */
export function cogPlaces(count: number): Point[] {
  const { inRow, pitch } = grid(count);
  const rows = Math.ceil(count / inRow);
  const middle = { x: BOX.left + BOX.width / 2, y: BOX.top + BOX.height / 2 };
  return Array.from({ length: count }, (_, i) => ({
    x: middle.x + ((i % inRow) - (Math.min(count, inRow) - 1) / 2) * pitch,
    y: middle.y + (Math.floor(i / inRow) - (rows - 1) / 2) * ROW,
  }));
}

/** The cog under a touch, from the inner edge of the box, or -1. The whole place around it counts. */
export function cogAt(touch: Point, count: number): number {
  const x = touch.x + BOX.left + BORDER;
  const y = touch.y + BOX.top + BORDER;
  const { pitch } = grid(count);
  return cogPlaces(count).findIndex(
    (place) => Math.abs(place.x - x) <= pitch / 2 && Math.abs(place.y - y) <= ROW / 2,
  );
}

export const CIRCLE = 46;
const CIRCLE_PITCH = 54;

/** The left top corner of each small circle below the number, in rows of 5. */
export function circlePlaces(count: number): { left: number; top: number }[] {
  const middle = NUMBER.left + NUMBER.width / 2;
  return Array.from({ length: count }, (_, i) => ({
    left: middle + ((i % 5) - (Math.min(count, 5) - 1) / 2) * CIRCLE_PITCH - CIRCLE / 2,
    top: 372 + Math.floor(i / 5) * CIRCLE_PITCH,
  }));
}
