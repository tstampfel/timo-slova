// Writing alone: where the child begins a letter and how big it is are free. The first stroke sets
// the places where the letter may be, and each of the other strokes belongs to one of them. The
// direction of a line is free, and strokes whose ends touch may be written in one go.
import type { Point, Stroke, StrokeResult } from '../types';
import { checkStroke } from './checkStroke';
import { lineLength, pathToPoints, resample } from './path';

/** Where the child writes the letter: a point of the model times `scale`, then moved by x and y. */
export type Place = { x: number; y: number; scale: number };
export const HOME: Place = { x: 0, y: 0, scale: 1 };

const LEAST_SIZE = 0.6; // of the model
const MOST_SIZE = 1.4;
const LEAST_WIDTH = 0.5; // of the shorter side of the model, at the size of the model
const TAP = 5; // units: a smaller line is only a touch
const TOUCHING = 10; // units: the biggest gap between two strokes that can be written in one go
const CORNER_ARM = 20; // units before and after a corner, to see how sharply the pen turns there
const LEAST_TURN = 0.75; // of the turn of the model. Less is a curve: an O is not a D, an S not a 5

// How far the whole letter may reach: the smallest card, 808 x 648 with a square of 440, and 10
// units more on each side.
const REACH: Box = { left: -51.8, right: 151.8, top: -33.6, bottom: 133.6 };
// The part of the card that a stroke and its dot may use when Timo helps, in units. The marks of Č
// and the hook of J just fit at the normal place.
const ROOM: Box = { left: -35, right: 135, top: -17, bottom: 117 };

export type FreeCheck = {
  result: StrokeResult;
  places: Place[];
  covered: number; // how many strokes the line has written, 0 if it is not right
  // Set when the line is not right, but no miss either: a touch, or a good line at a place where
  // the whole letter would not be on the card.
  ignored?: 'tap' | 'offCard';
};

/**
 * Checks a line that the child wrote without the dot, in either direction. It may also cover the
 * next strokes, if their ends touch. A good first line finds the places where the letter may be.
 * Each later line is good at any of them, and the one that it fits comes first.
 */
export function checkFree(
  pen: Point[],
  strokes: Stroke[],
  index: number,
  places: Place[],
  tolerance: number,
): FreeCheck {
  const wrong = { result: { ok: false, why: 'coverage' } as StrokeResult, places, covered: 0 };
  if (pen.length === 0 || measure(boxOf(pen)).side < TAP) return { ...wrong, ignored: 'tap' };

  let first: StrokeResult | null = null; // what is wrong with the expected stroke alone
  for (const expected of linesFrom(strokes, index)) {
    for (const line of [pen, [...pen].reverse()]) {
      const checked =
        index === 0
          ? findPlaces(line, expected, strokes, tolerance)
          : checkAt(line, expected, strokes, places, tolerance);
      if (checked.result.ok) {
        if (checked.places.length === 0) return { ...wrong, ignored: 'offCard' };
        return { ...checked, covered: expected.covered };
      }
      first ??= checked.result;
    }
  }
  return { ...wrong, result: first! };
}

type Checked = { result: StrokeResult; places: Place[] };
type Expected = {
  points: Point[];
  covered: number; // strokes
  joints: Point[]; // where one stroke goes over into the next
};

/** The expected stroke, and every line that also covers the ones after it. */
function linesFrom(strokes: Stroke[], index: number): Expected[] {
  const bothWays = ({ path }: Stroke) => {
    const points = pathToPoints(path);
    return [points, [...points].reverse()];
  };
  const ways = bothWays(strokes[index]);
  const found: Expected[] = [{ points: ways[0], covered: 1, joints: [] }];
  let lines: Expected[] = ways.map((points) => ({ points, covered: 1, joints: [] }));
  for (const stroke of strokes.slice(index + 1)) {
    lines = lines.flatMap(({ points, covered, joints }) =>
      bothWays(stroke)
        .filter(([start]) => distance(points[points.length - 1], start) <= TOUCHING)
        .map((next) => ({
          points: [...points, ...next],
          covered: covered + 1,
          joints: [...joints, next[0]],
        })),
    );
    found.push(...lines);
  }
  return found;
}

/** Checks a line that has been brought back to the model. */
function checkLine(line: Point[], { points, joints }: Expected, tolerance: number): StrokeResult {
  const results = turnedTo(line[0], points, tolerance).map((one) =>
    checkStroke(line, strokeOf(one), tolerance),
  );
  const result = results.find(({ ok }) => ok) ?? results[0];
  if (!result.ok) return result;
  const hasCorners = joints.every(
    (joint) => turnNear(joint, line, tolerance) >= turnNear(joint, points, tolerance) * LEAST_TURN,
  );
  return hasCorners ? result : { ok: false, why: 'shape' };
}

/** The sharpest turn of the line near this point, in radians. */
function turnNear(joint: Point, line: Point[], tolerance: number): number {
  const points = resample(line, Math.ceil(lineLength(line) / 2) + 1); // about 2 units apart
  const arm = CORNER_ARM / 2;
  const turns = points.map((point, i) => {
    const [before, after] = [points[i - arm], points[i + arm]];
    if (!before || !after || distance(point, joint) > tolerance) return 0;
    const [inX, inY] = [point.x - before.x, point.y - before.y];
    const [outX, outY] = [after.x - point.x, after.y - point.y];
    return Math.abs(Math.atan2(inX * outY - inY * outX, inX * outX + inY * outY));
  });
  return Math.max(...turns);
}

