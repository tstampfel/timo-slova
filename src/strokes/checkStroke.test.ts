import type { Point, Stroke, StrokeResult } from '../types';
import { checkStroke } from './checkStroke';

const TOLERANCE = 12;

const line: Stroke = { path: 'M50 10 V90' };
const corner: Stroke = { path: 'M20 10 V90 H80' };
const curve: Stroke = { path: 'M20 10 V60 Q20 90 50 90 Q80 90 80 60 V10' };
const circle: Stroke = { path: 'M50 10 A40 40 0 1 0 50 90 A40 40 0 1 0 50 10 Z' }; // to the left first
const accent: Stroke = { path: 'M50 10 L60 2' };

const p = (x: number, y: number): Point => ({ x, y });

/** Points on the circle above. 0 is the top, 90 is the left side, 180 the bottom. */
function round(from: number, to: number, radius = (_degrees: number) => 40): Point[] {
  return Array.from({ length: 61 }, (_, i) => {
    const degrees = from + ((to - from) * i) / 60;
    const a = (degrees * Math.PI) / 180;
    return p(50 - radius(degrees) * Math.sin(a), 50 - radius(degrees) * Math.cos(a));
  });
}

const ok: StrokeResult = { ok: true };
const miss = (why: 'start' | 'direction' | 'shape' | 'coverage'): StrokeResult => ({
  ok: false,
  why,
});

const check = (pen: Point[], stroke: Stroke) => checkStroke(pen, stroke, TOLERANCE);

test.each<[string, Point[], Stroke]>([
  ['straight line', [p(50, 10), p(50, 90)], line],
  ['corner', [p(20, 10), p(20, 90), p(80, 90)], corner],
  ['curve', [p(20, 10), p(21, 65), p(30, 83), p(50, 90), p(70, 83), p(79, 65), p(80, 10)], curve],
  ['closed circle', round(0, 360), circle],
  ['short accent', [p(50, 10), p(60, 2)], accent],
])('accepts a good %s', (_name, pen, stroke) => {
  expect(check(pen, stroke)).toEqual(ok);
});

test.each<[string, Point[], Stroke]>([
  [
    'straight line',
    [p(54, 14), p(46, 25), p(55, 38), p(45, 50), p(54, 63), p(46, 75), p(52, 86)],
    line,
  ],
  ['corner cut round', [p(24, 7), p(17, 40), p(23, 75), p(32, 86), p(55, 94), p(77, 87)], corner],
  ['circle', round(5, 350, (d) => 40 + 5 * Math.sin(d / 12)), circle],
  ['circle with a small overlap', round(0, 372), circle],
])('accepts a shaky %s', (_name, pen, stroke) => {
  expect(check(pen, stroke)).toEqual(ok);
});

test('does not care how fast the pen moved', () => {
  const slowStart = Array.from({ length: 200 }, (_, i) => p(50, 10 + i / 20));
  expect(check([...slowStart, p(50, 90)], line)).toEqual(ok);
});

test.each<[string, Point[], Stroke]>([
  ['beside the line', [p(80, 10), p(80, 90)], line],
  ['in the middle of the line', [p(50, 50), p(50, 90)], line],
  ['at the bottom of the circle', round(180, 540), circle],
])('start: begins %s', (_name, pen, stroke) => {
  expect(check(pen, stroke)).toEqual(miss('start'));
});

test.each<[string, Point[], Stroke]>([
  ['line drawn from end to start', [p(50, 90), p(50, 10)], line],
  ['corner drawn from end to start', [p(80, 90), p(20, 90), p(20, 10)], corner],
  ['short accent drawn from end to start', [p(60, 2), p(50, 10)], accent],
  ['line leaving the start the wrong way', [p(50, 20), p(50, 0), p(50, -20)], line],
  ['circle drawn the other way round', round(360, 0), circle],
  ['half a circle drawn the other way round', round(360, 180), circle],
])('direction: %s', (_name, pen, stroke) => {
  expect(check(pen, stroke)).toEqual(miss('direction'));
});

test.each<[string, Point[], Stroke]>([
  ['big bulge', [p(50, 10), p(80, 50), p(50, 90)], line],
  ['shortcut across the corner', [p(20, 10), p(80, 90)], corner],
  ['ends in the wrong place', [p(50, 10), p(50, 50), p(90, 80)], line],
  ['goes back up again', [p(50, 10), p(50, 90), p(50, 40)], line],
  ['runs far past the end', [p(50, 10), p(50, 120)], line],
  ['square turn inside the circle', [...round(0, 180), p(50, 10)], circle],
])('shape: %s', (_name, pen, stroke) => {
  expect(check(pen, stroke)).toEqual(miss('shape'));
});

test.each<[string, Point[], Stroke]>([
  ['half a line', [p(50, 10), p(50, 50)], line],
  ['corner without its second part', [p(20, 10), p(20, 90)], corner],
  ['half a circle', round(0, 180), circle],
  ['circle left open', round(0, 300), circle],
])('coverage: %s', (_name, pen, stroke) => {
  expect(check(pen, stroke)).toEqual(miss('coverage'));
});

// An accent is about as long as the tolerance, so it needs a stricter check than a long stroke.
describe('short accent', () => {
  test('accepts a slightly shaky one', () => {
    expect(check([p(52, 12), p(54, 5), p(58, 5), p(62, 1)], accent)).toEqual(ok);
  });

  test.each<[string, Point[], StrokeResult]>([
    ['the opposite slant', [p(50, 2), p(60, 10)], miss('start')],
    [
      'a scribble on the spot',
      Array.from({ length: 13 }, (_, i) => p(i % 2 ? 54 : 52, 8)),
      miss('coverage'),
    ],
  ])('rejects %s', (_name, pen, result) => {
    expect(check(pen, accent)).toEqual(result);
  });
});

describe('pen outside the writing box', () => {
  const leftEdge: Stroke = { path: 'M0 10 V90' };

  test('accepts a line slightly outside', () => {
    expect(check([p(-8, 10), p(-8, 90)], leftEdge)).toEqual(ok);
  });

  test('measures from the real position, not from the edge', () => {
    expect(check([p(-13, 10), p(-13, 90)], leftEdge)).toEqual(miss('start'));
  });
});

describe('almost nothing drawn', () => {
  test.each([line, corner, curve, circle, accent])('on $path', (stroke) => {
    const [, x, y] = stroke.path.match(/M(\d+) (\d+)/)!.map(Number);
    expect(check([], stroke)).toEqual(miss('coverage'));
    expect(check([p(x, y)], stroke)).toEqual(miss('coverage'));
    expect(check([p(x, y), p(x, y)], stroke)).toEqual(miss('coverage'));
    expect(check([p(x, y), p(x + 1, y + 2)], stroke)).toEqual(miss('coverage'));
  });

  test('a tap far from the start is a start mistake', () => {
    expect(check([p(5, 95)], line)).toEqual(miss('start'));
  });
});

test('a bigger tolerance accepts a wobblier line', () => {
  const pen = [p(50, 10), p(65, 50), p(50, 90)];
  expect(checkStroke(pen, line, 8)).toEqual(miss('shape'));
  expect(checkStroke(pen, line, 20)).toEqual(ok);
});
