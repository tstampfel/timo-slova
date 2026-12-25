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

// A last part shorter than this, after a straight line at least that long, is a hook: the end of J.
const SHORT_END = 40;
const LONG_LINE = 50;
const LEAST_HOOK = 4; // units to the side. Kind rather than strict: a small round hook must pass
const STEM_PARTS = [0.5, 0.8]; // of the way down: where to look for the direction of the stem

// Two long sides with a curve between them are a U. A V has about 25 % of its width left at 75 % of
// its depth, and a little shaky up to 43 %; a narrow or round U has 52 % or more.
const WIDTH_DEPTH = 0.75;
const LEAST_WIDTH = 0.45; // of the width at the top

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
      : (startMistake(fine, path) ?? endMistake(fine, path) ?? widthMistake(fine, path));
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
  return line.map((p) => Math.round(aside(p, a, b)));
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

  // The first part of the drawn line shows where the stem goes, so a slanted line has no hook. Seen
  // from halfway a stem bowed to the left points too far left, so a look from lower down counts too.
  // Only where the line ends counts, not the shape of the hook.
  const [from, to] = [path[bend - 1], path[bend]];
  const [start, end] = [drawn[0], drawn[drawn.length - 1]];
  const along = (p: Point) => (p.x - start.x) * (to.x - from.x) + (p.y - start.y) * (to.y - from.y);
  // A closed line, such as a B in one go, can end where it began: then there is no stem to look at.
  if (along(end) <= 0) return null;
  const side = Math.sign(aside(path[path.length - 1], from, to));
  const hasHook = STEM_PARTS.some((part) => {
    const stem = drawn.find((p) => along(p) >= along(end) * part) ?? end;
    return aside(end, start, stem) * side >= LEAST_HOOK;
  });
  return hasHook ? null : 'coverage';
}

/** Finds a V in place of a U, which the tolerance alone lets through. */
function widthMistake(drawn: Point[], stroke: Point[]): 'shape' | null {
  // Strokes joined in one go have the point between them twice, which would hide the corner.
  const path = stroke.filter((p, i) => i === 0 || distance(p, stroke[i - 1]) > 0);
  const [a, b, c, d] = [path[0], path[1], path[path.length - 2], path[path.length - 1]];
  const opposite = (b.x - a.x) * (d.x - c.x) + (b.y - a.y) * (d.y - c.y) < 0;
  if (!opposite || distance(a, b) < LONG_LINE || distance(c, d) < LONG_LINE) return null;
  if (path.some((_, i) => i > 0 && i < path.length - 1 && turnsAt(path, i))) return null;

  // From the lower one of the two ends, because one side is often shorter.
  const top = Math.max(drawn[0].y, drawn[drawn.length - 1].y);
  const bottom = Math.max(...drawn.map(({ y }) => y));
  const widthAt = (depth: number) => {
    const below = drawn.filter(({ y }) => y >= top + (bottom - top) * depth);
    return below[below.length - 1].x - below[0].x;
  };
  return widthAt(WIDTH_DEPTH) < widthAt(0) * LEAST_WIDTH ? 'shape' : null;
}

/** How far the point is from the straight line through a and b: positive on one side of it. */
function aside(p: Point, a: Point, b: Point): number {
  return ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / distance(a, b);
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
