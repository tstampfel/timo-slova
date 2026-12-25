// Writing alone: where the child begins a letter and how big it is are free. The first stroke sets
// the place of the letter, and the other strokes belong to that place.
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

/** Checks a line that the child wrote without the dot. The place changes only with a good first stroke. */
export function checkFree(
  pen: Point[],
  strokes: Stroke[],
  index: number,
  place: Place,
  tolerance: number,
): { result: StrokeResult; place: Place } {
  const stroke = strokes[index];
  if (index > 0) return { result: checkStroke(toModel(pen, place), stroke, tolerance), place };

  const miss = (why: 'start' | 'shape' | 'coverage') => ({
    result: { ok: false, why } as const,
    place,
  });
  if (pen.length === 0) return miss('coverage');
  const model = pathToPoints(stroke.path);
  const [drawn, expected] = [boxOf(pen), boxOf(model)];
  // The longer side, because the box of a straight line has almost no width or no height.
  const scale = drawn.side / expected.side;
  if (scale < LEAST_SIZE) return miss('coverage');
  if (scale > MOST_SIZE) return miss('shape');
  if (distance(drawn.middle, expected.middle) > FARTHEST) return miss('start');

  const found = {
    x: drawn.middle.x - expected.middle.x * scale,
    y: drawn.middle.y - expected.middle.y * scale,
    scale,
  };
  const line = toModel(pen, found);
  const results = turnedTo(line[0], stroke, model, tolerance).map((one) =>
    checkStroke(line, one, tolerance),
  );
  const result = results.find(({ ok }) => ok) ?? results[0];
  // Moved by the middle, an L with almost no foot is near enough everywhere. A model that is almost
  // a straight line has too little width to compare.
  const width = drawn.shorter / scale;
  const missing = expected.shorter - width;
  if (result.ok && width < expected.shorter * LEAST_WIDTH && missing > tolerance) {
    return miss('shape');
  }
  return { result, place: result.ok ? found : place };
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

function boxOf(line: Point[]): { middle: Point; side: number; shorter: number } {
  const [xs, ys] = [line.map(({ x }) => x), line.map(({ y }) => y)];
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  return {
    middle: { x: (left + right) / 2, y: (top + bottom) / 2 },
    side: Math.max(right - left, bottom - top),
    shorter: Math.min(right - left, bottom - top),
  };
}
