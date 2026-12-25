// Only for tests: letters at the limits of the free check.
import type { Point, Stroke } from '../types';
import { type Box, CARD, checkFree, HOME, placeStroke } from './free';
import { pathToPoints } from './path';

/**
 * As in the step Sam: the first line big or normal, and as far away as the check allows in eight
 * directions, the others at the place that it found. At the limit the letter sticks out of the card.
 */
export function inkAtLimits(strokes: Stroke[], tolerance: number, card: Box = CARD): Point[][][] {
  const [first, ...others] = strokes;
  const line = pathToPoints(first.path);
  const [xs, ys] = [line.map(({ x }) => x), line.map(({ y }) => y)];
  const middle = {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
  const found: Point[][][] = [];
  for (const size of [1.39, 1]) {
    for (let turn = 0; turn < 8; turn++) {
      const angle = (turn * Math.PI) / 4;
      // The farthest place that is still right.
      for (let far = 160; far >= 0; far -= 4) {
        const pen = line.map(({ x, y }) => ({
          x: middle.x + (x - middle.x) * size + Math.cos(angle) * far,
          y: middle.y + (y - middle.y) * size + Math.sin(angle) * far,
        }));
        // Saves time: a line this far off the card is never right, see free.test.ts.
        const isFarOff = ({ x, y }: Point) =>
          Math.max(card.left - x, x - card.right, card.top - y, y - card.bottom) > 11;
        if (pen.some(isFarOff)) continue;
        const { result, places } = checkFree(pen, strokes, 0, [HOME], tolerance, card);
        if (!result.ok) continue;
        found.push([
          pen,
          ...others.map((stroke) => pathToPoints(placeStroke(stroke, places[0]).path)),
        ]);
        break;
      }
    }
  }
  return found;
}
