// Which help belongs to each lesson step, and where it goes. Everything is read from the path data.
import { lineLength, pathToPoints } from '../strokes/path';
import type { Point, Step } from '../types';

// Near the start, clear of the start dot and of the corners in content/.
const ARROW_AT = 20; // units along the stroke
const ARROW_AT_MOST = 0.3; // of the stroke's length, for short strokes
const ARROW_FROM = 25; // units: a shorter stroke has no room for an arrow

export type Guides = {
  letter: 'wide' | 'shadow' | null; // how the whole letter shows under the ink
  arrow: boolean; // on the current stroke
  dot: boolean; // at the start of the current stroke
};

/** misses: on the current stroke, in this step. A word has only the step alone, with more help. */
export function guidesFor(step: Step, misses: number, inWord = false): Guides {
  switch (step) {
    case 'watch':
      return { letter: 'wide', arrow: false, dot: false };
    case 'trace':
      return { letter: 'wide', arrow: true, dot: true };
    case 'help':
      return { letter: 'shadow', arrow: false, dot: true };
    case 'alone':
      return { letter: null, arrow: inWord && misses >= 1, dot: misses >= 1 };
  }
}

export function startOf(path: string): Point {
  return pathToPoints(path)[0];
}

/** Where the direction arrow sits, and which way it points, in radians. Null: no arrow. */
export function arrowOn(path: string): (Point & { angle: number }) | null {
  const points = pathToPoints(path);
  const length = lineLength(points);
  if (length < ARROW_FROM) return null;
  let left = Math.min(ARROW_AT, length * ARROW_AT_MOST);
  let i = 1;
  while (i < points.length - 1 && lineLength([points[i - 1], points[i]]) < left) {
    left -= lineLength([points[i - 1], points[i]]);
    i++;
  }
  const [from, to] = [points[i - 1], points[i]];
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  return { x: from.x + Math.cos(angle) * left, y: from.y + Math.sin(angle) * left, angle };
}
