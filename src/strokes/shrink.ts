import type { Point } from '../types';

const STEP = 0.01;

/**
 * How much smaller the ink must be, around this middle, so that every point of it fits: 1 when it
 * fits already. The middle itself has to fit.
 */
export function scaleToFit(
  ink: Point[],
  middle: Point,
  fits: (x: number, y: number) => boolean, // from the middle
): number {
  let scale = 1;
  while (
    scale > STEP &&
    !ink.every(({ x, y }) => fits((x - middle.x) * scale, (y - middle.y) * scale))
  ) {
    scale -= STEP;
  }
  return scale;
}
