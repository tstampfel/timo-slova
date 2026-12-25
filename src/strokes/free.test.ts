import { letters } from '../../content/letters';
import { digits } from '../../content/numbers';
import { cardBox } from '../canvas/ink';
import { strokesDone } from '../engine/lesson';
import { checkAlone, startScene, TOLERANCE } from '../lesson/scene';
import type { Glyph, Point, Stroke } from '../types';
import { checkStroke } from './checkStroke';
import {
  type Box,
  CARD as LESSON_CARD,
  checkFree,
  helpPlace,
  HOME,
  type Place,
  placeStroke,
  rightOf,
} from './free';
import { pathToPoints, resample } from './path';

const glyphs = [...letters, ...digits];
const strokesOf = (id: string) => glyphs.find((glyph) => glyph.id === id)!.strokes;
const pointsOf = (id: string, stroke = 0) => pathToPoints(strokesOf(id)[stroke].path);
const p = (x: number, y: number): Point => ({ x, y });

const move = (line: Point[], dx: number, dy: number) => line.map(({ x, y }) => p(x + dx, y + dy));
/** Bigger or smaller around the middle of the writing box. */
const grow = (line: Point[], size: number) =>
  line.map(({ x, y }) => p(50 + (x - 50) * size, 50 + (y - 50) * size));

const check = (pen: Point[], strokes: Stroke[], stroke = 0, places = [HOME]) =>
  checkFree(pen, strokes, stroke, places, TOLERANCE);
const first = (id: string, pen: Point[]) => check(pen, strokesOf(id)).result;

/** Checks all lines of a glyph one after the other, as the lesson does. */
function write(id: string, lines: Point[][]): boolean {
  let places: Place[] = [HOME];
  let stroke = 0;
  const right = lines.every((line) => {
    const checked = check(line, strokesOf(id), stroke, places);
    places = checked.places;
    stroke += checked.covered;
    return checked.result.ok;
  });
  return right && stroke === strokesOf(id).length;
}
const writeAll = (id: string, change: (line: Point[]) => Point[]) =>
  write(
    id,
    strokesOf(id).map(({ path }) => change(pathToPoints(path))),
  );

/** An ellipse as big as the O. 0 is the top, 90 the left side: against the clock, like the O. */
const oval = (from: number, to: number) =>
  Array.from({ length: 61 }, (_, i) => {
    const a = ((from + ((to - from) * i) / 60) * Math.PI) / 180;
    return p(50 - 40 * Math.sin(a), 50 - 50 * Math.cos(a));
  });

