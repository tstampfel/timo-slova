import { pathToPoints } from '../strokes/path';
import type { Glyph } from '../types';

const GAP = 24; // between two digits, in units of the writing box

/** How far to move each digit to the right, so that together they are centred around x = 0. */
export function sideBySide(glyphs: Glyph[]): number[] {
  const edges = glyphs.map(({ strokes }) => {
    const xs = strokes.flatMap(({ path }) => pathToPoints(path).map(({ x }) => x));
    return { left: Math.min(...xs), right: Math.max(...xs) };
  });
  const width = edges.reduce(
    (sum, { left, right }) => sum + right - left,
    GAP * (edges.length - 1),
  );
  let next = -width / 2;
  return edges.map(({ left, right }) => {
    const shift = next - left;
    next += right - left + GAP;
    return shift;
  });
}
