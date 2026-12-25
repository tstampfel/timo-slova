import { letters } from '../../content/letters';
import { digits } from '../../content/numbers';
import { TOLERANCE } from '../lesson/scene';
import type { Glyph, Point, Stroke } from '../types';
import { checkFree, HOME, type Place, placeStroke } from './free';
import { pathToPoints, resample } from './path';

const glyphs = [...letters, ...digits];
const strokesOf = (id: string) => glyphs.find((glyph) => glyph.id === id)!.strokes;
const pointsOf = (id: string, stroke = 0) => pathToPoints(strokesOf(id)[stroke].path);
const p = (x: number, y: number): Point => ({ x, y });

const move = (line: Point[], dx: number, dy: number) => line.map(({ x, y }) => p(x + dx, y + dy));
/** Bigger or smaller around the middle of the writing box. */
const grow = (line: Point[], size: number) =>
  line.map(({ x, y }) => p(50 + (x - 50) * size, 50 + (y - 50) * size));

const check = (pen: Point[], strokes: Stroke[], stroke = 0, place = HOME) =>
  checkFree(pen, strokes, stroke, place, TOLERANCE);
const first = (id: string, pen: Point[]) => check(pen, strokesOf(id)).result;

/** Checks all lines of a glyph one after the other, as the lesson does. */
function write(id: string, lines: Point[][]): boolean {
  let place: Place = HOME;
  return lines.every((line, i) => {
    const checked = check(line, strokesOf(id), i, place);
    place = checked.place;
    return checked.result.ok;
  });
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
  ])('O and 0 may start at %s, but not go the other way round', (_name, from) => {
    for (const id of ['O', '0']) {
      expect(first(id, oval(from, from + 360))).toEqual({ ok: true });
      expect(first(id, oval(from, from - 360)).ok).toBe(false);
    }
  });

  test('8 may start anywhere, also where it crosses itself, but not go the other way round', () => {
    const loop = resample(pointsOf('8'), 65).slice(0, -1);
    loop.forEach((_, i) => {
      const turned = [...loop.slice(i), ...loop.slice(0, i), loop[i]];
      expect(first('8', turned)).toEqual({ ok: true });
      expect(first('8', turned.reverse()).ok).toBe(false);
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
    ['a tap', 'I', [p(50, 50)]],
    ['a tap on the same spot', 'I', [p(50, 50), p(50, 50)]],
    ['nothing', 'I', []],
  ])('refuses %s', (_name, id, pen) => {
    expect(check(pen, strokesOf(id))).toEqual({
      result: expect.objectContaining({ ok: false }),
      place: HOME,
    });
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

  test.each([
    [40, 0, true],
    [0, -40, true],
    [24, 32, true],
    [41, 0, false],
    [30, 30, false],
  ])('moved by %d, %d it passes: %s', (dx, dy, passes) => {
    expect(first('I', move(pointsOf('I'), dx, dy)).ok).toBe(passes);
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

  test('says what to do better', () => {
    expect(first('I', move(pointsOf('I'), 60, 0))).toEqual({ ok: false, why: 'start' });
    expect(first('I', grow(pointsOf('I'), 0.5))).toEqual({ ok: false, why: 'coverage' });
    expect(first('I', grow(pointsOf('I'), 1.5))).toEqual({ ok: false, why: 'shape' });
    expect(first('I', pointsOf('I').reverse())).toEqual({ ok: false, why: 'direction' });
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
    const { place } = check(move(pointsOf('T'), 30, 0), strokesOf('T'));
    expect(place).toEqual({ x: 30, y: 0, scale: 1 });
    const later = check(move(pointsOf('T', 1), 35, 5), strokesOf('T'), 1, place);
    expect(later).toEqual({ result: { ok: true }, place });
  });
});

test('a stroke is put at the place of the first one', () => {
  const { place } = check(move(grow(pointsOf('T'), 0.75), 10, 5), strokesOf('T'));
  const [from, to] = pathToPoints(placeStroke(strokesOf('T')[1], place).path);
  expect([from.x, from.y, to.x, to.y]).toEqual([
    expect.closeTo(30),
    expect.closeTo(17.5),
    expect.closeTo(90),
    expect.closeTo(17.5),
  ]);
  expect(placeStroke(strokesOf('T')[1], HOME)).toBe(strokesOf('T')[1]);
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

describe.each(glyphs)('$id', (glyph) => {
  test('is right when moved, bigger or smaller, slanted and shaky', () => {
    const passed = Array.from({ length: 100 }, (_, seed) =>
      write(glyph.id, childLines(glyph, seed)),
    );
    expect(passed.filter(Boolean).length).toBeGreaterThanOrEqual(95);
  });

  test('is wrong when its first stroke is drawn backwards', () => {
    for (const change of [
      (line: Point[]) => line,
      (line: Point[]) => move(line, 25, -25),
      (line: Point[]) => grow(line, 0.7),
      (line: Point[]) => grow(line, 1.3),
    ]) {
      expect(first(glyph.id, change(pointsOf(glyph.id)).reverse()).ok).toBe(false);
    }
  });
});