describe('the first stroke', () => {
  test.each([
    ['the top', 0],
    ['the left', 90],
    ['the bottom', 180],
    ['the right', 270],
    ['the upper right', 315],
  ])('O and 0 may start at %s, and go either way round', (_name, from) => {
    for (const id of ['O', '0']) {
      expect(first(id, oval(from, from + 360))).toEqual({ ok: true });
      expect(first(id, oval(from, from - 360))).toEqual({ ok: true });
    }
  });

  test('8 may start anywhere, also where it crosses itself, and go either way round', () => {
    const loop = resample(pointsOf('8'), 65).slice(0, -1);
    loop.forEach((_, i) => {
      const turned = [...loop.slice(i), ...loop.slice(0, i), loop[i]];
      expect(first('8', turned)).toEqual({ ok: true });
      expect(first('8', turned.reverse())).toEqual({ ok: true });
    });
  });

  test.each([
    ['half an O', 'O', oval(0, 180)],
    ['half an I', 'I', [p(50, 0), p(50, 50)]],
    ['J without its hook', 'J', [p(62, 0), p(62, 96)]],
    ['a long J without its hook', 'J', [p(62, 0), p(62, 115)]],
    ['L without its foot', 'L', [p(28, 0), p(28, 100)]],
    ['1 without its start', '1', [p(54, 0), p(54, 100)]],
    ['a flat I', 'I', [p(0, 50), p(100, 50)]],
  ])('refuses %s, in both directions', (_name, id, pen) => {
    for (const line of [pen, [...pen].reverse()]) {
      expect(check(line, strokesOf(id))).toEqual({
        result: expect.objectContaining({ ok: false }),
        places: [HOME],
        covered: 0,
      });
    }
  });

  test.each([
    ['nothing', []],
    ['a tap', [p(50, 50)]],
    ['a tap on the same spot', [p(50, 50), p(50, 50)]],
    ['a tiny touch', [p(50, 50), p(50, 54.9)]],
  ])('%s is not a miss', (_name, pen) => {
    for (const stroke of [0, 1]) {
      expect(check(pen, strokesOf('T'), stroke)).toMatchObject({ ignored: 'tap', covered: 0 });
    }
    expect(check([p(50, 50), p(50, 55)], strokesOf('T')).ignored).toBeUndefined();
  });

  test.each([
    [0.59, false],
    [0.6, true],
    [1.4, true],
    [1.41, false],
  ])('at %d of the size it passes: %s', (size, passes) => {
    expect(first('I', [p(50, 50 - 50 * size), p(50, 50 + 50 * size)]).ok).toBe(passes);
    // A flat line, whose box has no height.
    const flat = [{ path: 'M0 50 H100' }];
    const pen = [p(50 - 50 * size, 50), p(50 + 50 * size, 50)];
    expect(check(pen, flat).result.ok).toBe(passes);
  });

  // The card ends at -41.8 and 141.8, and at -23.6 and 123.6.
  test.each([
    [101, 0, true],
    [-101, 33, true],
    [0, -33, true],
    [102, 0, false],
    [0, -34, false],
    [0, 34, false],
  ])('an I moved by %d, %d is on the card: %s', (dx, dy, passes) => {
    const checked = check(move(pointsOf('I'), dx, dy), strokesOf('I'));
    expect(checked.result.ok).toBe(passes);
    expect(checked.ignored).toBe(passes ? undefined : 'offCard'); // so it is not a miss
  });

  test.each([
    [64, true],
    [66, false],
  ])('the whole letter counts, not only its first line: a T moved by %d', (dx, passes) => {
    // The bar of T ends at 90, and the letter may reach to 151.8.
    const checked = check(move(pointsOf('T'), dx - 3, 0), strokesOf('T'));
    expect(checked.result.ok).toBe(passes);
    expect(checked.places).toHaveLength(passes ? 2 : 1);
  });

  test('a wrong line at the edge of the card is a miss', () => {
    const { result, ignored } = check([p(120, 0), p(160, 0), p(120, 90)], strokesOf('I'));
    expect(result.ok).toBe(false);
    expect(ignored).toBeUndefined();
  });

  test('a short first stroke is measured like any other', () => {
    const mark = [{ path: 'M64 -17 L52 -4' }];
    const pen = pathToPoints(mark[0].path);
    expect(check(move(pen, 30, 20), mark).result.ok).toBe(true);
    expect(check([p(64, -17), p(58, -10.5)], mark).result.ok).toBe(false);
  });

  test.each([
    ['L', 0, false],
    ['L', 11, false],
    ['L', 20, false],
    ['L', 26, true],
    ['LJ', 11, false],
    ['LJ', 26, true],
  ])('%s with a foot of %d instead of 48 passes: %s', (id, foot, passes) => {
    expect(first(id, [p(28, 0), p(28, 100), p(28 + foot, 100)]).ok).toBe(passes);
  });

  test.each([
    [20, true],
    [25, false],
  ])('an I slanted by %d degrees passes: %s', (degrees, passes) => {
    const [x, y] = [Math.sin, Math.cos].map((f) => 50 * f((degrees * Math.PI) / 180));
    for (const side of [1, -1]) {
      expect(first('I', [p(50 - side * x, 50 - y), p(50 + side * x, 50 + y)]).ok).toBe(passes);
    }
  });

  test('a narrow O, an upright leg of M and a small hook of J are not too thin', () => {
    const narrow = oval(0, 360).map(({ x, y }) => p(50 + (x - 50) / 2, y));
    expect(first('O', narrow)).toEqual({ ok: true });
    expect(first('M', [p(12, 0), p(12, 100)])).toEqual({ ok: true });
    expect(first('J', pathToPoints('M62 0 V65 C62 93 58 115 54 115'))).toEqual({ ok: true });
  });

  test('a J may bow to the left, at any place, but not without its hook', () => {
    const bowed = pathToPoints('M62 0 Q50 48 62 96 Q62 112 50 112');
    const straight = [p(62, 0), p(62, 112)];
    for (const change of [
      (line: Point[]) => line,
      (line: Point[]) => move(grow(line, 0.7), -30, 20),
      (line: Point[]) => [...move(line, 25, 0)].reverse(),
    ]) {
      expect(first('J', change(bowed))).toEqual({ ok: true });
      expect(first('J', change(straight)).ok).toBe(false);
    }
  });

  test('says what to do better', () => {
    expect(first('I', grow(pointsOf('I'), 0.5))).toEqual({ ok: false, why: 'coverage' });
    expect(first('I', grow(pointsOf('I'), 1.5))).toEqual({ ok: false, why: 'shape' });
  });
});

