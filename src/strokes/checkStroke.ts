import type { Point, Stroke, StrokeResult } from '../types';
import { lineLength, pathToPoints, resample } from './path';

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Compares one pen line with the one expected stroke.
 * `maxTolerance` is how far the pen may stray, in writing box units (the box is 100 wide).
 * Strokes shorter than twice the tolerance, such as accents, get half their own length instead.
 * That is enough for straight accents, but not for short bent strokes such as a caron: see #28.
 */
export function checkStroke(pen: Point[], stroke: Stroke, maxTolerance: number): StrokeResult {
  const path = pathToPoints(stroke.path);
  const length = lineLength(path);
  const tolerance = Math.min(maxTolerance, length / 2);
  if (pen.length === 0) return { ok: false, why: 'coverage' };

  const drawn = resample(pen);
  const expected = resample(path);
  const forward = gaps(drawn, expected);
  const backward = gaps(drawn, [...expected].reverse());
  const last = expected.length - 1;
  // Without this a tap in the middle of a short stroke would pass.
  const longEnough = lineLength(pen) >= length / 2;

  // Drawn completely, but from end to start.
  if (longEnough && backward[last] <= tolerance && backward[last] < forward[last]) {
    return { ok: false, why: 'direction' };
  }
  if (distance(drawn[0], expected[0]) > tolerance) return { ok: false, why: 'start' };
  if (longEnough && forward[last] <= tolerance) return { ok: true };
  // The pen followed the stroke correctly, but stopped before its end.
  if (forward.some((gap) => gap <= tolerance)) return { ok: false, why: 'coverage' };
  return { ok: false, why: leavesBackwards(drawn, expected, tolerance) ? 'direction' : 'shape' };
}

/**
 * result[k] is the largest gap between the whole pen line and the expected stroke up to point k,
 * when both are followed from the start and never backwards (the discrete Fréchet distance).
 * Following them in order is what tells the two ways round an O apart.
 */
function gaps(drawn: Point[], expected: Point[]): number[] {
  let previous: number[] = [];
  drawn.forEach((point, i) => {
    const row: number[] = [];
    expected.forEach((target, k) => {
      const before =
        i === 0 && k === 0
          ? 0
          : Math.min(previous[k] ?? Infinity, previous[k - 1] ?? Infinity, row[k - 1] ?? Infinity);
      row.push(Math.max(before, distance(point, target)));
    });
    previous = row;
  });
  return previous;
}

/** True if the pen leaves the start area heading away from where the stroke goes. */
function leavesBackwards(drawn: Point[], expected: Point[], tolerance: number): boolean {
  const heading = (line: Point[]) => {
    const exit = line.find((p) => distance(p, line[0]) > tolerance) ?? line[line.length - 1];
    return { x: exit.x - line[0].x, y: exit.y - line[0].y };
  };
  const [a, b] = [heading(drawn), heading(expected)];
  return a.x * b.x + a.y * b.y < 0;
}
