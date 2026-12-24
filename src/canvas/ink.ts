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

export function toUnits(point: Point, size: { width: number; height: number }): Point {
  'worklet';
  return {
    x: Math.min(100, Math.max(0, (point.x / size.width) * 100)),
    y: Math.min(100, Math.max(0, (point.y / size.height) * 100)),
  };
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
