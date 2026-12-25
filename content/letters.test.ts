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

  /** A J whose stem bows to the left, with a round hook. Without a hook it is only the stem. */
  const bowed = (bow: number, hook: number, wobble: number, turn = 0) => {
    const stem = `M62 0 Q${62 - 2 * bow} 48 62 96`;
    const path = hook ? `${stem} Q62 112 ${62 - hook} 112` : stem;
    return resample(pathToPoints(path)).map(({ x, y }, i): [number, number] => [
      x + wobble * Math.sin(i + turn),
      y + wobble * Math.cos(i + turn),
    ]);
  };
  const BOWS = [2, 3, 4, 5, 6];

  test.each(BOWS)('may be on a stem bowed to the left by %d', (bow) => {
    for (const hook of [12, 14, 16, 20]) {
      for (const [wobble, turn] of [0, 1, 2, 3, 4, 5, 6].map((n) => [n ? 1.5 : 0, n])) {
        expect([hook, turn, check(bowed(bow, hook, wobble, turn))]).toEqual([
          hook,
          turn,
          { ok: true },
        ]);
      }
    }
  });

  test('may be the one of the issue', () => {
    expect(
      check([
        [72, 0],
        [60, 50],
        [62, 95],
        [56, 108],
        [46, 112],
      ]),
    ).toEqual({ ok: true });
  });

  test.each([0, ...BOWS])('is missed in a line bowed to the left by %d', (bow) => {
    const longer = bowed(bow, 0, 0).map(([x, y]): [number, number] => [x, y * 1.15]);
    expect(check(longer)).toEqual({ ok: false, why: 'coverage' });
  });
});

// U is one line, and a V in one go is almost as near to it as a narrow U.
describe('the shape of U', () => {
  const { strokes } = letters.find(({ id }) => id === 'U')!;
  const check = (path: string) => checkStroke(pathToPoints(path), strokes[0], TOLERANCE);

  test('it is one line', () => {
    expect(strokes).toHaveLength(1);
  });

  test.each([
    ['a V', 'M18 0 L50 100 L82 0'],
    ['a narrow V', 'M30 0 L50 100 L70 0'],
    ['a V with a round tip', 'M18 0 L42 75 Q50 100 58 75 L82 0'],
    ['a V with a flat tip', 'M18 0 L46 100 H54 L82 0'],
    ['a V with one short side', 'M18 0 L50 100 L76 18'],
  ])('%s is not a U', (_name, path) => {
    expect(check(path)).toEqual({ ok: false, why: 'shape' });
  });

  test.each([
    ['half a U', 'M22 0 V62 C22 88 34 100 50 100'],
    ['the first of the two lines of before', 'M22 0 V66 C22 88 32 100 48 100 C63 100 74 92 78 78'],
    ['a right side that stops at half', 'M22 0 V62 C22 88 34 100 50 100 C66 100 78 88 78 62 V50'],
    ['one that stops at 3/4', 'M22 0 V62 C22 88 34 100 50 100 C66 100 78 88 78 62 V25'],
    ['a U upside down', 'M22 100 V38 C22 12 34 0 50 0 C66 0 78 12 78 38 V100'],
    ['a U that goes back down', 'M22 0 V62 C22 88 34 100 50 100 C66 100 78 88 78 62 V0 V100'],
  ])('%s is not right in the steps with help', (_name, path) => {
    expect(check(path).ok).toBe(false);
  });

  test.each([
    ['narrow', 'M34 0 V80 C34 93 41 100 50 100 C59 100 66 93 66 80 V0'],
    ['round all the way down', 'M22 0 C22 133 78 133 78 0'],
    ['square', 'M22 0 V100 H78 V0'],
    ['slanted', 'M28 0 L20 62 C18 88 30 100 46 100 C62 100 74 88 77 62 L84 0'],
    ['higher on the right', 'M22 10 V62 C22 88 34 100 50 100 C66 100 78 88 78 62 V-8'],
  ])('it may be %s', (_name, path) => {
    expect(check(path)).toEqual({ ok: true });
  });
});
