// Rules for the line being drawn. Pure functions, run as worklets on the UI thread.
import type { Point } from '../types';

// How long a lifted line waits to be continued, and how close (in units) the next press must be.
export const JOIN_MS = 250;
const JOIN_DISTANCE = 10;

export type Ink = {
  line: Point[]; // with no pointer down, a non-empty line waits to be joined
  pointer: number | null;
  pen: boolean;
};

export const EMPTY_INK: Ink = { line: [], pointer: null, pen: false };

export type Size = { width: number; height: number };

// The square that holds units 0-100, centred in the card. Its top and bottom are the writing lines.
// Proportions from docs/design/Main.dc.html: a 440 square in an 808x648 card.
export function writingSquare({ width, height }: Size) {
  'worklet';
  const side = 440 * Math.min(width / 808, height / 648);
  return { left: (width - side) / 2, top: (height - side) / 2, side };
}

// The whole card takes ink, so points outside the square go below 0 or above 100.
export function toUnits(point: Point, size: Size): Point {
  'worklet';
  const { left, top, side } = writingSquare(size);
  return { x: ((point.x - left) / side) * 100, y: ((point.y - top) / side) * 100 };
}

export function press(
  ink: Ink,
  id: number,
  pen: boolean,
  point: Point,
): { ink: Ink; finished: Point[] | null } {
  'worklet';
  const end = ink.line.at(-1);
  if (ink.pointer !== null || (end && ink.pen && !pen)) return { ink, finished: null };

  const joins =
    end && ink.pen === pen && Math.hypot(point.x - end.x, point.y - end.y) <= JOIN_DISTANCE;
  if (joins) return { ink: { line: [...ink.line, point], pointer: id, pen }, finished: null };

  return { ink: { line: [point], pointer: id, pen }, finished: end ? ink.line : null };
}

export function drag(ink: Ink, id: number, point: Point): Ink {
  'worklet';
  return ink.pointer === id ? { ...ink, line: [...ink.line, point] } : ink;
}

export function lift(ink: Ink, id: number): Ink {
  'worklet';
  return ink.pointer === id ? { ...ink, pointer: null } : ink;
}

// Android cancels touches when a pen lands, so a palm mark is dropped here.
export function cancel(ink: Ink): Ink {
  'worklet';
  return ink.pointer === null ? ink : EMPTY_INK;
}