describe('the following strokes', () => {
  test('T may be 75 % of the size and A moved by 30', () => {
    expect(writeAll('T', (line) => grow(line, 0.75))).toBe(true);
    expect(writeAll('A', (line) => move(line, 30, 0))).toBe(true);
    expect(writeAll('A', (line) => move(line, 0, -30))).toBe(true);
  });

  test('they belong where the first one is, not at the normal place', () => {
    const [left, right, bar] = strokesOf('A').map(({ path }) => pathToPoints(path));
    const away = (line: Point[]) => move(line, 30, 0);
    expect(write('A', [away(left), away(right), bar])).toBe(false);
    expect(write('A', [left, right, move(bar, 45, 0)])).toBe(false);
    expect(write('A', [left, right, move(bar, 0, 60)])).toBe(false);
  });

  test('a later stroke never changes the place', () => {
    const { places } = check(move(pointsOf('T'), 30, 0), strokesOf('T'));
    expect(places[0]).toEqual({ x: 30, y: 0, scale: 1 });
    const later = check(move(pointsOf('T', 1), 35, 5), strokesOf('T'), 1, places);
    expect(later).toEqual({ result: { ok: true }, places, covered: 1 });
  });
});

// Only the first stroke says how big the letter is, and a child does not always get it right.
describe('a letter that was right at the normal place', () => {
  test.each([
    ['N', 'M20 0 V85'],
    ['N', 'M20 15 V100'],
    ['M', 'M20 0 L6.4 85'],
    ['M', 'M17.6 15 L4 100'],
    ['K', 'M24 0 V85'],
    ['E', 'M28 0 V80'],
  ])('%s may begin with %s, also when all of it is moved', (id, short) => {
    const lines = [
      pathToPoints(short),
      ...strokesOf(id)
        .slice(1)
        .map(({ path }) => pathToPoints(path)),
    ];
    for (const [dx, dy] of [
      [0, 0],
      [20, 0],
      [-15, 10],
    ]) {
      expect(
        write(
          id,
          lines.map((line) => move(line, dx, dy)),
        ),
      ).toBe(true);
    }
  });

  test.each([
    ['M', 0.7],
    ['M', 1.3],
    ['D', 0.7],
    ['D', 1.3],
    ['N', 0.6],
    ['K', 0.6],
  ])('%s may have %d of the width', (id, width) => {
    expect(writeAll(id, (line) => line.map(({ x, y }) => p(50 + (x - 50) * width, y)))).toBe(true);
  });
});

test('a stroke is put at the place of the first one', () => {
  const {
    places: [place],
  } = check(move(grow(pointsOf('T'), 0.75), 10, 5), strokesOf('T'));
  const [from, to] = pathToPoints(placeStroke(strokesOf('T')[1], place).path);
  expect([from.x, from.y, to.x, to.y]).toEqual([
    expect.closeTo(30),
    expect.closeTo(17.5),
    expect.closeTo(90),
    expect.closeTo(17.5),
  ]);
  expect(placeStroke(strokesOf('T')[1], HOME)).toBe(strokesOf('T')[1]);
});

