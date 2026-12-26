import { writingSquare } from '../canvas/ink';
import { RESULT_CARD } from '../count/layout';
import type { Square } from '../count/MovingDigit';
import { boxOf, measure } from '../strokes/free';
import { bringHome, wayHome } from '../strokes/home';
import type { Glyph, Point } from '../types';

// Places on the 1280 x 800 screen, from docs/design/VlakDo20.dc.html. The train is higher than there
// and the card bigger, so that the child has room to write two digits. The tablet's navigation bar
// covers the bottom 60, so everything that matters ends above 732.

export const RAIL = 340;
/** The wagons and the engine, without the steam. A tap there sends the train on. */
export const TRAIN = { left: 24, top: 134, width: 1212, height: 212 };
export const WAGON = { top: 194, width: 132, height: 110 };
export const wagonLeft = (wagon: number) => 40 + 154 * wagon; // counted from 0
export const ENGINE = { left: 974, top: 134 };
/** The white plate with the number, in a wagon. */
export const PLATE = { left: 20, top: 16, width: 92, height: 74 };

export const BUBBLE = { left: 40, top: 106, width: 620, height: 72 };
export const WRITING = { left: 400, top: 356, ...RESULT_CARD };
export const SPEAKER = { left: 1064, top: 490, side: 96 };

const NUMBER = { width: 72, height: 56 }; // on the plate; its lines are 9 wide

export function plateCentre(wagon: number): Point {
  return {
    x: wagonLeft(wagon) + PLATE.left + PLATE.width / 2,
    y: WAGON.top + PLATE.top + PLATE.height / 2,
  };
}

/** The writing square of the card. */
export function onCard(): Square {
  const { left, top, side } = writingSquare(WRITING);
  return { left: WRITING.left + left, top: WRITING.top + top, side };
}

/**
 * Brings the written number to the plate of a wagon, as big as it fits there, wherever and however
 * big it was written on the card. The last digit, `lines`, may be anywhere; the one before it, if
 * there is one, already stands where it belongs beside the model of the last one.
 */
export function onPlate(wagon: number, { strokes }: Glyph, before: Point[][], lines: Point[][]) {
  const box = boxOf([...before, ...bringHome(lines, strokes)].flat());
  const { middle } = measure(box);
  const size = Math.min(
    NUMBER.width / (box.right - box.left),
    NUMBER.height / (box.bottom - box.top),
  );
  const centre = plateCentre(wagon);
  const zero = { x: centre.x - middle.x * size, y: centre.y - middle.y * size };
  const { from, to, scale } = wayHome(lines, strokes);
  return {
    before: { left: zero.x, top: zero.y, side: 100 * size },
    last: {
      left: zero.x + (to.x - from.x * scale) * size,
      top: zero.y + (to.y - from.y * scale) * size,
      side: 100 * size * scale,
    },
  };
}
