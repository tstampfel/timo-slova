import { letters } from '../../content/letters';
import { digits } from '../../content/numbers';
import { pathToPoints } from '../strokes/path';
import type { Point } from '../types';
import { arrowOn, guidesFor, startOf } from './guides';

describe('guidesFor', () => {
  test('watch shows the wide path without a dot, because Timo is the one writing', () => {
    expect(guidesFor('watch', 0)).toEqual({ letter: 'wide', arrow: false, dot: false });
  });

  test('trace shows the wide path, the arrow and the dot', () => {
    expect(guidesFor('trace', 0)).toEqual({ letter: 'wide', arrow: true, dot: true });
  });

  test('help shows only the shadow and the dot, also after misses', () => {
    expect(guidesFor('help', 0)).toEqual({ letter: 'shadow', arrow: false, dot: true });
    expect(guidesFor('help', 3)).toEqual(guidesFor('help', 0));
  });

  test('alone is empty until the first miss, then shows the dot', () => {
    expect(guidesFor('alone', 0)).toEqual({ letter: null, arrow: false, dot: false });
    expect(guidesFor('alone', 1)).toEqual({ letter: null, arrow: false, dot: true });
    expect(guidesFor('alone', 3)).toEqual(guidesFor('alone', 1));
  });
});

test('startOf is the first point of the path', () => {
  expect(startOf('M28 32 L56 0 V100')).toEqual({ x: 28, y: 32 });
});

describe('arrowOn', () => {
  const degrees = (path: string) => (arrowOn(path).angle * 180) / Math.PI;

  test('sits 20 units from the start', () => {
    expect(arrowOn('M50 0 V100').x).toBeCloseTo(50);
    expect(arrowOn('M50 0 V100').y).toBeCloseTo(20);
  });

  test('sits at 55 percent of a stroke too short for that', () => {
    expect(arrowOn('M50 0 V20').y).toBeCloseTo(11);
  });

  test('measures along the stroke, around corners', () => {
    // 10 down and 60 to the right, so 20 is 10 past the corner.
    expect(arrowOn('M0 0 V10 H60').x).toBeCloseTo(10);
    expect(arrowOn('M0 0 V10 H60').y).toBeCloseTo(10);
  });

  test.each([
    ['right', 'M10 0 H90', 0],
    ['down', 'M50 0 V100', 90],
    ['left', 'M90 0 H10', 180],
    ['up', 'M50 100 V0', -90],
  ])('points in the direction of writing: %s', (_name, path, expected) => {
    expect(degrees(path)).toBeCloseTo(expected);
  });

  test('follows a curve', () => {
    // A bowl from left to right: it starts at 63 degrees and flattens towards the lowest point.
    const angle = degrees('M0 0 Q50 100 100 0');
    expect(angle).toBeLessThan(62);
    expect(angle).toBeGreaterThan(45);
  });
});

describe('the arrow on every stroke in content/', () => {
  const strokes = [...letters, ...digits].flatMap(({ id, kind, strokes }) =>
    strokes.map(({ path }, i) => ({ name: `${id}, stroke ${i + 1}`, kind, path })),
  );
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

  /** Where the line turns by more than 30 degrees at once. A curve turns far less per point. */
  function sharpCorners(path: string): Point[] {
    const points = pathToPoints(path);
    return points.slice(1, -1).filter((corner, i) => {
      const [before, after] = [points[i], points[i + 2]];
      const turn =
        Math.atan2(after.y - corner.y, after.x - corner.x) -
        Math.atan2(corner.y - before.y, corner.x - before.x);
      return Math.cos(turn) < Math.cos(Math.PI / 6);
    });
  }

  test('the corners are found, checked on the digits', () => {
    const found = strokes.filter(
      ({ kind, path }) => kind === 'digit' && sharpCorners(path).length > 0,
    );
    expect(found.map(({ name }) => name)).toEqual([
      '1, stroke 1',
      '2, stroke 1',
      '3, stroke 1',
      '4, stroke 1',
      '5, stroke 1',
      '7, stroke 1',
      '9, stroke 1',
    ]);
  });

  test.each(strokes)('$name: at least 8 units from any sharp corner', ({ path }) => {
    const near = sharpCorners(path).filter((corner) => distance(corner, arrowOn(path)) < 8);
    expect(near).toEqual([]);
  });

  test.each(strokes)('$name: does not touch the start dot', ({ path }) => {
    // From GuideDrawings.tsx, in card pixels: the radius of the dot, and the farthest the
    // arrowhead reaches from its position, which is the end of a wing with its light edge.
    const dot = 27;
    const arrow = Math.hypot(16, 16) + 4 + 5;
    expect(distance(startOf(path), arrowOn(path))).toBeGreaterThan((dot + arrow) / 4.4);
  });
});
