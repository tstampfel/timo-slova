// Rules for the line being drawn. Pure functions, run as worklets on the UI thread.
// The worklets plugin does not hoist functions: define each one above the ones that call it.
import type { Point } from '../types';

// How long a lifted line waits to be continued, and how close (in units) the next press must be.
export const JOIN_MS = 250;
const JOIN_DISTANCE = 10;

// How long touches stay ignored after the pen lifts, so a palm between two strokes leaves no mark.
const PEN_HOLD_MS = 10_000;

// A line that never gets this far (in units) from its start is an accidental tap.
const MIN_REACH = 3;

export type Ink = {
  line: Point[]; // with no pointer down, a non-empty line waits to be joined
  joined: number; // how many points of the line were lifted before the current press joined it
  pointer: number | null;
  pressedAt: number; // when that pointer came down, 0 without one
  pen: boolean;
  penLiftedAt: number | null; // outlives the line
};

export const EMPTY_INK: Ink = {
  line: [],
  joined: 0,
  pointer: null,
  pressedAt: 0,
  pen: false,
  penLiftedAt: null,
};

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

function distance(a: Point, b: Point) {
  'worklet';
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Whether a pointer that drew these points really went somewhere, unlike a tap or a resting hand.
function moved(points: Point[]) {
  'worklet';
  return points.some((point) => distance(point, points[0]) >= MIN_REACH);
}

// Ends the line. finished is null when there is nothing to hand over.
export function finish(ink: Ink): { ink: Ink; finished: Point[] | null } {
  'worklet';
  const { line, penLiftedAt } = ink;
  return { ink: { ...EMPTY_INK, penLiftedAt }, finished: moved(line) ? line : null };
}

export function press(
  ink: Ink,
  id: number,
  pen: boolean,
  point: Point,
  now: number,
): { ink: Ink; finished: Point[] | null } {
  'worklet';
  const { penLiftedAt } = ink;
  const penInUse = penLiftedAt !== null && now - penLiftedAt < PEN_HOLD_MS;
  if (!pen && penInUse) return { ink, finished: null };

  const next = { pointer: id, pressedAt: now, pen, penLiftedAt };
  // The touch was a palm or a stray finger: its line is dropped, not handed over.
  if (pen && !ink.pen) return { ink: { ...next, line: [point], joined: 0 }, finished: null };

  // A touch that has not moved is a resting hand: its mark is dropped and the new touch draws.
  // A part that was lifted before the hand joined it stays, as if the hand had not come down.
  const resting = ink.pointer !== null;
  if (resting && (ink.pen || moved(ink.line.slice(ink.joined)))) return { ink, finished: null };
  const line = resting ? ink.line.slice(0, ink.joined) : ink.line;
  const waiting = !resting || now - ink.pressedAt <= JOIN_MS; // the hand stopped the join timer

  const end = line.at(-1);
  if (end && waiting && ink.pen === pen && distance(point, end) <= JOIN_DISTANCE) {
    return { ink: { ...next, line: [...line, point], joined: line.length }, finished: null };
  }
  return {
    ink: { ...next, line: [point], joined: 0 },
    finished: finish({ ...ink, line }).finished,
  };
}

export function drag(ink: Ink, id: number, point: Point): Ink {
  'worklet';
  return ink.pointer === id ? { ...ink, line: [...ink.line, point] } : ink;
}

export function lift(ink: Ink, id: number, now: number): Ink {
  'worklet';
  if (ink.pointer !== id) return ink;
  return { ...ink, pointer: null, pressedAt: 0, penLiftedAt: ink.pen ? now : ink.penLiftedAt };
}

// Android cancels touches when a pen lands, so a palm mark is dropped here.
// A part that was lifted before stays, and waits to be joined again.
export function cancel(ink: Ink, now: number): Ink {
  'worklet';
  if (ink.pointer === null) return ink;
  return { ...lift(ink, ink.pointer, now), line: ink.line.slice(0, ink.joined), joined: 0 };
}

// A pen held over the card is in use, although it draws nothing.
export function hover(ink: Ink, now: number): Ink {
  'worklet';
  return { ...ink, penLiftedAt: now };
}
