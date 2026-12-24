import type { Point } from '../types';
import { pathToPoints, resample } from './path';

function expectPoint(actual: Point, x: number, y: number) {
  expect(actual.x).toBeCloseTo(x, 1);
  expect(actual.y).toBeCloseTo(y, 1);
}

describe('resample', () => {
  test('returns 32 evenly spaced points, whatever the spacing of the input', () => {
    const points = resample([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 0 },
      { x: 31, y: 0 },
    ]);
    expect(points).toHaveLength(32);
    points.forEach((p, i) => expectPoint(p, i, 0));
  });

  test('measures distance along the line, around corners', () => {
    const points = resample([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 21 },
    ]);
    expectPoint(points[10], 10, 0);
    expectPoint(points[20], 10, 10);
    expectPoint(points[31], 10, 21);
  });

  test('repeats a single point', () => {
    const points = resample([{ x: 5, y: 6 }]);
    expect(points).toHaveLength(32);
    points.forEach((p) => expectPoint(p, 5, 6));
  });
});

describe('pathToPoints', () => {
  test.each([
    ['lines', 'M 10 20 L 30 40 H 50 V 60', 50, 60],
    ['relative lines', 'm10 20 l20 20 h20 v20', 50, 60],
    ['repeated coordinates', 'M10,20 30,40 50,60', 50, 60],
    ['numbers without separators', 'M10 20l.5.5-10-10', 0.5, 10.5],
    ['close', 'M10 20 L30 40 L50 20 Z', 10, 20],
    ['relative curve', 'm10 20 c0 10 10 20 20 20', 30, 40],
    ['relative arc', 'm10 20 a10 10 0 0 1 20 0', 30, 20],
  ])('ends in the right place: %s', (_name, path, x, y) => {
    const points = pathToPoints(path);
    expectPoint(points[points.length - 1], x, y);
  });

  // Middle points worked out by hand from the curve formulas.
  test.each([
    ['quadratic', 'M0 0 Q50 100 100 0', 50, 50],
    ['cubic', 'M0 0 C0 100 100 100 100 0', 50, 75],
    ['arc over the top', 'M0 50 A50 50 0 0 1 100 50', 50, 0],
    ['arc under the bottom', 'M0 50 A50 50 0 0 0 100 50', 50, 100],
    ['large arc', 'M50 0 A50 50 0 1 1 0 50', 85.36, 85.36],
    ['arc with a radius that is too small', 'M0 50 A10 10 0 0 1 100 50', 50, 0],
    ['rotated ellipse', 'M50 0 A50 20 90 0 1 50 100', 70, 50],
  ])('follows the curve: %s', (_name, path, x, y) => {
    const points = pathToPoints(path);
    const nearest = Math.min(...points.map((p) => Math.hypot(p.x - x, p.y - y)));
    expect(nearest).toBeLessThan(0.1);
  });

  test.each([
    ['empty', ''],
    ['no start', 'L10 10'],
    ['no length', 'M50 10'],
    ['no length after closing', 'M50 10 Z'],
    ['unsupported command', 'M0 0 S10 10 20 20'],
    ['missing number', 'M0 0 L10'],
    ['stray text', 'M0 0 L10 ten'],
    ['two separate lines', 'M0 0 L10 10 M20 20 L30 30'],
  ])('rejects bad letter data: %s', (_name, path) => {
    expect(() => pathToPoints(path)).toThrow('Bad stroke path');
  });
});