/** A later line is good at any of the places, also where Timo shows it. */
function checkAt(
  line: Point[],
  expected: Expected,
  strokes: Stroke[],
  places: Place[],
  tolerance: number,
): Checked {
  const at = (place: Place) => checkLine(toModel(line, place), expected, tolerance);
  const fits = places.find((place) => [place, helpPlace(place, strokes)].some((one) => at(one).ok));
  if (!fits) return { result: at(places[0]), places };
  return { result: { ok: true }, places: [fits, ...places.filter((place) => place !== fits)] };
}

/**
 * Moves and scales the first line back to the model, box to box. A good line without a place is one
 * where the whole letter would not be on the card.
 */
function findPlaces(
  line: Point[],
  expected: Expected,
  strokes: Stroke[],
  tolerance: number,
): Checked {
  const miss = (why: 'shape' | 'coverage') => ({ result: { ok: false, why } as const, places: [] });
  const [drawn, model] = [measure(boxOf(line)), measure(boxOf(expected.points))];
  // The longer side, because the box of a straight line has almost no width or no height.
  const size = drawn.side / model.side;
  const placeOf = (scale: number): Place => ({
    x: drawn.middle.x - model.middle.x * scale,
    y: drawn.middle.y - model.middle.y * scale,
    scale,
  });
  const check = (place: Place) => checkLine(toModel(line, place), expected, tolerance);

  const own = placeOf(size);
  const free = (() => {
    if (size < LEAST_SIZE) return miss('coverage');
    if (size > MOST_SIZE) return miss('shape');
    const result = check(own);
    if (!result.ok) return { result, places: [] };
    // Moved by the middle, an L with almost no foot is near enough everywhere. A model that is
    // almost a straight line has too little width to compare.
    const width = drawn.shorter / size;
    const missing = model.shorter - width;
    if (width < model.shorter * LEAST_WIDTH && missing > tolerance) return miss('shape');
    // The first line alone may be too short or too long, in a letter of the normal size.
    const normal = placeOf(1);
    return { result, places: check(normal).ok ? [own, normal] : [own] };
  })();
  // What is right at the normal place is never refused.
  const right = check(HOME).ok ? [...free.places, HOME] : free.places;
  if (right.length === 0) return free;
  return {
    result: { ok: true },
    places: right.filter((place) => isWithin(REACH, boxAt(place, strokes))),
  };
}

/** The box of these strokes at a place. */
function boxAt({ x, y, scale }: Place, strokes: Stroke[]): Box {
  const { left, right, top, bottom } = boxOf(strokes.flatMap(({ path }) => pathToPoints(path)));
  return {
    left: x + left * scale,
    right: x + right * scale,
    top: y + top * scale,
    bottom: y + bottom * scale,
  };
}

const isWithin = (outer: Box, { left, right, top, bottom }: Box) =>
  left >= outer.left && right <= outer.right && top >= outer.top && bottom <= outer.bottom;

/**
 * Where Timo shows the strokes after the first one: at this place, but moved back, or also made
 * smaller, until all of them and their dots are on the card.
 */
export function helpPlace(place: Place, [, ...others]: Stroke[]): Place {
  if (others.length === 0 || isWithin(ROOM, boxAt(place, others))) return place;
  const rest = boxAt({ x: 0, y: 0, scale: 1 }, others);
  const scale = Math.min(
    place.scale,
    (ROOM.right - ROOM.left) / (rest.right - rest.left),
    (ROOM.bottom - ROOM.top) / (rest.bottom - rest.top),
  );
  // Smaller around the middle of the strokes.
  const middle = { x: (rest.left + rest.right) / 2, y: (rest.top + rest.bottom) / 2 };
  const x = place.x + middle.x * (place.scale - scale);
  const y = place.y + middle.y * (place.scale - scale);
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
function turnedTo(start: Point, model: Point[], tolerance: number): Point[][] {
  if (distance(model[0], model[model.length - 1]) > 1) return [model];
  const loop = model.slice(1);
  const away = loop.map((point) => distance(point, start));
  const nearest = Math.min(...away);
  const begins = loop.flatMap((_, i) => {
    const isNearest = away[i] <= away.at(i - 1)! && away[i] < away[(i + 1) % loop.length];
    return isNearest && (away[i] === nearest || away[i] <= tolerance) ? [i] : [];
  });
  return begins
    .sort((a, b) => away[a] - away[b])
    .map((i) => [...loop.slice(i), ...loop.slice(0, i), loop[i]]);
}

const strokeOf = (points: Point[]): Stroke => ({
  path: `M${points.map(({ x, y }) => `${x} ${y}`).join(' L')}`,
});

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

type Box = { left: number; right: number; top: number; bottom: number };

export function boxOf(line: Point[]): Box {
  const [xs, ys] = [line.map(({ x }) => x), line.map(({ y }) => y)];
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
}

export function measure({ left, right, top, bottom }: Box) {
  const [width, height] = [right - left, bottom - top];
  return {
    middle: { x: (left + right) / 2, y: (top + bottom) / 2 },
    side: Math.max(width, height),
    shorter: Math.min(width, height),
  };
}
