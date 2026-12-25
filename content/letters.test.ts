import { TOLERANCE } from '../src/lesson/scene';
import { checkStroke } from '../src/strokes/checkStroke';
import { lineLength, pathToPoints, resample } from '../src/strokes/path';
import { CARD, isInsideBox } from './isInsideBox';
import { letters } from './letters';
import { voiceLines } from './voice-lines';

test.each([
  ['a line', 'M50 0 V100', true],
  ['a curve', 'M0 50 C0 0 100 0 100 50', true],
  ['a line above the box', 'M50 -1 V100', false],
  ['a curve that may bulge out', 'M0 50 Q50 101 100 50', false],
  ['two separate lines', 'M0 0 L10 10 M20 20 L30 30', false],
  ['a relative command', 'M90 0 l20 0', false],
  ['an arc', 'M0 50 A50 50 0 0 1 100 50', false],
  ['a missing number', 'M0 0 L10', false],
])('the box check handles %s', (_name, path, expected) => {
  expect(isInsideBox(path)).toBe(expected);
});

test.each([
  ['as far as it goes', 'M-40 -20 L140 120', true],
  ['too far left', 'M-41 0 H50', false],
  ['too far right', 'M50 0 H141', false],
  ['too high', 'M50 -21 V100', false],
  ['too low', 'M50 0 V121', false],
])('the card reaches past the writing box: %s', (_name, path, expected) => {
  expect(isInsideBox(path, CARD)).toBe(expected);
});

test('has the letters with their sound and first word', () => {
  expect(letters.map(({ id, kind, sound, words }) => [id, kind, sound, words[0]])).toEqual([
    ['I', 'letter', 'sound-i', 'IGLU'],
    ['T', 'letter', 'sound-t', 'TORTA'],
    ['O', 'letter', 'sound-o', 'OKO'],
    ['A', 'letter', 'sound-a', 'AUTO'],
    ['M', 'letter', 'sound-m', 'MAČKA'],
    ['E', 'letter', 'sound-e', 'EKRAN'],
    ['U', 'letter', 'sound-u', 'UHO'],
    ['S', 'letter', 'sound-s', 'SUNCE'],
    ['L', 'letter', 'sound-l', 'LOPTA'],
    ['N', 'letter', 'sound-n', 'NOS'],
    ['V', 'letter', 'sound-v', 'VLAK'],
    ['K', 'letter', 'sound-k', 'KUĆA'],
    ['J', 'letter', 'sound-j', 'JABUKA'],
    ['R', 'letter', 'sound-r', 'RAKETA'],
    ['P', 'letter', 'sound-p', 'PAS'],
    ['D', 'letter', 'sound-d', 'DRVO'],
    ['B', 'letter', 'sound-b', 'BROD'],
    ['Z', 'letter', 'sound-z', 'ZMAJ'],
    ['G', 'letter', 'sound-g', 'GLJIVA'],
    ['C', 'letter', 'sound-c', 'CVIJET'],
    ['H', 'letter', 'sound-h', 'HOBOTNICA'],
    ['F', 'letter', 'sound-f', 'FOKA'],
    ['Č', 'letter', 'sound-ch', 'ČARAPA'],
    ['Ć', 'letter', 'sound-cj', 'ĆEVAPI'],
    ['Š', 'letter', 'sound-sh', 'ŠEŠIR'],
    ['Ž', 'letter', 'sound-zh', 'ŽABA'],
    ['Đ', 'letter', 'sound-dj', 'ĐAK'],
    ['LJ', 'letter', 'sound-lj', 'LJULJAČKA'],
    ['NJ', 'letter', 'sound-nj', 'NJUŠKA'],
    ['DŽ', 'letter', 'sound-dzh', 'DŽEP'],
  ]);
});

test.each([
  ['Č', 'C'],
  ['Ć', 'C'],
  ['Š', 'S'],
  ['Ž', 'Z'],
  ['Đ', 'D'],
])('%s is written as %s first, then its mark', (id, baseId) => {
  const strokesOf = (letter: string) => letters.find((one) => one.id === letter)!.strokes;
  const base = strokesOf(baseId);
  expect(strokesOf(id).slice(0, base.length)).toEqual(base);
  expect(strokesOf(id)).toHaveLength(base.length + 1);
});

test('letter IDs are unique', () => {
  const ids = letters.map((letter) => letter.id);
  expect(new Set(ids).size).toBe(ids.length);
});

