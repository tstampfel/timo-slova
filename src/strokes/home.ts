// Where ink is shown again, it is brought to the normal place and size of its letter.
import type { Point, Stroke } from '../types';
import { boxOf, measure } from './free';
import { pathToPoints } from './path';

/**
 * How the whole ink of a letter comes to its normal place: its middle moves to the middle of the
 * letter, and it gets `scale` times as big around it. The scale is that of the longer sides, because
 * the box of a straight letter, such as I, has almost no width.
 */
export function wayHome(ink: Point[][], strokes: Stroke[]) {
  const drawn = measure(boxOf(ink.flat()));
  const model = measure(boxOf(strokes.flatMap(({ path }) => pathToPoints(path))));
  return { from: drawn.middle, to: model.middle, scale: model.side / drawn.side };
}

/** The ink at the normal place. All lines move together, and nothing is straightened or turned. */
export function bringHome(ink: Point[][], strokes: Stroke[]): Point[][] {
  const { from, to, scale } = wayHome(ink, strokes);
  return ink.map((line) =>
    line.map(({ x, y }) => ({ x: to.x + (x - from.x) * scale, y: to.y + (y - from.y) * scale })),
  );
}
