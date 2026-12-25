import type { Point, Stroke, StrokeResult } from '../types';
import { lineLength, pathToPoints, resample, SAMPLES } from './path';

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// Strokes shorter than this are checked more closely: the marks ˇ and ´, the bar of Đ, the top of 5
// and the short bars of A, E and F (40 to 48). The next longer stroke is the bar of H (60).
const SHORT_STROKE = 50;
const LEAST_REACH = 0.6; // of the distance from start to end: less is only a part of the stroke
// How far the shape may be off, as a part of the length. The accent of Ć is so small that a finger
// needs a bigger part.
const SHORT_SHAPE = 0.2;
const TINY_STROKE = 25;
const TINY_SHAPE = 0.28;
const LEAST_BEND = 0.4; // of the depth of the ˇ: a flatter line is not a ˇ
const EXTRA_BEND = 0.3; // of the length: how much deeper than expected a line may bend
const BIG_SWING = 0.45; // of the depth of the drawn line: a smaller swing is only shaking

// A first part shorter than this, before a sharp corner, is checked by itself: the start of 1.
const SHORT_START = 40;
const START_SHAPE = 0.5; // of its length: how far the corner may be off

// A last part shorter than this, after a straight line at least that long, is checked by itself:
// the hook of J.
const SHORT_END = 40;
const LONG_LINE = 50;
const END_AREA = 40; // how much of the end is looked at
const LEAST_HOOK = 0.5; // of the depth of the hook: a flatter end is not a hook

/**
 * Compares one pen line with the one expected stroke.
 * `tolerance` is how far the pen may stray, in writing box units (the box is 100 wide).
 * It is the same for every stroke, so a letter that sits a little to the side stays right as a
 * whole. The shape of short strokes, short starts and short ends is then checked more closely.
 */
