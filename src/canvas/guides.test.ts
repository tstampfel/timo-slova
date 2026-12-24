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

  test('sits a little past the middle of the stroke', () => {
    expect(arrowOn('M50 0 V100').x).toBeCloseTo(50);
    expect(arrowOn('M50 0 V100').y).toBeCloseTo(55);
  });

  test('measures along the stroke, around corners', () => {
    // 40 down and 60 to the right, so 55 is 15 past the corner.
    expect(arrowOn('M0 0 V40 H60').x).toBeCloseTo(15);
    expect(arrowOn('M0 0 V40 H60').y).toBeCloseTo(40);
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
    // A bowl from left to right: past the lowest point it turns up.
    const angle = degrees('M0 0 Q50 100 100 0');
    expect(angle).toBeLessThan(0);
    expect(angle).toBeGreaterThan(-45);
  });
});
