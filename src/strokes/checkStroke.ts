import type { Point, Stroke, StrokeResult } from '../types';
import { lineLength, pathToPoints, resample } from './path';

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// Strokes shorter than this are small marks: ˇ, ´ and the bar of Đ. The next shortest strokes,
// the top of 5 (42) and the bar of A (44), are checked like every other stroke.
const SMALL_MARK = 40;
// How far the shape of a mark may be off, as a part of its length. Half a straight mark is off by
// 0.25. A bent one needs a closer look, because a flat line is off by only 0.16 to 0.17.
const STRAIGHT_MARK = 0.2;
const BENT_MARK = 0.15;
const MARK_SHIFT = 8; // units: how far the whole mark may be from its place

/**
 * Compares one pen line with the one expected stroke.
 * `maxTolerance` is how far the pen may stray, in writing box units (the box is 100 wide).
 * Strokes shorter than twice the tolerance, such as accents, get half their own length instead.
 * Small marks also go through `markMistake`.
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
  if (longEnough && forward[last] <= tolerance) {
    const why = length < SMALL_MARK ? markMistake(drawn, expected) : null;
    return why ? { ok: false, why } : { ok: true };
  }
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

/**
 * On a small mark the normal tolerance is as big as the mark, so a flat line passes for a caron.
 * Here the mark may sit a little off its place, but once moved there its shape must fit closely.
 */
function markMistake(drawn: Point[], expected: Point[]): 'start' | 'coverage' | 'shape' | null {
  const [from, to] = [middle(drawn), middle(expected)];
  if (distance(from, to) > MARK_SHIFT) return 'start';

  const length = lineLength(expected);
  const last = expected.length - 1;
  const straight = distance(expected[0], expected[last]) > length * 0.95;
  const moved = drawn.map(({ x, y }) => ({ x: x + to.x - from.x, y: y + to.y - from.y }));
  if (gaps(moved, expected)[last] <= length * (straight ? STRAIGHT_MARK : BENT_MARK)) return null;
  return lineLength(drawn) < length * 0.6 ? 'coverage' : 'shape';
}

function middle(points: Point[]): Point {
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  return { x: mean(points.map(({ x }) => x)), y: mean(points.map(({ y }) => y)) };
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