export function checkStroke(pen: Point[], stroke: Stroke, tolerance: number): StrokeResult {
  const path = pathToPoints(stroke.path);
  const length = lineLength(path);
  if (pen.length === 0) return { ok: false, why: 'coverage' };

  const short = length < SHORT_STROKE;
  const drawn = short ? resampleFinely(pen) : resample(pen);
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
    const fine = resampleFinely(pen);
    const why = short
      ? shortMistake(drawn, expected)
      : (startMistake(fine, path) ?? endMistake(fine, path));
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
 * A finger that rests somewhere wobbles, which adds a lot of length in one place. With a fixed
 * number of points too few would be left for the stroke itself, so a longer line gets more.
 */
function resampleFinely(pen: Point[]): Point[] {
  return resample(pen, Math.max(SAMPLES, Math.ceil(lineLength(pen) / 2)));
}

/**
 * The normal tolerance is about as big as a small mark, so a flat line would pass for a ˇ.
 * Here the stroke is first moved to its place, and then its shape must fit closely.
 * Nothing here may depend on how long the drawn line is, because of resting fingers.
 */
function shortMistake(drawn: Point[], expected: Point[]): 'coverage' | 'shape' | null {
  if (reach(drawn) < reach(expected) * LEAST_REACH) return 'coverage';

  const [from, to] = [middle(drawn), middle(expected)];
  const moved = drawn.map(({ x, y }) => ({ x: x + to.x - from.x, y: y + to.y - from.y }));
  const length = lineLength(expected);
  const limit = length * (length < TINY_STROKE ? TINY_SHAPE : SHORT_SHAPE);
  if (gaps(moved, expected)[expected.length - 1] > limit) return 'shape';

  // The box can hide half of a bend, so the bends are compared by themselves. Without this an
  // almost flat line passes for a ˇ.
  const [sides, expectedSides] = [sidesOf(drawn), sidesOf(expected)];
  const wrong = [1, -1].some((side) => {
    const [depth, right] = [sides, expectedSides].map((all) =>
      Math.max(...all.map((n) => n * side)),
    );
    return depth < right * LEAST_BEND || depth > right + length * EXTRA_BEND;
  });
  if (wrong) return 'shape';

  // A ˇ goes down and up once. A zigzag does it more often.
  const bent = expectedSides.some((n) => n !== 0);
  return bent && swings(sides) !== swings(expectedSides) ? 'shape' : null;
}

/** How far apart the two ends are. */
function reach(line: Point[]): number {
  return distance(line[0], line[line.length - 1]);
}

/** The middle of the box around the line. */
function middle(line: Point[]): Point {
  const [xs, ys] = [line.map(({ x }) => x), line.map(({ y }) => y)];
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
}

/**
 * How far each point is from the straight line between the two ends, positive on one side and
 * negative on the other. In whole units, so a rounding error is not a bend.
 */
function sidesOf(line: Point[]): number[] {
  const [a, b] = [line[0], line[line.length - 1]];
  return line.map((p) =>
    Math.round(((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / distance(a, b)),
  );
}

/** The big swings in order, '+-' for a ˇ. */
function swings(sides: number[]): string {
  const big = (Math.max(...sides) - Math.min(...sides)) * BIG_SWING;
  let [low, high, found] = [sides[0], sides[0], ''];
  for (const n of sides) {
    [low, high] = [Math.min(low, n), Math.max(high, n)];
    if (!found.endsWith('+') && n - low > big) [found, high] = [found + '+', n];
    if (!found.endsWith('-') && high - n > big) [found, low] = [found + '-', n];
  }
  return found;
}

/** Finds a start that is flat or almost missing, which the tolerance alone lets through. */
function startMistake(drawn: Point[], path: Point[]): 'shape' | null {
  const corner = path.findIndex((_, i) => i > 0 && i < path.length - 1 && turnsAt(path, i));
  if (corner < 0 || lineLength(path.slice(0, corner + 1)) >= SHORT_START) return null;

  // Where the corner belongs, seen from where the pen really began.
  const [start, end] = [path[0], path[corner]];
  const target = { x: drawn[0].x + end.x - start.x, y: drawn[0].y + end.y - start.y };
  const off = Math.min(...drawn.map((point) => distance(point, target)));
  return off > distance(start, end) * START_SHAPE ? 'shape' : null;
}

/** Finds a missing hook at the end, which the tolerance alone lets through. */
function endMistake(drawn: Point[], path: Point[]): 'coverage' | null {
  let bend = path.length - 1;
  while (bend > 0 && distance(path[bend - 1], path[bend]) < LONG_LINE) bend--;
  if (bend === 0 || bend === path.length - 1) return null;
  if (lineLength(path.slice(bend)) >= SHORT_END) return null;

  // Only the last part is compared, so a slanted or bowed line does not look like a hook. It is
  // measured along the long line, not around the end: a wide hook alone would fill that area.
  const [from, to] = [path[bend - 1], path[bend]];
  const [sides, right] = [drawn, resampleFinely(path)].map((line) =>
    sidesOf(endOf(line, from, to)),
  );
  const side = Math.max(...right) > -Math.min(...right) ? 1 : -1;
  const [depth, rightDepth] = [sides, right].map((all) => Math.max(...all.map((n) => n * side)));
  return depth < rightDepth * LEAST_HOOK ? 'coverage' : null;
}

/** The last part of the line: from where it is END_AREA before its end, in the direction given. */
function endOf(line: Point[], from: Point, to: Point): Point[] {
  const along = (p: Point) => (p.x * (to.x - from.x) + p.y * (to.y - from.y)) / distance(from, to);
  const start = along(line[line.length - 1]) - END_AREA;
  let i = line.length - 1;
  while (i > 0 && along(line[i]) >= start) i--;
  return line.slice(i);
}

/** True if the line turns by more than 45 degrees at this point. A curve turns far less. */
function turnsAt(path: Point[], i: number): boolean {
  const [a, b, c] = [path[i - 1], path[i], path[i + 1]];
  const dot = (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y);
  return dot < distance(a, b) * distance(b, c) * Math.SQRT1_2;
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
