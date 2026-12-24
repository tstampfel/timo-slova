import type { Point } from '../types';

export const SAMPLES = 32;
const CURVE_STEPS = 32;

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function lineLength(points: Point[]): number {
  return points.reduce((sum, p, i) => (i === 0 ? 0 : sum + distance(points[i - 1], p)), 0);
}

/** Spreads points evenly along the line. Needs at least one point. */
export function resample(points: Point[], count = SAMPLES): Point[] {
  const step = lineLength(points) / (count - 1);
  const result = [points[0]];
  let walked = 0; // length up to points[i - 1]
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const length = distance(a, b);
    while (length > 0 && result.length < count - 1 && result.length * step <= walked + length) {
      result.push(between(a, b, (result.length * step - walked) / length));
    }
    walked += length;
  }
  // The last point is added here, so rounding can never drop it.
  while (result.length < count) result.push(points[points.length - 1]);
  return result;
}

function between(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

const NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
const NUMBERS_PER_COMMAND: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, Q: 4, A: 7 };

/**
 * Turns one SVG path into points. Supports M L H V C Q A Z, absolute and relative.
 * Arc flags must be separated ("0 0 1 20 0", not the compact "0 0120 0").
 * Throws on anything else, because that is a mistake in the letter data, not by the child.
 */
export function pathToPoints(path: string): Point[] {
  const fail = () => new Error(`Bad stroke path: "${path}"`);
  if (!/^\s*m/i.test(path)) throw fail();

  const points: Point[] = [];
  let at: Point = { x: 0, y: 0 };
  for (const [, letter, text] of path.matchAll(/([a-df-z])([^a-df-z]*)/gi)) {
    const command = letter.toUpperCase();
    if (command === 'Z') {
      if (text.trim()) throw fail();
      at = points[0];
      points.push(at);
      continue;
    }

    const size = NUMBERS_PER_COMMAND[command];
    const numbers = (text.match(NUMBER) ?? []).map(Number);
    const leftover = text.replace(NUMBER, '').replace(/[\s,]/g, '');
    if (!size || leftover || numbers.length === 0 || numbers.length % size) throw fail();
    if (command === 'M' && points.length > 0) throw fail(); // a stroke is one line

    for (let i = 0; i < numbers.length; i += size) {
      const n = numbers.slice(i, i + size);
      const from = at;
      const origin = letter === command ? { x: 0, y: 0 } : from;
      const point = (k: number): Point => ({ x: origin.x + n[k], y: origin.y + n[k + 1] });

      if (command === 'H') at = { x: origin.x + n[0], y: from.y };
      else if (command === 'V') at = { x: from.x, y: origin.y + n[0] };
      else at = point(size - 2);

      if (command === 'C') points.push(...curve([from, point(0), point(2), at]));
      else if (command === 'Q') points.push(...curve([from, point(0), at]));
      else if (command === 'A') points.push(...arc(from, n, at));
      else points.push(at);
    }
  }
  if (lineLength(points) === 0) throw fail();
  return points;
}

/** Bezier curve of any degree, without its first point. */
function curve(controls: Point[]): Point[] {
  return Array.from({ length: CURVE_STEPS }, (_, i) => {
    const t = (i + 1) / CURVE_STEPS;
    let level = controls;
    while (level.length > 1) level = level.slice(1).map((p, k) => between(level[k], p, t));
    return level[0];
  });
}

/** SVG arc, without its first point. Formula: https://www.w3.org/TR/SVG/implnote.html#ArcImplementationNotes */
function arc(from: Point, [radiusX, radiusY, degrees, large, sweep]: number[], to: Point): Point[] {
  let [rx, ry] = [Math.abs(radiusX), Math.abs(radiusY)];
  if (rx === 0 || ry === 0 || distance(from, to) === 0) return [to];

  const cos = Math.cos((degrees * Math.PI) / 180);
  const sin = Math.sin((degrees * Math.PI) / 180);
  const middle = between(from, to, 0.5);
  const [dx, dy] = [from.x - middle.x, from.y - middle.y];
  const [x, y] = [cos * dx + sin * dy, cos * dy - sin * dx];

  // Radii too small to reach the end are scaled up, as SVG does.
  const scale = Math.max(1, Math.hypot(x / rx, y / ry));
  [rx, ry] = [rx * scale, ry * scale];

  const reach = (x / rx) ** 2 + (y / ry) ** 2;
  const side = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, 1 / reach - 1));
  const [cx, cy] = [(side * rx * y) / ry, (-side * ry * x) / rx];

  const start = Math.atan2((y - cy) / ry, (x - cx) / rx);
  let turn = Math.atan2((-y - cy) / ry, (-x - cx) / rx) - start;
  if (sweep && turn < 0) turn += 2 * Math.PI;
  if (!sweep && turn > 0) turn -= 2 * Math.PI;

  return Array.from({ length: CURVE_STEPS }, (_, i) => {
    if (i === CURVE_STEPS - 1) return to;
    const angle = start + (turn * (i + 1)) / CURVE_STEPS;
    const [ex, ey] = [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)];
    return { x: middle.x + cos * ex - sin * ey, y: middle.y + sin * ex + cos * ey };
  });
}
