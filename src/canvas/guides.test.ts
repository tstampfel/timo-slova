import { letters } from '../../content/letters';
import { digits } from '../../content/numbers';
import { pathToPoints } from '../strokes/path';
import type { Point } from '../types';
import { arrowOn as arrowOrNone, guidesFor, startOf } from './guides';

function arrowOn(path: string) {
  const arrow = arrowOrNone(path);
  if (!arrow) throw new Error(`No arrow on ${path}`);
  return arrow;
}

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

  test('in a word the first miss brings the arrow too', () => {
    expect(guidesFor('alone', 0, true)).toEqual({ letter: null, arrow: false, dot: false });
    expect(guidesFor('alone', 1, true)).toEqual({ letter: null, arrow: true, dot: true });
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

  test('sits at 30 percent of a stroke too short for that', () => {
    expect(arrowOn('M50 0 V40').y).toBeCloseTo(12);
  });

  test('is left out on a stroke shorter than 25 units', () => {
    expect(arrowOn('M50 0 V25').y).toBeCloseTo(7.5);
    expect(arrowOrNone('M50 0 V24')).toBeNull();
    expect(arrowOrNone('M64 -17 L52 -4')).toBeNull(); // the accent of Ć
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
  const withArrow = strokes.filter(({ path }) => arrowOrNone(path));
  // A mark that gets an arrow. Its letter is not in content/ yet: #58.
  const marks = [{ name: 'the caron of DŽ', path: 'M80 -17 L94 -4 L108 -17' }];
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

  test('only the accent of Ć is too short for one', () => {
    const without = strokes.filter((stroke) => !withArrow.includes(stroke));
    expect(without.map(({ name }) => name)).toEqual(['Ć, stroke 2']);
  });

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

  test.each([...withArrow, ...marks])(
    '$name: at least 7 units from any sharp corner',
    ({ path }) => {
      const near = sharpCorners(path).filter((corner) => distance(corner, arrowOn(path)) < 7);
      expect(near).toEqual([]);
    },
  );

  test.each([...withArrow, ...marks])('$name: does not touch the start dot', ({ path }) => {
    // From GuideDrawings.tsx, in card pixels: the radius of the dot, and the ends of the wings,
    // 16 behind the arrow and 16 to each side, half as thick as the line with its light edge.
    const dot = 27;
    const edge = 4 + 5;
    const { x, y, angle } = arrowOn(path);
    const start = startOf(path);
    for (const side of [-16, 16]) {
      const wing = {
        x: (x - start.x) * 4.4 - 16 * Math.cos(angle) - side * Math.sin(angle),
        y: (y - start.y) * 4.4 - 16 * Math.sin(angle) + side * Math.cos(angle),
      };
      expect(Math.hypot(wing.x, wing.y)).toBeGreaterThan(dot + edge);
    }
  });
});