function strokeMiddle(line: Point[]): Point {
  const [xs, ys] = [line.map(({ x }) => x), line.map(({ y }) => y)];
  return p((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2);
}

test('the help stays on the card: it is moved back, then made smaller', () => {
  const strokes = strokesOf('Č');
  const high = check(move(pointsOf('Č'), 0, -15), strokes).places[0];
  expect(high.y).toBeCloseTo(-15);
  expect(helpPlace(high, strokes)).toEqual({ x: expect.closeTo(0), y: 0, scale: 1 });
  // The mark is right where the child sees the letter, and also where Timo shows it.
  for (const place of [high, helpPlace(high, strokes)]) {
    const mark = pathToPoints(placeStroke(strokes[1], place).path);
    expect(checkFree(mark, strokes, 1, [high], TOLERANCE, LESSON_CARD, true).result.ok).toBe(true);
  }
  expect(helpPlace({ x: 0, y: 0, scale: 1.3 }, strokesOf('DŽ')).scale).toBeCloseTo(134 / 117);
  expect(helpPlace(HOME, strokes)).toBe(HOME);
});

/** Draws these strokes of a glyph without lifting; a minus sign means from end to start. */
const inOneGo = (id: string, ...parts: string[]) =>
  parts.flatMap((part) => {
    const line = pointsOf(id, Math.abs(Number(part)) - 1);
    return part.startsWith('-') ? line.reverse() : line;
  });

describe('strokes in one go', () => {
  test.each([
    ['V', ['1', '-2']],
    ['N', ['-1', '2', '-3']],
    ['M', ['-1', '2', '-3', '4']],
    ['4', ['-1', '2']],
    ['5', ['-1', '2']],
    ['P', ['-1', '2']],
    ['D', ['-1', '2']],
    ['D', ['1', '-2']],
    ['B', ['-1', '2', '3']],
  ])('%s as %j, in both directions, moved and in other sizes', (id, parts) => {
    const line = inOneGo(id, ...parts);
    for (const pen of [line, [...line].reverse()]) {
      for (const change of [
        (one: Point[]) => one,
        (one: Point[]) => move(grow(one, 0.7), -30, 25),
        (one: Point[]) => grow(one, 1.2),
      ]) {
        expect(check(change(pen), strokesOf(id))).toMatchObject({
          ...{ result: { ok: true }, covered: parts.length },
        });
      }
    }
  });

  // It then ends where it began, so it has no end that could need the hook of a J.
  test.each([
    [
      'down the stem',
      'M24 17 V100 H46 C64 100 76 89 76 72 C76 55 64 45 46 45 H24 H44 C60 45 70 36 70 22 C70 9 60 0 44 0 H24 V17',
    ],
    [
      'along the top',
      'M40 0 H24 V100 H46 C64 100 76 89 76 72 C76 55 64 45 46 45 H24 H44 C60 45 70 36 70 22 C70 9 60 0 44 0 H40',
    ],
  ])('a B may begin beside its corner, %s', (_name, path) => {
    expect(check(pathToPoints(path), strokesOf('B'))).toMatchObject({
      result: { ok: true },
      covered: 3,
    });
  });

  test('only a part of them, also after the first line', () => {
    const legs = inOneGo('A', '-1', '2');
    expect(write('A', [legs, pointsOf('A', 2)])).toBe(true);
    expect(write('M', [pointsOf('M'), inOneGo('M', '2', '-3', '4')])).toBe(true);
    expect(write('M', [inOneGo('M', '-1', '2'), inOneGo('M', '-3', '4')])).toBe(true);
    const far = (line: Point[]) => move(line, 45, 0);
    expect(write('M', [pointsOf('M'), far(inOneGo('M', '2', '-3', '4'))])).toBe(false);
  });

  test('not when their ends are apart', () => {
    expect(check([...pointsOf('H'), ...pointsOf('H', 1)], strokesOf('H')).result.ok).toBe(false);
  });

  // Every line of a glyph, and all of them in one go if they touch.
  const linesOf = ({ id, strokes }: Glyph): { all: boolean; line: Point[] }[] => {
    const single = strokes.map((_, i) => ({ all: strokes.length === 1, line: pointsOf(id, i) }));
    let joined = [pointsOf(id), pointsOf(id).reverse()];
    for (let i = 1; i < strokes.length; i++) {
      joined = joined.flatMap((line) =>
        [pointsOf(id, i), pointsOf(id, i).reverse()]
          .filter(([{ x, y }]) => Math.hypot(x - line.at(-1)!.x, y - line.at(-1)!.y) <= 10)
          .map((next) => [...line, ...next]),
      );
    }
    return strokes.length > 1
      ? [...single, ...joined.map((line) => ({ all: true, line }))]
      : single;
  };

  test.each(glyphs.filter(({ strokes }) => strokes.length > 1))(
    'no other letter or number passes as $id in one go',
    (glyph) => {
      const random = seeded(1);
      for (const other of glyphs) {
        if (other === glyph) continue;
        for (const { all, line } of linesOf(other)) {
          for (let i = 0; i < 6; i++) {
            const width = i === 0 ? 1 : 0.85 + 0.3 * random();
            const slant = i === 0 ? 0 : 0.24 * random() - 0.12;
            const pen = line.map(({ x, y }) => p(50 + (x - 50) * width - (y - 50) * slant, y));
            const { covered } = check(pen, glyph.strokes);
            // A P in one go is also the first two lines of B and R: then there is more to write.
            if (all && covered > 1) expect(covered).toBeLessThan(glyph.strokes.length);
            if (!all) expect(covered).toBeLessThanOrEqual(1);
          }
        }
      }
    },
  );
});

describe('U in one line', () => {
  /** Shaky, 70 to 130 % of the size and slanted, as in childLines below. */
  const shaky = (path: string) =>
    Array.from(
      { length: 50 },
      (_, seed) => childLines({ ...letters[0], strokes: [{ path }] }, seed)[0],
    );
  const passes = (path: string) => shaky(path).filter((pen) => first('U', pen).ok).length;

  test.each([
    ['round all the way down', 'M22 0 C22 133 78 133 78 0'],
    ['narrow', 'M34 0 V80 C34 93 41 100 50 100 C59 100 66 93 66 80 V0'],
  ])('it may be %s', (_name, path) => {
    expect(passes(path)).toBeGreaterThanOrEqual(48);
  });

  test.each([
    ['a V in one go', 'M18 0 L50 100 L82 0'],
    ['a V with a round tip', 'M18 0 L46 88 Q50 100 54 88 L82 0'],
    ['half a U', 'M22 0 V62 C22 88 34 100 50 100'],
    ['a right side that stops at half', 'M22 0 V62 C22 88 34 100 50 100 C66 100 78 88 78 62 V50'],
    ['a U upside down', 'M22 100 V38 C22 12 34 0 50 0 C66 0 78 12 78 38 V100'],
  ])('%s never passes', (_name, path) => {
    expect(passes(path)).toBe(0);
  });

  // A bigger one is as high as a U of the normal size.
  test('a right side that stops at 3/4 does not pass, up to 1.2 of the size', () => {
    const pen = pathToPoints('M22 0 V62 C22 88 34 100 50 100 C66 100 78 88 78 62 V25');
    for (const size of [0.7, 1, 1.2]) expect(first('U', grow(pen, size)).ok).toBe(false);
  });

  test('no line of another letter or number passes', () => {
    for (const { id, strokes } of glyphs.filter((glyph) => glyph.id !== 'U')) {
      for (const { path } of strokes) expect([id, passes(path)]).toEqual([id, 0]);
    }
  });
});

// As in the app, where the other ways to write a U count too.
describe('U in any of its ways', () => {
  const U = letters.find(({ id }) => id === 'U')!;
  const TRIES = 20;

  /** How many of the shaky tries end as a whole U, and how many as a part of one. */
  function tries(paths: string[]) {
    const count = { whole: 0, part: 0 };
    for (let seed = 0; seed < TRIES; seed++) {
      const lines = childLines({ ...U, strokes: paths.map((path) => ({ path })) }, seed);
      let now: Parameters<typeof checkAlone>[0] = startScene(U, 'alone');
      const right = lines.every((line) => {
        if (now.lesson.done) return false;
        const { result, covered, lesson, ...rest } = checkAlone(now, line);
        if (result.ok) now = { ...rest, lesson: strokesDone(lesson, covered).state };
        return result.ok;
      });
      if (right && now.lesson.done) count.whole++;
      else if (now.lesson.stroke > 0) count.part++;
    }
    return count;
  }

  const TO_THE_CURVE = 'M22 0 V62 C22 88 34 100 50 100 C66 100 78 88 78 ';

  test.each([
    ['the curve ends', 62, 62],
    ['it is a little lower', 74, 74],
    ['the curve ends, with some overlap', 62, 72],
  ])('the pen may be lifted where %s, and then go on up', (_name, end, from) => {
    const first = `${TO_THE_CURVE}${end}`;
    expect(tries([first, `M78 ${from} V0`]).whole).toBeGreaterThanOrEqual(TRIES - 1);
    // Also downwards to the first line, and as in the school books.
    expect(tries([first, `M78 0 V${from}`]).whole).toBeGreaterThanOrEqual(TRIES - 1);
    expect(tries([first, 'M78 0 V100']).whole).toBeGreaterThanOrEqual(TRIES - 1);
  });

  test.each([
    ['a V in one go', ['M18 0 L50 100 L82 0']],
    ['a V in two lines', ['M18 0 L50 100', 'M82 0 L50 100']],
    ['half a U', ['M22 0 V62 C22 88 34 100 50 100']],
    ['a right side that stops at half', [`${TO_THE_CURVE}62 V50`]],
    ['a U upside down', ['M22 100 V38 C22 12 34 0 50 0 C66 0 78 12 78 38 V100']],
    ['a U with half of its right side missing', [`${TO_THE_CURVE}62`, 'M78 62 V31']],
    ['a U with a gap in its right side', [`${TO_THE_CURVE}74`, 'M78 0 V31']],
  ])('%s is never a whole U', (_name, paths) => {
    expect(tries(paths).whole).toBe(0);
  });

  test.each(glyphs.filter(({ id }) => id !== 'U'))('$id is not a U', ({ id, strokes }) => {
    const paths = strokes.map(({ path }) => path);
    // Known: an L can be the first of two lines, and an LJ both.
    const { whole, part } = tries(paths);
    if (id !== 'LJ') expect(whole).toBe(0);
    if (id !== 'L' && id !== 'LJ') expect(part).toBe(0);
    for (const path of paths) expect(tries([path]).whole).toBe(0);
  });
});

describe('the letters of the issue', () => {
  test('A in the lower left at 70 %, and I drawn upwards', () => {
    const low = (line: Point[]) => move(grow(line, 0.7), -40, 25);
    expect(writeAll('A', low)).toBe(true);
    expect(first('I', pointsOf('I').reverse())).toEqual({ ok: true });
  });

  test('every line may be drawn from its end', () => {
    for (const { id } of glyphs) {
      expect(writeAll(id, (line) => move(grow(line, 0.8), 5, -5).reverse())).toBe(true);
    }
  });
});

/** Always the same numbers for the same seed, from 0 to 1. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** A whole glyph as a child may write it: moved, 70 to 130 % of the size, slanted and shaky. */
function childLines({ strokes }: Glyph, seed: number): Point[][] {
  const random = seeded(seed);
  const between = (low: number, high: number) => low + (high - low) * random();
  const [dx, dy, size, slant] = [
    between(-20, 20),
    between(-20, 20),
    between(0.7, 1.3),
    between(-0.12, 0.12), // up to 7 degrees
  ];
  return strokes.map(({ path }) => {
    const [turnX, turnY] = [between(0, 6.3), between(0, 6.3)];
    const line = resample(pathToPoints(path)).map(({ x, y }, i) =>
      p(x - (y - 50) * slant + 1.5 * Math.sin(i + turnX), y + 1.5 * Math.cos(i + turnY)),
    );
    return move(grow(line, size), dx, dy);
  });
}

/** Every stroke with its own length and place, near the normal one. */
function unevenLines({ strokes }: Glyph, seed: number): Point[][] {
  const random = seeded(seed);
  const between = (low: number, high: number) => low + (high - low) * random();
  return strokes.map(({ path }) => {
    const [line, length, dx, dy] = [
      pathToPoints(path),
      between(0.8, 1.2),
      between(-9, 9),
      between(-9, 9),
    ];
    const [from] = line;
    return line.map(({ x, y }) =>
      p(from.x + (x - from.x) * length + dx, from.y + (y - from.y) * length + dy),
    );
  });
}

// The card in units: 808 x 648, with a writing square of 440 in the middle.
const CARD = { x: (808 / 2 / 440) * 100, y: (648 / 2 / 440) * 100 };
const DOT = (27 / 440) * 100;
const onCard = (line: Point[], margin = 0) =>
  line.every(
    ({ x, y }) => Math.abs(x - 50) + margin <= CARD.x && Math.abs(y - 50) + margin <= CARD.y,
  );

describe.each(glyphs)('$id', (glyph) => {
  const { id, strokes } = glyph;
  const first25 = (
    lines: (glyph: Glyph, seed: number) => Point[][],
    fits: (all: Point[][]) => boolean,
  ) => {
    const found: Point[][][] = [];
    for (let seed = 0; found.length < 25 && seed < 300; seed++) {
      const all = lines(glyph, seed);
      if (fits(all)) found.push(all);
    }
    expect(found).toHaveLength(25);
    return found;
  };

  test('is right when moved, bigger or smaller, slanted and shaky', () => {
    const written = first25(childLines, (all) => all.every((line) => onCard(line)));
    expect(written.filter((all) => write(id, all)).length).toBeGreaterThanOrEqual(24);
  });

  test('is right whenever each stroke is right at the normal place', () => {
    const wasRight = (all: Point[][]) =>
      all.every((line, i) => checkStroke(line, strokes[i], TOLERANCE).ok);
    for (const all of first25(unevenLines, wasRight)) expect(write(id, all)).toBe(true);
  });

  test('the help and its dots are on the card, wherever the first stroke is, and may be followed', () => {
    const [stroke, ...others] = strokes.map(({ path }) => pathToPoints(path));
    const middle = strokeMiddle(stroke);
    let accepted = 0;
    for (const size of [0.6, 1, 1.4]) {
      for (const far of [15, 40, 60]) {
        for (let turn = 0; turn < 8; turn++) {
          const [dx, dy] = [Math.cos, Math.sin].map((f) => far * f((turn * Math.PI) / 4) * 0.999);
          const pen = stroke.map(({ x, y }) =>
            p(middle.x + (x - middle.x) * size + dx, middle.y + (y - middle.y) * size + dy),
          );
          const { result, places } = check(pen, strokes);
          if (!result.ok) continue;
          accepted++;
          for (const place of places) {
            const help = helpPlace(place, strokes);
            for (const i of others.keys()) {
              const line = pathToPoints(placeStroke(strokes[i + 1], help).path);
              expect(onCard(line, DOT)).toBe(true);
              const now = [place, ...places.filter((one) => one !== place)];
              const followed = checkFree(line, strokes, i + 1, now, TOLERANCE, LESSON_CARD, true);
              expect(followed.result.ok).toBe(true);
            }
          }
        }
      }
    }
    expect(accepted).toBeGreaterThan(8);
  });
});

describe('the card of the screen', () => {
  // The card of a lesson and a word, of "Koji nedostaje?" and up to 5 cogs, and of 6 to 9 cogs.
  const [lesson, low, lowest] = [648, 504, 424].map((height) =>
    cardBox({ width: height === 648 ? 808 : 792, height }),
  );
  const three = strokesOf('3');

  test('the lesson has the usual one', () => {
    for (const side of ['left', 'right', 'top', 'bottom'] as const) {
      expect(lesson[side]).toBeCloseTo(LESSON_CARD[side], 1);
    }
  });

  test.each([
    [75, lesson, false],
    [75, low, true],
    [75, lowest, true],
    [-75, lesson, false],
    [-75, low, true],
    [-75, lowest, true],
    [95, low, false],
    [95, lowest, true],
    [130, lowest, false],
  ])('a 3 moved by %d on the card %j is right: %s', (dx, card, passes) => {
    const checked = checkFree(move(pointsOf('3'), dx, 0), three, 0, [HOME], TOLERANCE, card);
    expect(checked.result.ok).toBe(passes);
    expect(checked.ignored).toBe(passes ? undefined : 'offCard');
  });

  test.each([
    ['low', low],
    ['lowest', lowest],
  ])('the help for every glyph is on the %s card, and may be followed', (_name, card) => {
    const DOT = 6; // units around the start of a stroke
    let seen = 0;
    for (const { id, strokes } of glyphs.filter((glyph) => glyph.strokes.length > 1)) {
      for (const dx of [-120, -90, -60, 60, 90, 120]) {
        const pen = move(grow(pointsOf(id), 0.8), dx, 0);
        const { result, places } = checkFree(pen, strokes, 0, [HOME], TOLERANCE, card);
        if (!result.ok) continue;
        seen++;
        const help = helpPlace(places[0], strokes, card);
        for (let i = 1; i < strokes.length; i++) {
          const line = pathToPoints(placeStroke(strokes[i], help).path);
          for (const { x, y } of line) {
            expect(Math.min(x - card.left, card.right - x)).toBeGreaterThan(DOT);
            expect(Math.min(y - card.top, card.bottom - y)).toBeGreaterThan(DOT);
          }
          const followed = checkFree(line, strokes, i, places, TOLERANCE, card, true);
          expect(followed.result.ok).toBe(true);
        }
      }
    }
    expect(seen).toBeGreaterThan(40);
  });
});

describe('a 0 beside the finished 1', () => {
  const one = [[p(-30, 15), p(-12, 0), p(-12, 100)]];
  const zero = (dx: number, size = 1, card: Box = rightOf(one)) =>
    checkFree(move(grow(pointsOf('0'), size), dx, 0), strokesOf('0'), 0, [HOME], TOLERANCE, card);

  test.each([
    [0, 1, true],
    [-23, 1, true],
    [45, 1.2, true],
    [-25, 1, false], // the 0 would reach the middle of the line of the 1
    [-40, 1, false],
    [-60, 1, false], // the 1 would be inside
    [-75, 0.65, false],
  ])('moved by %d at %d of its size it is right: %s', (dx, size, passes) => {
    const { result, ignored } = zero(dx, size);
    expect(result.ok).toBe(passes);
    expect(ignored).toBe(passes ? undefined : 'offCard');
  });

  // The 1 ends at -12.
  test.each([
    [50, 100],
    [45, 90],
    [40, 80],
  ])('what the child drew counts, not the model: a 0 of %d x %d', (width, height) => {
    const from = (left: number) =>
      pointsOf('0').map(({ x, y }) => p(left + ((x - 12) / 76) * width, 5 + (y / 100) * height));
    const at = (left: number) =>
      checkFree(from(left), strokesOf('0'), 0, [HOME], TOLERANCE, rightOf(one));
    for (const left of [-11, -3, 10, 60]) expect(at(left).result.ok).toBe(true);
    for (const left of [-13, -35]) expect(at(left).ignored).toBe('offCard');
  });

  test('without the 1 there is room on the left', () => {
    expect(zero(-40, 1, LESSON_CARD).result.ok).toBe(true);
  });
});

test('the place of the help counts only while the help is on the card', () => {
  const strokes = strokesOf('A');
  const { places } = check(move(pointsOf('A'), 60, 0), strokes);
  const help = helpPlace(places[0], strokes);
  expect(help.x).toBeLessThan(places[0].x - 10);
  const atLetter = pathToPoints(placeStroke(strokes[2], places[0]).path);
  const atHelp = move(atLetter, -25, 0); // half outside the legs, but near the bar that Timo shows
  const bar = (line: Point[], helped: boolean) =>
    checkFree(line, strokes, 2, places, TOLERANCE, LESSON_CARD, helped);
  expect(bar(atHelp, false).result.ok).toBe(false);
  expect(bar(atLetter, false).result.ok).toBe(true);
  expect(bar(atLetter, true).places[0]).toBe(places[0]);
  // From then on it is a place of the letter, also without the help.
  const followed = bar(atHelp, true);
  expect(followed.places).toEqual([help, ...places]);
  expect(checkFree(atHelp, strokes, 2, followed.places, TOLERANCE).result.ok).toBe(true);
});

test('a line that follows a help near the letter keeps both places', () => {
  const strokes = strokesOf('A');
  const { places } = check(move(pointsOf('A'), 60, 0), strokes);
  const help = helpPlace(places[0], strokes);
  const [right, bar] = [1, 2].map((i) => pathToPoints(placeStroke(strokes[i], help).path));
  const followed = checkFree(right, strokes, 1, places, TOLERANCE, LESSON_CARD, true);
  expect(followed.places).toEqual([places[0], help, ...places.slice(1)]); // it fits the letter too
  // The dot is gone, and the bar goes on from the line at the help.
  const next = (now: Place[]) => checkFree(move(bar, -13, 0), strokes, 2, now, TOLERANCE).result.ok;
  expect(next(places)).toBe(false);
  expect(next(followed.places)).toBe(true);
});
