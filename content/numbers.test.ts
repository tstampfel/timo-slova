import { checkStroke } from '../src/strokes/checkStroke';
import { pathToPoints } from '../src/strokes/path';
import type { Point, Stroke, StrokeResult } from '../src/types';
import { isInsideBox } from './isInsideBox';
import { digits, numbers } from './numbers';
import { voiceLines } from './voice-lines';

const TOLERANCE = 12;
const IDS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

const p = (x: number, y: number): Point => ({ x, y });
const strokesOf = (id: string): Stroke[] => digits.find((digit) => digit.id === id)?.strokes ?? [];

test('has the digits 0-9 once each, with their number line and no words', () => {
  expect(digits).toEqual(
    IDS.map((id) => ({
      id,
      kind: 'digit',
      sound: `number-${id}`,
      strokes: expect.any(Array),
      words: [],
    })),
  );
});

test('has the numbers 0-10 in order, and writes 10 as 1 and 0', () => {
  expect(numbers).toEqual([
    ...IDS.map((id) => ({ value: Number(id), glyphs: [id], sound: `number-${id}` })),
    { value: 10, glyphs: ['1', '0'], sound: 'number-10' },
  ]);
});

test('every sound is a voice line', () => {
  const sounds = [...digits, ...numbers].map(({ sound }) => sound);
  expect(sounds).toHaveLength(21);
  expect(sounds.filter((sound) => !(sound in voiceLines))).toEqual([]);
});

describe.each(IDS)('digit %s', (id) => {
  test('has strokes, all inside the writing box', () => {
    expect(strokesOf(id).length).toBeGreaterThan(0);
    expect(strokesOf(id).filter(({ path }) => !isInsideBox(path))).toEqual([]);
  });

  test('reaches both writing lines', () => {
    const ys = strokesOf(id).flatMap(({ path }) => pathToPoints(path).map(({ y }) => y));
    expect([Math.min(...ys), Math.max(...ys)]).toEqual([0, 100]);
  });

  test('is accepted when drawn forwards, also a little off', () => {
    const results = strokesOf(id).flatMap((stroke) => {
      const pen = pathToPoints(stroke.path);
      const moved = pen.map(({ x, y }) => p(x + 5, y - 5));
      return [pen, moved].map((line) => checkStroke(line, stroke, TOLERANCE));
    });
    expect(results.length).toBeGreaterThan(0);
    expect(results.filter(({ ok }) => !ok)).toEqual([]);
  });

  test('is a direction mistake when drawn backwards', () => {
    const results = strokesOf(id).map((stroke) =>
      checkStroke(pathToPoints(stroke.path).reverse(), stroke, TOLERANCE),
    );
    expect(results.length).toBeGreaterThan(0);
    expect(results).toEqual(results.map(() => ({ ok: false, why: 'direction' })));
  });
});

type Miss = Extract<StrokeResult, { ok: false }>['why'];

// The shortest stroke of all: M30 0 H76.
test.each<[string, Point[], Miss]>([
  ['a tap', [p(30, 0)], 'coverage'],
  ['only its first half', [p(30, 0), p(53, 0)], 'coverage'],
  ['a line straight down', [p(30, 0), p(30, 46)], 'shape'],
  ['a line sloping down', [p(30, 0), p(70, 25)], 'shape'],
  ['a line sloping up', [p(30, 0), p(70, -25)], 'shape'],
  ['a line far below', [p(30, 20), p(76, 20)], 'start'],
  ['a line that is much too long', [p(30, 0), p(100, 0)], 'shape'],
  ['there and back again', [p(30, 0), p(76, 0), p(30, 0)], 'shape'],
  ['a deep bow', [p(30, 0), p(53, 25), p(76, 0)], 'shape'],
])('the top of 5 rejects %s', (_name, pen, why) => {
  expect(checkStroke(pen, strokesOf('5')[1], TOLERANCE)).toEqual({ ok: false, why });
});

// Too loose today: these wrong lines are accepted. When #28 fixes the checker, these tests
// report it, and the lines can move to the list above.
test.failing.each<[string, Point[]]>([
  ['a line half as long, in the middle', [p(41, 0), p(65, 0)]],
  ['rubbing back and forth in the middle', [p(41, 0), p(65, 0), p(41, 0), p(65, 0)]],
  ['a V', [p(30, -8), p(53, 11), p(76, -8)]],
  ['a zigzag', Array.from({ length: 12 }, (_, i) => p(30 + (i * 46) / 11, i % 2 ? 9 : -9))],
])('the top of 5 should reject %s', (_name, pen) => {
  expect(checkStroke(pen, strokesOf('5')[1], TOLERANCE).ok).toBe(false);
});

// The start of 1 is the short part before the corner: M28 32 L56 0 V100.
test.each<[string, Point[], Miss]>([
  ['only the start', [p(28, 32), p(56, 0)], 'coverage'],
  ['no start, just the line down', [p(56, 0), p(56, 100)], 'start'],
  ['a flat start', [p(28, 0), p(56, 0), p(56, 100)], 'start'],
  ['a start that goes down', [p(28, 32), p(56, 64), p(56, 100)], 'direction'],
  ['a corner that is far too low', [p(28, 32), p(56, 32), p(56, 100)], 'shape'],
])('1 rejects %s', (_name, pen, why) => {
  expect(checkStroke(pen, strokesOf('1')[0], TOLERANCE)).toEqual({ ok: false, why });
});
