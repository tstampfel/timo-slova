import type { Point, Progress } from '../types';

// The rules of the game "Spoji točke" are described under "Numbers" in docs/ARCHITECTURE.md.
// The worklets run on the UI thread, and are not hoisted: define each one above its callers.

const FEWEST = 5;
const MOST = 10;

/** Only in pictures with `from` to `to` dots, or from `from` on. In all of them without both. */
export type DotPoint = Point & { from?: number; to?: number };

/** How far the child has come. */
export type Way = {
  reached: number; // dots
  lines: Point[][]; // as drawn, each from the centre of one reached dot to that of the next
};
export const NO_WAY: Way = { reached: 0, lines: [] };

/** How many dots a picture may have: the finished numbers from 1 on, without a gap. */
export function howManyDots({ numbers }: Progress): number {
  let count = 0;
  while (count < MOST && numbers.includes(count + 1)) count++;
  return count;
}

export function connectDotsOpen(progress: Progress): boolean {
  return howManyDots(progress) >= FEWEST;
}

/** The dots of a picture, in the order of their numbers. */
export function pickDots(points: DotPoint[], count: number): Point[] {
  return points
    .filter(({ from = 0, to = Infinity }) => from <= count && count <= to)
    .map(({ x, y }) => ({ x, y }));
}

/** The picture after the `last` finished one, in a fixed order that starts again at its end. */
export function nextPicture(ids: string[], last?: string): string {
  return ids[(ids.indexOf(last ?? '') + 1) % ids.length];
}

function distance(a: Point, b: Point) {
  'worklet';
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Whether a line may start here: where it touches the dot reached last, or the first one. */
export function startsRight(dots: Point[], { reached }: Way, point: Point, touch: number) {
  'worklet';
  return reached < dots.length && distance(point, dots[Math.max(reached - 1, 0)]) <= touch;
}

/** The point between `from` and `to` that is closest to the dot. */
function closest(from: Point, to: Point, dot: Point): Point {
  'worklet';
  const [x, y] = [to.x - from.x, to.y - from.y];
  const length = x * x + y * y;
  if (length === 0) return from;
  const t = ((dot.x - from.x) * x + (dot.y - from.y) * y) / length;
  const part = Math.min(Math.max(t, 0), 1);
  return { x: from.x + part * x, y: from.y + part * y };
}

/**
 * Follows a line that started right. It may reach several dots, but only in their order, and it may
 * be as crooked as the child likes. Returns the way, the same one if no dot was reached, and the
 * rest of the line after the last reached dot. Without the centres of the dots the finished picture
 * would have gaps, as a dot is reached before the finger is there.
 *
 * A dot is reached within `touch` of it. Where two dots are close, a line at the one before may touch
 * the next one already. So it must also have come closer to it, by `step`, than where it began: a
 * start belongs to the dot reached last. All points and distances have the same unit.
 */
export function follow(dots: Point[], way: Way, line: Point[], touch: number, step: number) {
  'worklet';
  let { reached, lines } = way;
  if (reached === 0) reached = 1; // the line starts there
  let rest = [line[0]];
  for (let i = 1; i < line.length; i++) {
    let from = line[i - 1];
    while (reached < dots.length) {
      const at = closest(from, line[i], dots[reached]);
      const enough = Math.min(touch, distance(rest[0], dots[reached]) - step);
      if (distance(at, dots[reached]) > enough) break;
      lines = [...lines, [dots[reached - 1], ...rest, at, dots[reached]]];
      rest = [at];
      from = at;
      reached++;
    }
    rest.push(line[i]);
  }
  return { way: reached === way.reached ? way : { reached, lines }, rest };
}
