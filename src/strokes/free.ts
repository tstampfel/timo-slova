// Writing alone: where the child begins a letter and how big it is are free. The first stroke sets
// the places where the letter may be, and each of the other strokes belongs to one of them.
import type { Point, Stroke, StrokeResult } from '../types';
import { checkStroke } from './checkStroke';
import { pathToPoints } from './path';

/** Where the child writes the letter: a point of the model times `scale`, then moved by x and y. */
export type Place = { x: number; y: number; scale: number };
export const HOME: Place = { x: 0, y: 0, scale: 1 };

const LEAST_SIZE = 0.6; // of the model
const MOST_SIZE = 1.4;
const FARTHEST = 40; // units, from middle to middle
const LEAST_WIDTH = 0.5; // of the shorter side of the model, at the size of the model

// The part of the card that a stroke and its dot may use, in units. The marks of Č and the hook of J
// just fit at the normal place.
const ROOM: Box = { left: -35, right: 135, top: -17, bottom: 117 };

/**
 * Checks a line that the child wrote without the dot. A good first stroke finds the places where the
 * letter may be. Each later stroke is good at any of them, and the one that it fits comes first.
 */
export function checkFree(
  pen: Point[],
  strokes: Stroke[],
  index: number,
  places: Place[],
  tolerance: number,
): { result: StrokeResult; places: Place[] } {
  if (index > 0) {
    const at = (place: Place) => checkStroke(toModel(pen, place), strokes[index], tolerance);
    const fits = places.find((place) => at(place).ok);
    if (!fits) return { result: at(places[0]), places };
    return { result: { ok: true }, places: [fits, ...places.filter((place) => place !== fits)] };
  }
  const free = findPlaces(pen, strokes, tolerance);
  // What is right at the normal place is never refused.
  const found = checkStroke(pen, strokes[0], tolerance).ok ? [...free.places, HOME] : free.places;
  return found.length > 0
    ? { result: { ok: true }, places: found }
    : { result: free.result, places };
}

/** Moves and scales the first stroke back to the model, box to box. */
function findPlaces(
  pen: Point[],
  [stroke, ...others]: Stroke[],
  tolerance: number,
): { result: StrokeResult; places: Place[] } {
  const miss = (why: 'start' | 'shape' | 'coverage') => ({
    result: { ok: false, why } as const,
    places: [],
  });
  if (pen.length === 0) return miss('coverage');
  const model = pathToPoints(stroke.path);
  const [drawn, expected] = [measure(boxOf(pen)), measure(boxOf(model))];
  // The longer side, because the box of a straight line has almost no width or no height.
  const scale = drawn.side / expected.side;
  if (scale < LEAST_SIZE) return miss('coverage');
  if (scale > MOST_SIZE) return miss('shape');
  if (distance(drawn.middle, expected.middle) > FARTHEST) return miss('start');

  const rest = others.length > 0 ? boxOf(others.flatMap(({ path }) => pathToPoints(path))) : null;
  const check = (size: number) => {
    const place = onCard(drawn.middle, expected.middle, size, rest);
    const line = toModel(pen, place);
    const results = turnedTo(line[0], stroke, model, tolerance).map((one) =>
      checkStroke(line, one, tolerance),
    );
    return { place, result: results.find(({ ok }) => ok) ?? results[0] };
  };
  const found = check(scale);
  if (!found.result.ok) return { result: found.result, places: [] };
  // Moved by the middle, an L with almost no foot is near enough everywhere. A model that is almost
  // a straight line has too little width to compare.
  const width = drawn.shorter / scale;
  const missing = expected.shorter - width;
  if (width < expected.shorter * LEAST_WIDTH && missing > tolerance) return miss('shape');

  // The first stroke alone may be too short or too long, in a letter of the normal size.
  const normal = check(1);
  return {
    result: found.result,
    places: normal.result.ok ? [found.place, normal.place] : [found.place],
  };
}

/**
 * The place that puts one middle on the other. If the rest of the glyph would leave the card, it is
 * made smaller and moved back.
 */
function onCard(drawn: Point, expected: Point, size: number, rest: Box | null): Place {
  const at = (scale: number) => ({
    x: drawn.x - expected.x * scale,
    y: drawn.y - expected.y * scale,
    scale,
  });
  if (!rest) return at(size);
  const place = at(
    Math.min(
      size,
      (ROOM.right - ROOM.left) / (rest.right - rest.left),
      (ROOM.bottom - ROOM.top) / (rest.bottom - rest.top),
    ),
  );
  const { x, y, scale } = place;
  return {
    x: Math.min(Math.max(x, ROOM.left - rest.left * scale), ROOM.right - rest.right * scale),
    y: Math.min(Math.max(y, ROOM.top - rest.top * scale), ROOM.bottom - rest.bottom * scale),
    scale,
  };
}

/** The stroke at the place where the child writes the letter. */
export function placeStroke(stroke: Stroke, place: Place): Stroke {
  if (place === HOME) return stroke;
  const { x, y, scale } = place;
  return strokeOf(
    pathToPoints(stroke.path).map((p) => ({ x: x + p.x * scale, y: y + p.y * scale })),
  );
}

function toModel(pen: Point[], { x, y, scale }: Place): Point[] {
  return pen.map((p) => ({ x: (p.x - x) / scale, y: (p.y - y) / scale }));
}

/**
 * A closed stroke, such as O, may begin anywhere: it is turned to begin at its point nearest to the
 * pen. Where an 8 crosses itself two parts are near, and the child may go on along either.
 */
function turnedTo(start: Point, stroke: Stroke, model: Point[], tolerance: number): Stroke[] {
  if (distance(model[0], model[model.length - 1]) > 1) return [stroke];
  const loop = model.slice(1);
  const away = loop.map((point) => distance(point, start));
  const nearest = Math.min(...away);
  const begins = loop.flatMap((_, i) => {
    const isNearest = away[i] <= away.at(i - 1)! && away[i] < away[(i + 1) % loop.length];
    return isNearest && (away[i] === nearest || away[i] <= tolerance) ? [i] : [];
  });
  return begins
    .sort((a, b) => away[a] - away[b])
    .map((i) => strokeOf([...loop.slice(i), ...loop.slice(0, i), loop[i]]));
}

const strokeOf = (points: Point[]): Stroke => ({
  path: `M${points.map(({ x, y }) => `${x} ${y}`).join(' L')}`,
});

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

type Box = { left: number; right: number; top: number; bottom: number };

function boxOf(line: Point[]): Box {
  const [xs, ys] = [line.map(({ x }) => x), line.map(({ y }) => y)];
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
}

function measure({ left, right, top, bottom }: Box) {
  const [width, height] = [right - left, bottom - top];
  return {
    middle: { x: (left + right) / 2, y: (top + bottom) / 2 },
    side: Math.max(width, height),
    shorter: Math.min(width, height),
  };
}
