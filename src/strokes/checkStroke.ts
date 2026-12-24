import type { Point, Stroke, StrokeResult } from '../types';
import { lineLength, pathToPoints, resample } from './path';

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// Strokes shorter than this are checked more closely: the marks ˇ and ´, the bar of Đ, the top of 5
// and the short bars of A, E and F (40 to 48). The next longer stroke is the bar of H (60).
const SHORT_STROKE = 50;
// How far the shape of a short stroke may be off, as a part of its length. Half a line is off by
// 0.25. A bent one needs a closer look, because a flat line is off by only 0.16 to 0.17.
const STRAIGHT_SHAPE = 0.2;
const BENT_SHAPE = 0.15;
const SHORT_SHIFT = 10; // units: how far a whole short stroke may be from its place

// A first part shorter than this, before a sharp corner, is checked by itself: the start of 1.
const SHORT_START = 40;
const START_SHAPE = 0.5; // of its length: how far its other end may be off

/**
 * Compares one pen line with the one expected stroke.
 * `maxTolerance` is how far the pen may stray, in writing box units (the box is 100 wide).
 * Strokes shorter than twice the tolerance, such as accents, get half their own length instead.
 * Short strokes and short starts are then checked more closely.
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
    const why = length < SHORT_STROKE ? shortMistake(drawn, expected) : startMistake(drawn, path);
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
 * The normal tolerance is about as big as a small mark, so a flat line would pass for a caron.
 * Here the stroke may sit a little off its place, but once moved there its shape must fit closely.
 */
function shortMistake(drawn: Point[], expected: Point[]): 'start' | 'coverage' | 'shape' | null {
  const [from, to] = [middle(drawn), middle(expected)];
  if (distance(from, to) > SHORT_SHIFT) return 'start';

  const length = lineLength(expected);
  const last = expected.length - 1;
  const straight = distance(expected[0], expected[last]) > length * 0.95;
  const moved = drawn.map(({ x, y }) => ({ x: x + to.x - from.x, y: y + to.y - from.y }));
  if (gaps(moved, expected)[last] <= length * (straight ? STRAIGHT_SHAPE : BENT_SHAPE)) return null;
  return lineLength(drawn) < length * 0.6 ? 'coverage' : 'shape';
}

/** Finds a start that is flat or almost missing, which the tolerance alone lets through. */
function startMistake(drawn: Point[], path: Point[]): 'shape' | null {
  const corner = path.findIndex((_, i) => i > 0 && i < path.length - 1 && turnsAt(path, i));
  if (corner < 0 || lineLength(path.slice(0, corner + 1)) >= SHORT_START) return null;

  const [start, end] = [path[0], path[corner]];
  const drawnEnd = drawn.reduce((a, b) => (distance(b, end) < distance(a, end) ? b : a));
  const off = Math.hypot(
    drawnEnd.x - drawn[0].x - (end.x - start.x),
    drawnEnd.y - drawn[0].y - (end.y - start.y),
  );
  return off > distance(start, end) * START_SHAPE ? 'shape' : null;
}

/** True if the line turns by more than 45 degrees at this point. A curve turns far less. */
function turnsAt(path: Point[], i: number): boolean {
  const [a, b, c] = [path[i - 1], path[i], path[i + 1]];
  const dot = (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y);
  return dot < distance(a, b) * distance(b, c) * Math.SQRT1_2;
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
