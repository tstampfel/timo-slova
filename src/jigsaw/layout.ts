import { type Cut, cutPicture } from '../engine/jigsaw';
import type { Point } from '../types';

// Sizes from docs/design/Slagalica.dc.html, on its 1280 x 800 screen. The loose pieces are smaller
// than there, because at first none is on the board and there may be nine.

export const SCREEN = { width: 1280, height: 800 };
export const CARD = { left: 396, top: 122, width: 560, height: 518 };
/** Where the box of the picture is on the screen. */
export const BOARD = { left: 420, top: 146, scale: 1.42 };
export const PICTURE_WIDTH = 360 * BOARD.scale;
/** Where the loose pieces lie. */
export const PIECES = { left: 966, top: 20, width: 304, height: 712 };

/** The scale of a loose piece, and of one that is touched but not moved yet. */
export const LOOSE = 0.83;
export const PICKED = 0.95;

export function toScreen({ x, y }: Point): Point {
  'worklet';
  return { x: BOARD.left + x * BOARD.scale, y: BOARD.top + y * BOARD.scale };
}

export function toPicture({ x, y }: Point): Point {
  'worklet';
  return { x: (x - BOARD.left) / BOARD.scale, y: (y - BOARD.top) / BOARD.scale };
}

/** The part of PIECES for one piece. Four pieces lie in one column, more of them in two. */
export function spotAt({ rows, cols }: Cut, spot: number) {
  const across = rows * cols > 4 ? 2 : 1;
  const [width, height] = [
    PIECES.width / across,
    PIECES.height / Math.ceil((rows * cols) / across),
  ];
  return {
    left: PIECES.left + (spot % across) * width,
    top: PIECES.top + Math.floor(spot / across) * height,
    width,
    height,
  };
}

/** Where the middle of every piece lies at first. With its knobs it is in the middle of its spot. */
export function homesOf(cut: Cut, spots: number[]): Point[] {
  return cutPicture(cut).map(({ box, middle }, piece) => {
    const { left, top, width, height } = spotAt(cut, spots[piece]);
    return {
      x: left + width / 2 + (middle.x - (box.left + box.right) / 2) * LOOSE,
      y: top + height / 2 + (middle.y - (box.top + box.bottom) / 2) * LOOSE,
    };
  });
}
