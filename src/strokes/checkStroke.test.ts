import { TOLERANCE as LESSON_TOLERANCE } from '../lesson/scene';
import type { Point, Stroke, StrokeResult } from '../types';
import { checkStroke } from './checkStroke';
import { pathToPoints, resample } from './path';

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
    ['the opposite slant', [p(50, 2), p(60, 10)], miss('shape')],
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

// The marks as the letters use them (#57, #58).
describe('small marks', () => {
  const caronC: Stroke = { path: 'M40 -17 L54 -4 L68 -17' };
  const caronSZ: Stroke = { path: 'M37 -17 L51 -4 L65 -17' };
  const caronDZ: Stroke = { path: 'M80 -17 L94 -4 L108 -17' };
  const acute: Stroke = { path: 'M64 -17 L52 -4' };
  const bar: Stroke = { path: 'M8 46 H46' };
  const oldCaron: Stroke = { path: 'M40 2 L50 10 L60 2' };

  // From the tolerance of these tests to the one the lesson uses.
  describe.each([TOLERANCE, LESSON_TOLERANCE])('at tolerance %i', (tolerance) => {
    const passes = (pen: Point[], stroke: Stroke) => checkStroke(pen, stroke, tolerance).ok;

    describe.each<[string, Stroke, number]>([
      ['Č', caronC, 40],
      ['Š and Ž', caronSZ, 37],
      ['DŽ', caronDZ, 80],
    ])('the caron of %s', (_letter, stroke, x) => {
      const at = (...points: [number, number][]) => points.map(([dx, y]) => p(x + dx, y));

      test.each<[string, Point[]]>([
        ['exact', at([0, -17], [14, -4], [28, -17])],
        ['shaky', at([1, -15], [6, -13], [9, -7], [15, -5], [18, -10], [24, -12], [27, -18])],
        ['with a round bottom', at([0, -17], [8, -8], [14, -6], [20, -8], [28, -17])],
        ['a bit lopsided', at([2, -18], [12, -4], [30, -15])],
        ['moved 6 to the side', at([6, -17], [20, -4], [34, -17])],
        ['moved 6 up', at([0, -23], [14, -10], [28, -23])],
        ['smaller', at([3, -16], [14, -5], [25, -16])],
        ['larger', at([-3, -19], [14, -2], [31, -19])],
        ['half as deep', at([0, -14], [14, -7.5], [28, -14])],
        ['very shaky', at([3, -13], [5, -15], [8, -5], [17, -8], [16, -2], [22, -8], [24, -20])],
      ])('accepts one that is %s', (_name, pen) => {
        expect(passes(pen, stroke)).toBe(true);
      });

      test.each<[string, Point[]]>([
        ['one upside down', at([0, -4], [14, -17], [28, -4])],
        ['a flat line along the top', at([0, -17], [28, -17])],
        ['a flat line through the middle', at([0, -10], [28, -10])],
        ['a flat line along the bottom', at([0, -4], [28, -4])],
        ['rubbing in the middle', at([7, -10], [21, -10], [7, -10], [21, -10])],
        ['rubbing from side to side', at([0, -10], [28, -10], [0, -10], [28, -10])],
        ['only its first half', at([0, -17], [14, -4])],
        ['only its second half', at([14, -4], [28, -17])],
        ['one far to the side', at([22, -17], [36, -4], [50, -17])],
        ['an almost flat line', at([0, -11.25], [14, -9.75], [28, -11.25])],
        ['a wavy flat line', at([0, -12], [7, -9], [14, -9], [21, -9], [28, -12])],
        [
          'a zigzag',
          at([0, -17], [4.7, -4], [9.3, -17], [14, -4], [18.7, -17], [23.3, -4], [28, -17]),
        ],
        ['two carons in a row', at([0, -17], [7, -4], [14, -17], [21, -4], [28, -17])],
        ['a W', at([0, -17], [8, -4], [14, -10.5], [20, -4], [28, -17])],
        ['a wave', at([0, -10], [7, -4], [21, -17], [28, -10])],
        ['one with a third of its depth', at([0, -13], [14, -8.7], [28, -13])],
        ['one with its corner at the end', at([0, -17], [28, -4], [28, -17])],
      ])('rejects %s', (_name, pen) => {
        expect(passes(pen, stroke)).toBe(false);
      });
    });

    describe('the accent of Ć', () => {
      test.each<[string, Point[]]>([
        ['exact', [p(64, -17), p(52, -4)]],
        ['shaky', [p(65, -16), p(60, -14), p(59, -10), p(54, -8), p(53, -3)]],
        ['a bit too steep', [p(62, -18), p(54, -3)]],
        ['a bit too flat', [p(66, -15), p(51, -6)]],
        ['moved 5 to the side', [p(69, -17), p(57, -4)]],
        ['moved 5 up', [p(64, -22), p(52, -9)]],
        ['a bit short', [p(62, -15), p(53, -5)]],
        ['a bit long', [p(66, -19), p(51, -3)]],
        ['much flatter', [p(66.5, -13.1), p(49.5, -7.9)]],
        ['a third too short', [p(61.9, -14.7), p(54.1, -6.3)]],
      ])('accepts one that is %s', (_name, pen) => {
        expect(passes(pen, acute)).toBe(true);
      });

      test.each<[string, Point[]]>([
        ['a flat line through the middle', [p(66, -10), p(50, -10)]],
        ['a line straight down the middle', [p(58, -19), p(58, -2)]],
        ['only its first half', [p(64, -17), p(58, -10.5)]],
        ['only the middle half', [p(61, -14), p(55, -7)]],
        ['just over its first half', [p(64, -17), p(57.4, -9.85)]],
        ['the opposite slant', [p(52, -17), p(64, -4)]],
        ['one far to the side', [p(86, -17), p(74, -4)]],
      ])('rejects %s', (_name, pen) => {
        expect(passes(pen, acute)).toBe(false);
      });
    });

    describe('the bar of Đ', () => {
      test.each<[string, Point[]]>([
        ['exact', [p(8, 46), p(46, 46)]],
        ['shaky', [p(9, 48), p(16, 43), p(24, 49), p(33, 43), p(40, 48), p(45, 45)]],
        ['sloping a little', [p(8, 50), p(46, 42)]],
        ['sloping 20 degrees', [p(8, 39), p(46, 53)]],
        ['moved 6 down', [p(8, 52), p(46, 52)]],
        ['a bit short', [p(12, 46), p(42, 46)]],
        ['a bit long', [p(4, 46), p(50, 46)]],
      ])('accepts one that is %s', (_name, pen) => {
        expect(passes(pen, bar)).toBe(true);
      });

      test.each<[string, Point[]]>([
        ['a line half as long, in the middle', [p(17, 46), p(37, 46)]],
        ['rubbing in the middle', [p(17, 46), p(37, 46), p(17, 46), p(37, 46)]],
        ['a V', [p(8, 38), p(27, 55), p(46, 38)]],
        ['a steep slope', [p(9, 35), p(45, 57)]],
        ['a slope of 24 degrees', [p(8, 37.7), p(46, 54.3)]],
        ['a zigzag', Array.from({ length: 12 }, (_, i) => p(8 + (i * 38) / 11, i % 2 ? 55 : 37))],
        ['one far to the right', [p(30, 46), p(68, 46)]],
      ])('rejects %s', (_name, pen) => {
        expect(passes(pen, bar)).toBe(false);
      });
    });

    test.each<[string, Point[], Stroke]>([
      ['caron upside down', [p(40, 10), p(50, 2), p(60, 10)], oldCaron],
      ['caron drawn flat', [p(40, 2), p(60, 2)], oldCaron],
      ['caron rubbed', [p(45, 6), p(55, 6), p(45, 6), p(55, 6)], oldCaron],
      ['flat accent', [p(49, 6), p(61, 6)], accent],
      ['vertical accent', [p(55, 12), p(55, 0)], accent],
      ['half an accent', [p(50, 10), p(55.5, 5.6)], accent],
    ])('rejects the known case: %s', (_name, pen, stroke) => {
      expect(passes(pen, stroke)).toBe(false);
    });

    test.each([caronC, caronSZ, caronDZ, acute, bar])('backwards is a mistake: $path', (stroke) => {
      const pen = pathToPoints(stroke.path).reverse();
      expect(checkStroke(pen, stroke, tolerance)).toEqual(miss('direction'));
    });
  });

  test.each<[string, Point[], Stroke, StrokeResult]>([
    ['half an accent', [p(64, -17), p(57.4, -9.85)], acute, miss('coverage')],
    ['half a bar', [p(8, 46), p(28, 46)], bar, miss('coverage')],
    ['half a caron', [p(40, -17), p(54, -4)], caronC, miss('shape')],
    ['a flat accent', [p(66, -10), p(50, -10)], acute, miss('shape')],
    ['a flat caron', [p(40, -10), p(68, -10)], caronC, miss('shape')],
    ['a bar too far to the right', [p(30, 46), p(68, 46)], bar, miss('start')],
  ])('says what is wrong with %s', (_name, pen, stroke, result) => {
    expect(checkStroke(pen, stroke, LESSON_TOLERANCE)).toEqual(result);
  });

  // A child often rests the finger on the start dot before moving, and may rest at the end or in
  // the corner too. A resting finger wobbles, so it adds many points and a lot of length.
  describe.each([
    ['60 points within 0.5 units', 60, 0.5],
    ['15 points within 1 unit', 15, 1],
    ['60 points within 1 unit', 60, 1],
    ['400 points within 1 unit', 400, 1],
  ])('a rest of %s', (_name, count, size) => {
    const rest = ({ x, y }: Point) =>
      Array.from({ length: count }, (_, i) =>
        p(x + size * Math.sin(i * 2.4), y + size * Math.cos(i * 3.7)),
      );
    const topOf5: Stroke = { path: 'M30 0 H72' };
    const barOfA: Stroke = { path: 'M28 60 H72' };
    const one: Stroke = { path: 'M36 25 L54 0 V100' };

    test.each([caronC, caronSZ, caronDZ, acute, bar, topOf5, barOfA, one])(
      'does not matter on $path',
      (stroke) => {
        const points = pathToPoints(stroke.path);
        points.forEach((point, k) => {
          const pen = [...points.slice(0, k), ...rest(point), ...points.slice(k)];
          expect(checkStroke(pen, stroke, LESSON_TOLERANCE)).toEqual(ok);
        });
      },
    );

    test.each<[string, Point[], Stroke]>([
      ['a flat caron', [p(40, -10), p(68, -10)], caronC],
      ['half a caron', [p(40, -17), p(54, -4)], caronC],
      ['a flat accent', [p(66, -10), p(50, -10)], acute],
      ['half an accent', [p(64, -17), p(58, -10.5)], acute],
      ['half a bar', [p(8, 46), p(27, 46)], bar],
      ['half the top of 5', [p(30, 0), p(51, 0)], topOf5],
      ['a V as the top of 5', [p(30, -8), p(51, 11), p(72, -8)], topOf5],
      ['a flat start of 1', [p(36, 13), p(54, 13), p(54, 100)], one],
      ['nothing else', [p(58, -10)], acute],
    ])('does not save %s', (_wrong, points, stroke) => {
      const end = points[points.length - 1];
      for (const tolerance of [TOLERANCE, LESSON_TOLERANCE]) {
        expect(checkStroke([...rest(points[0]), ...points], stroke, tolerance).ok).toBe(false);
        expect(checkStroke([...points, ...rest(end)], stroke, tolerance).ok).toBe(false);
      }
    });
  });

  // The same wobble as in content/letters.test.ts.
  test.each([caronC, caronSZ, caronDZ, bar, { path: 'M28 46 H68' }, { path: 'M30 0 H72' }])(
    'accepts $path with a wobble of 5 units',
    (stroke) => {
      const wobbly = resample(pathToPoints(stroke.path)).map(({ x, y }, i) =>
        p(x + 5 * Math.sin(i), y + 5 * Math.cos(i)),
      );
      expect(check(wobbly, stroke)).toEqual(ok);
    },
  );

  test('accepts the accent with a wobble of 2 units, whichever way it begins', () => {
    for (let turn = 0; turn < 6.3; turn += 0.1) {
      const wobbly = resample(pathToPoints(acute.path)).map(({ x, y }, i) =>
        p(x + 2 * Math.sin(i + turn), y + 2 * Math.cos(i + turn)),
      );
      expect(check(wobbly, acute)).toEqual(ok);
    }
  });

  test('says "start" only if the pen began away from the start', () => {
    const topOf5: Stroke = { path: 'M30 0 H72' };
    const sagging = [p(30, 0), p(33, 15), p(69, 15), p(72, 0)];
    expect(checkStroke(sagging, topOf5, LESSON_TOLERANCE)).toEqual(miss('shape'));
    expect(checkStroke([p(30, 22), p(72, 22)], topOf5, LESSON_TOLERANCE)).toEqual(miss('start'));
  });

  // The short bars of A, E and F.
  test.each(['M28 60 H72', 'M28 0 H72', 'M28 46 H68', 'M28 100 H76', 'M28 0 H74', 'M28 46 H70'])(
    'the short letter bar %s is checked closely too',
    (path) => {
      const [from, to] = pathToPoints(path);
      const [x, y, length] = [from.x, from.y, to.x - from.x];
      const at = (...points: [number, number][]) => points.map(([dx, dy]) => p(x + dx, y + dy));
      const middleHalf = at([length / 4, 0], [length * 0.75, 0]);
      expect(check(middleHalf, { path })).toEqual(miss('coverage'));
      expect(check(at([0, -10], [length / 2, 10], [length, -10]), { path })).toEqual(miss('shape'));
      expect(check(at([0, 5], [length / 2, -3], [length, 4]), { path })).toEqual(ok);
      expect(check(at([3, 8], [length + 3, 8]), { path })).toEqual(ok);
    },
  );

  test('a stroke of 50 units or more is checked only with the tolerance', () => {
    const deepV = [p(10, 40), p(35, 60), p(60, 40)];
    expect(check(deepV, { path: 'M10 50 H60' })).toEqual(ok);
    expect(check(deepV, { path: 'M10 50 H59' })).toEqual(miss('shape'));
  });

  // The whole letter may sit to the side. Its long strokes may be off by the tolerance, so a mark
  // that is drawn in the right place on that letter may be off as much.
  test.each([caronC, caronSZ, caronDZ, acute, bar])(
    '$path may be off by the tolerance',
    (stroke) => {
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const moved = (by: number) =>
          pathToPoints(stroke.path).map(({ x, y }) => p(x + dx * by, y + dy * by));
        expect(checkStroke(moved(LESSON_TOLERANCE - 0.1), stroke, LESSON_TOLERANCE)).toEqual(ok);
        expect(checkStroke(moved(LESSON_TOLERANCE + 1), stroke, LESSON_TOLERANCE)).toEqual(
          miss('start'),
        );
      }
    },
  );
});