describe.each(letters)('letter $id', ({ id, sound, strokes, words }) => {
  const isVowel = 'AEIOU'.includes(id);

  test('has strokes, all inside the card', () => {
    expect(strokes.length).toBeGreaterThan(0);
    expect(strokes.filter(({ path }) => !isInsideBox(path, CARD))).toEqual([]);
  });

  // 12 is stricter than the lesson, so there is room to tune TOLERANCE on the tablet.
  test.each(
    strokes.flatMap((stroke) => [12, TOLERANCE].map((tolerance) => ({ stroke, tolerance }))),
  )(
    '$stroke.path is right forwards, also a little shaky, but not backwards, at $tolerance',
    ({ stroke, tolerance }) => {
      const pen = pathToPoints(stroke.path);
      // For the accent of Ć, 5 is more than a quarter of its length.
      const wobble = lineLength(pen) < 20 ? 2 : 5;
      const shaky = resample(pen).map(({ x, y }, i) => ({
        x: x + wobble * Math.sin(i),
        y: y + wobble * Math.cos(i),
      }));
      expect(checkStroke(pen, stroke, tolerance)).toEqual({ ok: true });
      expect(checkStroke(shaky, stroke, tolerance)).toEqual({ ok: true });
      expect(checkStroke([...pen].reverse(), stroke, tolerance)).toEqual({
        ok: false,
        why: 'direction',
      });
    },
  );

  test('is right when the whole letter sits to the side, by up to the tolerance', () => {
    const off = TOLERANCE - 0.1; // not the exact limit, because of rounding
    for (const stroke of strokes) {
      for (const [dx, dy] of [
        [off, 0],
        [-off, 0],
        [0, off],
        [0, -off],
      ]) {
        const moved = pathToPoints(stroke.path).map(({ x, y }) => ({ x: x + dx, y: y + dy }));
        expect(checkStroke(moved, stroke, TOLERANCE)).toEqual({ ok: true });
      }
    }
  });

  test('has a sound, which the tablet voice never says for a consonant', () => {
    expect(voiceLines).toHaveProperty(sound);
    if (!isVowel) expect(voiceLines[sound].recordedOnly).toBe(true);
  });

  test('has a line for its word, and a consonant is said by its recording', () => {
    const [first, ...others] = words[0];
    const rest = others.join('').toLowerCase();
    const kao = `kao ${first.toLowerCase()}${rest}!`;
    expect(Object.values(voiceLines)).toContainEqual({
      text: `${id} kao ${words[0]}!`,
      ...(isVowel
        ? { spoken: `${id} ${kao}` }
        : { spoken: `${first}${rest}!`, withSound: { sound, spoken: kao } }),
    });
  });
});

test.each([12, TOLERANCE])(
  'an O begun at the very top is a miss at the start, at %d',
  (tolerance) => {
    const [stroke] = letters.find(({ id }) => id === 'O')!.strokes;
    const fromTheTop = pathToPoints(
      'M50 0 C28 0 10 22 10 50 C10 78 28 100 50 100 C72 100 90 78 90 50 C90 22 72 0 50 0',
    );
    expect(checkStroke(fromTheTop, stroke, tolerance)).toEqual({ ok: false, why: 'start' });
  },
);

// The last stroke of J, LJ and NJ: the same shape, further to the right. Written here as for J.
describe.each([
  ['J', 0],
  ['LJ', 24],
  ['NJ', 44],
])('the hook of %s', (id, right) => {
  const stroke = letters.find((letter) => letter.id === id)!.strokes.at(-1)!;
  const check = (points: [number, number][]) =>
    checkStroke(
      points.map(([x, y]) => ({ x: x + right, y })),
      stroke,
      TOLERANCE,
    );

  test.each<[string, [number, number][]]>([
    [
      'the letter I',
      [
        [50, 0],
        [50, 100],
      ],
    ],
    [
      'a straight line from the start dot',
      [
        [62, 0],
        [62, 115],
      ],
    ],
    [
      'a slash',
      [
        [62, 0],
        [40, 115],
      ],
    ],
    [
      'a steep slash',
      [
        [74, 0],
        [43, 112],
      ],
    ],
    [
      'a straight line that is a bit too long',
      [
        [52, 0],
        [50, 125],
      ],
    ],
    [
      'a shaky straight line',
      [
        [50, 0],
        [53, 25],
        [48, 50],
        [53, 75],
        [49, 95],
        [51, 110],
      ],
    ],
    [
      'a hook to the wrong side',
      [
        [45, 0],
        [45, 100],
        [48, 107],
        [56, 110],
      ],
    ],
  ])('is missed in %s', (_name, points) => {
    expect(check(points)).toEqual({ ok: false, why: 'coverage' });
  });

  test.each<[string, [number, number][]]>([
    [
      'small and round',
      [
        [62, 0],
        [62, 98],
        [60, 104],
        [56, 107],
        [50, 108],
      ],
    ],
    [
      'wide',
      [
        [62, 0],
        [62, 90],
        [58, 106],
        [46, 116],
        [34, 118],
        [26, 114],
      ],
    ],
    [
      'very wide and flat',
      [
        [66, 0],
        [66, 115],
        [22, 118],
      ],
    ],
    [
      'very wide and round',
      [
        [70, 0],
        [70, 105],
        [66, 113],
        [60, 115],
        [23, 115],
      ],
    ],
    [
      'ending a little too high',
      [
        [62, 0],
        [62, 98],
        [57, 110],
        [48, 113],
        [40, 108],
        [37, 98],
      ],
    ],
    [
      'sharp',
      [
        [62, 0],
        [62, 110],
        [42, 112],
      ],
    ],
    [
      'on a slanted line',
      [
        [72, 0],
        [60, 98],
        [54, 108],
        [40, 112],
      ],
    ],
    [
      'on a shaky line',
      [
        [62, 0],
        [66, 25],
        [58, 50],
        [65, 75],
        [60, 98],
        [54, 110],
        [42, 113],
      ],
    ],
    [
      'bent from high up',
      [
        [62, 0],
        [62, 60],
        [60, 80],
        [56, 95],
        [49, 107],
        [40, 114],
      ],
    ],
    [
      'a slanted end',
      [
        [62, 0],
        [62, 85],
        [45, 115],
      ],
    ],
  ])('may be %s', (_name, points) => {
    expect(check(points)).toEqual({ ok: true });
  });

  test.each([
    'M62 0 V75 Q62 100 40 115',
    'M62 0 V65 Q62 110 44 115',
    'M62 0 V65 C62 93 58 115 54 115', // only 8 wide, one long curve
  ])('may be gently rounded: %s', (path) => {
    expect(check(pathToPoints(path).map(({ x, y }) => [x, y]))).toEqual({ ok: true });
  });
});
